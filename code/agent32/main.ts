import { execFileSync } from 'node:child_process'
import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { isDirectRun } from '../shared/demo.js'
import { evaluateDelivery } from './trace.js'
import type { ChatMessage } from './chat.js'
import type { FunctionToolDefinition } from './chat.js'

import { runAgentCore, type AgentRunOptions, type AgentRunResult } from './core.js'

export * from './trace.js'

export async function runAgent(options: AgentRunOptions): Promise<AgentRunResult> {
  const result = await runAgentCore(options)
  const evaluation = evaluateDelivery(result.events, result.description)
  if (!evaluation.passed) throw new Error(`交付检查失败，缺少步骤：${evaluation.missing.join(', ')}`)
  return result
}

interface CliOptions { repository: string; target?: string; demo: boolean; yes: boolean; log?: string }
function parseArgs(args: string[]): CliOptions {
  const options: CliOptions = { repository: 'https://github.com/ikunycj/api-to-agent.git', demo: false, yes: false }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!
    if (arg === '--demo') options.demo = true
    else if (arg === '--yes') options.yes = true
    else if (arg === '--repo') options.repository = args[++i] ?? ''
    else if (arg === '--dest') options.target = args[++i]
    else if (arg === '--log') options.log = args[++i]
    else if (arg === '--help' || arg === '-h') {
      console.log('用法：npm run agent:chapter -- 32 [--repo URL] [--dest DIR] [--yes] [--demo] [--log FILE]')
      process.exit(0)
    } else throw new Error(`未知参数：${arg}`)
  }
  if (!options.repository.trim()) throw new Error('--repo 不能为空')
  return options
}

async function makeDemoRepo(): Promise<{ root: string; repo: string; target: string }> {
  const root = await mkdtemp(resolve(tmpdir(), 'api-to-agent-demo-'))
  const repo = resolve(root, 'source')
  const target = resolve(root, 'clone')
  await mkdir(repo)
  await writeFile(resolve(repo, 'README.md'), '# Demo Repo\n\n这是一个用于离线验收的示例项目，课程从 HTTP 请求开始，逐步构建 CLI Agent。\n')
  execFileSync('git', ['init', '-b', 'main'], { cwd: repo, stdio: 'pipe' })
  execFileSync('git', ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.invalid', 'add', 'README.md'], { cwd: repo, stdio: 'pipe' })
  execFileSync('git', ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.invalid', 'commit', '-m', 'demo fixture'], { cwd: repo, stdio: 'pipe' })
  return { root, repo, target }
}

function findToolResult(messages: ChatMessage[], callId: string): string {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]!
    if (message.role === 'tool' && message.tool_call_id === callId) return message.content ?? ''
  }
  return ''
}

function mockRequest(repository: string, target: string): (messages: ChatMessage[], definitions: FunctionToolDefinition[]) => Promise<unknown> {
  let turn = 0
  return async messages => {
    turn++
    if (turn === 1) return { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'demo_clone', type: 'function', function: { name: 'clone_repo', arguments: JSON.stringify({ repository, target }) } }] }, finish_reason: 'tool_calls' }] }
    if (turn === 2) return { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'demo_read', type: 'function', function: { name: 'read_file', arguments: JSON.stringify({ path: resolve(target, 'README.md') }) } }] }, finish_reason: 'tool_calls' }] }
    if (turn === 3) {
      const source = findToolResult(messages, 'demo_read')
      const body = source.split('\n').filter(line => line.trim() && !line.startsWith('#')).join(' ').trim()
      return { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'demo_write', type: 'function', function: { name: 'write_file', arguments: JSON.stringify({ path: resolve(target, 'docs/describe.md'), content: body }) } }] }, finish_reason: 'tool_calls' }] }
    }
    return { choices: [{ message: { role: 'assistant', content: '文件已写入，等待程序读回核对。' }, finish_reason: 'stop' }] }
  }
}

async function main(args: string[]): Promise<void> {
  const cli = parseArgs(args)
  let generated: { root: string; repo: string; target: string } | undefined
  if (cli.demo && cli.repository === 'https://github.com/ikunycj/api-to-agent.git') generated = await makeDemoRepo()
  if (cli.demo && !generated) {
    try { await access(resolve(cli.repository)) } catch { throw new Error('离线演示的 --repo 必须是本机已存在的 Git 仓库目录') }
  }
  const repository = generated?.repo ?? cli.repository
  const target = resolve(cli.target ?? generated?.target ?? './agent-output')
  const logPath = resolve(cli.log ?? `agent-runs/${new Date().toISOString().replaceAll(':', '-')}.jsonl`)
  await mkdir(dirname(logPath), { recursive: true })
  const log = await import('node:fs/promises').then(module => module.open(logPath, 'a', 0o600))
  const lines = createInterface({ input: stdin, output: stdout })
  try {
    let approved = cli.demo || cli.yes
    if (!approved) {
      if (!stdin.isTTY) throw new Error('非交互终端请显式传入 --yes，交互终端可输入 y 授权')
      approved = (await lines.question(`一次授权本任务。\n仓库：${repository}\n目标目录：${target}\n模型将获准读取该仓库 README 并写入 docs/describe.md。继续吗？输入 y 确认：`)).trim().toLowerCase() === 'y'
    }
    if (!approved) throw new Error('用户未批准，本次任务未执行')
    console.log(cli.demo ? '离线演示：模型请求和简介生成均为模拟数据。' : '真实模式：README 全文会发送给配置的模型服务。')
    const request = cli.demo ? mockRequest(repository, target) : undefined
    const records: string[] = []
    const result = await runAgent({ repository, target, approved, request, onEvent: event => {
      console.log(`[${event.type}] ${JSON.stringify(event.detail)}`)
      records.push(`${JSON.stringify(event)}\n`)
    } }).finally(async () => { await log.writeFile(records.join('')) })
    await log.sync()
    console.log(`\n简介已写入并读回：${result.descriptionPath}\n\n${result.description}`)
    console.log(`\n执行记录：${logPath}`)
    if (generated && !cli.target) console.log('演示临时目录将在退出时清理。传入 --dest 可保留交付文件。')
  } finally {
    lines.close()
    await log.close()
    if (generated) await rm(generated.root, { recursive: true, force: true })
  }
}

if (isDirectRun(import.meta.url)) {
  try { await main(process.argv.slice(2)) } catch (error) { console.error(`Agent 未完成：${error instanceof Error ? error.message : String(error)}`); process.exitCode = 1 }
}
