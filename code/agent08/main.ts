import { isDirectRun, showDemo } from '../shared/demo.js'

export function parseDescriptionJson(content: string, excerpt: string) {
  let item: unknown
  try { item = JSON.parse(content) } catch { throw new Error('模型内容不是有效 JSON') }
  if (!item || typeof item !== 'object' || !('description' in item) ||
      typeof item.description !== 'string' || !item.description.trim()) {
    throw new Error('description 必须是非空字符串')
  }
  if (!('evidence' in item) || !Array.isArray(item.evidence) || !item.evidence.length) {
    throw new Error('evidence 必须是非空数组')
  }
  // 逐字匹配只能证明引文存在。引文能否支撑简介，仍需读者判断。
  const evidence = item.evidence.map(line => {
    if (typeof line !== 'string' || !line.trim() || !excerpt.includes(line)) {
      throw new Error('evidence 中的每条引文都应出自原文')
    }
    return line
  })
  return { description: item.description, evidence }
}

export async function requestDescription(excerpt: string, options: {
  endpoint: string; model: string; apiKey: string
}, send: typeof fetch = fetch) {
  const messages = [
    { role: 'system', content: '只返回 JSON 对象。description 是一句简介，evidence 是逐字摘录的非空字符串数组。' },
    { role: 'user', content: 'README 原文：' + excerpt },
  ]
  const response = await send(options.endpoint, {
    method: 'POST', redirect: 'error',
    headers: { Authorization: 'Bearer ' + options.apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: options.model, messages }),
  })
  if (!response.ok) throw new Error(`请求失败，HTTP ${response.status}`)
  // 第一次解析 HTTP 响应，第二次解析 message.content 里的 JSON 字符串。
  const body = await response.json()
  const choice = Array.isArray(body?.choices) && body.choices[0]
  if (!choice) throw new Error('响应缺少 choices[0]')
  if (choice.finish_reason !== 'stop') throw new Error(`回答未正常结束，finish_reason=${choice.finish_reason}`)
  if (choice.message?.role !== 'assistant' || typeof choice.message.content !== 'string') {
    throw new Error('响应缺少 assistant 文本')
  }
  return parseDescriptionJson(choice.message.content, excerpt)
}

if (isDirectRun(import.meta.url)) {
  const excerpt = '从一次模型 API 调用开始，逐步构建一个 Agent。'
  const options = { endpoint: 'https://example.invalid/v1/chat/completions', model: 'example-model', apiKey: 'offline' }
  const result = await requestDescription(excerpt, options, async (_, init) => {
    const content = JSON.stringify({ description: '课程从模型 API 开始教你构建 Agent。', evidence: [excerpt] })
    const body = { choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }] }
    showDemo('agent08', { 模拟请求: JSON.parse(String(init?.body)), 模拟响应: body })
    return Response.json(body)
  })
  showDemo('agent08', result)
}
