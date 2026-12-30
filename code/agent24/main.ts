import { isDirectRun, showDemo } from '../shared/demo.js'

type Task = { id: string; owner: string; status: 'pending' | 'running' | 'done'; result?: string }
type Report = { from: string; task: string; result: string }

export class Team {
  readonly board: Task[] = []
  private readonly listeners = new Set<(report: Report) => void>()

  subscribe(listener: (report: Report) => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  // 在同一进程内保留队友的消息历史，下一次分派继续使用这个实例。
  teammate(name: string, request: (history: string[]) => Promise<string>) {
    const history: string[] = []
    const run = async (id: string) => {
      const task = this.board.find(item => item.id === id && item.owner === name)
      if (task?.status !== 'pending') throw new Error('没有分派给自己的待办：' + id)
      task.status = 'running'
      history.push(id)
      const result = await request(history.slice())
      history.push(result)
      task.result = result
      task.status = 'done'
      for (const listener of this.listeners) listener({ from: name, task: id, result })
    }
    return { run, history }
  }
}

if (isDirectRun(import.meta.url)) {
  const team = new Team()
  const reports: Report[] = []
  team.subscribe(report => reports.push(report))
  const readme = ['从模型 API 逐步构建 Agent。', '每章都提供实验。']
  const reader = team.teammate('reader', async history => {
    if (history.at(-1) === '核对摘录') return readme.includes(history[1]) ? '原文一致' : '需要复核'
    return readme[0]
  })
  const writer = team.teammate('writer', async () => '实践方式：' + readme[1])
  team.board.push(
    { id: '摘录项目定位', owner: 'reader', status: 'pending' },
    { id: '介绍实践方式', owner: 'writer', status: 'pending' },
    { id: '核对摘录', owner: 'reader', status: 'pending' },
  )
  await Promise.all([reader.run('摘录项目定位'), writer.run('介绍实践方式')])
  await reader.run('核对摘录')
  showDemo('agent24', { simulatedModel: true, board: team.board, reports, reader: reader.history })
}
