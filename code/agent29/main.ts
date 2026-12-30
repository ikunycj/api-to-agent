import { readFile } from 'node:fs/promises'
import { isDirectRun, showDemo } from '../shared/demo.js'

export function retrievePassages(document: string, query: string, limit = 2) {
  const terms = [...new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean))]
  let heading = ''
  return document.split(/\r?\n\s*\r?\n/).map((block, index) => {
    const text = block.trim()
    if (text.startsWith('#')) heading = text.split('\n')[0]
    const score = terms.reduce((n, word) => n + Number(heading.includes(word)) + Number(text.toLowerCase().includes(word)), 0)
    return { id: 'p' + (index + 1), heading, text, score }
  }).filter(p => p.score && p.text !== p.heading)
    .sort((a, b) => b.score - a.score).slice(0, limit)
}

export function augment(document: string, query: string) {
  const passages = retrievePassages(document, query, 1)
  const evidence = passages.map(p => '[' + p.id + '] ' + p.text).join('\n')
  return { query, evidence, prompt: '仅依据下列段落回答，标注段落编号。缺少原文时说明依据不足。\n' + query + '\n' + evidence }
}

if (isDirectRun(import.meta.url)) {
  const doc = await readFile('README.md', 'utf8')
  const inputs = ['项目简介 中文 动手', '课程路线 工具 验收'].map(query => augment(doc, query))
  showDemo('agent29', { inputs, 抽取式草稿: inputs.map(({ evidence }) => {
    if (!evidence) return '依据不足'
    const [first, ...lines] = evidence.split('\n')
    const route = lines.find(line => line.includes('协议桥接'))
    return route ? first.split(' ')[0] + ' ' + route.split('|')[3].trim() : first
  }) })
}
