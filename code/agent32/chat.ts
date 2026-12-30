export type ChatRole = 'system' | 'user' | 'assistant' | 'tool'
export interface ChatMessage {
  role: ChatRole
  content: string | null
  tool_call_id?: string
  tool_calls?: ToolCall[]
}
export interface ToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}
export interface ChatOptions {
  baseUrl: string
  apiKey: string
  model: string
}

export async function postChat(messages: ChatMessage[], options: ChatOptions, extra: Record<string, unknown> = {}): Promise<unknown> {
  const response = await fetch(`${options.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST', redirect: 'error',
    headers: { authorization: `Bearer ${options.apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: options.model, messages, ...extra }),
  })
  const body = await response.text()
  if (!response.ok) throw new Error(`模型 API HTTP ${response.status}`)
  try { return JSON.parse(body) as unknown } catch { throw new Error('模型 API 返回的响应体不是有效 JSON') }
}

export interface FunctionToolDefinition {
  type: 'function'
  function: { name: string; description: string; parameters: Record<string, unknown> }
}

export interface ChatChoice { message: ChatMessage; finish_reason: string | null }
export interface ChatResponse { choices: ChatChoice[] }
export function parseChatResponse(value: unknown): ChatResponse {
  if (!value || typeof value !== 'object' || !Array.isArray((value as ChatResponse).choices)) throw new Error('响应缺少 choices 数组')
  const response = value as ChatResponse
  if (!response.choices[0]?.message || response.choices[0].message.role !== 'assistant') throw new Error('响应缺少 choices[0].message')
  return response
}

export function toolCalls(raw: ToolCall[] | undefined): ToolCall[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) throw new Error('tool_calls 必须是数组')
  return raw.map((value, index) => {
    if (!value || typeof value !== 'object') throw new Error(`tool_calls[${index}] 必须是对象`)
    const call = value as Partial<ToolCall>
    if (typeof call.id !== 'string' || !call.id || call.type !== 'function' || !call.function ||
        typeof call.function.name !== 'string' || typeof call.function.arguments !== 'string') {
      throw new Error(`tool_calls[${index}] 缺少有效的 id、function.name 或 JSON arguments`)
    }
    return call as ToolCall
  })
}

export function pairToolResults(calls: ToolCall[], results: Map<string, string>): ChatMessage[] {
  return calls.map(call => {
    const content = results.get(call.id)
    if (content === undefined) throw new Error(`缺少工具调用 ${call.id} 的结果`)
    return { role: 'tool', tool_call_id: call.id, content }
  })
}

export interface LoopResult { answer: string; turns: number; messages: ChatMessage[] }
export async function runToolLoop(
  messages: ChatMessage[],
  request: (history: ChatMessage[]) => Promise<unknown>,
  execute: (call: ToolCall) => Promise<string>,
  maxTurns = 6,
): Promise<LoopResult> {
  const history = structuredClone(messages)
  for (let turn = 1; turn <= maxTurns; turn++) {
    const response = parseChatResponse(await request(history))
    const choice = response.choices[0]!
    if (choice.finish_reason === 'length') throw new Error('模型响应被截断，finish_reason=length')
    if (choice.finish_reason === 'content_filter') throw new Error('模型响应被内容过滤')
    const calls = toolCalls(choice.message.tool_calls)
    if (calls.length) {
      if (choice.finish_reason !== 'tool_calls') throw new Error('工具调用缺少匹配的停止原因')
      if (new Set(calls.map(call => call.id)).size !== calls.length) throw new Error('单轮工具调用 ID 重复')
      history.push(choice.message)
      const results = new Map<string, string>()
      for (const call of calls) results.set(call.id, await execute(call))
      history.push(...pairToolResults(calls, results))
      continue
    }
    if (typeof choice.message.content !== 'string') throw new Error('模型既未返回文本，也未返回工具调用')
    if (choice.finish_reason !== 'stop') throw new Error(`无法正常结束，finish_reason=${choice.finish_reason}`)
    return { answer: choice.message.content, turns: turn, messages: history }
  }
  throw new Error(`达到最大循环次数 ${maxTurns}`)
}
