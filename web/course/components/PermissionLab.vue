<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, RotateCcw, X } from '@lucide/vue'
import JsonViewer from './JsonViewer.vue'
import { projectIntro } from './readmeExcerpt'

const tool = ref('read_file')
const path = ref('README.md')
const draft = ref('这是一门动手学习 Agent 的中文课程。')
const files = ref(new Map([['README.md', projectIntro]]))
const audit = ref<{ name: string; path: string; status: string; executed: boolean; result?: string }[]>([])
const reading = computed(() => tool.value === 'read_file')
const allowed = computed(() => path.value === (reading.value ? 'README.md' : 'docs/describe.md'))
function decide(approve: boolean) {
  const executed = allowed.value && approve
  const status = !allowed.value ? '越界，自动拒绝' : approve ? '已批准' : '用户拒绝'
  if (executed && !reading.value) files.value.set(path.value, draft.value)
  audit.value.unshift({ name: tool.value, path: path.value, status, executed,
    result: executed ? files.value.get(path.value) : undefined })
}
function reset() {
  audit.value = []
  files.value.delete('docs/describe.md')
  tool.value = 'read_file'
  path.value = 'README.md'
  draft.value = '这是一门动手学习 Agent 的中文课程。'
}
</script>

<template>
  <section class="grid items-start gap-6 py-4 lg:grid-cols-2">
    <div class="grid min-w-0 gap-4 text-sm leading-7">
      <h2 class="text-xl font-semibold">这次操作可以执行吗？</h2>
      <p>练习仓库只允许读 README.md、写 docs/describe.md。先检查工具和路径，再决定是否批准本次操作。</p>
      <el-segmented v-model="tool" :options="['read_file', 'write_file']" aria-label="请求工具"
        @change="path = reading ? 'README.md' : 'docs/describe.md'" />
      <label>请求路径<el-input v-model="path" aria-label="请求路径" /></label>
      <label v-if="!reading">写入预览<el-input v-model="draft" type="textarea" :rows="3" aria-label="写入预览" /></label>
      <p v-if="!allowed" class="text-amber-700 dark:text-amber-300">超出范围，人工审批也不能放行。</p>
      <div class="flex flex-wrap gap-2">
        <el-button v-if="allowed" type="primary" :disabled="!reading && !draft.trim()" @click="decide(true)"><Check :size="16" />批准本次</el-button>
        <el-button @click="decide(false)"><X :size="16" />{{ allowed ? '拒绝' : '记录越界拒绝' }}</el-button>
        <el-button text @click="reset"><RotateCcw :size="16" />重置</el-button>
      </div>
      <p aria-live="polite">处理器执行 {{ audit.filter(item => item.executed).length }} 次 · {{ audit[0]?.status ?? '等待审批' }}</p>
    </div>
    <JsonViewer :value="{ 文件: Object.fromEntries(files), 审批记录: audit }" label="练习仓库与读回结果" note="内存模拟 · 不访问本机文件" />
  </section>
</template>
