import { isDirectRun, showDemo } from '../shared/demo.js'
import { withTools } from './mcp.js'

type ToolPool = Map<string, (path: string) => Promise<string>>
type Message = { role: string; content: string; id?: string }

export async function runHarness(pool: ToolPool, tool: string, memory: string[] = []) {
  const task = { id: 'verify-1', owner: '', status: 'ready' }
  const events: { task: string; type: string; detail: string }[] = []
  const hook = (type: string, detail: string) => events.push({ task: task.id, type, detail })
  const skills = { verify: '核对 README 的项目简介，只摘录有依据的原句。' }
  const team = [{ name: 'reader', skill: 'verify' as const }, { name: 'editor', skill: 'draft' as const }]
  const worker = team.find(member => member.skill === 'verify')!
  task.owner = worker.name
  task.status = 'claimed'
  hook('claim', task.owner)
  const messages: Message[] = [{ role: 'system', content: [skills[worker.skill], ...memory].join('\n') }]
  // 固定模型按观察结果选择下一步。第一次路径越界，第二次修正，最后提交证据。
  for (let turn = 1; turn <= 3; turn++) {
    const last = messages.at(-1)!
    hook('model', '第 ' + turn + ' 轮，工具池 ' + [...pool.keys()].join(', '))
    if (last.role === 'tool' && last.content !== '拒绝') {
      const evidence = last.content.split('\n').find(line => line.startsWith('**API to Agent**'))
      if (!evidence) throw new Error('找不到项目介绍，请检查 README')
      messages.push({ role: 'assistant', content: evidence })
      task.status = 'done'
      hook('complete', evidence)
      return { task, events, messages }
    }
    const path = last.role === 'system' ? '../README.md' : 'README.md'
    const id = 'call_' + turn
    messages.push({ role: 'assistant', id, content: tool + ' ' + path })
    hook('PreToolUse', id + ' ' + path)
    const read = pool.get(tool)
    if (!read) throw new Error('未知工具 ' + tool)
    const allowed = path === 'README.md'
    hook('permission', allowed ? '批准' : '拒绝')
    const content = allowed ? await read(path) : '拒绝'
    messages.push({ role: 'tool', id, content })
    hook('PostToolUse', id + ' ' + content.length + ' 字符')
  }
  throw new Error('轮数耗尽，核对尚未完成')
}

if (isDirectRun(import.meta.url)) {
  await withTools(async pool => {
    for (const name of pool.keys()) {
      const { task, events } = await runHarness(pool, name)
      showDemo('agent30', { task, events })
    }
  })
}
