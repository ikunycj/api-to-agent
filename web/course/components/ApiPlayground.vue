<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Send, SlidersHorizontal } from '@lucide/vue'
import JsonViewer from './JsonViewer.vue'
import { chatBody, isConfigured, type ModelConfig } from './modelConfig'
import { useChatRequest } from '../composables/useChatRequest'
import { courseRoute, projectIntro } from './readmeExcerpt'

const props = defineProps<{ config?: ModelConfig }>()
defineEmits<{ configure: [] }>()
const excerpt = projectIntro + courseRoute
const samples = [
  {
    question: '请根据这段 README.md 原文写一句项目简介。原文：' + excerpt,
    answer: '这门中文实践课带你从原始 HTTP 请求开始，逐步搭建能交付项目简介的 Agent。',
  },
  {
    question: '请根据这段 README.md 原文，用一句话介绍基础篇和进阶篇各自要做什么。原文：' + excerpt,
    answer: '先理解模型请求与工具循环，接着组织任务协作，最后用 CLI 交付。',
  },
]
const mode = ref(isConfigured(props.config) ? '真实请求' : '模拟示例')
const live = computed(() => mode.value === '真实请求')
const sample = ref(0)
const question = ref(samples[0].question)
const panel = ref('请求')
const { loading, error, response, send: requestChat, reset } = useChatRequest()

const format = ref('Chat Completions')
const protocol = computed(() => live.value ? 'Chat Completions' : format.value)
const path = computed(() => {
  if (live.value && props.config) return new URL(props.config.base).pathname.replace(/\/$/, '') + '/chat/completions'
  return protocol.value === 'Responses' ? '/v1/responses' : protocol.value === 'Messages' ? '/v1/messages' : '/v1/chat/completions'
})
const bodyPath = computed(() => protocol.value === 'Responses' ? 'output 中的 message → content 中的 output_text.text'
  : protocol.value === 'Messages' ? 'content 中的 text 块 → text' : 'choices[0].message.content')
const request = computed(() => {
  if (live.value && props.config) return chatBody(props.config, question.value)
  const name = 'example-model'
  const input = live.value ? question.value : samples[sample.value].question
  if (protocol.value === 'Responses') return { model: name, input }
  const messages = [{ role: 'user', content: input }]
  return protocol.value === 'Messages' ? { model: name, messages, max_tokens: 256 } : { model: name, messages }
})
const simulated = computed(() => {
  const text = samples[sample.value].answer
  if (protocol.value === 'Responses') return { output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] }
  if (protocol.value === 'Messages') return { role: 'assistant', content: [{ type: 'text', text }], stop_reason: 'end_turn' }
  return { choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] }
})
const answer = computed(() => live.value ? response.value?.answer : samples[sample.value].answer)

watch(() => props.config, config => {
  mode.value = isConfigured(config) ? '真实请求' : '模拟示例'
})
watch([mode, () => props.config, question, sample], () => {
  reset()
  panel.value = '请求'
})
watch(response, result => { if (result) panel.value = '响应' })

function send() {
  if (!props.config || !isConfigured(props.config) || !live.value || loading.value) return
  if (!question.value.trim()) {
    error.value = '请填写要发送的问题。'
    return
  }
  panel.value = '请求'
  requestChat(props.config, question.value)
}
</script>

<template>
  <section class="grid items-start gap-6 py-3 lg:grid-cols-2">
    <div class="grid min-w-0 gap-4 text-sm leading-7">
      <h2 class="text-xl font-semibold">请模型写一句项目简介</h2>
      <el-segmented v-model="mode" :options="['模拟示例', '真实请求']" :disabled="loading" aria-label="请求方式" />
      <template v-if="!live">
        <p>同一段原文分别放在 messages 或 input 里。对照三个接口，下一章继续用 Chat Completions。</p>
        <label class="grid gap-1">API 格式<select v-model="format" class="min-h-11 rounded-md border border-[var(--course-line)] bg-[var(--course-paper)] px-3"><option>Chat Completions</option><option>Responses</option><option>Messages</option></select></label>
        <p class="break-words">正文位置　<code>{{ bodyPath }}</code></p>
        <el-segmented v-model="sample" :options="[{ label: '介绍项目', value: 0 }, { label: '介绍学习路线', value: 1 }]" aria-label="示例问题" />
        <p class="rounded-lg bg-[var(--course-paper)] px-4 py-3">{{ samples[sample].question }}</p>
      </template>
      <template v-else>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="min-w-0 [overflow-wrap:anywhere]">{{ config?.model || '尚未配置模型' }}</strong>
          <el-button :disabled="loading" :type="isConfigured(config) ? 'default' : 'primary'" @click="$emit('configure')">
            <SlidersHorizontal :size="15" />模型配置
          </el-button>
        </div>
        <p v-if="!isConfigured(config)">{{ config ? '请先补充 API Key。' : '请先配置支持 Chat Completions 的服务。' }}</p>
        <p v-if="config" class="text-xs leading-6 text-[var(--course-muted)] [overflow-wrap:anywhere]">
          <code>POST {{ config.base }}/chat/completions</code><br />
          {{ config.apiKey ? 'Authorization: Bearer [已隐藏]' : '未携带密钥' }}
        </p>
        <label>问题 <el-input v-model="question" type="textarea" :rows="5" :disabled="loading" aria-label="问题" /></label>
        <p class="text-[var(--course-muted)]">浏览器将把问题和其中的摘录直接发送至上方服务，可能产生费用。请核对地址和内容，勿发送私密资料。</p>
        <el-button class="justify-self-start" type="primary" :disabled="!isConfigured(config)" :loading="loading" @click="send">
          <Send v-if="!loading" :size="16" />{{ loading ? (answer ? '正在接收回复' : '等待响应') : '发送请求' }}
        </el-button>
      </template>
      <div aria-live="polite" class="grid min-w-0 gap-2">
        <el-alert v-if="error" type="warning" :closable="false" :title="error" />
        <template v-if="answer">
          <h3 class="border-t border-[var(--course-line)] pt-4 font-semibold">{{ live ? '模型回复' : '模拟回复' }}</h3>
          <p class="whitespace-pre-wrap [overflow-wrap:anywhere]">{{ answer }}</p>
          <p v-if="!loading" class="text-[var(--course-muted)]">回到请求里的 README 摘录，核对回答中的每个要点。模型看到了哪段原文？谁把它放进了请求？</p>
        </template>
      </div>
    </div>
    <div class="grid min-w-0 gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <el-segmented v-model="panel" :options="['请求', '响应']" aria-label="查看报文" />
        <span class="text-xs text-[var(--course-muted)]">{{ !live ? '模拟报文 · 无网络请求' : response ? 'HTTP ' + response.status : loading ? '正在请求模型' : '请求预览 · 尚未发送' }}</span>
      </div>
      <JsonViewer v-if="panel === '请求'" :value="request" :label="'POST ' + path" note="客户端发送的 JSON 请求体" />
      <JsonViewer v-else-if="!live" :value="simulated" label="模拟响应 · HTTP 200" note="响应中只有简介草稿，尚未写入文件。" />
      <div v-else-if="response" class="overflow-hidden rounded-lg bg-[var(--course-code)] text-white">
        <h3 class="border-b border-white/10 bg-white/5 px-4 py-3 font-mono text-xs">HTTP {{ response.status }} · 响应原文</h3>
        <pre class="max-h-[430px] overflow-auto whitespace-pre-wrap p-4 font-mono text-xs leading-6 [overflow-wrap:anywhere]"><code>{{ loading ? '正在接收事件流…' : response.raw || '（空响应体）' }}</code></pre>
      </div>
      <p v-else class="text-sm text-[var(--course-muted)]">{{ loading ? '正在等待模型响应。' : '发送请求后，可在这里查看 HTTP 状态和响应原文。' }}</p>
    </div>
  </section>
</template>
