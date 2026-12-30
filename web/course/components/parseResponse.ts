function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function decode(text: string, field: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(field + ' 不是有效的 JSON，请检查引号、转义和括号。')
  }
}

export function parseResponse(chapter: number, raw: string, messages = false) {
  const body = decode(raw, '外层响应体')
  if (!isObject(body)) throw new Error('请提供 JSON 对象。')
  const choice = Array.isArray(body.choices) && body.choices[0]
  if (choice?.finish_reason === 'length') throw new Error('finish_reason 为 length，回复已经截断。')
  if (chapter === 9) {
    const assistant = messages ? { role: body.role, content: body.content } : choice?.message
    if (assistant?.role !== 'assistant') throw new Error('请提供对应协议的 assistant 消息。')
    const blocks = messages ? assistant.content : assistant.tool_calls
    if (!Array.isArray(blocks)) throw new Error('缺少工具调用。')
    const calls = messages ? blocks.filter(block => block?.type === 'tool_use') : blocks
    if (calls.length !== 1 || (messages ? body.stop_reason !== 'tool_use' : choice.finish_reason !== 'tool_calls')) {
      throw new Error('本次练习需要一次工具调用和对应的结束原因。')
    }
    const call = calls[0]
    if (!hasText(call?.id)) throw new Error('调用缺少 id。')
    const name = messages ? call.name : call.function?.name
    if (name !== 'read_file') throw new Error('请核对工具名 read_file。')
    if (!messages && (call.type !== 'function' || !hasText(call.function.arguments))) {
      throw new Error('Chat 的 function.arguments 应为 JSON 字符串。')
    }
    const input = messages ? call.input : decode(call.function.arguments, 'function.arguments')
    if (!isObject(input) || input.path !== 'README.md') throw new Error('练习文件路径应为 README.md。')
    return { title: '已转换为内部工具请求。填入原文后检查回传的调用 ID。', data: { id: call.id, name, input },
      manualRead: { path: input.path, id: call.id, assistant } }
  }
  if (choice?.message?.role !== 'assistant' || choice.finish_reason !== 'stop' || !hasText(choice.message.content)) {
    throw new Error('请提供正常结束的非流式 assistant 回复。')
  }
  const inner = decode(choice.message.content, 'message.content')
  if (!isObject(inner) || !hasText(inner.description)) throw new Error('内层 JSON 缺少有效的 description。')
  if (!Array.isArray(inner.evidence) || !inner.evidence.length || !inner.evidence.every(hasText)) {
    throw new Error('evidence 应是非空的原文字符串数组。')
  }
  return { title: '两层 JSON 均已解析。请对照 README 核实 evidence 能否支持简介。', data: inner }
}
