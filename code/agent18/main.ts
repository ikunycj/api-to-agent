import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDirectRun, showDemo } from '../shared/demo.js'

// 每个练习仓库单独存一份记忆。候选事实必须是当前 README 中的一整行。
export async function recall(path: string, readme: string, enabled: boolean) {
  if (!enabled) return []
  let saved: string
  try {
    saved = await readFile(path, 'utf8')
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return []
    throw error
  }
  const lines = new Set(readme.split('\n'))
  return saved.split('\n').filter(line => line.trim() && lines.has(line))
}

export async function remember(path: string, readme: string, candidates: string[]) {
  const previous = await recall(path, readme, true)
  const facts = readme.split('\n').filter(line => line.trim() && candidates.includes(line))
  const merged = [...new Set([...previous, ...facts])]
  await writeFile(path, merged.join('\n'), { mode: 0o600 })
  return merged
}

if (isDirectRun(import.meta.url)) {
  const root = await mkdtemp(join(tmpdir(), 'agent-memory-'))
  try {
    const path = join(root, 'facts.txt')
    const readme = '# API to Agent\n从模型 API 逐步构建 Agent。\n每章附带实验。'
    const candidates = ['从模型 API 逐步构建 Agent。', '已支持所有服务商。']
    const saved = await remember(path, readme, candidates)
    // 新会话只按开关取回可复核的摘录，不带入上次会话的提示词和草稿。
    const disabled = await recall(path, readme, false)
    const enabled = await recall(path, readme, true)
    showDemo('agent18', { readme, candidates, saved, disabled, enabled })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
