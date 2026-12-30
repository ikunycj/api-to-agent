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

type Message =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: unknown[] }
  | ReturnType<typeof toChat>

type ToolDefinition = { name: string; description: string; parameters: Record<string, unknown> }
type Request = { model: string; messages: Message[]; tools: { type: 'function'; function: ToolDefinition }[] }

export async function runToolLoop(
  question: string,
  request: (body: Request) => Promise<unknown>,
  tools: ToolDefinition[],
  execute: (call: ToolRequest) => Promise<string>,
  maxTurns = 4,
) {
  const messages: Message[] = [{ role: 'user', content: question }]
  for (let turn = 1; turn <= maxTurns; turn++) {
    // ReAct 的可观察步骤：模型根据已有消息选择动作，程序执行，再把观察结果交回模型。
    const response = await request({
      model: 'example-model', messages: [...messages],
      tools: tools.map(fn => ({ type: 'function', function: fn })),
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
    for (const call of calls) {
      const result = { id: call.id, content: await execute(call) }
      messages.push(toChat(result))
    }
  }
  throw new Error(`达到最大循环次数 ${maxTurns}，尚未收到最终回答`)
}

if (isDirectRun(import.meta.url)) {
  const files = new Map([['README.md', '从一次模型 API 调用开始，逐步构建一个 Agent。']])
  const result = await runToolLoop('读取 README.md 并写一句简介。', async body => {
    const previous = body.messages.at(-1)
    if (previous?.role === 'user') {
      const call = { id: 'read_1', type: 'function', function: { name: 'read_file', arguments: '{"path":"README.md"}' } }
      return { choices: [{ finish_reason: 'tool_calls', message: { role: 'assistant', content: null, tool_calls: [call] } }] }
    }
    // 模拟模型只有看见配对的工具结果才会作答。试着删掉上方回填消息的代码。
    if (previous?.role !== 'tool' || previous.tool_call_id !== 'read_1') throw new Error('缺少读取结果')
    const content = '这门课的学习路线是：' + previous.content
    return { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }] }
  }, [readFile], async call => {
    if (call.name !== 'read_file' || typeof call.input.path !== 'string') throw new Error('预期 read_file(path)')
    const content = files.get(call.input.path)
    if (!content) throw new Error('练习文件不存在或为空')
    return content
  })
  showDemo('agent10', { simulatedModel: true, ...result })
}
