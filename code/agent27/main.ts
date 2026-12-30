import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDirectRun, showDemo } from '../shared/demo.js'

export async function isolateDrafts() {
  const root = await mkdtemp(join(tmpdir(), 'agent-worktrees-'))
  try {
    const repository = join(root, 'course')
    await mkdir(repository)
    // 只在新建的练习仓库运行 Git。隔离外层 GIT_DIR、索引、全局配置与钩子。
    const git = (...args: string[]) => execFileSync('git', [
      '-c', 'user.name=Demo', '-c', 'user.email=demo@example.invalid', '-c', 'core.hooksPath=/dev/null', ...args,
    ], {
      cwd: repository, encoding: 'utf8', stdio: 'pipe',
      env: { PATH: process.env.PATH, HOME: root, GIT_CONFIG_NOSYSTEM: '1' },
    })
    git('init', '-b', 'main')
    await writeFile(join(repository, 'README.md'), '# API to Agent\n从模型 API 逐步构建 Agent。\n每章附有实验。')
    git('add', 'README.md')
    git('commit', '-m', 'course fixture')

    const tasks = ['purpose', 'practice']
    for (const task of tasks) git('worktree', 'add', '--detach', join(root, task), 'HEAD')

    // 两个任务在不同目录修改同一个相对路径，等两次写入结束后再分别读回。
    const output = 'docs/describe.md'
    await Promise.all(tasks.map(async (task, index) => {
      const cwd = join(root, task)
      const readme = await readFile(join(cwd, 'README.md'), 'utf8')
      await mkdir(join(cwd, 'docs'))
      await writeFile(join(cwd, output), readme.split('\n')[index + 1])
    }))
    const drafts = await Promise.all(tasks.map(async task => ({
      task, output, content: await readFile(join(root, task, output), 'utf8'),
    })))
    return {
      worktrees: git('worktree', 'list', '--porcelain').split('\n').filter(line => line.startsWith('worktree ')).length,
      drafts, mainStatus: git('status', '--porcelain'),
    }
  } finally {
    // 主仓库、关联的 .git 元数据和两个任务目录都只存在于 root。
    await rm(root, { recursive: true, force: true })
  }
}

if (isDirectRun(import.meta.url)) showDemo('agent27', await isolateDrafts())
