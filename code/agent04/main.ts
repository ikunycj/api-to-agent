import { isDirectRun, showDemo } from '../shared/demo.js'

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string }

export function addSystemPrompt(messages: ChatMessage[], prompt: string): ChatMessage[] {
  return [{ role: 'system', content: prompt }, ...messages]
}

if (isDirectRun(import.meta.url)) {
  const excerpt = '从一次模型 API 调用开始，逐步构建一个 Agent。'
  const messages: ChatMessage[] = [{ role: 'user', content: '课程从哪里开始？需要几周？原文：' + excerpt }]
  // 把任务约束单独放进 system，保持原文和问题不变。
  const prompt = '只根据 README 原文回答。引用原句，把缺少依据的部分标为未知。'
  const request = { model: 'example-model', messages }
  showDemo('agent04', {
    原请求: request,
    加入约束后: { ...request, messages: addSystemPrompt(messages, prompt) },
    模拟回复: '学习起点是模型 API 调用。依据：“' + excerpt + '” 学习周数未知。',
  })
}
