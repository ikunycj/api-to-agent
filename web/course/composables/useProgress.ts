import { computed, onMounted, reactive, readonly } from 'vue'
import type { Lesson } from '../data/lessons'

type LessonState = { checks: boolean[]; ids?: string[] }
type ProgressState = Record<number, LessonState>

const storageKey = 'from-api-to-agent.progress.v2'
const state = reactive<ProgressState>({})
let loaded = false

function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}') as ProgressState
    Object.entries(saved).forEach(([key, { checks, ids }]) => { state[Number(key)] = { checks, ids } })
  } catch {
    // A corrupted local record should not prevent the course from opening.
  }
}

function save() {
  if (typeof window !== 'undefined') localStorage.setItem(storageKey, JSON.stringify(state))
}

export function useProgress(lessons: Lesson[]) {
  // Load browser progress after mount so SSR markup matches the first client render.
  onMounted(load)
  const ensure = (chapter: number) => (state[chapter] ||= { checks: [] })
  const isComplete = (lesson: Lesson) => {
    const current = state[Number(lesson.num)]
    return !!current && lesson.pass.every((_, index) => current.checks[index])
  }
  const completed = computed(() => lessons.filter(isComplete).length)
  const get = (chapter: number) => ensure(chapter)
  const setCheck = (chapter: number, index: number, value: boolean) => { ensure(chapter).checks[index] = value; save() }
  const setIds = (chapter: number, ids: string[]) => { ensure(chapter).ids = ids; save() }
  const reset = (chapter: number) => { state[chapter] = { checks: [] }; save() }
  return { state: readonly(state), isComplete, completed, get, setCheck, setIds, reset }
}
