import { isDirectRun, showDemo } from '../shared/demo.js'

const messages = [
  { role: 'system', content: '只根据 README 原文回答，缺少依据时指出。' },
  { role: 'user', content: '写一句项目简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。' },
]

export const request = { model: 'example-model', messages, stream: true }

// Chat 的一个 SSE 事件占一个 data 行，以空行分隔。网络包可能在汉字或行中间断开。
export async function* readDeltas(response: Response): AsyncGenerator<string> {
  if (!response.ok || !response.body) throw new Error(`流式请求失败，HTTP ${response.status}`)
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let pending = ''
  let reason: string | null = null
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) throw new Error('流意外中断，缺少 [DONE]')
      pending += value
      const events = pending.split(/\r?\n\r?\n/)
      pending = events.pop()!
      for (const event of events) {
        const line = event.split(/\r?\n/).find(item => item.startsWith('data:'))
        if (!line) continue
        const data = line.slice(5).trim()
        if (data === '[DONE]') {
          // 流已结束也可能是截断，继续沿用第 06 章的停止原因。
          if (reason !== 'stop') throw new Error(`回答未正常结束，finish_reason=${reason}`)
          return
        }
        const choice = JSON.parse(data).choices?.[0]
        if (choice?.finish_reason) reason = choice.finish_reason
        if (typeof choice?.delta?.content === 'string') yield choice.delta.content
      }
    }
  } finally {
    await reader.cancel()
    reader.releaseLock()
  }
}

if (isDirectRun(import.meta.url)) {
  const stream = [
    'data: {"choices":[{"delta":{"role":"assistant"}}]}',
    'data: {"choices":[{"delta":{"content":"从模型 API 开始，"}}]}',
    'data: {"choices":[{"delta":{"content":"一步步构建 Agent。"}}]}',
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}',
    'data: [DONE]',
  ].join('\n\n') + '\n\n'
  const pieces: string[] = []
  for await (const part of readDeltas(new Response(stream))) pieces.push(part)
  showDemo('agent07', { request, 模拟事件流: stream, 增量: pieces, 完整回复: pieces.join('') })
}
