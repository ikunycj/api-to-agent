<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import { ElMessage } from 'element-plus'
import {
  ArrowLeft, ArrowRight, BookOpen, BookOpenText, ChevronRight, FileText, Moon, Sun,
  FlaskConical, List, PanelLeftClose, RotateCcw, Terminal, X, ListChecks,
} from '@lucide/vue'
import ApiPlayground from './ApiPlayground.vue'
import ApiIntroduction from './ApiIntroduction.vue'
import ModelSettings from './ModelSettings.vue'
import { readConfig, storageKey, type ModelConfig } from './modelConfig'
import CourseCompare from './CourseCompare.vue'
import CourseHome from './CourseHome.vue'
import CourseLayers from './CourseLayers.vue'
import CourseLinks from './CourseLinks.vue'
import CourseTimeline from './CourseTimeline.vue'
import GenerationLab from './GenerationLab.vue'
import JsonViewer from './JsonViewer.vue'
import LessonGuide from './LessonGuide.vue'
import LoopLab from './LoopLab.vue'
import PermissionLab from './PermissionLab.vue'
import ResponseLab from './ResponseLab.vue'
import { courseRoute, projectIntro } from './readmeExcerpt'
import { assignment, labChapters, lessonGroups, lessons, optionalChapters } from '../data/lessons'
import { useProgress } from '../composables/useProgress'

type Page = 'home' | 'timeline' | 'compare' | 'layers' | 'lesson'
const { isDark } = useData()
const themeLabel = computed(() => isDark.value ? '切换浅色模式' : '切换深色模式')
const { completed, isComplete, get, setCheck, setIds } = useProgress(lessons)
const page = ref<Page>('home')
const currentChapter = ref(11)
const activeTab = ref<'learn' | 'lab' | 'local'>('lab')
const desktop = ref(true)
const sidebarHidden = ref(false)
const mobileNav = ref(false)
const catalogOpen = computed(() => desktop.value ? page.value !== 'home' && !sidebarHidden.value : mobileNav.value)
const catalogToggle = ref<HTMLButtonElement>()
const catalogClose = ref<HTMLButtonElement>()
const config = ref<ModelConfig>()
const settings = ref<'menu' | 'experiment'>()
const catalog = ref<HTMLElement>()
const groupOverrides = ref(new Map<number, boolean>())
const partNumbers = ['一', '二', '三', '四']
const registered = ref(true)
const historyVisible = ref([true, true])
const toolIds = computed(() => get(11).ids ?? ['', ''])
const toolCheck = ref<boolean | null>(null)
const pageLinks = [
  { page: 'timeline', label: '学习路径' },
  { page: 'compare', label: '章节对比' },
] as const
const lesson = computed(() => lessons[currentChapter.value - 1])
const current = computed(() => get(currentChapter.value))
const group = computed(() => lessonGroups.find((item) => currentChapter.value >= item.start && currentChapter.value <= item.end)!)
const chapterState = computed(() => current.value)
const isLab = computed(() => labChapters.has(currentChapter.value))
const completedChecklist = computed(() => lesson.value.pass.filter((_, index) => chapterState.value.checks[index]).length)

const localExamples: Partial<Record<number, { command: string; note: string }>> = {
  1: {
    command: [
      'git clone https://github.com/ikunycj/api-to-agent.git course-manual',
      'cd course-manual',
      'cat README.md',
    ].join('\n'),
    note: '在终端选择一个尚无 course-manual 子目录的位置。读完 README.md 后，用编辑器在克隆的仓库里手写 docs/describe.md。',
  },
  2: {
    command: ['bash examples/ch02-http-request/request.sh --chat', 'bash examples/ch02-http-request/request.sh --responses', 'bash examples/ch02-http-request/request.sh --messages'].join('\n'),
    note: '以下为真实请求，任选一条，可能产生费用。使用 curl 8.3+。前两条需 OPENAI_BASE_URL（含 /v1）、OPENAI_MODEL 和 OPENAI_API_KEY。Messages 改用 ANTHROPIC_ 前缀的三项配置。',
  },
  8: {
    command: [
      'node examples/ch08-json/main.mjs --demo',
      'node examples/ch08-json/main.mjs --demo plain',
      'node examples/ch08-json/main.mjs --demo missing',
    ].join('\n'),
    note: '使用 Node.js 22+ 离线解析三组模拟回复。后两次会分别报正文格式错误和缺少原文依据。',
  },
  12: {
    command: 'node examples/ch12-agent-loop/main.mjs --demo',
    note: '使用 Node.js 22+。模拟模型不联网，输入 y 后会真实读取仓库里的 README.md。再运行一次，直接回车试试拒绝读取。',
  },
}
const localExample = computed(() => localExamples[currentChapter.value])
const excerpts = [
  { id: 'call_A', section: '首段', text: projectIntro + courseRoute },
  { id: 'call_B', section: '当前项目内容', text: '课程网站提供 32 章导航、章节讲解和课后验收清单，学习进度保存在当前浏览器。' },
]
const historyMessages = [
  { role: 'user', content: '课程介绍：从原始 HTTP 请求开始，逐步写出 Agent。' },
  { role: 'assistant', content: '这门课从 HTTP 请求讲到 Agent。' },
]
const assistantMessage = {
  role: 'assistant', content: null,
  tool_calls: excerpts.map(({ id, section }) => ({
    id, type: 'function', function: { name: 'read_file', arguments: JSON.stringify({ path: 'README.md', section }) },
  })),
}
const requestHistory = computed(() => ({ messages: [
  ...historyMessages.filter((_, index) => historyVisible.value[index]),
  { role: 'user', content: '这门课从哪里开始？' },
]}))
const registry = computed(() => new Map(registered.value ? [['read_file', (section: string) => excerpts.find(item => item.section === section)!]] : []))
const toolResults = computed(() => {
  const handler = registry.value.get('read_file')
  if (!handler) return []
  return assistantMessage.tool_calls.map(call => handler(JSON.parse(call.function.arguments).section)).reverse()
})
const request11 = computed(() => ({ messages: [
  { role: 'user', content: '请根据 README.md 的首段和「当前项目内容」写一段项目简介。' }, assistantMessage,
  ...toolResults.value.flatMap((excerpt, index) => toolIds.value[index]
    ? [{ role: 'tool', tool_call_id: toolIds.value[index], content: excerpt.text }]
    : []),
]}))
const command = computed(() => 'npm run agent:chapter -- ' + lesson.value.num + (currentChapter.value === 32 ? ' --demo' : ''))

function readHash() {
  settings.value = undefined
  mobileNav.value = false
  const value = Number(window.location.hash.slice(1))
  if (Number.isInteger(value) && value >= 1 && value <= 32) {
    page.value = 'lesson'
    selectChapter(value)
    return
  }
  const route = window.location.hash.slice(1)
  if (route === 'timeline' || route === 'compare' || route === 'layers') page.value = route
  else page.value = 'home'
}
function selectChapter(chapter: number) {
  currentChapter.value = chapter
  if (groupOverrides.value.get(group.value.start) === false) groupOverrides.value.delete(group.value.start)
  activeTab.value = chapter !== 2 && labChapters.has(chapter) ? 'lab' : 'learn'
  registered.value = true
  mobileNav.value = false
  toolCheck.value = null
}
function openChapter(chapter: number) {
  window.location.hash = String(chapter).padStart(2, '0')
  page.value = 'lesson'
  selectChapter(chapter)
}
function navigate(route: Exclude<Page, 'lesson'>) {
  window.location.hash = route === 'home' ? '' : route
  if (page.value === route) window.scrollTo(0, 0)
  page.value = route
  mobileNav.value = false
}
function toggleTheme() { isDark.value = !isDark.value }
function openSettings(source: 'menu' | 'experiment') {
  mobileNav.value = false
  settings.value = source
}
function startExperiment() {
  selectTab('lab')
  window.scrollTo(0, 0)
}
function applySettings(value: ModelConfig | undefined) {
  config.value = value
  if (value && settings.value === 'experiment') startExperiment()
  else ElMessage.success({ message: value ? '模型配置已保存' : '已清除模型配置', offset: 76, duration: 1600, grouping: true })
  settings.value = undefined
}
function isExpanded(start: number) {
  const activeStart = page.value === 'lesson' ? group.value.start : lessonGroups[0].start
  return groupOverrides.value.get(start) ?? start === activeStart
}
function toggleCatalog() {
  if (desktop.value) sidebarHidden.value = !sidebarHidden.value
  else mobileNav.value = !mobileNav.value
  if (!catalogOpen.value) catalogToggle.value?.focus({ preventScroll: true })
}
let desktopQuery: MediaQueryList
function syncLayout() {
  desktop.value = desktopQuery.matches
  mobileNav.value = false
}
function selectTab(tab: typeof activeTab.value) { activeTab.value = tab }
function updateCheck(index: number, value: boolean) { setCheck(currentChapter.value, index, value) }
function updateToolId(index: number, value: string) {
  const ids = [...toolIds.value]
  ids[index] = value
  toolCheck.value = null
  setIds(11, ids)
}
function checkToolResults() { toolCheck.value = toolResults.value.every((excerpt, index) => toolIds.value[index] === excerpt.id) }
function resetLab() {
  registered.value = true
  toolCheck.value = null
  setIds(11, ['', ''])
}
watch([page, currentChapter], () => window.scrollTo(0, 0), { flush: 'post' })
watch([catalogOpen, page, currentChapter], async () => {
  // 等 v-show 展开当前篇，章节行才能参与滚动定位。
  await nextTick()
  if (mobileNav.value) catalogClose.value?.focus({ preventScroll: true })
  if (catalogOpen.value && page.value === 'lesson') {
    catalog.value?.querySelector('a[aria-current="page"]')?.scrollIntoView({ block: 'nearest' })
  }
})

function previousChapter() { openChapter(currentChapter.value - 1) }
function nextChapter() { openChapter(currentChapter.value + 1) }
onMounted(() => {
  desktopQuery = window.matchMedia('(min-width: 48rem)')
  syncLayout()
  desktopQuery.addEventListener('change', syncLayout)
  readHash()
  window.addEventListener('hashchange', readHash)
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) {
      config.value = readConfig(JSON.parse(saved))
      if (!config.value) ElMessage.warning('模型配置无效，请重新填写。')
    }
  } catch {
    ElMessage.warning('无法读取模型配置，请检查浏览器的本地存储。')
  }
})
onUnmounted(() => {
  desktopQuery.removeEventListener('change', syncLayout)
  window.removeEventListener('hashchange', readHash)
})
</script>

<template>
  <div class="course-app" @keydown.esc="mobileNav && toggleCatalog()">
    <header class="sticky top-0 z-40 border-b border-[var(--catalog-line)] bg-[var(--course-bg)]">
      <div class="mx-auto flex h-[calc(var(--course-header)-1px)] items-center justify-between gap-2 px-3 sm:px-6 lg:px-7">
        <a href="#" class="min-w-0 rounded-md" @click.prevent="navigate('home')">
          <img :src="withBase('/xiaoba/logo.svg')" width="426" height="96" alt="API to Agent"
            class="w-36 max-w-full sm:w-40" />
        </a>
        <nav class="flex shrink-0 items-center text-sm text-[var(--course-muted)]" aria-label="主导航">
          <a v-if="desktop && page === 'home'" href="#course-directory" class="catalog-toggle">
            <List :size="17" aria-hidden="true" />课程目录
          </a>
          <button v-else ref="catalogToggle" type="button" class="catalog-toggle" :aria-expanded="catalogOpen"
            :aria-controls="catalogOpen ? 'course-catalog' : undefined"
            :title="catalogOpen ? '收起课程目录' : '打开课程目录'" @click="toggleCatalog">
            <List :size="17" aria-hidden="true" /><span>{{ desktop ? '课程目录' : '目录' }}</span>
          </button>
          <div class="hidden items-center md:flex lg:gap-2">
            <a v-for="item in pageLinks" :key="item.page" :href="'#' + item.page"
              :aria-current="page === item.page ? 'page' : undefined" class="course-nav-link"
              @click.prevent="navigate(item.page)">{{ item.label }}</a>
            <button type="button" aria-haspopup="dialog" class="course-nav-link" @click="openSettings('menu')">模型配置</button>
            <a v-if="page === 'home'" href="#agent-loop" class="course-nav-link">Agent Loop</a>
            <span class="mx-2 h-4 border-l border-[var(--course-line)]" aria-hidden="true" />
          </div>
          <CourseLinks />
          <button type="button" class="course-icon"
            :aria-label="themeLabel" :title="themeLabel" :aria-pressed="isDark" @click="toggleTheme">
            <Sun v-if="isDark" :size="16" aria-hidden="true" /><Moon v-else :size="16" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </header>
    <div v-if="mobileNav" class="fixed inset-0 top-[var(--course-header)] z-30 bg-[#102736]/30 touch-none" @click="toggleCatalog" />
    <div class="md:flex md:items-start">
    <aside v-if="catalogOpen" id="course-catalog" ref="catalog" aria-label="课程目录"
      class="fixed bottom-0 left-0 top-[var(--course-header)] z-40 flex w-[min(19.75rem,calc(100vw-2rem))] flex-col border-r border-[var(--catalog-line)] bg-[var(--catalog-bg)] md:sticky md:z-10 md:h-[calc(100dvh-var(--course-header))] md:w-[18.5rem] md:shrink-0">
      <div class="mx-3 border-b border-[var(--catalog-line)] px-2.5 pt-3 pb-5 md:pt-5">
        <div class="flex items-center gap-2.5">
          <BookOpenText :size="20" class="text-[var(--c-brand)]" aria-hidden="true" />
          <h2 class="text-[19px] font-bold">课程目录</h2>
          <button ref="catalogClose" type="button" class="course-icon -mr-2 ml-auto text-[var(--course-muted)]"
            :aria-label="desktop ? '收起课程目录' : '关闭课程目录'" :title="desktop ? '收起课程目录' : '关闭课程目录'" @click="toggleCatalog">
            <PanelLeftClose v-if="desktop" :size="18" aria-hidden="true" /><X v-else :size="18" aria-hidden="true" />
          </button>
        </div>
        <div class="mt-3 flex items-center justify-between text-[13px] text-[var(--course-muted)] md:mt-4">
          <span>学习进度</span>
          <span class="tabular-nums"><b class="text-[var(--c-brand)]">{{ completed }}</b> / {{ lessons.length }} 章</span>
        </div>
        <progress aria-label="学习进度" class="catalog-progress" :value="completed" :max="lessons.length" />
      </div>
      <nav class="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-py-2 px-3 pb-4" aria-label="课程章节">
        <section v-for="(section, index) in lessonGroups" :key="section.start" class="border-b border-[var(--catalog-line)]">
          <h3>
            <button type="button" class="catalog-group" :aria-expanded="isExpanded(section.start)" :aria-controls="'part-' + section.start"
              @click="groupOverrides.set(section.start, !isExpanded(section.start))">
              <span class="shrink-0 text-xs text-[var(--c-brand)]">第{{ partNumbers[index] }}篇</span>
              <span class="flex-1">{{ section.title }}</span>
              <ChevronRight :size="15" class="shrink-0 text-[var(--course-muted)]" :class="{ 'rotate-90': isExpanded(section.start) }" aria-hidden="true" />
            </button>
          </h3>
          <ol v-show="isExpanded(section.start)" :id="'part-' + section.start" class="space-y-0.5 pb-3.5">
            <li v-for="item in lessons.slice(section.start - 1, section.end)" :key="item.num">
              <a :href="'#' + item.num" :aria-current="page === 'lesson' && Number(item.num) === currentChapter ? 'page' : undefined"
                class="catalog-row" :class="{ 'is-complete': isComplete(item) }" @click.prevent="openChapter(Number(item.num))">
                <span class="catalog-number font-mono">{{ item.num }}</span>
                <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{ item.short }}</span>
                <FlaskConical v-if="labChapters.has(Number(item.num))" :size="16" class="catalog-lab shrink-0" aria-label="互动实验" />
                <span v-if="isComplete(item)" class="sr-only">已完成</span>
              </a>
            </li>
          </ol>
        </section>
      </nav>
      <nav v-if="mobileNav" class="flex shrink-0 justify-evenly border-t border-[var(--catalog-line)] py-1 text-[13px] text-[var(--course-muted)]" aria-label="课程页面">
        <a v-for="item in pageLinks" :key="item.page" :href="'#' + item.page" class="course-nav-link"
          :aria-current="page === item.page ? 'page' : undefined" @click.prevent="navigate(item.page)">{{ item.label }}</a>
        <button type="button" aria-haspopup="dialog" class="course-nav-link" @click="openSettings('menu')">模型配置</button>
      </nav>
    </aside>

    <main :inert="mobileNav" class="mx-auto w-full min-w-0 md:flex-1" :class="{ 'max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8': page !== 'home' }">
      <CourseHome v-if="page === 'home'" />
      <CourseTimeline v-else-if="page === 'timeline'" />
      <CourseCompare v-else-if="page === 'compare'" />
      <CourseLayers v-else-if="page === 'layers'" />
      <div v-else class="mx-auto max-w-5xl py-2">
        <div class="mb-5 flex items-center gap-2 text-xs text-[var(--course-muted)]">
          <button class="hover:text-[var(--course-ink)] hover:underline" @click="navigate('timeline')">学习路径</button>
          <span aria-hidden="true">›</span><span class="hidden sm:inline">{{ group.title }}</span><span aria-hidden="true" class="hidden sm:inline">›</span>
          <b class="text-[var(--course-ink)]">第 {{ lesson.num }} 章</b>
          <span v-if="optionalChapters.has(currentChapter)" class="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">选做</span>
          <div class="ml-auto flex shrink-0 gap-1">
            <el-button text size="small" aria-label="上一章" :disabled="currentChapter === 1" @click="previousChapter"><ArrowLeft :size="16" /></el-button>
            <el-button text size="small" aria-label="下一章" :disabled="currentChapter === 32" @click="nextChapter"><ArrowRight :size="16" /></el-button>
          </div>
        </div>
        <h1 class="max-w-4xl text-2xl font-bold leading-tight [overflow-wrap:anywhere] sm:text-3xl">{{ lesson.title }}</h1>
        <p class="mt-2 text-sm font-medium text-[var(--course-muted)]">{{ lesson.topic }}</p>
        <div class="mt-5">
          <el-tabs :model-value="activeTab" class="course-tabs" @tab-change="selectTab($event as typeof activeTab)">
            <el-tab-pane name="learn"><template #label><span class="inline-flex items-center gap-1.5"><BookOpen :size="15" />讲解</span></template></el-tab-pane>
            <el-tab-pane v-if="isLab" name="lab"><template #label><span class="inline-flex items-center gap-1.5"><FlaskConical :size="15" />互动实验</span></template></el-tab-pane>
            <el-tab-pane name="local"><template #label><span class="inline-flex items-center gap-1.5"><Terminal :size="15" />课后验收</span></template></el-tab-pane>
          </el-tabs>
        </div>
        <section v-if="activeTab === 'learn'" class="max-w-3xl py-5 [overflow-wrap:anywhere]">
          <ApiIntroduction v-if="currentChapter === 2" :config="config" @configure="openSettings('experiment')" @start="startExperiment" />
          <template v-else>
            <h2 class="text-lg font-semibold">本章要点</h2>
            <p class="mt-2 text-sm leading-7 text-[var(--c-brand)]">{{ lesson.concepts }}</p>
            <p class="mt-3 leading-8">{{ currentChapter === 1 ? '先独立做完一次，再回看每一步。Git 负责取回仓库，读取工具提供原文，模型起草文字，写入工具保存文件。最后由你判断每句话有没有依据。' : lesson.summary + '。' }}</p>
          </template>
          <LessonGuide :key="lesson.num" :chapter="lesson.num" :command="command" />
          <h3 class="mt-7 text-sm font-semibold">动手观察</h3><p class="mt-2 leading-7 text-[var(--course-muted)]">{{ lesson.lab }}。</p>
          <h3 class="mt-7 text-sm font-semibold">判断依据</h3><p class="mt-2 leading-7 text-[var(--course-muted)]">{{ lesson.why }}</p>
          <section v-if="currentChapter === 1 || currentChapter === 32" class="mt-7 rounded-lg bg-[var(--course-paper)] p-5">
            <h3 class="flex items-center gap-3 font-semibold">
              <img :src="withBase('/xiaoba/branch.svg')" alt="" width="52" height="52" />课程任务
            </h3>
            <p class="mt-2 leading-7 text-[var(--course-muted)] [overflow-wrap:anywhere]">{{ assignment }}</p>
          </section>
          <el-button type="primary" class="mt-6" @click="selectTab(isLab ? 'lab' : 'local')">{{ isLab ? '开始实验' : '查看课后验收' }} <ArrowRight :size="16" /></el-button>
        </section>
        <section v-else-if="activeTab === 'local'" class="max-w-3xl py-5">
          <div class="rounded-xl border border-[var(--course-line)] p-5 sm:p-6">
            <h2 class="text-lg font-semibold">{{ currentChapter === 1 ? '手写项目简介' : currentChapter === 32 ? '独立交付' : '本机实作' }}</h2>
            <p class="mt-3 leading-8">{{ lesson.task }}</p>
            <div class="mt-5 grid gap-2 text-sm leading-6">
              <h3 class="font-semibold">第 {{ lesson.num }} 章 · 本地源码</h3>
              <p>在项目根目录用 Node.js 22+ 执行一次 npm ci，再运行本章。离线示例不向外部模型发请求。</p>
              <pre class="overflow-auto whitespace-pre-wrap rounded-lg bg-[var(--course-code)] p-4 text-xs leading-6 text-sky-50"><code>{{ command }}</code></pre>
              <p v-if="currentChapter === 32">演示使用临时 Git 仓库与模拟模型。需要保留文件时追加 --dest ./course-demo。真实模式移除 --demo，先配置模型并检查 README 可否外发。</p>
            </div>
            <div v-if="localExample" class="mt-6 grid gap-2">
              <h3 class="text-sm font-semibold">{{ currentChapter === 1 ? '在存放项目的上级目录运行' : '在仓库根目录运行' }}</h3>
              <p class="text-sm leading-6 text-[var(--course-muted)]">{{ localExample.note }}</p>
              <pre class="overflow-auto whitespace-pre-wrap rounded-lg bg-[var(--course-code)] p-4 text-xs leading-6 text-sky-50 [overflow-wrap:anywhere]"><code>{{ localExample.command }}</code></pre>
            </div>
            <div class="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--course-line)] pt-5">
              <h3 class="text-sm font-semibold">验收清单</h3><span class="text-xs tabular-nums text-[var(--course-muted)]">{{ completedChecklist }} / {{ lesson.pass.length }} 项已自查</span>
            </div>
            <div class="mt-1 divide-y divide-[var(--course-line)]">
              <label v-for="(item, index) in lesson.pass" :key="item" class="flex cursor-pointer items-start gap-3 py-4 text-sm leading-7">
                <el-checkbox :model-value="!!chapterState.checks[index]" :aria-label="item" @change="updateCheck(index, $event as boolean)" />
                <span :class="chapterState.checks[index] ? 'text-emerald-700 dark:text-emerald-400' : ''">{{ item }}</span>
              </label>
            </div>
            <p class="mt-4 text-xs leading-6 text-[var(--course-muted)]">本机自查由你确认，网页不会访问你的文件或运行你的代码。</p>
          </div>
        </section>
        <ApiPlayground v-else-if="activeTab === 'lab' && currentChapter === 2" :config="config" @configure="openSettings('experiment')" />
        <GenerationLab v-else-if="activeTab === 'lab' && currentChapter >= 4 && currentChapter <= 7" :key="currentChapter" :chapter="currentChapter" />
        <ResponseLab v-else-if="activeTab === 'lab' && currentChapter >= 8 && currentChapter <= 9" :key="currentChapter" :chapter="currentChapter" />
        <section v-else-if="activeTab === 'lab' && currentChapter === 3" class="grid items-start gap-5 py-5 lg:grid-cols-2">
          <div><h2 class="text-lg font-semibold">删掉介绍，答案还在吗？</h2><p class="mt-2 text-sm leading-7 text-[var(--course-muted)]">最后一句追问保持不变。试试只保留助手的回复，再把两条历史消息都删掉。</p>
            <div class="mt-4 divide-y divide-[var(--course-line)]">
              <label v-for="(message, index) in historyMessages" :key="index" class="flex items-start gap-3 py-3 text-sm"><el-checkbox v-model="historyVisible[index]" /><span class="min-w-0 leading-6"><b>{{ message.role }}</b><br>{{ message.content }}</span></label>
            </div>
            <p class="mt-4 text-sm">本轮追问　这门课从哪里开始？</p>
            <el-alert :type="historyVisible.some(Boolean) ? 'warning' : 'success'" :closable="false" class="mt-4"><template #title>{{ historyVisible.some(Boolean) ? '仍有线索。历史消息里提到了 HTTP 请求。' : '当前请求只剩问题。即使模型恰好猜对，也不能据此证明它保留了上一轮。' }}</template></el-alert>
          </div>
          <JsonViewer :value="requestHistory" label="messages" note="模拟请求片段 · 修改复选框后实时更新" />
        </section>
        <LoopLab v-else-if="activeTab === 'lab' && currentChapter === 10" />
        <section v-else-if="activeTab === 'lab' && currentChapter === 11" class="grid items-start gap-5 py-5 lg:grid-cols-2">
          <div>
            <h2 class="text-lg font-semibold">按工具名分发，按调用 ID 回填</h2><p class="mt-2 text-sm leading-7 text-[var(--course-muted)]">本次模拟给 read_file 增加 section 参数，一轮请求读取 README.md 的两处内容。若「当前项目内容」先返回，怎样让模型知道哪段是首段？</p>
            <el-checkbox v-model="registered" @change="toolCheck = null">在工具注册表中启用 read_file</el-checkbox>
            <el-alert v-if="!registered" title="未注册工具 read_file，无法分发。本次没有读取结果。" type="warning" :closable="false" />
            <h3 class="mt-5 text-sm font-semibold">模型请求读取</h3>
            <div class="mt-2 divide-y divide-[var(--course-line)]">
              <div v-for="excerpt in excerpts" :key="excerpt.id" class="flex items-center gap-2 py-3 font-mono text-sm [overflow-wrap:anywhere]"><FileText :size="16" class="shrink-0" /><span>README.md · {{ excerpt.section }}</span><b class="ml-auto shrink-0 text-[var(--course-muted)]">{{ excerpt.id }}</b></div>
            </div>
            <h3 class="mt-5 text-sm font-semibold">你拿到的原文</h3>
            <div class="mt-2 space-y-2.5">
              <div v-for="(excerpt, index) in toolResults" :key="excerpt.id" class="lab-result-row rounded-lg border border-[var(--course-line)] p-3 text-sm leading-6">
                <span>{{ excerpt.text }}</span>
                <select :value="toolIds[index]" :aria-label="'第 ' + (index + 1) + ' 段原文的调用 ID'" class="w-full rounded-md border border-[var(--course-line)] bg-[var(--course-bg)] px-2 py-2 text-sm sm:w-28" @change="updateToolId(index, ($event.target as HTMLSelectElement).value)">
                  <option disabled value="">选择 ID</option><option value="call_A">call_A</option><option value="call_B">call_B</option>
                </select>
              </div>
            </div>
            <el-alert v-if="toolCheck !== null" :type="toolCheck ? 'success' : 'warning'" :closable="false" class="mt-4"><template #title>{{ toolCheck ? '两条结果都能按 ID 追溯到对应的 README 片段。' : '配对不正确。检查每一条工具结果对应的 tool_call_id。' }}</template></el-alert>
            <div class="mt-4 flex flex-wrap gap-2"><el-button type="primary" :disabled="!registered || !(toolIds[0] && toolIds[1])" @click="checkToolResults"><ListChecks :size="15" />检查配对</el-button><el-button text @click="resetLab"><RotateCcw :size="15" />重置</el-button></div>
          </div>
          <JsonViewer :value="request11" label="messages" note="模拟请求片段 · 使用 tool_call_id 配对工具结果" />
        </section>
        <PermissionLab v-else-if="activeTab === 'lab' && currentChapter === 12" />
        <footer class="mt-9 flex flex-wrap items-center justify-between gap-y-2 border-t border-[var(--course-line)] pt-5 text-sm">
          <el-button v-if="currentChapter > 1" text @click="previousChapter"><ArrowLeft :size="16" />{{ String(currentChapter - 1).padStart(2, '0') }} {{ lessons[currentChapter - 2].short }}</el-button>
          <span v-else />
          <el-button v-if="currentChapter < 32" text type="primary" @click="nextChapter">{{ String(currentChapter + 1).padStart(2, '0') }} {{ lessons[currentChapter].short }}<ArrowRight :size="16" /></el-button>
          <el-button v-else text type="primary" @click="openChapter(1)">回到第 01 章 <ArrowRight :size="16" /></el-button>
        </footer>
      </div>
    </main>
    </div>
    <ModelSettings v-if="settings" :config="config" :preview="settings === 'experiment'"
      @close="settings = undefined" @saved="applySettings" />
  </div>
</template>
