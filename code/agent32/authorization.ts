import { resolve } from 'node:path'

export interface AuthorizedTask { repository: string; target: string; descriptionPath: string; approved: boolean }
export function authorizeTask(repository: string, target: string, approved: boolean): AuthorizedTask {
  if (!approved) throw new Error('任务未获授权')
  if (!repository.trim()) throw new Error('必须指定仓库地址')
  return { repository, target: resolve(target), descriptionPath: 'docs/describe.md', approved: true }
}
export function assertAuthorizedTool(task: AuthorizedTask, name: string, input: Record<string, unknown>): void {
  if (!task.approved) throw new Error('任务未获授权')
  if (name === 'clone_repo' && input.repository === task.repository && typeof input.target === 'string' && resolve(input.target) === task.target) return
  if (name === 'read_file' && typeof input.path === 'string' && ['README.md', 'docs/describe.md', resolve(task.target, 'README.md'), resolve(task.target, 'docs/describe.md')].includes(input.path)) return
  if (name === 'write_file' && typeof input.path === 'string' && [task.descriptionPath, resolve(task.target, task.descriptionPath)].includes(input.path)) return
  throw new Error(`操作超出本次授权范围：${name}`)
}
