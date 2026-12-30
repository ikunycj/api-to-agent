import { isDirectRun, showDemo } from '../shared/demo.js'

type Message =
  | { type: 'assign'; from: 'lead'; to: string; id: string }
  | { type: 'accept'; from: string; id: string }
  | { type: 'report'; from: string; id: string; result: string }

type State = { owner: string; status: 'assigned' | 'running' | 'done'; result?: string }

// 这里的消息由本地 TypeScript 队友构造。协议约束的是任务状态迁移与汇报人。
export class TeamProtocol {
  private readonly board = new Map<string, State>()

  send(message: Message) {
    const task = this.board.get(message.id)
    if (message.type === 'assign') {
      if (task) throw new Error('禁止重复分派')
      this.board.set(message.id, { owner: message.to, status: 'assigned' })
    } else {
      if (task?.owner !== message.from) throw new Error('不是当前任务的负责人')
      if (message.type === 'accept') {
        if (task.status !== 'assigned') throw new Error('任务已被接受')
        task.status = 'running'
      } else {
        if (task.status !== 'running') throw new Error('只能汇报执行中的任务')
        if (!message.result.trim()) throw new Error('缺少汇报内容')
        task.status = 'done'
        task.result = message.result
      }
    }
    return { message, state: structuredClone(this.board.get(message.id)) }
  }
}

if (isDirectRun(import.meta.url)) {
  const protocol = new TeamProtocol()
  const id = '核对 README 原文'
  const events = [
    protocol.send({ type: 'assign', from: 'lead', to: 'reader', id }),
    protocol.send({ type: 'accept', from: 'reader', id }),
    protocol.send({ type: 'report', from: 'reader', id, result: '原文依据：从模型 API 逐步构建 Agent。' }),
  ]
  showDemo('agent25', { simulatedModel: true, events })
}
