import { isDirectRun, showDemo } from '../shared/demo.js'

type Event = { step: string; value: string }
export function evaluateDelivery(events: Event[]) {
  const required = ['clone', 'read', 'draft', 'write', 'readback']
  const failures: string[] = []
  const values = new Map<string, string>()
  let cursor = 0
  for (const step of required) {
    const index = events.findIndex((event, i) => i >= cursor && event.step === step)
    if (index === -1 || !events[index].value.trim()) failures.push('缺失或乱序 ' + step)
    else {
      values.set(step, events[index].value)
      cursor = index + 1
    }
  }
  if (values.has('write') && values.get('draft') !== values.get('write')) failures.push('写入与草稿不一致')
  if (values.has('readback') && values.get('readback') !== values.get('write')) failures.push('读回与写入不一致')
  return { passed: !failures.length, failures, 人工核对: { 原文: values.get('read'), 交付: values.get('readback') } }
}

export function trace(draft: string, readback?: string) {
  const events: Event[] = []
  const record = (step: string, value: string) => events.push({ step, value })
  record('clone', 'course')
  record('read', '课程从 HTTP 请求开始，带你逐步构建 Agent。')
  record('draft', draft)
  if (readback !== undefined) {
    record('write', draft)
    record('readback', readback)
  }
  return { events, evaluation: evaluateDelivery(events) }
}

if (isDirectRun(import.meta.url)) {
  const draft = '从 HTTP 入门，动手编写 Agent。'
  const wrong = '课程教授数据库运维。'
  showDemo('agent31', { 只有草稿: trace(draft), 文件不符: trace(draft, '旧稿'), 事实有误: trace(wrong, wrong), 完整交付: trace(draft, draft) })
}
