<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, CodeXml, List, Pause, Play, RotateCcw } from '@lucide/vue'
import { lessonGroups, lessons, optionalChapters } from '../data/lessons'
import { useProgress } from '../composables/useProgress'
import CourseLinks from './CourseLinks.vue'
import HomeLoopCode from './HomeLoopCode.vue'
import HomeLoopFlow from './HomeLoopFlow.vue'
import HomeDirectory from './HomeDirectory.vue'
import { projectIntro } from './readmeExcerpt'

const stages = [
  { image: 'notes', active: 'writing', label: '从手写到 API', detail: '先写一版，再让模型起草' },
  { image: 'api', active: 'drafting', label: '搭建 Agent 内核', detail: '让程序执行工具、回填结果' },
  { image: 'tools', active: 'using-tools', label: '组织任务与协作', detail: '处理失败、分工与外部工具' },
  { image: 'finish', active: 'agent', label: '让 Agent 独立交付', detail: '你授权一次，最后验收' },
].map((stage, index) => ({ ...lessonGroups[index], ...stage }))
const directory = ref<InstanceType<typeof HomeDirectory>>()
const { state, isComplete, completed } = useProgress(lessons)
const chapters = computed(() => lessons.map(lesson => ({
  ...lesson, status: isComplete(lesson) ? '已完成' : '',
})))
const nextLesson = computed(() => {
  const pending = chapters.value.filter(chapter => chapter.status !== '已完成')
  return pending.find(chapter => !optionalChapters.has(Number(chapter.num))) ?? pending[0]
})
const hasProgress = computed(() => chapters.value.some(({ num }) => {
  const saved = state[Number(num)]
  return saved && (saved.checks.some(Boolean) || saved.ids?.some(Boolean))
}))
const practice = computed(() => stages.map(stage => {
  const items = chapters.value.slice(stage.start - 1, stage.end)
  const first = items[0].num
  const range = items.length === 1 ? first : first + '–' + items[items.length - 1].num
  const current = items.some(lesson => lesson.num === nextLesson.value?.num)
  const showMascot = current || (!nextLesson.value && stage.end === lessons.length)
  return {
    ...stage, items, range, current,
    figure: showMascot ? stage.active : stage.image,
    done: items.every(lesson => lesson.status === '已完成'),
  }
}))

const messages = [
  {
    role: 'user', text: '请根据 README.md 写项目简介。', lines: [1, 3],
    title: '你向模型提出任务', note: '本地程序把你的要求放进 messages，向模型发出第一次请求。此时模型还没看到文件内容。',
  },
  {
    role: 'assistant', text: 'read_file("README.md")', lines: [4, 5, 6],
    title: '模型请求读取文件', note: '模型在 tool_calls 中指定工具和文件路径。收到请求后，本地程序还要检查权限。',
  },
  {
    role: 'tool', text: projectIntro, lines: [3, 7, 8],
    title: '本地程序获准读取，回传原文', note: '本地程序把读取结果以 role: tool 追加到 messages，再次请求模型。这里仅展示 README 的第一句。',
  },
  {
    role: 'assistant', text: '这是一门动手学 Agent 的中文课程。', lines: [4, 5],
    title: '模型根据原文起草简介', note: '这次回复没有新的 tool_calls，循环结束。模型给出了草稿，程序还没有把它写入文件。',
  },
] as const
const count = ref(1)
const current = computed(() => messages[count.value - 1])
const demo = ref<HTMLElement>()
const readingCode = ref(false)
const playing = ref(false)
const playLabel = computed(() => playing.value ? '暂停演示' : count.value === messages.length ? '重播演示' : '播放演示')
let observer: IntersectionObserver

function focusDirectory() {
  document.getElementById('directory-title')?.focus({ preventScroll: true })
}

function selectStep(step: number) {
  playing.value = false
  count.value = step
}

function togglePlayback() {
  if (count.value === messages.length) count.value = 1
  playing.value = !playing.value
}

function pauseWhenHidden() {
  if (document.hidden) playing.value = false
}

onMounted(() => {
  document.addEventListener('visibilitychange', pauseWhenHidden)
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) playing.value = false
  })
  observer.observe(demo.value!)
})

onUnmounted(() => {
  observer.disconnect()
  document.removeEventListener('visibilitychange', pauseWhenHidden)
})

watch([playing, count], ([active], _, onCleanup) => {
  if (!active) return
  const timer = window.setTimeout(() => {
    count.value++
    if (count.value === messages.length) playing.value = false
  }, 2500)
  onCleanup(() => window.clearTimeout(timer))
})
</script>

<template>
  <div class="home">
    <section class="wrap hero pt-6 text-center min-[800px]:pt-8">
      <h1>
        <span class="sr-only">API to Agent</span>
        <img :src="withBase('/xiaoba/hero-guide.webp')" alt="" width="1800" height="468"
          class="mx-auto h-auto w-[92%] max-w-[535px] sm:w-[86%] dark:drop-shadow-[0_0_2px_#cff3ff99]" />
      </h1>
      <p class="mt-3 text-[17px] leading-[1.55] font-semibold sm:text-lg min-[50rem]:text-[21px]">
        <span class="inline-block">从一次模型 API 调用开始，</span><span class="inline-block">逐步构建一个 Agent。</span>
      </p>
      <p class="mt-1.5 text-sm leading-relaxed text-balance text-[var(--course-muted)] sm:text-[15px] min-[50rem]:text-[17px]">
        把原本需要你亲手完成的工作，一步步交给 AI。
      </p>
      <div class="mt-[18px] flex justify-center gap-2.5 text-sm font-semibold sm:mt-5 sm:gap-3.5 sm:text-[15px]">
        <a :href="'#' + (nextLesson?.num ?? '01')"
          class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--course-ink)] px-3.5 text-[var(--course-bg)] hover:bg-[var(--c-brand)] sm:px-5">
          {{ !nextLesson ? '从头复习' : hasProgress ? '继续学习' : '开始学习' }}
          <ArrowRight :size="18" aria-hidden="true" />
        </a>
        <a href="#course-directory" @click.exact="focusDirectory"
          class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--course-line)] px-3.5 hover:bg-[var(--course-paper)] sm:px-5">
          <List :size="18" aria-hidden="true" />查看目录
        </a>
      </div>
    </section>

    <section class="wrap assignment mt-7 min-[521px]:mt-9" aria-labelledby="assignment-title">
      <h2 id="assignment-title" class="text-xl leading-[1.4] font-bold sm:text-[23px] lg:text-[25px]">
        <span class="max-[521px]:block">给 GitHub 仓库写一份简介，</span><span class="highlight">你会怎么做？<img
          :src="withBase('/xiaoba/practice-underline.webp')" alt="" class="dark:opacity-40" /></span>
      </h2>
      <p class="mt-1.5 text-sm leading-relaxed text-[var(--course-muted)] sm:mt-2 sm:text-base">
        第一章，你自己写。<span class="inline-block">最后一章，交给你写的 Agent。</span>
      </p>
      <ol class="practice">
        <li v-for="(step, i) in practice" :key="step.start" :style="{ '--step': i }">
          <button type="button" class="stage" :class="{ current: step.current }"
            :aria-current="step.current ? 'step' : undefined" @click="directory?.jumpToStep(step.start)">
            <span v-if="step.current" class="flag">{{ hasProgress ? '第 ' + nextLesson?.num + ' 章' : '从这里开始' }}</span>
            <img class="figure" :src="withBase(`/xiaoba/practice-${step.figure}.webp`)" alt="" />
            <img v-if="i < practice.length - 1" :src="withBase('/xiaoba/practice-arrow.webp')" class="arc" alt="" />
            <img v-else :src="withBase('/xiaoba/practice-stars.webp')" class="stars" alt="" />
            <img v-if="step.done" :src="withBase('/xiaoba/practice-paws.webp')" class="paw" alt="本阶段已完成" />
            <strong>{{ step.label }}</strong>
            <span class="detail">{{ step.detail }}</span>
            <span class="chapter">
              第 {{ step.range }} 章 <ArrowRight :size="16" aria-hidden="true" />
            </span>
          </button>
        </li>
      </ol>
      <div class="trail">
        <span>已完成 <b class="text-[var(--c-brand)]">{{ completed }}</b> / {{ lessons.length }} 章</span>
        <progress class="meter" aria-label="已完成章节" :value="completed" :max="lessons.length" />
        <a :href="'#' + (nextLesson?.num ?? '01')" class="inline-flex items-center gap-1 font-semibold text-[var(--c-brand)] hover:underline">
          <span v-if="nextLesson">第 {{ nextLesson.num }} 章<span class="trail-topic"> · {{ nextLesson.short }}</span></span>
          <span v-else>全部完成 · 从头复习</span>
          <ArrowRight :size="16" aria-hidden="true" />
        </a>
      </div>
    </section>

    <section id="agent-loop" class="loop" aria-labelledby="loop-title">
      <div class="wrap">
        <h2 id="loop-title" class="text-center text-[22px] leading-[1.4] font-bold min-[800px]:text-[26px]">AI 是怎么读到 README 的？</h2>
        <p class="mt-2 text-center text-sm leading-relaxed text-balance text-[var(--course-muted)] min-[800px]:text-base">
          跟着一次 <b class="font-semibold text-[var(--c-brand)]">Agent Loop</b>，看看模型和本地程序如何配合。
        </p>
        <div ref="demo">
          <HomeLoopFlow :step="count" @select="selectStep" />
          <div class="text-center" :aria-live="playing ? 'off' : 'polite'" aria-atomic="true">
            <div :key="count" class="step-message">
              <h3 class="font-semibold text-[var(--c-brand)]">{{ current.title }}</h3>
              <p class="mt-1 min-h-12 text-[15px] leading-6 text-balance sm:min-h-7 sm:text-[17px]" :class="{ 'font-mono': count === 2 }">{{ current.text }}</p>
            </div>
          </div>
          <div class="controls" role="group" aria-label="Agent Loop 模拟演示">
            <span class="tabular-nums">模拟 · {{ count }} / {{ messages.length }}</span>
            <div class="markers">
              <button v-for="(message, index) in messages" :key="message.title" type="button"
                :title="message.title" :aria-label="'第 ' + (index + 1) + ' 步，' + message.title"
                :aria-pressed="count === index + 1" @click="selectStep(index + 1)" />
            </div>
            <button type="button" title="上一步" aria-label="上一步" :disabled="count === 1" @click="selectStep(count - 1)">
              <ChevronLeft :size="17" aria-hidden="true" />
            </button>
            <button type="button" :title="playLabel" :aria-label="playLabel" @click="togglePlayback">
              <component :is="playing ? Pause : count === messages.length ? RotateCcw : Play" :size="18" aria-hidden="true" />
            </button>
            <button type="button" title="下一步" aria-label="下一步" :disabled="count === messages.length" @click="selectStep(count + 1)">
              <ChevronRight :size="17" aria-hidden="true" />
            </button>
          </div>
        </div>
        <details class="group mt-2" @toggle="readingCode = ($event.target as HTMLDetailsElement).open; playing = false">
          <summary class="mx-auto flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded text-sm font-medium text-[var(--c-brand)] hover:underline">
            <CodeXml :size="16" aria-hidden="true" />{{ readingCode ? '收起代码和消息' : '查看代码和消息' }}
            <ChevronDown :size="16" class="transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div class="mt-2 grid overflow-hidden rounded-xl border border-[var(--course-line)] lg:grid-cols-[54%_46%]">
            <HomeLoopCode :active-lines="current.lines" class="border-[var(--course-line)] lg:border-r" />
            <div class="flex min-w-0 flex-col px-4 pb-4 sm:px-6">
              <div class="flex h-11 items-center justify-between font-mono text-sm">
                <b>messages[]</b>
                <span class="text-[var(--course-muted)]">len = {{ count }}</span>
              </div>
              <ol class="flex-1 space-y-3 py-3" aria-label="模拟对话记录">
                <li v-for="(message, index) in messages.slice(0, count)" :key="index"
                  class="grid grid-cols-[5rem_1fr] gap-2 text-sm leading-6 sm:gap-3">
                  <span class="font-mono text-[13px]" :class="message.role === 'assistant' ? 'text-purple-800 dark:text-purple-300' : message.role === 'tool' ? 'text-emerald-800 dark:text-emerald-300' : 'text-[var(--c-brand)]'">
                    {{ message.role }}
                  </span>
                  <span class="[overflow-wrap:anywhere]">{{ message.text }}</span>
                </li>
              </ol>
              <p class="mt-2 border-t border-[var(--course-line)] pt-4 text-sm leading-6 text-[var(--course-muted)]">{{ current.note }}</p>
            </div>
          </div>
          <div class="mt-3 flex flex-wrap items-center justify-center gap-x-4 text-sm text-[var(--course-muted)]">
            想试试拒绝读取会发生什么？
            <a href="#10" class="inline-flex min-h-11 items-center gap-2 font-medium text-[var(--c-brand)] hover:underline">
              进入第 10 章实验 <ArrowRight :size="16" aria-hidden="true" />
            </a>
          </div>
        </details>
      </div>
    </section>

    <HomeDirectory ref="directory" class="wrap" :stages="practice" :current="nextLesson?.num" />

    <footer class="wrap flex flex-wrap items-center justify-between gap-x-6 border-t border-[var(--course-line)] py-7 text-sm text-[var(--course-muted)]">
      <span>© {{ new Date().getFullYear() }} 小八博客</span>
      <nav aria-label="相关链接" class="flex">
        <CourseLinks />
      </nav>
    </footer>
  </div>
</template>

<style scoped>
.home {
  --course-line: light-dark(#dce9ed, #2d4857);
  --track: light-dark(#d6e9f0, #28536b);
  --rim: light-dark(#204251, #98d8ef);
}
.wrap {
  width: min(984px, 90%);
  margin-inline: auto;
}
.highlight {
  position: relative;
  isolation: isolate;
  white-space: nowrap;
}
.highlight img {
  position: absolute;
  z-index: -1;
  bottom: -.12em;
  left: -2px;
  width: calc(100% + 4px);
  height: .72em;
}
.practice {
  --rise: 33px;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-top: 64px;
  isolation: isolate;
}
.practice li { margin-top: calc((3 - var(--step)) * var(--rise)); }
.practice li:nth-child(1) { --tint: light-dark(#ffebba, #57472b); }
.practice li:nth-child(2) { --tint: light-dark(#cceaf9, #244863); }
.practice li:nth-child(3) { --tint: light-dark(#a4e2f1, #195775); }
.practice li:nth-child(4) { --tint: light-dark(#abebd6, #185a50); }
.stage {
  display: flex;
  position: relative;
  flex-direction: column;
  align-items: center;
  width: 100%;
  height: 100%;
  min-height: 119px;
  padding: 14px 4px 12px;
  border-radius: 12px 0 0;
  background: var(--tint);
}
.stage::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: calc(var(--rise) + 2px);
  border: solid var(--rim);
  border-width: 2px 0 0 2px;
  border-radius: 12px 0 0;
}
.practice li:first-child .stage { border-bottom-left-radius: 8px; }
.practice li:first-child .stage::before { height: 12px; }
.practice li:last-child .stage { border-radius: 12px 12px 8px 0; }
.practice li:last-child .stage::before { border-top-right-radius: 12px; }
.stage strong { font-size: 19px; line-height: 1.45; }
.detail {
  margin-top: 4px;
  font-size: 15.5px;
  color: light-dark(#294757, #c3deea);
  line-height: 1.6;
}
.chapter {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 11px;
  font-size: 14px;
  font-weight: 600;
}
.stage img { position: absolute; pointer-events: none; }
.figure {
  width: 158px;
  max-width: 80%;
  left: 50%;
  bottom: 100%;
  translate: -50%;
  z-index: 1;
}
.practice li:nth-child(3) .stage:not(.current) .figure { width: 146px; }
.practice li:last-child .figure, .stage.current .figure { width: 176px; }
.arc {
  width: 61px;
  left: calc(100% - 37px);
  bottom: calc(100% + 40px);
  z-index: 2;
}
.paw { width: 43px; left: 9%; bottom: calc(100% + 5px); rotate: 9deg; }
.stars { width: 47px; bottom: 16px; right: 19px; rotate: 10deg; }
.flag {
  position: absolute;
  bottom: calc(100% + min(10.5vw, 102px));
  padding: 5px 11px;
  border: 1.6px solid #17364a;
  border-radius: 9px;
  background: #fff2be;
  color: #17364a;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  rotate: -4deg;
}
.practice li:last-child .flag { bottom: calc(100% + min(11.25vw, 110px)); }
.flag::after {
  content: '';
  position: absolute;
  left: 52%;
  bottom: -5px;
  width: 7px;
  height: 7px;
  background: inherit;
  border: solid #17364a;
  border-width: 0 1.6px 1.6px 0;
  rotate: 45deg;
}
.trail {
  display: flex;
  align-items: center;
  gap: 25px;
  margin-top: 10px;
  color: var(--course-muted);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.trail a { min-height: 44px; }
.meter {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: 6px;
  overflow: hidden;
  border: 0;
  background: var(--track);
  appearance: none;
}
.meter::-webkit-progress-bar { background: var(--track); }
.meter::-webkit-progress-value { background: var(--course-sky); border-radius: 6px; }
.meter::-moz-progress-bar { background: var(--course-sky); border-radius: 6px; }
.loop {
  scroll-margin-top: var(--course-header);
  margin-top: 44px;
  border-block: 1px solid var(--course-line);
  background: light-dark(#f1fafd, var(--course-paper));
  padding: 37px 0 20px;
}
.controls, .markers {
  display: flex;
  align-items: center;
  justify-content: center;
}
.controls {
  gap: 15px;
  margin-top: 15px;
  font-size: 14px;
  color: var(--course-muted);
}
.controls > button {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--course-bg);
  border: 1px solid var(--track);
  color: var(--c-brand);
}
.controls > button:enabled:hover { background: var(--course-soft); }
.controls > button:disabled { opacity: .42; }
.markers button { width: 28px; height: 36px; padding-inline: 3px; }
.markers button::before {
  content: '';
  display: block;
  height: 5px;
  background: var(--track);
  border-radius: 5px;
}
.markers button:is([aria-pressed="true"], :hover)::before { background: var(--course-sky); }
@media (prefers-reduced-motion: no-preference) {
  .step-message { animation: reveal-step .25s ease-out; }
  .chapter svg { transition: translate .2s; }
  .stage:is(:hover, :focus-visible) .chapter svg { translate: 4px; }
}
@keyframes reveal-step {
  from { opacity: 0; transform: translateY(4px); }
}
@media (max-width: 960px) {
  .arc { width: 46px; left: calc(100% - 26px); }
  .stage strong { font-size: 17px; }
  .detail { font-size: 14px; }
}
@media (width < 800px) {
  .wrap { width: min(600px, 91%); }
  .practice {
    --rise: 17px;
    grid-template-columns: 1fr;
    margin-top: 20px;
  }
  .practice li { margin: 0 0 0 calc(var(--step) * 3.6%); }
  .stage {
    --figure-width: 91px;
    align-items: flex-start;
    justify-content: center;
    min-height: 79px;
    padding: 10px 129px 10px calc(var(--figure-width) + 5px);
    text-align: left;
  }
  .stage .figure {
    max-width: var(--figure-width);
    left: 0;
    bottom: 50%;
    translate: 0 50%;
  }
  .arc, .stars, .paw, .flag { display: none; }
  .current .chapter::after { content: '当前'; }
  .chapter {
    position: absolute;
    right: 12px;
    margin: 0;
    font-size: 13px;
    color: var(--c-brand);
    flex-wrap: wrap;
    max-width: 105px;
  }
  .detail { margin-top: 2px; }
  .trail { gap: 12px; font-size: 13px; }
  .loop { margin-top: 20px; padding: 30px 0 16px; }
}
@media (max-width: 520px) {
  .stage {
    --figure-width: 86px;
    min-height: 91px;
    padding: 9px 8px 9px var(--figure-width);
  }
  .stage strong { font-size: 16px; }
  .detail { font-size: 13.5px; margin-top: 1px; }
  .chapter { position: static; margin-top: 2px; font-size: 12px; }
  .current .chapter::after { position: absolute; top: 12px; right: 9px; }
  .controls { gap: 8px; font-size: 13px; }
  .markers button { width: 21px; padding-inline: 2px; }
  .controls > button { width: 32px; height: 32px; }
}
@media (max-width: 365px) {
  .stage { --figure-width: 72px; }
  .current .chapter::after, .trail-topic { display: none; }
  .controls { gap: 5px; }
}
</style>
