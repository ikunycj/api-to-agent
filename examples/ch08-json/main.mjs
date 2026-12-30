import { createChatClient } from './client.mjs'

const evidence = '这是一个中文、动手实践的 Agent 学习项目。'
const prompt = 'README.md 原文：' + evidence +
  '只输出 JSON 对象，description 用一句话介绍项目，evidence 引用支持简介的原文，evidence 用非空字符串数组。'

function parseDescription(content) {
  let result
  try {
    result = JSON.parse(content)
  } catch {
    throw new Error('choices[0].message.content 不是合法 JSON。')
  }
  if (typeof result?.description !== 'string' || !result.description.trim()) throw new Error('字段 description 必须是非空字符串。')
  if (!Array.isArray(result.evidence) || !result.evidence.length || result.evidence.some(line => typeof line !== 'string' || !line.trim())) {
    throw new Error('字段 evidence 必须是非空字符串数组。')
  }
  return { description: result.description, evidence: result.evidence }
}

const description = '这个中文项目带你通过动手实践学习 Agent。'
const samples = {
  valid: JSON.stringify({ description, evidence: [evidence] }),
  plain: description,
  missing: JSON.stringify({ description }),
}

async function main(args) {
  const [mode, sample = 'valid'] = args
  if (args.length && (mode !== '--demo' || args.length > 2 || !Object.hasOwn(samples, sample))) {
    throw new Error('用法：node examples/ch08-json/main.mjs [--demo [valid|plain|missing]]')
  }
  const client = createChatClient(mode === '--demo' ? () => Response.json({
    choices: [{ message: { role: 'assistant', content: samples[sample] }, finish_reason: 'stop' }],
  }) : undefined)
  const choice = await client.complete({ messages: [{ role: 'user', content: prompt }] })
  if (choice.finish_reason !== 'stop') throw new Error('本次只需要项目简介和原文依据，模型返回了工具调用。')
  const result = parseDescription(choice.message.content)
  client.print('字段校验通过，以下内容仍需对照原文核实。', result)
}

main(process.argv.slice(2)).catch(error => {
  console.error('解析实验停止。' + error.message)
  process.exitCode = 1
})
