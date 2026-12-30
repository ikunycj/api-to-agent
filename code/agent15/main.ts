import { isDirectRun, showDemo } from '../shared/demo.js'

type Message = { role: 'user' | 'assistant'; content: string }

// 只传子任务与获准读取的资料，不把主会话作为子 Agent 的起始历史。
export function delegate(task: string, readme: string, request: (messages: Message[]) => string) {
  const messages: Message[] = [
    { role: 'user', content: task },
    { role: 'user', content: readme },
  ]
  const summary = request(messages)
  messages.push({ role: 'assistant', content: summary })
  return summary
}

if (isDirectRun(import.meta.url)) {
  const main: Message[] = [{ role: 'user', content: '写项目简介，最后再确认写入路径。' }]
  const readme = '# API to Agent\n从模型 API 调用开始，逐步构建 Agent。\n## 开发与贡献'
  const summary = delegate('摘录项目定位', readme, messages => {
    showDemo('agent15', { simulatedModel: true, childRequest: messages })
    return messages[1].content.split('\n')[1]
  })
  main.push({ role: 'assistant', content: '子任务摘要：' + summary })
  showDemo('agent15', { main })
}
