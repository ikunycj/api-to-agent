import rawLessons from './lessons.json'

export type Lesson = {
  num: string
  title: string
  topic: string
  concepts: string
  summary: string
  lab: string
  short: string
  why: string
  task: string
  pass: string[]
}

export const lessons: Lesson[] = rawLessons

export const lessonGroups = [
  { start: 1, end: 8, title: 'API 基础', section: '基础篇', color: '#3b82f6' },
  { start: 9, end: 18, title: '协议桥接与 Agent Core', section: '基础篇', color: '#8b5cf6' },
  { start: 19, end: 28, title: '运行时控制与任务系统', section: '进阶篇', color: '#ef4444' },
  { start: 29, end: 32, title: 'Agent 交付与综合验收', section: '进阶篇', color: '#06b6d4' },
]

export const labChapters = new Set([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
export const optionalChapters = new Set<number>()

export const assignment = '克隆本项目，阅读根目录的 README.md，把项目简介写入 docs/describe.md，读回文件并对照原文核实。'
