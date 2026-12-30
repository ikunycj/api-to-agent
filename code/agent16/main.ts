import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDirectRun, showDemo } from '../shared/demo.js'

// 每个技能目录用一行 description.txt 介绍用途，选中后才读取 SKILL.md。
export async function discoverSkills(directory: string) {
  const skills = new Map<string, { description: string; load: () => Promise<string> }>()
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const folder = join(directory, entry.name)
    const description = await readFile(join(folder, 'description.txt'), 'utf8')
    skills.set(entry.name, { description, load: () => readFile(join(folder, 'SKILL.md'), 'utf8') })
  }
  return skills
}

export async function buildRequest(directory: string, name: string, task: string) {
  const skills = await discoverSkills(directory)
  const skill = skills.get(name)
  if (!skill) throw new Error('未知技能：' + name)
  return {
    available: Array.from(skills, ([name, skill]) => ({ name, description: skill.description })),
    messages: [
      { role: 'system', content: await skill.load() },
      { role: 'user', content: task },
    ],
  }
}

if (isDirectRun(import.meta.url)) {
  const directory = await mkdtemp(join(tmpdir(), 'agent-skills-'))
  try {
    for (const [name, description, body] of [
      ['verify', '查证简介', '逐句列出 README 原文依据，删除没有依据的功能描述。'],
      ['format', '整理格式', '为简介添加 Markdown 标题。'],
    ]) {
      await mkdir(join(directory, name))
      await writeFile(join(directory, name, 'description.txt'), description)
      await writeFile(join(directory, name, 'SKILL.md'), body)
    }
    showDemo('agent16', await buildRequest(directory, 'verify', '核对 docs/describe.md'))
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
