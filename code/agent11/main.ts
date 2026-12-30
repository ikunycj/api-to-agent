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

type Handler = (input: Record<string, unknown>) => Promise<string>

export class ToolRegistry {
  private readonly entries = new Map<string, { definition: ToolDefinition; execute: Handler }>()

  register(definition: ToolDefinition, execute: Handler) {
    if (this.entries.has(definition.name)) throw new Error('工具已注册：' + definition.name)
    this.entries.set(definition.name, { definition, execute })
  }

  definitions() {
    return Array.from(this.entries.values(), entry => entry.definition)
  }

  async dispatch(call: ToolRequest) {
    const entry = this.entries.get(call.name)
    if (!entry) throw new Error('未注册工具：' + call.name)
    return { id: call.id, content: await entry.execute(call.input) }
  }

  async runBatch(calls: ToolRequest[]) {
    if (new Set(calls.map(call => call.id)).size !== calls.length) throw new Error('重复的工具调用 ID')
    // 本章只注册独立的只读操作。每个结果自带调用 ID，完成先后不影响配对。
    const results = await Promise.all(calls.map(call => this.dispatch(call)))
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

if (isDirectRun(import.meta.url)) {
  const registry = new ToolRegistry()
  const readme = '# API to Agent\n\n从一次模型 API 调用开始，逐步构建一个 Agent。'
  registry.register(readFile, async input => {
    if (input.path !== 'README.md') throw new Error('练习仓库只有 README.md')
    return readme
  })
  registry.register({
    name: 'read_title', description: '提取 README 标题',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
  }, async () => readme.split('\n')[0].replace(/^# /, ''))

  const result = await runToolLoop('读取标题和 README.md，写一句简介。', async body => {
    if (body.messages.length === 1) {
      const tool_calls = [
        { id: 'title', type: 'function', function: { name: 'read_title', arguments: '{}' } },
        { id: 'read', type: 'function', function: { name: 'read_file', arguments: '{"path":"README.md"}' } },
      ]
      return { choices: [{ finish_reason: 'tool_calls', message: { role: 'assistant', content: null, tool_calls } }] }
    }
    const results = new Map(body.messages.filter(m => m.role === 'tool').map(m => [m.tool_call_id, m.content]))
    const title = results.get('title')
    const source = results.get('read')
    if (!title || !source) throw new Error('缺少标题或 README 原文')
    const content = title + '：' + source.split('\n\n').at(-1)
    return { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }] }
  }, registry)
  showDemo('agent11', { simulatedModel: true, tools: registry.definitions(), ...result })
}
