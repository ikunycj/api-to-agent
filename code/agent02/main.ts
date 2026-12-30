import { isDirectRun, showDemo } from '../shared/demo.js'

// 三种请求发送同一段摘录。真实 curl 命令见 examples/ch02-http-request/request.sh。
export function buildRequests(model: string, question: string) {
  const messages = [{ role: 'user', content: question }]
  return {
    chat: { path: '/v1/chat/completions', body: { model, messages } },
    responses: { path: '/v1/responses', body: { model, input: question } },
    messages: { path: '/v1/messages', body: { model, messages, max_tokens: 256 } },
  }
}

if (isDirectRun(import.meta.url)) {
  const question = '根据 README 写一句项目简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。'
  const requests = buildRequests('example-model', question)
  const text = '这门课带你从一次模型 API 调用开始构建 Agent。'
  showDemo('agent02', {
    模拟请求: { method: 'POST', ...requests },
    模拟响应: {
      chat: { choices: [{ message: { role: 'assistant', content: text }, finish_reason: 'stop' }] },
      responses: { output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] },
      messages: { role: 'assistant', content: [{ type: 'text', text }], stop_reason: 'end_turn' },
    },
  })
}
