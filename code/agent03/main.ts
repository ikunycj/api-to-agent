import { isDirectRun, showDemo } from '../shared/demo.js'

type ChatMessage = { role: 'user' | 'assistant'; content: string }

export class Conversation {
  readonly messages: ChatMessage[] = []
  add(message: ChatMessage): void { this.messages.push(message) }
  ask(content: string): void { this.add({ role: 'user', content }) }
  answer(content: string): void { this.add({ role: 'assistant', content }) }
  snapshot(): ChatMessage[] { return structuredClone(this.messages) }
}

if (isDirectRun(import.meta.url)) {
  const chat = new Conversation()
  chat.ask('根据 README 写一句项目简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。')
  // 先保存第一轮请求，再把模拟回复放进历史，避免后续追加消息改写旧报文。
  const first = { model: 'example-model', messages: chat.snapshot() }
  chat.answer('这门课带你从一次模型 API 调用开始构建 Agent。')
  chat.ask('学习起点是什么？')
  const second = { ...first, messages: chat.snapshot() }
  showDemo('agent03', {
    第一轮请求: first,
    模拟回复回填后的第二轮: second,
    删掉前一问一答后: { ...second, messages: second.messages.slice(-1) },
  })
}
