import { isDirectRun, showDemo } from '../shared/demo.js'

const messages = [
  { role: 'system', content: '只根据 README 原文回答，缺少依据时指出。' },
  { role: 'user', content: '写一句项目简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。' },
]

// 本例选择支持 max_completion_tokens 的 Chat 模型。上限按 token 计算。
export function withOutputLimit(maxTokens: number) {
  if (!Number.isInteger(maxTokens) || maxTokens < 1) throw new Error('输出上限必须是正整数')
  return { model: 'example-model', messages, max_completion_tokens: maxTokens }
}

export function completionStatus(httpStatus: number, reason: string | null) {
  if (httpStatus < 200 || httpStatus >= 300) return 'http-error'
  if (reason === 'stop') return 'complete'
  if (reason === 'length') return 'truncated'
  if (reason === 'tool_calls') return 'tool-requested'
  if (reason === 'content_filter') return 'filtered'
  return 'unknown'
}

if (isDirectRun(import.meta.url)) {
  const trials = [
    { limit: 64, http: 200, finish_reason: 'stop', content: '从模型 API 开始构建 Agent。' },
    { limit: 2, http: 200, finish_reason: 'length', content: '从模型' },
    { limit: 64, http: 429, finish_reason: null, content: null },
  ]
  showDemo('agent06', trials.map(({ limit, http, finish_reason, content }) => ({
    request: withOutputLimit(limit),
    模拟响应: { http, body: http === 200
      ? { choices: [{ message: { role: 'assistant', content }, finish_reason }] }
      : { error: { message: '请求过于频繁' } } },
    status: completionStatus(http, finish_reason),
  })))
}
