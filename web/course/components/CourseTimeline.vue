<script setup lang="ts">
import { FlaskConical, LayoutGrid } from '@lucide/vue'
import { lessonGroups, lessons, labChapters, optionalChapters } from '../data/lessons'
</script>

<template>
  <div class="py-4">
    <header class="mb-8">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h1 class="text-3xl font-bold">学习路径</h1>
        <a href="#layers" class="course-nav-link text-sm text-[var(--c-brand)]">
          <LayoutGrid :size="16" aria-hidden="true" />课程结构
        </a>
      </div>
      <p class="mt-2 max-w-2xl text-[var(--course-muted)]">从原始 HTTP 请求开始，逐章为 Agent Loop 加入工具、权限、记忆和团队协作，最后让 CLI 完成交付。</p>
    </header>
    <div class="mb-8 rounded-xl border border-[var(--course-line)] bg-[var(--course-paper)] px-5 py-5 sm:px-6">
      <h2 class="text-sm font-semibold text-[var(--c-brand)]">贯穿全程的实践任务</h2>
      <p class="mt-2 font-medium leading-7">克隆仓库，阅读 <code>README.md</code>，把项目简介写入 <code>docs/describe.md</code>。</p>
      <p class="mt-2 text-sm leading-6 text-[var(--course-muted)]">第 01 章先手写，之后逐步交给模型和 Agent。每个阶段都保留结果，最后对照它们看程序接管了哪些工作。</p>
    </div>
    <div class="mt-8 divide-y divide-[var(--course-line)] border-y border-[var(--course-line)]">
      <section v-for="group in lessonGroups" :key="group.start"
        class="grid gap-3 py-5 lg:grid-cols-[14rem_1fr] xl:grid-cols-[16rem_1fr]">
        <header class="flex items-start gap-3 pt-2">
          <span class="mt-1.5 size-3 shrink-0 rounded-full" :style="{ backgroundColor: group.color }" />
          <div>
            <h2 class="text-lg font-semibold leading-6">{{ group.title }}</h2>
            <p class="mt-1 text-sm text-[var(--course-muted)]">{{ group.section }} · {{ group.end - group.start + 1 }} 章</p>
          </div>
        </header>
        <ol>
          <li v-for="item in lessons.slice(group.start - 1, group.end)" :key="item.num">
            <a :href="'#' + item.num" class="group grid min-h-11 grid-cols-[2rem_1fr_auto] items-center gap-x-2 gap-y-1 rounded-lg px-2 py-2 transition-colors hover:bg-[var(--course-soft)] xl:grid-cols-[2rem_12rem_1fr_auto]">
              <span class="font-mono text-xs text-[var(--course-muted)]">{{ item.num }}</span>
              <span class="font-medium group-hover:text-[var(--c-brand)]">{{ item.short }}</span>
              <span class="col-start-2 text-sm text-[var(--course-muted)] [overflow-wrap:anywhere] xl:col-start-3">{{ item.topic.replaceAll('`', '') }}</span>
              <span class="col-start-3 row-start-1 text-[var(--c-brand)] xl:col-start-4">
                <FlaskConical v-if="labChapters.has(Number(item.num))" :size="15" aria-label="互动实验" />
                <span v-else-if="optionalChapters.has(Number(item.num))" class="text-xs">选做</span>
              </span>
            </a>
          </li>
        </ol>
      </section>
    </div>
  </div>
</template>
