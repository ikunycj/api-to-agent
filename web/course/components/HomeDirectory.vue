<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, CircleCheck, FlaskConical } from '@lucide/vue'
import { labChapters, lessonGroups, optionalChapters, type Lesson } from '../data/lessons'

const props = defineProps<{
  stages: { start: number; title: string; current: boolean; items: (Lesson & { status: string })[] }[]
  current?: string
}>()
const filters = ['全部章节', '基础篇', '进阶篇', '互动实验'] as const
const filter = ref<typeof filters[number]>('全部章节')
const collapsed = ref(new Set<number>())
const groups = computed(() => props.stages.map(stage => {
  const items = stage.items.filter(lesson => {
    const num = Number(lesson.num)
    if (filter.value === '全部章节') return true
    if (filter.value === '互动实验') return labChapters.has(num)
    return lessonGroups.some(group => group.section === filter.value && num >= group.start && num <= group.end)
  })
  return { ...stage, items }
}).filter(group => group.items.length))
const allOpen = computed(() => groups.value.every(group => !collapsed.value.has(group.start)))

onMounted(() => {
  // 浏览器进度在挂载后读取，等父组件传入当前阶段再展开目录。
  nextTick(() => {
    collapsed.value = new Set(props.stages.filter(stage => !stage.current).map(stage => stage.start))
  })
})

function toggle(start: number) {
  if (collapsed.value.has(start)) collapsed.value.delete(start)
  else collapsed.value.add(start)
}

async function jumpToStep(start: number) {
  filter.value = '全部章节'
  collapsed.value.delete(start)
  await nextTick()
  const heading = document.getElementById('directory-group-' + start)
  heading?.focus({ preventScroll: true })
  heading?.scrollIntoView({ block: 'start' })
}

defineExpose({ jumpToStep })
</script>

<template>
  <section id="course-directory" aria-labelledby="directory-title" class="pt-8 pb-10 sm:py-11">
    <div class="flex items-center justify-between gap-3">
      <h2 id="directory-title" tabindex="-1" class="text-2xl font-bold sm:text-[26px]">课程目录</h2>
      <button type="button" class="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--c-brand)] hover:underline"
        @click="collapsed = allOpen ? new Set(groups.map(group => group.start)) : new Set()">
        {{ allOpen ? '收起全部' : '展开全部' }}
        <component :is="allOpen ? ChevronsDownUp : ChevronsUpDown" :size="16" aria-hidden="true" />
      </button>
    </div>
    <div class="mt-1 flex justify-between border-b border-[var(--course-line)] sm:justify-start sm:gap-10" role="group" aria-label="筛选章节">
      <button v-for="item in filters" :key="item" type="button" :aria-pressed="filter === item"
        class="min-h-12 border-b-2 border-transparent text-sm text-[var(--course-muted)] hover:text-[var(--c-brand)] aria-pressed:border-[var(--c-brand)] aria-pressed:font-semibold aria-pressed:text-[var(--c-brand)] sm:text-base"
        @click="filter = item; collapsed.clear()">{{ item }}</button>
      <span class="ml-auto hidden items-center text-sm text-[var(--course-muted)] sm:flex" aria-live="polite">
        <template v-if="filter !== '全部章节'">共 {{ groups.reduce((total, group) => total + group.items.length, 0) }} 章</template>
      </span>
    </div>
    <section v-for="group in groups" :key="group.start" class="border-b border-[var(--course-line)] last:border-0">
      <h3>
        <button :id="'directory-group-' + group.start" type="button" class="directory-toggle"
          :aria-expanded="!collapsed.has(group.start)" :aria-controls="'directory-items-' + group.start" @click="toggle(group.start)">
          <span class="w-[5.5rem] shrink-0 text-[13px] tabular-nums text-[var(--c-brand)] sm:w-24 sm:text-sm">
            第 {{ group.items[0].num }}<template v-if="group.items.length > 1">–{{ group.items[group.items.length - 1].num }}</template> 章
          </span>
          <span class="flex-1 text-[15px] font-semibold sm:text-[17px]">{{ group.title }}</span>
          <ChevronDown :size="18" class="shrink-0 text-[var(--course-muted)]" :class="{ 'rotate-180': !collapsed.has(group.start) }" aria-hidden="true" />
        </button>
      </h3>
      <ol v-show="!collapsed.has(group.start)" :id="'directory-items-' + group.start" class="grid gap-x-12 pb-5 md:grid-cols-2">
        <li v-for="lesson in group.items" :key="lesson.num">
          <a :href="'#' + lesson.num" :aria-current="lesson.num === current ? 'step' : undefined"
            :class="{ 'bg-[var(--course-paper)]': lesson.num === current }"
            class="group flex min-h-[4.25rem] items-center gap-3 rounded-lg px-2 py-2 hover:bg-[var(--course-paper)] sm:gap-4">
            <span class="font-mono text-sm text-[var(--c-brand)]">{{ lesson.num }}</span>
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-2 font-medium group-hover:text-[var(--c-brand)]">
                {{ lesson.title }}
                <FlaskConical v-if="labChapters.has(Number(lesson.num))" :size="14" class="shrink-0 text-[var(--c-brand)]" aria-label="互动实验" />
                <span v-else-if="optionalChapters.has(Number(lesson.num))" class="shrink-0 text-xs text-[var(--course-muted)]">选做</span>
              </span>
              <span class="mt-0.5 block text-sm text-[var(--course-muted)] [overflow-wrap:anywhere]">{{ lesson.topic.replaceAll('`', '') }}</span>
            </span>
            <span v-if="lesson.status" class="inline-flex shrink-0 items-center gap-1 text-xs text-emerald-700 dark:text-emerald-300">
              <CircleCheck :size="15" aria-hidden="true" />{{ lesson.status }}
            </span>
            <ChevronRight v-else :size="16" class="shrink-0 text-[var(--course-muted)] group-hover:text-[var(--c-brand)]" aria-hidden="true" />
          </a>
        </li>
      </ol>
    </section>
  </section>
</template>

<style scoped>
#course-directory { scroll-margin-top: var(--course-header); }
.directory-toggle {
  display: flex;
  align-items: center;
  gap: .75rem;
  width: 100%;
  min-height: 4rem;
  padding-block: .75rem;
  text-align: left;
  scroll-margin-top: calc(var(--course-header) + 1rem);
}
.directory-toggle:hover { color: var(--c-brand); }
</style>
