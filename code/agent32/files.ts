import { lstat, mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'

export async function writeDescription(root: string, content: string): Promise<string> {
  if (!content.trim()) throw new Error('简介内容不能为空')
  const directory = resolve(root)
  const docsDirectory = resolve(directory, 'docs')
  const destination = resolve(directory, 'docs/describe.md')
  if (!destination.startsWith(directory + sep)) throw new Error('写入路径超出仓库目录')
  const docsStat = await lstat(docsDirectory).catch(error => (error as NodeJS.ErrnoException).code === 'ENOENT' ? undefined : Promise.reject(error))
  if (docsStat?.isSymbolicLink() || (docsStat && !docsStat.isDirectory())) throw new Error('docs 必须是仓库内的普通目录')
  await mkdir(dirname(destination), { recursive: true })
  const priorStat = await lstat(destination).catch(error => (error as NodeJS.ErrnoException).code === 'ENOENT' ? undefined : Promise.reject(error))
  if (priorStat?.isSymbolicLink() || (priorStat && !priorStat.isFile())) throw new Error('拒绝覆盖非普通的 docs/describe.md')
  const expected = content.endsWith('\n') ? content : content + '\n'
  await writeFile(destination, expected, { mode: 0o600 })
  return expected
}
