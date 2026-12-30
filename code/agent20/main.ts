import { setTimeout as sleep } from 'node:timers/promises'
import { isDirectRun, showDemo } from '../shared/demo.js'

interface Request { messages: string[]; max_tokens: number }
type Response =
  | { status: 429 | 529 }
  | { status: 400; code: string }
  | { status: 200; finish_reason: 'length' | 'stop'; content: string }

export async function recover(initial: Request, request: (body: Request) => Promise<Response>,
  wait: (ms: number) => Promise<void> = sleep) {
  let body = initial
  let delay = 10
  for (let attempt = 1; ; attempt++) {
    const response = await request(body)
    if (response.status === 200 && response.finish_reason === 'stop') {
      return { answer: response.content, attempt }
    }
    // 本例最多请求五次。只重发模型请求，不重复执行写入工具。
    const reason = response.status === 200 ? response.finish_reason : response.status
    if (attempt >= 5) throw new Error('恢复次数耗尽，最后一次失败：' + reason)
    if (response.status === 429 || response.status === 529) {
      await wait(delay)
      delay *= 2
    } else if (response.status === 400) {
      if (response.code !== 'context_length_exceeded' || body.messages.length <= 2) throw new Error(response.code)
      // 演示消息顺序固定为任务、旧日志、README 证据。
      body = { ...body, messages: [body.messages[0], ...body.messages.slice(-1)] }
    } else {
      if (body.max_tokens >= 512) throw new Error('输出仍被截断')
      body = { ...body, max_tokens: Math.min(512, body.max_tokens * 2) }
    }
  }
}

if (isDirectRun(import.meta.url)) {
  const initial = { messages: ['起草简介', '旧克隆日志', 'README：从模型 API 逐步构建 Agent。'], max_tokens: 64 }
  const responses: Response[] = [
    { status: 429 }, { status: 529 }, { status: 400, code: 'context_length_exceeded' },
    { status: 200, finish_reason: 'length', content: '本课程从' },
    { status: 200, finish_reason: 'stop', content: '本课程从模型 API 开始，逐步构建 Agent。' },
  ]
  const attempts: { body: Request; response: Response }[] = []
  const delays: number[] = []
  const result = await recover(initial, async body => {
    const response = responses[attempts.length]
    attempts.push({ body, response })
    return response
  }, async ms => {
    delays.push(ms)
    await sleep(ms)
  })
  showDemo('agent20', { simulatedModel: true, attempts, delays, result })
}
