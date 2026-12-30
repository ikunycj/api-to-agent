<script setup lang="ts">
import { computed, ref } from 'vue'
import { Play, RotateCcw } from '@lucide/vue'
import JsonViewer from './JsonViewer.vue'
import { courseRoute, projectIntro } from './readmeExcerpt'

const props = defineProps<{ chapter: number }>()
const panel = ref('请求')
const requireSource = ref(false)
const includeEvidence = ref(true)
const system = '只根据 README.md 摘录回答。引用支持回答的原文，材料不足时写“未核实”。'
const excerpt = computed(() => 'README.md 摘录\n' + projectIntro + (includeEvidence.value ? courseRoute : ''))

const samples = [
  { temperature: 0.2, replies: ['先搭建 Agent Loop，再加入权限检查。', '权限检查在执行循环之后引入。', '先搭建 Agent Loop，再加入权限检查。'] },
  { temperature: 0.8, replies: ['先让工具调用循环跑起来，随后再检查调用权限。', '先完成权限检查，再引入执行循环。', '先搭建 Agent Loop，再加入权限检查。'] },
]
const groupIndex = ref(0)
const runIndex = ref(0)
const limit = ref(32)
const description = [
  '这是一门动手实践的中文 Agent 课程。',
  '你会从原始 HTTP 请求开始，写出 Agent Loop，',
  '最后交给 CL',
  'I 完成文件交付。',
]
const request = computed(() => {
  const model = 'example-model'
  if (props.chapter === 4) {
    return { model, messages: [
      ...(requireSource.value ? [{ role: 'system', content: system }] : []),
      { role: 'user', content: excerpt.value + '\n课程从哪里开始？' },
    ] }
  }
  if (props.chapter === 5) {
    return { model, temperature: samples[groupIndex.value].temperature, messages: [
      { role: 'user', content: excerpt.value + '\n用一句话概括执行循环与权限检查的学习顺序。' },
    ] }
  }
  return { model, max_tokens: props.chapter === 6 ? limit.value : 128, stream: props.chapter === 7, messages: [
    { role: 'user', content: excerpt.value + '\n请写一段项目简介，依次说明项目定位、课程起点和进阶目标。' },
  ] }
})
const response = computed(() => {
  let content: string
  if (props.chapter === 4) {
    content = !requireSource.value ? '课程从 HTTP 请求开始。'
      : includeEvidence.value ? '课程从 HTTP 请求开始。原文是「课程从原始 HTTP 请求开始」。'
        : '未核实。摘录只说明这是一个中文 Agent 学习项目，没有交代课程起点。'
  } else if (props.chapter === 5) {
    content = samples[groupIndex.value].replies[runIndex.value]
  } else {
    content = limit.value === 32 ? description[0] : description.join('')
  }
  return { choices: [{ index: 0, message: { role: 'assistant', content },
    finish_reason: props.chapter === 6 && limit.value === 32 ? 'length' : 'stop' }] }
})

// 这里从已经分好的 SSE 事件开始，保留只有角色、没有正文的事件。
const events = [
  { delta: { role: 'assistant', content: '' }, finish_reason: null },
  ...description.map(content => ({ delta: { content }, finish_reason: null })),
  { delta: {}, finish_reason: 'stop' },
]
const step = ref(0)
const received = computed(() => events.slice(0, step.value))
const assembled = computed(() => received.value.map(({ delta }) => 'content' in delta ? delta.content : '').join(''))
const reason = computed(() => received.value.at(-1)?.finish_reason)
const done = computed(() => step.value === events.length + 1)
const stream = computed(() => {
  const lines = received.value.map(event => 'data: ' + JSON.stringify({ choices: [{ index: 0, ...event }] }))
  if (done.value) lines.push('data: [DONE]')
  return lines.join('\n\n')
})
</script>

<template>
  <section class="grid items-start gap-6 py-3 lg:grid-cols-2">
    <div class="grid min-w-0 gap-4 text-sm leading-7">
      <template v-if="chapter === 4">
        <h2 class="text-xl font-semibold">删去一句原文，还能确定起点吗？</h2>
        <p>先加上要求引用原文的 system 消息，再删去介绍学习路线的句子。比较同一个问题下的回答。</p>
        <div class="grid gap-1">
          <el-checkbox v-model="requireSource">加入 system 引用要求</el-checkbox>
          <el-checkbox v-model="includeEvidence">保留 README 中介绍学习路线的原句</el-checkbox>
        </div>
        <p class="whitespace-pre-line rounded-lg bg-[var(--course-paper)] px-4 py-3">{{ excerpt }}</p>
      </template>

      <template v-else-if="chapter === 5">
        <h2 class="text-xl font-semibold">哪次只换了措辞，哪次改了事实？</h2>
        <p>固定模型、README 摘录和提问，只改采样参数 temperature。点选一条回答查看报文。</p>
        <div v-for="(group, g) in samples" :key="group.temperature">
          <h3 class="pb-1 font-semibold">{{ g === 0 ? 'A' : 'B' }} 组 · temperature = {{ group.temperature }}</h3>
          <button v-for="(reply, i) in group.replies" :key="i" :aria-pressed="g === groupIndex && i === runIndex"
            class="flex w-full items-baseline gap-3 rounded px-3 py-1.5 text-left hover:bg-[var(--course-soft)] aria-pressed:bg-[var(--course-wash)] aria-pressed:text-[var(--c-brand)]"
            @click="groupIndex = g; runIndex = i">
            <span class="font-mono text-xs">{{ g === 0 ? 'A' : 'B' }}{{ i + 1 }}</span>{{ reply }}
          </button>
        </div>
        <p class="text-[var(--course-muted)]">以上为手写样例，不能据此推断参数与错误率的关系。实测前请确认所用模型和模式支持该参数。</p>
      </template>

      <template v-else-if="chapter === 6">
        <h2 class="text-xl font-semibold">句号后面还少了什么？</h2>
        <p>简介要依次说明项目定位、课程起点和进阶目标。切换输出上限，核对末尾的内容和结束原因。</p>
        <div class="flex flex-wrap items-center gap-3">
          <code>max_tokens</code>
          <el-segmented v-model="limit" :options="[32, 128]" aria-label="输出上限" />
        </div>
        <p class="text-[var(--course-muted)]">两个上限仅用于对照模拟响应。实际能输出多少字取决于模型和文本。</p>
      </template>

      <template v-else>
        <h2 class="text-xl font-semibold">当 CLI 拆成两段到达</h2>
        <p>沿用上一章的请求，开启 stream。每次接收一个服务器发送事件（SSE），只把 delta.content 追加到正文。</p>
        <div class="flex flex-wrap items-center gap-2">
          <el-button type="primary" :disabled="done" @click="step++; panel = '响应'"><Play :size="16" />下一条事件</el-button>
          <el-button text @click="step = 0; panel = '请求'"><RotateCcw :size="16" />重置</el-button>
          <span class="ml-auto font-mono text-xs">{{ step }} / {{ events.length + 1 }}</span>
        </div>
        <div aria-live="polite" class="grid gap-2">
          <h3 class="font-semibold">本地拼接的正文</h3>
          <p class="min-h-20 break-words">{{ assembled || (step ? '首条事件只确定了角色，正文仍为空。' : '等待第一条事件。') }}</p>
          <p v-if="done">收到 [DONE]，流已结束。生成的结束原因在上一条事件里。</p>
          <p v-else-if="reason">第 {{ step }} 条事件没有正文，只给出 finish_reason = {{ reason }}。还剩流结束标记。</p>
          <p v-else>尚未收到 finish_reason，不能确认生成结束。</p>
        </div>
      </template>

      <div v-if="chapter !== 7" aria-live="polite" class="grid gap-2 border-t border-[var(--course-line)] pt-4">
        <h3 class="font-semibold">模拟回答 · finish_reason = {{ response.choices[0].finish_reason }}</h3>
        <p class="break-words">{{ response.choices[0].message.content }}</p>
        <p v-if="chapter === 4" class="text-[var(--course-muted)]">
          {{ includeEvidence ? '在摘录中找到课程起点，核对回答是否符合原文。' : '摘录里已没有学习路线。检查回答是否仍然断言起点。' }}
        </p>
        <p v-else-if="chapter === 5" class="text-[var(--course-muted)]">
          {{ groupIndex === 1 && runIndex === 1 ? '这次颠倒了执行循环与权限检查的学习顺序，属于事实偏差。' : '顺序与 README 相符。再找一条措辞不同、意思相同的回答。' }}
        </p>
        <p v-else class="text-[var(--course-muted)]">
          {{ limit === 32 ? 'length 表示此例触及上限，缺少课程起点和进阶目标。' : 'stop 表示本次正常结束。三项都已出现，仍需回到原文核实。' }}
        </p>
      </div>
    </div>

    <div class="grid min-w-0 gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <el-segmented v-model="panel" :options="['请求', '响应']" aria-label="查看报文" />
        <span class="text-xs text-[var(--course-muted)]">模拟报文 · 无网络请求</span>
      </div>
      <JsonViewer v-if="panel === '请求'" :value="request" label="POST /v1/chat/completions" note="客户端发送的请求体" />
      <JsonViewer v-else-if="chapter !== 7" :value="response" label="模拟响应" note="观察 choices[0].message 与 finish_reason" />
      <div v-else class="overflow-hidden rounded-lg bg-[var(--course-code)] text-white">
        <h3 class="border-b border-white/10 bg-white/5 px-4 py-3 font-mono text-xs">text/event-stream</h3>
        <pre class="min-h-[250px] whitespace-pre-wrap break-all p-4 text-xs leading-5"><code>{{ stream || '等待事件…' }}</code></pre>
      </div>
    </div>
  </section>
</template>
