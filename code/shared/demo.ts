import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function isDirectRun(moduleUrl: string): boolean {
  return Boolean(process.argv[1]) && resolve(process.argv[1]!) === fileURLToPath(moduleUrl)
}

export function showDemo(chapter: string, value: unknown): void {
  console.log(`[${chapter}] 离线演示`)
  console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2))
}
