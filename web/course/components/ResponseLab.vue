<script setup lang="ts">
import { computed, ref } from 'vue'
import { Play, RotateCcw } from '@lucide/vue'
import JsonViewer from './JsonViewer.vue'
import { parseResponse } from './parseResponse'
import { projectIntro } from './readmeExcerpt'

const props = defineProps<{ chapter: number }>()

function sample(label: string, content: string | null, calls?: unknown[]) {
  const message = { role: 'assistant', content, tool_calls: calls }
  const choice = { index: 0, message, finish_reason: calls ? 'tool_calls' : 'stop' }
  return { label, raw: JSON.stringify({ choices: [choice] }, null, 2) }
}

const description = '这个中文项目带你通过动手实践学习 Agent。'
const path = 'README.md'
const question = { role: 'user', content: '请根据 README.md 写一句项目简介。' }
const intent = { name: 'read_file', arguments: { path } }
const messages = ref(false)
const schema = { type: 'object', properties: { path: { type: 'string', enum: [path] } }, required: ['path'] }
const tool = { name: 'read_file', description: '读取练习仓库中的 README.md' }
const call = { id: 'call_123', type: 'function', function: { name: intent.name, arguments: JSON.stringify(intent.arguments) } }
const lab = computed(() => {
  if (props.chapter === 8) return {
    title: '从回复里取出简介和原文依据',
    hint: '解析响应体后，检查 choices[0].message.content 里的字符串能否再解析成 JSON。',
    request: { model: 'example-model', messages: [{ role: 'user', content:
      'README.md 摘录：' + projectIntro +
      '只输出 JSON 对象，description 写一句项目简介，evidence 摘录支持简介的原文，description 用字符串，evidence 用非空字符串数组。',
    }] },
    samples: [
      sample('完整简介', JSON.stringify({ description, evidence: [projectIntro] })),
      sample('普通文本', description),
      sample('缺少依据', JSON.stringify({ description })),
    ],
  }
  const block = { type: 'tool_use', id: 'toolu_B', name: tool.name, input: { path } }
  const messageSample = (label: string, value: unknown) => ({ label, raw: JSON.stringify({
    role: 'assistant', content: [value], stop_reason: 'tool_use',
  }, null, 2) })
  return {
    title: '两种协议，怎样共用一个读取工具？',
    hint: 'Chat 的 function.arguments 是 JSON 字符串，Messages 的 tool_use.input 已经是对象。两者都要保留调用 ID。',
    request: messages.value
      ? { model: 'example-model', max_tokens: 256, messages: [question], tools: [{ ...tool, input_schema: schema }] }
      : { model: 'example-model', messages: [question], tools: [{ type: 'function', function: { ...tool, parameters: schema } }] },
    samples: messages.value
      ? [messageSample('工具调用', block), messageSample('参数错误', { ...block, input: {} })]
      : [sample('工具调用', null, [call]), sample('参数错误', null, [{ ...call, function: { ...call.function, arguments: '{' } }])],
  }
})

const raw = ref(lab.value.samples[0].raw)
const error = ref('')
const result = ref<ReturnType<typeof parseResponse>>()
const excerpt = ref('')
const nextRequest = computed(() => {
  const read = result.value?.manualRead
  if (!read || !excerpt.value.trim()) return
  return { ...lab.value.request, messages: [
    ...lab.value.request.messages,
    read.assistant,
    messages.value
      ? { role: 'user', content: [{ type: 'tool_result', tool_use_id: read.id, content: excerpt.value }] }
      : { role: 'tool', tool_call_id: read.id, content: excerpt.value },
  ] }
})

function clearResult() {
  result.value = undefined
  error.value = ''
  excerpt.value = ''
}
function loadSample(value: string) {
  raw.value = value
  clearResult()
}
function parse() {
  try {
    result.value = parseResponse(props.chapter, raw.value, messages.value)
  } catch (cause) {
    if (!(cause instanceof Error)) throw cause
    error.value = cause.message
  }
}
</script>

<template>
  <section class="grid items-start gap-6 py-3 lg:grid-cols-2">
    <div class="grid min-w-0 gap-4 text-sm leading-7 [overflow-wrap:anywhere]">
      <h2 class="text-xl font-semibold">{{ lab.title }}</h2>
      <p>{{ lab.hint }}</p>
      <el-segmented v-if="chapter === 9" v-model="messages" aria-label="工具协议"
        :options="[{ label: 'Chat Completions', value: false }, { label: 'Messages', value: true }]"
        @change="loadSample(lab.samples[0].raw)" />
      <div class="flex flex-wrap gap-1" role="group" aria-label="模拟响应样例">
        <button v-for="item in lab.samples" :key="item.label" :aria-pressed="raw === item.raw"
          class="rounded px-3 py-1 hover:bg-[var(--course-soft)] aria-pressed:bg-[var(--course-wash)] aria-pressed:text-[var(--c-brand)]"
          @click="loadSample(item.raw)">{{ item.label }}</button>
      </div>
      <div class="grid min-w-0 gap-2">
        <label for="lab-response" class="font-semibold">响应体 · 可编辑</label>
        <textarea id="lab-response" v-model="raw" rows="12" autocomplete="off" spellcheck="false"
          class="w-full min-w-0 resize-y rounded-md border border-[var(--course-line)] bg-[var(--course-soft)] p-3 font-mono text-xs leading-5 focus:outline-[var(--c-brand)]"
          @input="clearResult" />
        <p class="text-xs leading-5 text-[var(--course-muted)]">可粘贴脱敏的非流式响应。只在本页解析，不上传、不保存。</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <el-button type="primary" @click="parse"><Play :size="16" />解析响应</el-button>
        <el-button text @click="loadSample(lab.samples[0].raw)"><RotateCcw :size="16" />重置</el-button>
      </div>
      <div aria-live="polite">
        <el-alert v-if="error" type="error" :title="error" :closable="false" />
        <template v-else-if="result">
          <p class="text-emerald-700">{{ result.title }}</p>
          <pre class="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-[var(--course-soft)] p-3 text-xs leading-6"><code>{{ JSON.stringify(result.data, null, 2) }}</code></pre>
        </template>
      </div>
      <div v-if="result?.manualRead" class="grid min-w-0 gap-2">
        <label for="lab-excerpt" class="font-semibold">手动摘录 {{ result.manualRead.path }} 的原文</label>
        <textarea id="lab-excerpt" v-model="excerpt" rows="3" autocomplete="off" placeholder="粘贴一段能说明项目用途的原文"
          class="w-full min-w-0 resize-y rounded-md border border-[var(--course-line)] p-3" />
      </div>
    </div>
    <div class="request grid min-w-0 gap-3">
      <p class="text-xs text-[var(--course-muted)]">模拟报文 · 不联网、不读取文件</p>
      <JsonViewer :value="nextRequest ?? lab.request" :label="nextRequest ? '下一轮请求预览' : messages ? 'POST /v1/messages' : 'POST /v1/chat/completions'"
        :note="nextRequest ? '注意回传协议的角色、调用 ID 和正文。' : '客户端请求体 · 对照模型返回的响应体'" />
    </div>
  </section>
</template>

<style scoped>
.request :deep(pre) { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
