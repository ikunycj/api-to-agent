import { isDirectRun, showDemo } from '../shared/demo.js'

type Event =
  | { type: 'PreToolUse'; id: string; path: string }
  | { type: 'PostToolUse'; id: string; content: string }
  | { type: 'Stop'; reason: 'stop' | 'failed' }

export class Hooks {
  private readonly listeners = new Set<(event: Event) => void>()

  subscribe(listener: (event: Event) => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  emit(event: Event) {
    for (const listener of this.listeners) listener(event)
  }
}

// 用两轮模拟模型演示成功路径。钩子抛错时停止循环，不执行后续操作。
export function runReader(path: string, hooks: Hooks, read: (path: string) => string) {
  let reason: 'stop' | 'failed' = 'failed'
  const results: { role: 'tool'; tool_call_id: string; content: string }[] = []
  try {
    for (let turn = 1; turn <= 2; turn++) {
      const result = results.at(-1)
      if (result) {
        reason = 'stop'
        return { results, answer: '项目简介：' + result.content }
      }
      const call = { id: 'read_1', path }
      hooks.emit({ type: 'PreToolUse', ...call })
      if (call.path !== 'README.md') throw new Error('本次只允许读取 README.md')
      const content = read(call.path)
      hooks.emit({ type: 'PostToolUse', id: call.id, content })
      results.push({ role: 'tool', tool_call_id: call.id, content })
    }
    throw new Error('达到最大循环次数')
  } finally {
    // 拒绝、工具异常和校验失败也要留下终止记录。
    hooks.emit({ type: 'Stop', reason })
  }
}

if (isDirectRun(import.meta.url)) {
  const hooks = new Hooks()
  const audit: Event[] = []
  hooks.subscribe(event => audit.push(event))
  hooks.subscribe(event => {
    if (event.type === 'PostToolUse' && !event.content.trim()) throw new Error('README 为空')
  })
  const result = runReader('README.md', hooks, () => '从一次模型 API 调用开始，逐步构建一个 Agent。')
  showDemo('agent13', { simulatedModel: true, audit, result })
}
