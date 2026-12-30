import { setTimeout as sleep } from 'node:timers/promises'
import { isDirectRun, showDemo } from '../shared/demo.js'

type Notice = { id: number; result: string } | { id: number; error: string }

export class BackgroundTasks {
  private sequence = 0
  private readonly notifications: Notice[] = []
  private readonly pending = new Set<Promise<void>>()

  start(work: () => Promise<string>) {
    const id = ++this.sequence
    // 立即交还任务编号。成功与失败通过同一个队列通知下一轮。
    const task = Promise.resolve().then(work).then(
      result => { this.notifications.push({ id, result }) },
      error => { this.notifications.push({ id, error: String(error) }) },
    ).finally(() => this.pending.delete(task))
    this.pending.add(task)
    return { id, status: 'running' }
  }

  drain() { return this.notifications.splice(0) }
  async join() { await Promise.all(this.pending) }
}

if (isDirectRun(import.meta.url)) {
  const background = new BackgroundTasks()
  const pending = background.start(async () => {
    await sleep(15)
    return 'README 摘录：从模型 API 逐步构建 Agent。'
  })
  const main = { outline: ['项目目标', '学习路径'], notifications: background.drain() }
  await background.join()
  showDemo('agent22', { pending, main, nextTurn: background.drain() })
}
