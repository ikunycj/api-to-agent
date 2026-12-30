import { isDirectRun, showDemo } from '../shared/demo.js'

type Status = 'pending' | 'in_progress' | 'completed'

export class TodoWrite {
  private readonly items: { task: string; status: Status }[]

  constructor(tasks: string[]) {
    this.items = tasks.map(task => ({ task, status: 'pending' }))
  }

  snapshot() { return structuredClone(this.items) }

  // 模型可能跳过读原文这一步。提醒它回到当前待办，保留原进度。
  async run(task: string, execute: () => Promise<string>) {
    const current = this.items.find(item => item.status !== 'completed')
    if (!current) return { reminder: '计划已完成' }
    if (current.task !== task) return { reminder: '请先完成' + current.task }
    if (current.status === 'in_progress') return { reminder: task + '正在执行' }

    current.status = 'in_progress'
    try {
      const result = await execute()
      current.status = 'completed'
      return { result }
    } finally {
      if (current.status === 'in_progress') current.status = 'pending'
    }
  }
}

if (isDirectRun(import.meta.url)) {
  const plan = new TodoWrite(['读取 README.md', '起草简介'])
  const before = plan.snapshot()
  const drift = await plan.run('起草简介', async () => '缺少依据的草稿')
  const reading = plan.run('读取 README.md', async () => '从模型 API 逐步构建 Agent。')
  const during = plan.snapshot()
  const source = await reading
  const draft = await plan.run('起草简介', async () => 'API to Agent 教你' + source.result)
  showDemo('agent14', { simulatedModel: true, before, drift, during, source, draft, after: plan.snapshot() })
}
