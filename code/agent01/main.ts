import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDirectRun, showDemo } from '../shared/demo.js'

export const manualBaseline = {
  title: '能工智人',
  steps: [
    ['git clone https://github.com/ikunycj/api-to-agent.git course-manual', 'clone_repo 获取项目'],
    ['cd course-manual 然后执行 cat README.md', 'read_file 取得原文'],
    ['自己写一句话说明项目做什么、怎样学习，记下引用段落', '模型根据原文起草简介'],
    ['用编辑器保存到 docs/describe.md', 'write_file 只写指定文件'],
    ['cat docs/describe.md 并对照 README 核实每句话', '读回文件并人工核对依据'],
  ],
}

// 在自己克隆的仓库中运行。只检查交付物，保留手写第一稿供最后一章对照。
export async function inspectBaseline(root: string) {
  const readme = await readFile(join(root, 'README.md'), 'utf8')
  const sections = readme.match(/^## .+$/gm) ?? []
  const description = await readFile(join(root, 'docs/describe.md'), 'utf8').catch(error => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  const status = description === null ? '尚未创建简介' : description.trim() ? '已读回，请人工核对原文' : '简介为空'
  return { sections, status, description }
}

if (isDirectRun(import.meta.url)) {
  showDemo('agent01', { ...manualBaseline, 本机检查: await inspectBaseline(process.cwd()) })
}
