import { isDirectRun, showDemo } from '../shared/demo.js'

export interface SamplingOptions { temperature?: number; top_p?: number }
export function withSampling<T extends Record<string, unknown>>(body: T, sampling: SamplingOptions): T & SamplingOptions {
  return { ...body, ...sampling }
}

const messages = [
  { role: 'system', content: '只根据 README 原文回答，缺少依据时指出。' },
  { role: 'user', content: '写一句项目简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。' },
]

if (isDirectRun(import.meta.url)) {
  const body = { model: 'example-model', messages }
  // 每组只调一个参数。模拟文本用来练习比较，不能用来推断真实模型的稳定性。
  const concise = '学员从一次模型 API 调用开始构建 Agent。'
  const alternative = '从调用模型 API 到搭建 Agent，这门课一步步展开。'
  const trials = [
    { sampling: { temperature: 0.2 }, answers: [concise, concise] },
    { sampling: { temperature: 0.8 }, answers: [alternative, concise] },
    { sampling: { top_p: 0.5 }, answers: [alternative, concise] },
    { sampling: { top_p: 0.9 }, answers: [alternative, alternative] },
  ]
  showDemo('agent05', trials.map(({ sampling, answers }) => ({
    request: withSampling(body, sampling), 模拟回复: answers, 不同文本数: new Set(answers).size,
  })))
}
