import { isDirectRun, showDemo } from '../shared/demo.js'

type Message =
  | { role: 'user' | 'assistant'; content: string }
  | { role: 'assistant'; tool_calls: { id: string; name: string }[] }
  | { role: 'tool'; tool_call_id: string; content: string }

// 用序列化后的字符数粗估 Token，便于离线比较。真实计数取决于服务使用的分词器。
export function estimateTokens(messages: Message[]) {
  return Array.from(JSON.stringify(messages)).length
}

export function compactHistory(history: Message[], budget: number, evidence: string) {
  if (estimateTokens(history) <= budget) return structuredClone(history)
  // 本例只处理一条任务和若干已完成的工具轮次。整轮保留最近的 README 调用及全部结果。
  let recentStart = history.length - 1
  while (recentStart > 0 && !('tool_calls' in history[recentStart])) recentStart--
  if (recentStart < 1) throw new Error('缺少最近的工具调用')
  const progress = history.slice(1, recentStart)
    .filter(message => message.role === 'tool')
    .map(message => message.content.split('\n')[0])
  const recent = structuredClone(history.slice(recentStart))
  const call = recent[0]
  const id = 'tool_calls' in call && call.tool_calls.find(tool => tool.name === 'read_file')?.id
  const readme = recent.find(message => message.role === 'tool' && message.tool_call_id === id)
  if (readme?.role !== 'tool' || !evidence.trim() || !readme.content.includes(evidence)) throw new Error('找不到原文依据')
  readme.content = 'README 摘录：' + evidence
  const result: Message[] = [history[0], { role: 'assistant', content: '进度：' + progress.join('，') }, ...recent]
  if (estimateTokens(result) > budget) throw new Error('任务和必要证据已超出预算')
  return result
}

if (isDirectRun(import.meta.url)) {
  const evidence = '从一次模型 API 调用开始，逐步构建一个 Agent。'
  const history: Message[] = [
    { role: 'user', content: '克隆后阅读 README，起草项目简介。' },
    { role: 'assistant', tool_calls: [{ id: 'clone', name: 'clone_repo' }] },
    { role: 'tool', tool_call_id: 'clone', content: '已克隆到 course\n克隆日志略' },
    { role: 'assistant', tool_calls: [{ id: 'read', name: 'read_file' }] },
    { role: 'tool', tool_call_id: 'read', content: evidence + '\n开发与贡献'.repeat(40) },
  ]
  const budget = 350
  const messages = compactHistory(history, budget, evidence)
  showDemo('agent17', { budget, before: estimateTokens(history), after: estimateTokens(messages), messages })
}
