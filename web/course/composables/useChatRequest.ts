import { onUnmounted, ref } from 'vue'
import { createParser } from 'eventsource-parser'
import { chatBody, type ModelConfig } from '../components/modelConfig'

type ChatResult = { status: number; raw: string; answer?: string; elapsed: number }

async function readStream(body: NonNullable<Response['body']>, output: ChatResult, redact: (text: string) => string) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let raw = ''
  let answer = ''
  let reason: string | undefined
  let ended = false
  let streamError = ''
  // 网络分块可能截断汉字或跨越多个事件，按完整的 SSE 事件提取增量。
  const parser = createParser({
    onEvent({ data, event }) {
      if (ended || streamError) return
      if (data.trim() === '[DONE]') {
        ended = true
        return
      }
      const chunk = JSON.parse(data)
      if (event === 'error' || chunk?.error) {
        streamError = '模型服务返回了错误事件，请查看响应原文。'
        return
      }
      const choice = chunk?.choices?.[0]
      if (typeof choice?.delta?.content === 'string') answer += choice.delta.content
      if (choice?.finish_reason) reason = choice.finish_reason
    },
  })
  try {
    while (!ended && !streamError) {
      const { value, done } = await reader.read()
      if (done) return '流式响应中断，未收到 [DONE]。'
      raw += value
      parser.feed(value)
      output.answer = redact(answer)
    }
  } finally {
    output.raw = redact(raw)
    await reader.cancel()
  }
  if (streamError) return streamError
  if (reason === 'length') return 'finish_reason 为 length，回答已截断。'
  if (reason !== 'stop') return '未收到正常结束标记 stop，请核对响应中的 finish_reason。'
  if (!answer.trim()) return '未收到正文，请核对流式响应中的 choices[0].delta.content。'
  return ''
}

export function useChatRequest() {
  const loading = ref(false)
  const error = ref('')
  const response = ref<ChatResult>()
  let controller: AbortController | undefined

  function reset() {
    controller?.abort()
    controller = undefined
    loading.value = false
    error.value = ''
    response.value = undefined
  }
  onUnmounted(reset)

  async function send(config: ModelConfig, prompt: string) {
    if (loading.value) return
    reset()
    const current = new AbortController()
    controller = current
    loading.value = true
    const seconds = config.options.timeout ?? 60
    const timeout = window.setTimeout(() => current.abort('timeout'), seconds * 1000)
    const start = performance.now()
    try {
      const headers = new Headers({ 'Content-Type': 'application/json' })
      if (config.apiKey) headers.set('Authorization', 'Bearer ' + config.apiKey)
      const result = await fetch(config.base + '/chat/completions', {
        method: 'POST', headers, credentials: 'omit', redirect: 'error',
        referrerPolicy: 'no-referrer', cache: 'no-store', signal: current.signal,
        body: JSON.stringify(chatBody(config, prompt)),
      })
      current.signal.throwIfAborted()
      // 部分服务会在错误正文里回显鉴权信息。
      const redact = (text: string) => config.apiKey ? text.replaceAll(config.apiKey, '[已隐藏]') : text
      if (result.ok && result.body && result.headers.get('content-type')?.includes('text/event-stream')) {
        response.value = { status: result.status, raw: '', elapsed: 0 }
        const streamError = await readStream(result.body, response.value, redact)
        current.signal.throwIfAborted()
        error.value = streamError
        return
      }
      const raw = await result.text()
      current.signal.throwIfAborted()
      response.value = { status: result.status, raw: redact(raw), elapsed: 0 }
      if (!result.ok) {
        const advice: Record<number, string> = {
          400: '核对模型名和高级参数，部分模型只支持默认采样设置。',
          401: '检查 API Key 是否有效。', 403: '检查密钥是否有权使用这个模型。',
          404: '核对服务基址、接口路径和模型名。', 429: '检查可用额度或稍后再试。',
        }
        error.value = 'HTTP ' + result.status + '，' + (advice[result.status] ?? '请查看响应原文并核对服务和模型名。')
        return
      }
      const body = JSON.parse(raw)
      const choice = Array.isArray(body?.choices) && body.choices[0]
      if (choice?.message?.role !== 'assistant' || typeof choice.message.content !== 'string' || !choice.message.content.trim()) {
        error.value = choice?.finish_reason === 'length' ? '已达到输出上限，未收到正文。请提高输出上限。' : '未找到有效的助手正文，请核对 Chat Completions 非流式响应格式。'
        return
      }
      response.value.answer = redact(choice.message.content)
      if (choice.finish_reason === 'length') error.value = 'finish_reason 为 length，回答已截断。'
      else if (choice.finish_reason !== 'stop') error.value = '未收到正常结束标记 stop，请核对响应中的 finish_reason。'
    } catch (cause) {
      if (current !== controller) return
      if (current.signal.reason === 'timeout') error.value = '等待响应超过 ' + seconds + ' 秒，请检查模型服务或调整超时。'
      else if (cause instanceof SyntaxError) error.value = '收到的响应体不是有效的 JSON，请检查响应原文。'
      else error.value = '无法读取响应。请检查服务地址、网络权限和跨域设置（CORS）。若服务不允许网页直连，可改用课后验收中的 curl 示例。'
    } finally {
      window.clearTimeout(timeout)
      if (current === controller) {
        if (response.value) response.value.elapsed = Math.round(performance.now() - start)
        loading.value = false
      }
    }
  }

  return { loading, error, response, send, reset }
}
