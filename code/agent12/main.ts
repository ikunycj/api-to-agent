import { isDirectRun, showDemo } from '../shared/demo.js'

export type ToolRequest = { id: string; name: string; input: Record<string, unknown> }
export type ToolResult = { id: string; content: string }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toolRequest(id: unknown, name: unknown, input: unknown): ToolRequest {
  if (typeof id !== 'string' || !id || typeof name !== 'string' || !name || !isObject(input)) {
    throw new Error('工具调用需要 id、name 和对象参数')
  }
  return { id, name, input }
}

// Chat 的 arguments 是一段 JSON 字符串，解析后才得到内部参数。
export function fromChat(call: unknown): ToolRequest {
  if (!isObject(call) || call.type !== 'function' || !isObject(call.function) ||
      typeof call.function.arguments !== 'string') {
    throw new Error('需要 function 类型的工具调用和 JSON arguments')
  }
  return toolRequest(call.id, call.function.name, JSON.parse(call.function.arguments))
}

export function toChat(result: ToolResult) {
  return { role: 'tool' as const, tool_call_id: result.id, content: result.content }
}

const readFile = {
  name: 'read_file', description: '读取练习仓库中的 README.md',
  parameters: {
    type: 'object', properties: { path: { type: 'string' } },
    required: ['path'], additionalProperties: false,
  },
}

type Preview =
  | { name: 'read_file'; path: 'README.md' }
  | { name: 'write_file'; path: 'docs/describe.md'; content: string }
type Handler = (input: Preview) => Promise<string>

type Decision = { id: string; name: string; path: unknown; status: 'approved' | 'rejected' | 'out-of-scope' }
type Approve = (preview: Readonly<Preview>) => Promise<boolean>

export class ToolRegistry {
  readonly decisions: Decision[] = []
  private readonly approve: Approve
  constructor(approve: Approve) { this.approve = approve }

  private readonly entries = new Map<string, { definition: ToolDefinition; execute: Handler }>()

  register(definition: ToolDefinition, execute: Handler) {
    if (this.entries.has(definition.name)) throw new Error('工具已注册：' + definition.name)
    this.entries.set(definition.name, { definition, execute })
  }

  definitions() {
    return Array.from(this.entries.values(), entry => entry.definition)
  }

  async dispatch(call: ToolRequest) {
    const { id, name, input } = call
    const entry = this.entries.get(name)
    const { path, content } = input
    // 只允许固定的工具和路径组合。越权调用不能通过人工审批放行。
    let preview: Preview
    if (entry && name === 'read_file' && path === 'README.md') {
      preview = { name, path }
    } else if (entry && name === 'write_file' && path === 'docs/describe.md') {
      if (typeof content !== 'string' || !content.trim()) throw new Error('写入内容必须是非空字符串')
      preview = { name, path, content }
    } else {
      this.decisions.push({ id, name, path, status: 'out-of-scope' })
      return { id, content: '拒绝执行：工具或路径超出范围' }
    }
    const approved = await this.approve(preview)
    this.decisions.push({ id, name, path, status: approved ? 'approved' : 'rejected' })
    if (!approved) return { id, content: '拒绝执行：用户未批准' }
    return { id, content: await entry.execute(preview) }
  }

  async runBatch(calls: ToolRequest[]) {
    if (new Set(calls.map(call => call.id)).size !== calls.length) throw new Error('重复的工具调用 ID')
    // 一次只展示一个审批请求，等待读者作出决定。
    const results: ToolResult[] = []
    for (const call of calls) results.push(await this.dispatch(call))
    return results.map(toChat)
  }
}

type Message =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: unknown[] }
  | ReturnType<typeof toChat>

type ToolDefinition = { name: string; description: string; parameters: Record<string, unknown> }
type Request = { model: string; messages: Message[]; tools: { type: 'function'; function: ToolDefinition }[] }

export async function runToolLoop(
  question: string,
  request: (body: Request) => Promise<unknown>,
  registry: ToolRegistry,
  maxTurns = 4,
) {
  const messages: Message[] = [{ role: 'user', content: question }]
  for (let turn = 1; turn <= maxTurns; turn++) {
    // ReAct 的可观察步骤：模型根据已有消息选择动作，程序执行，再把观察结果交回模型。
    const response = await request({
      model: 'example-model', messages: [...messages],
      tools: registry.definitions().map(fn => ({ type: 'function', function: fn })),
    })
    const choice = isObject(response) && Array.isArray(response.choices) && response.choices[0]
    if (!isObject(choice) || !isObject(choice.message) || choice.message.role !== 'assistant') {
      throw new Error('缺少 choices[0].message 助手消息')
    }
    const { content, tool_calls } = choice.message
    if (choice.finish_reason === 'stop' && typeof content === 'string' && content.trim() && tool_calls == null) {
      messages.push({ role: 'assistant', content })
      return { answer: content, turns: turn, messages }
    }
    if (choice.finish_reason !== 'tool_calls' || !Array.isArray(tool_calls) || !tool_calls.length) {
      throw new Error(`无法继续，finish_reason=${choice.finish_reason}`)
    }
    const calls = tool_calls.map(fromChat)
    messages.push({ role: 'assistant', content: typeof content === 'string' ? content : null, tool_calls })
    messages.push(...await registry.runBatch(calls))
  }
  throw new Error(`达到最大循环次数 ${maxTurns}，尚未收到最终回答`)
}

// 练习仓库保存在内存中。演示用固定审批回答，可以换成读者输入。
export async function practice(approve: Approve, destination = 'docs/describe.md') {
  const registry = new ToolRegistry(approve)
  const files = new Map([['README.md', '从一次模型 API 调用开始，逐步构建一个 Agent。']])
  registry.register(readFile, async ({ path }) => {
    const source = files.get(path)
    if (!source) throw new Error('README 不存在或为空')
    return source
  })
  registry.register({
    name: 'write_file', description: '写入 docs/describe.md',
    parameters: {
      type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } },
      required: ['path', 'content'], additionalProperties: false,
    },
  }, async preview => {
    if (preview.name !== 'write_file') throw new Error('写入处理器只接收 write_file')
    files.set(preview.path, preview.content)
    return '已写入 ' + preview.path
  })

  const result = await runToolLoop('读取 README.md，写一句简介并保存。', async body => {
    const previous = body.messages.at(-1)
    if (previous?.role === 'tool' && (previous.tool_call_id === 'write' || previous.content.startsWith('拒绝执行'))) {
      return { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: previous.content } }] }
    }
    const call = previous?.role === 'tool'
      ? { id: 'write', type: 'function', function: { name: 'write_file', arguments: JSON.stringify({
          path: destination, content: '这门课的学习路线是：' + previous.content,
        }) } }
      : { id: 'read', type: 'function', function: { name: 'read_file', arguments: '{"path":"README.md"}' } }
    return { choices: [{ finish_reason: 'tool_calls', message: { role: 'assistant', content: null, tool_calls: [call] } }] }
  }, registry)
  return { ...result, decisions: registry.decisions, files: Object.fromEntries(files) }
}

if (isDirectRun(import.meta.url)) {
  const approved = await practice(async preview => {
    console.log('模拟批准', preview)
    return true
  })
  const rejected = await practice(async preview => preview.name === 'read_file')
  const escaped = await practice(async () => true, '../describe.md')
  showDemo('agent12', { simulatedModel: true, 模拟写入: approved, 拒绝写入: rejected, 拒绝越权: escaped })
}
