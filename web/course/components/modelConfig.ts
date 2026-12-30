export const providers = [
  { name: '自定义 · Chat Completions', base: '' },
  { name: 'OpenAI', base: 'https://api.openai.com/v1' },
  { name: 'DeepSeek', base: 'https://api.deepseek.com' },
  { name: '阿里云百炼 · 北京', base: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  { name: 'Ollama · 本机', base: 'http://127.0.0.1:11434/v1' },
]

export const parameters = [
  { key: 'temperature', label: '温度', min: 0, max: 2, step: 'any', hint: '0 至 2，控制生成的随机性。' },
  { key: 'top_p', label: '核采样', min: 0, max: 1, step: 'any', hint: '大于 0 且不超过 1，按累计概率筛选候选词。' },
  { key: 'maxTokens', label: '输出上限', min: 1, max: Number.MAX_SAFE_INTEGER, step: 1, hint: '填写正整数，单位为 Token。' },
  { key: 'timeout', label: '请求超时', min: 1, max: 600, step: 1, hint: '1 至 600 秒，默认等待 60 秒。' },
] as const

type Parameter = typeof parameters[number]
export type Options = Partial<Record<Parameter['key'], number>>
export type ModelConfig = { base: string; model: string; apiKey: string; stream: boolean; options: Options }
export const storageKey = 'from-api-to-agent.model.v1'

export function tokenField(base: string) {
  return base === 'https://api.openai.com/v1' ? 'max_completion_tokens' : 'max_tokens'
}

export function chatBody(config: ModelConfig, prompt: string) {
  const { temperature, top_p, maxTokens } = config.options
  return {
    model: config.model,
    messages: [{ role: 'user', content: prompt }],
    stream: config.stream,
    ...(temperature !== undefined && { temperature }),
    ...(top_p !== undefined && { top_p }),
    ...(maxTokens !== undefined && { [tokenField(config.base)]: maxTokens }),
  }
}

export function validParameter(field: Parameter, value: unknown): value is number {
  return typeof value === 'number' && (field.key === 'top_p' ? value > 0 : value >= field.min) && value <= field.max &&
    (field.step === 'any' || Number.isInteger(value))
}

export function parseBase(value: string) {
  const base = value.trim()
  if (!URL.canParse(base) || !/^https?:\/\//i.test(base) || /[\s?#\\]/.test(base)) return
  const url = new URL(base)
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (url.username || url.password || (!local && url.protocol !== 'https:')) return
  if (/\/(chat\/completions|responses|messages)\/*$/i.test(url.pathname)) return
  return { base: url.href.replace(/\/+$/, ''), local }
}

export function isConfigured(config?: ModelConfig) {
  return !!config && (!!config.apiKey || !!parseBase(config.base)?.local)
}

export function readConfig(value: unknown): ModelConfig | undefined {
  if (!value || typeof value !== 'object' ||
      !('base' in value) || typeof value.base !== 'string' ||
      !('model' in value) || typeof value.model !== 'string' ||
      !('apiKey' in value) || typeof value.apiKey !== 'string') return
  const address = parseBase(value.base)
  const model = value.model.trim()
  const apiKey = value.apiKey.trim()
  const stream = 'stream' in value ? value.stream : true
  if (typeof stream !== 'boolean') return
  const options: Options = {}
  if ('options' in value) {
    if (!value.options || typeof value.options !== 'object') return
    for (const field of parameters) {
      if (!Object.hasOwn(value.options, field.key)) continue
      const option: unknown = Reflect.get(value.options, field.key)
      if (!validParameter(field, option)) return
      options[field.key] = option
    }
  }
  if (address && model && !/[^!-~]/.test(apiKey)) return { base: address.base, model, apiKey, stream, options }
}
