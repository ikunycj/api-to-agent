<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowRight, Play, RotateCcw, StepForward } from '@lucide/vue'
import { projectIntro } from './readmeExcerpt'
import JsonViewer from './JsonViewer.vue'

const feedback = ref(true)
const budget = ref(2)
const step = ref(0)
const states = computed(() => {
  const user = { role: 'user', content: '读取 README.md，写一句项目简介。' }
  const call = { id: 'read_1', type: 'function', function: { name: 'read_file', arguments: '{"path":"README.md"}' } }
  const assistant = { role: 'assistant', content: null, tool_calls: [call] }
  const result = { role: 'tool', tool_call_id: call.id, content: projectIntro }
  const messages: unknown[] = [user, assistant]
  if (feedback.value) messages.push(result)
  const rows: { label: string; data: unknown }[] = [
    { label: '第一轮请求', data: { messages: [user] } },
    { label: '模型提出动作', data: { message: assistant, finish_reason: 'tool_calls' } },
    { label: '程序读取练习文件', data: result },
    { label: '准备下一轮消息', data: { messages } },
  ]
  if (budget.value === 1) {
    rows.push({ label: '轮数耗尽，未生成草稿', data: { requests: 1, reason: 'maxTurns' } })
  } else if (!feedback.value) {
    rows.push({ label: '缺少工具结果，停止请求', data: { requests: 1, missing: call.id, expected: 'role: tool' } })
  } else {
    rows.push({ label: '第二轮请求带上原文', data: { messages } },
      { label: '模型回答，循环停止', data: { requests: 2, message: { role: 'assistant', content: '这是一门动手学习 Agent 的中文课程。' }, finish_reason: 'stop' } })
  }
  return rows
})
watch([budget, feedback], () => { step.value = 0 })
function reset() { step.value = 0; budget.value = 2; feedback.value = true }
</script>

<template>
  <section class="grid items-start gap-6 py-4 lg:grid-cols-2">
    <div class="grid min-w-0 gap-4 text-sm leading-7">
      <h2 class="text-xl font-semibold">程序读到了，模型为什么还不知道？</h2>
      <p>ReAct 把决策、行动和观察串起来。模型提出读取，程序执行，再把观察结果放进 messages。Agent Loop 控制何时发起下一轮、何时停止。</p>
      <div class="flex flex-wrap items-center gap-3">最大请求轮数 <el-segmented v-model="budget" :options="[1, 2]" aria-label="最大请求轮数" /></div>
      <el-checkbox v-model="feedback">回填工具结果</el-checkbox>
      <ol class="divide-y divide-[var(--course-line)]">
        <li v-for="(state, i) in states" :key="state.label">
          <button class="flex min-h-10 w-full items-center gap-2 text-left aria-current:font-semibold aria-current:text-[var(--c-brand)]"
            :aria-current="i === step ? 'step' : undefined" @click="step = i">
            <ArrowRight v-if="step === i" :size="16" /><span v-else class="w-4 text-center">{{ i + 1 }}</span>{{ state.label }}
          </button>
        </li>
      </ol>
      <div class="flex flex-wrap gap-2">
        <el-button type="primary" :disabled="step === states.length - 1" @click="step++"><StepForward :size="15" />下一步</el-button>
        <el-button @click="step = states.length - 1"><Play :size="15" />运行到底</el-button>
        <el-button text @click="reset"><RotateCcw :size="15" />重置</el-button>
      </div>
    </div>
    <JsonViewer :value="states[step].data" :label="states[step].label" note="模拟流程 · 仅展示关键字段，未联网或写入文件" />
  </section>
</template>
