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

// Anthropic Messages 的 tool_use 块已经带有 input 对象。
export function fromMessages(block: unknown): ToolRequest {
  if (!isObject(block) || block.type !== 'tool_use') throw new Error('需要 tool_use 块')
  return toolRequest(block.id, block.name, block.input)
}

export function toMessages(results: ToolResult[]) {
  return {
    role: 'user',
    content: results.map(result => ({ type: 'tool_result', tool_use_id: result.id, content: result.content })),
  }
}

const readFile = {
  name: 'read_file', description: '读取练习仓库中的 README.md',
  parameters: {
    type: 'object', properties: { path: { type: 'string' } },
    required: ['path'], additionalProperties: false,
  },
}

if (isDirectRun(import.meta.url)) {
  const input = { path: 'README.md' }
  const chat = {
    role: 'assistant', content: null,
    tool_calls: [{ type: 'function', id: 'call_A', function: { name: 'read_file', arguments: JSON.stringify(input) } }],
  }
  const messages = {
    role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_B', name: 'read_file', input }],
  }
  const a = chat.tool_calls.map(fromChat)
  const b = messages.content.map(fromMessages)
  // 这一章手动提供正文。保留各自的调用 ID 和助手原消息，再回填结果。
  const result = (call: ToolRequest) => ({ id: call.id, content: '从一次模型 API 调用开始，逐步构建一个 Agent。' })
  const { name, description, parameters } = readFile
  const user = { role: 'user', content: '读取 README.md 并写一句简介。' }
  showDemo('agent09', {
    Chat: {
      tools: [{ type: 'function', function: readFile }], 模拟助手消息: chat, 内部调用: a,
      messages: [user, chat, ...a.map(call => toChat(result(call)))],
    },
    Messages: {
      tools: [{ name, description, input_schema: parameters }], 模拟助手消息: messages, 内部调用: b,
      messages: [user, messages, toMessages(b.map(result))],
    },
  })
}
