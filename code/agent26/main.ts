import { setTimeout as sleep } from 'node:timers/promises'
import { isDirectRun, showDemo } from '../shared/demo.js'

interface Task {
  id: string
  dependsOn: string[]
  owner?: string
  result?: string
}

export async function work(name: string, board: Task[], execute: (task: string, inputs: string[]) => Promise<string>) {
  const events: string[] = []
  let idle = 0
  while (board.some(item => item.result === undefined)) {
    const completed = new Map<string, string>()
    for (const item of board) {
      if (item.result !== undefined) completed.set(item.id, item.result)
    }
    const task = board.find(item => item.result === undefined && item.owner === undefined
      && item.dependsOn.every(id => completed.has(id)))
    if (!task) {
      if (++idle > 20) throw new Error('超过空闲轮询上限，仍有任务未完成')
      events.push('等待可执行任务')
      await sleep(5)
      continue
    }

    // 共享同一个事件循环，查找和认领之间没有 await，队友不会同时领取这项任务。
    task.owner = name
    idle = 0
    events.push('认领 ' + task.id)
    task.result = await execute(task.id, task.dependsOn.map(id => completed.get(id)!))
    events.push('汇报 ' + task.id + '：' + task.result)
  }
  return { name, events }
}

if (isDirectRun(import.meta.url)) {
  const board: Task[] = [
    { id: '读取定位', dependsOn: [] },
    { id: '读取实践方式', dependsOn: [] },
    { id: '生成简介', dependsOn: ['读取定位', '读取实践方式'] },
  ]
  const readme = ['从模型 API 逐步构建 Agent。', '每章附有实验。']
  const execute = async (id: string, inputs: string[]) => {
    if (id === '读取定位') return readme[0]
    if (id === '读取实践方式') return readme[1]
    return '项目简介：' + inputs.join('')
  }
  const reports = await Promise.all([work('A', board, execute), work('B', board, execute)])
  showDemo('agent26', { simulatedModel: true, board, reports })
}
