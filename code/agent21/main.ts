import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDirectRun, showDemo } from '../shared/demo.js'

export type TaskRecord = { id: string; dependsOn: string[] } & (
  | { status: 'pending' }
  | { status: 'running'; owner: string }
  | { status: 'completed'; owner: string; result: string }
)

// 一个调度器串行更新任务板。每次操作都从磁盘恢复，阻塞状态由依赖推导。
export class TaskBoard {
  constructor(private readonly path: string) {}

  async create(tasks: { id: string; dependsOn: string[] }[]) {
    const records = tasks.map(task => ({ ...task, status: 'pending' }))
    await writeFile(this.path, JSON.stringify(records), { mode: 0o600, flag: 'wx' })
  }

  async list(): Promise<TaskRecord[]> {
    const records: unknown = JSON.parse(await readFile(this.path, 'utf8'))
    if (!Array.isArray(records)) throw new Error('任务板应为数组')
    for (const task of records) {
      if (!task || typeof task.id !== 'string' || !Array.isArray(task.dependsOn)
          || !task.dependsOn.every((id: unknown) => typeof id === 'string')
          || !['pending', 'running', 'completed'].includes(task.status)
          || (task.status !== 'pending' && typeof task.owner !== 'string')
          || (task.status === 'completed' && typeof task.result !== 'string')) {
        throw new Error('无效任务记录')
      }
    }
    return records
  }

  async claim(id: string, owner: string) {
    const tasks = await this.list()
    const task = tasks.find(item => item.id === id)
    if (!task || task.status !== 'pending') throw new Error('任务不可认领：' + id)
    const blocked = task.dependsOn.filter(dep => !tasks.some(t => t.id === dep && t.status === 'completed'))
    if (blocked.length) throw new Error('等待完成：' + blocked.join('、'))
    tasks[tasks.indexOf(task)] = { ...task, status: 'running', owner }
    await writeFile(this.path, JSON.stringify(tasks))
  }

  async complete(id: string, owner: string, result: string) {
    const tasks = await this.list()
    const task = tasks.find(item => item.id === id)
    if (task?.status !== 'running' || task.owner !== owner) throw new Error('只能汇报自己认领的任务')
    tasks[tasks.indexOf(task)] = { ...task, status: 'completed', result }
    await writeFile(this.path, JSON.stringify(tasks))
  }
}

if (isDirectRun(import.meta.url)) {
  const root = await mkdtemp(join(tmpdir(), 'agent-tasks-'))
  try {
    const path = join(root, 'tasks.json')
    const board = new TaskBoard(path)
    await board.create([{ id: 'read', dependsOn: [] }, { id: 'draft', dependsOn: ['read'] }])
    await board.claim('read', 'reader')
    const restored = new TaskBoard(path)
    const before = await restored.list()
    await restored.complete('read', 'reader', '从模型 API 逐步构建 Agent。')
    await restored.claim('draft', 'writer')
    const source = (await restored.list())[0]
    if (source.status === 'completed') await restored.complete('draft', 'writer', '课程简介：' + source.result)
    showDemo('agent21', { simulatedModel: true, before, after: await restored.list() })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
