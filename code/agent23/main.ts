import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDirectRun, showDemo } from '../shared/demo.js'

interface Schedule { task: string; minute: number; hour: number; lastRun?: string }

// 演示每日固定 UTC 时刻的 cron 子集，例如 0 9 * * *。由外层时钟每分钟调用一次。
export async function schedule(path: string, task: string, cron: string) {
  const parts = /^([0-5]?\d) ([01]?\d|2[0-3]) \* \* \*$/.exec(cron)
  if (!parts) throw new Error('仅支持每日固定时分')
  const job: Schedule = { task, minute: Number(parts[1]), hour: Number(parts[2]) }
  await writeFile(path, JSON.stringify(job), { mode: 0o600 })
}

export async function tick(path: string, now: Date) {
  const job = JSON.parse(await readFile(path, 'utf8'))
  if (typeof job?.task !== 'string' || !Number.isInteger(job.hour) || !Number.isInteger(job.minute)
      || job.hour < 0 || job.hour > 23 || job.minute < 0 || job.minute > 59
      || (job.lastRun !== undefined && typeof job.lastRun !== 'string')) throw new Error('定时任务格式错误')
  const day = now.toISOString().slice(0, 10)
  if (now.getUTCHours() !== job.hour || now.getUTCMinutes() !== job.minute || job.lastRun === day) return null

  // 同一天同一分钟重复轮询时，不重复创建会话。
  job.lastRun = day
  await writeFile(path, JSON.stringify(job))
  return { session: 'cron-' + day, messages: [{ role: 'user', content: job.task }] }
}

if (isDirectRun(import.meta.url)) {
  const root = await mkdtemp(join(tmpdir(), 'agent-cron-'))
  try {
    const path = join(root, 'schedule.json')
    await schedule(path, '核对 README 与 docs/describe.md 的差异', '0 9 * * *')
    const ticks = []
    for (const time of ['08:59:00', '09:00:00', '09:00:30']) {
      ticks.push({ time, context: await tick(path, new Date('2026-01-01T' + time + 'Z')) })
    }
    showDemo('agent23', { simulatedClock: true, ticks })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
