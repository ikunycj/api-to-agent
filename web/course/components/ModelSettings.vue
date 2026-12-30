<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { ArrowRight, ChevronDown, Eye, EyeOff, RotateCcw, Save, Send, SlidersHorizontal, Square, Trash2, X } from '@lucide/vue'
import { isConfigured, parameters, parseBase, providers, storageKey, tokenField, validParameter, type ModelConfig, type Options } from './modelConfig'
import { useChatRequest } from '../composables/useChatRequest'

const props = defineProps<{ config?: ModelConfig; preview: boolean }>()
const emit = defineEmits<{ close: []; saved: [config: ModelConfig | undefined] }>()
const dialog = ref<HTMLDialogElement>()
const showAdvanced = ref(false)
const advancedPanel = ref<HTMLElement>()
const replyPanel = ref<HTMLElement>()
const base = ref(props.config?.base ?? '')
const model = ref(props.config?.model ?? '')
const apiKey = ref(props.config?.apiKey ?? '')
const showKey = ref(false)
const keyAction = computed(() => showKey.value ? '隐藏密钥' : '显示密钥')
const stream = ref(props.config?.stream ?? true)
const error = ref('')
const address = computed(() => parseBase(base.value))
const provider = computed(() => providers.find(p => p.base === address.value?.base) ?? providers[0])
const advanced = ref<Partial<Record<keyof Options, number | ''>>>({ ...props.config?.options })
const customCount = computed(() => Object.values(advanced.value).filter(value => value !== '').length + (stream.value ? 0 : 1))
const prompt = ref('请用一句话解释什么是大模型 API。')
const { send, response, loading, error: testError, reset } = useChatRequest()
watch([base, model, apiKey, stream, advanced, prompt], () => {
  error.value = ''
  reset()
}, { deep: true })
onMounted(() => dialog.value?.showModal())

function selectProvider(value: string) {
  editAddress(value)
  model.value = ''
}

function editAddress(value: string) {
  if (parseBase(value)?.base !== address.value?.base) {
    apiKey.value = ''
    showKey.value = false
  }
  base.value = value
}

async function toggleAdvanced() {
  showAdvanced.value = !showAdvanced.value
  await nextTick()
  if (showAdvanced.value) advancedPanel.value?.scrollIntoView({ block: 'nearest' })
}

function showError(id: string, message: string) {
  error.value = message
  nextTick(() => document.getElementById(id)?.focus())
}

function validate() {
  error.value = ''
  if (!address.value) {
    return showError('model-base', '填写 HTTPS 基址，本机可用 HTTP。请去掉接口名、账号、参数和锚点。')
  }
  if (!model.value.trim()) {
    return showError('model-id', '请填写服务支持的模型 ID。')
  }
  const options: Options = {}
  const config = { base: address.value.base, model: model.value.trim(), apiKey: apiKey.value.trim(), stream: stream.value, options }
  if (/[^!-~]/.test(config.apiKey) || !isConfigured(config)) {
    return showError('model-key', '请填写有效的 API Key，只粘贴密钥本身，去掉 Bearer 前缀。')
  }
  for (const field of parameters) {
    const value = advanced.value[field.key]
    if (value === undefined || value === '') continue
    if (!validParameter(field, value)) {
      showAdvanced.value = true
      return showError('model-' + field.key, field.label + '超出范围。' + field.hint)
    }
    options[field.key] = value
  }
  return config
}

function test() {
  const config = validate()
  if (!config) return
  if (!prompt.value.trim()) return showError('model-prompt', '请填写测试提示词。')
  send(config, prompt.value)
  nextTick(() => replyPanel.value?.scrollIntoView({ block: 'nearest' }))
}

function save() {
  if (loading.value) return
  const config = validate()
  if (config) persist(config)
}

function persist(config?: ModelConfig) {
  try {
    if (config) localStorage.setItem(storageKey, JSON.stringify(config))
    else localStorage.removeItem(storageKey)
  } catch {
    error.value = '无法更新本地配置，请检查浏览器是否允许此网站存储数据。'
    return
  }
  emit('saved', config)
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="model-title" class="model-dialog" @close="emit('close')">
    <form class="flex min-w-0 flex-col text-sm leading-6" autocomplete="off" novalidate @submit.prevent="save">
      <header class="flex items-center justify-between border-b border-[var(--course-line)] px-4 py-2 sm:px-6 sm:py-3">
        <h2 id="model-title" class="flex items-center gap-2 text-xl font-semibold">
          <SlidersHorizontal :size="19" class="text-[var(--c-brand)]" />模型配置
        </h2>
        <button type="button" class="course-icon" aria-label="关闭模型配置" @click="dialog?.close()"><X :size="19" /></button>
      </header>
      <div class="grid min-h-0 grid-cols-1 overflow-y-auto md:grid-cols-2 md:overflow-hidden">
        <div class="grid min-w-0 content-start gap-2 px-4 py-3 sm:gap-3 sm:px-6 sm:py-5 md:overflow-y-auto">
          <label class="grid min-w-0 gap-1 font-medium">厂商
            <select :value="provider.base" @change="selectProvider(($event.target as HTMLSelectElement).value)">
              <option v-for="item in providers" :key="item.base" :value="item.base">{{ item.name }}</option>
            </select>
          </label>
          <div class="grid min-w-0 gap-1">
            <label for="model-base" class="font-medium">服务基址 · Base URL</label>
            <input id="model-base" :value="base" type="text" inputmode="url" placeholder="https://api.example.com/v1"
              autocapitalize="off" spellcheck="false" @input="editAddress(($event.target as HTMLInputElement).value)" />
            <p class="text-xs leading-5 text-[var(--course-muted)] [overflow-wrap:anywhere]">
              {{ address ? 'POST ' + address.base + '/chat/completions' : '填写服务商提供的基址，保留版本号，省略 /chat/completions。' }}
            </p>
          </div>
          <label class="grid min-w-0 gap-1 font-medium">模型名 · Model ID
            <input id="model-id" v-model="model" placeholder="从服务商的模型列表复制模型 ID" autocapitalize="off" spellcheck="false" />
          </label>
          <div class="grid min-w-0 gap-1">
            <label for="model-key" class="font-medium">API Key · 密钥{{ address?.local ? '（本机免密可留空）' : '' }}</label>
            <div class="relative">
              <input id="model-key" v-model="apiKey" :type="showKey ? 'text' : 'password'" autocomplete="new-password"
                autocapitalize="off" spellcheck="false" :disabled="!address" :placeholder="address ? '只填写密钥，不含 Bearer' : '先确认服务基址'" />
              <button type="button" class="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-[var(--course-muted)] hover:text-[var(--c-brand)] disabled:opacity-50"
                :disabled="!apiKey" :aria-label="keyAction" :title="keyAction" aria-controls="model-key" @click="showKey = !showKey">
                <EyeOff v-if="showKey" :size="17" /><Eye v-else :size="17" />
              </button>
            </div>
          </div>
          <div class="flex items-center justify-between gap-2 border-t border-[var(--course-line)]">
            <button type="button" class="flex min-h-11 flex-1 items-center gap-2 font-medium text-[var(--c-brand)] hover:text-[var(--c-brand-light)]"
              :aria-expanded="showAdvanced" aria-controls="model-advanced" @click="toggleAdvanced">
              <ChevronDown :size="16" class="transition-transform" :class="{ 'rotate-180': showAdvanced }" />高级
              <span v-if="customCount" class="text-xs font-normal text-[var(--course-muted)]">已调整 {{ customCount }} 项</span>
            </button>
            <button v-if="showAdvanced" type="button" class="inline-flex min-h-11 items-center gap-1 text-[var(--c-brand)]" @click="advanced = {}; stream = true">
              <RotateCcw :size="14" />恢复默认
            </button>
          </div>
          <div v-show="showAdvanced" id="model-advanced" ref="advancedPanel" class="grid min-w-0 scroll-mb-4 gap-3">
            <div class="flex min-h-11 items-center justify-between gap-2">
              <label for="model-stream" class="cursor-pointer font-medium">流式输出 <code class="ml-1 text-xs text-[var(--c-brand)]">stream</code></label>
              <el-switch id="model-stream" v-model="stream" aria-label="流式输出" />
            </div>
            <label v-for="field in parameters" :key="field.key" class="grid min-w-0 grid-cols-[1fr_5rem] items-center gap-2 sm:grid-cols-[1fr_6rem]">
              <span class="min-w-0">
                <span class="font-medium">{{ field.label }}</span>
                <code class="ml-1.5 inline-block max-w-full text-xs text-[var(--c-brand)] [overflow-wrap:anywhere]">{{ field.key === 'maxTokens' ? tokenField(address?.base ?? '') : field.key === 'timeout' ? '秒' : field.key }}</code>
                <span class="mt-0.5 block text-xs leading-5 text-[var(--course-muted)]">{{ field.hint }}</span>
              </span>
              <input :id="'model-' + field.key" v-model.number="advanced[field.key]" type="number" :min="field.min" :max="field.max" :step="field.step"
                :aria-label="field.label" :placeholder="field.key === 'timeout' ? '60' : '默认'" />
            </label>
            <p class="text-xs leading-5 text-[var(--course-muted)]">
              生成参数留空时由服务决定。建议每次只改温度或核采样中的一项。
            </p>
          </div>
        </div>
        <div class="grid min-w-0 grid-cols-1 content-start gap-3 border-t border-[var(--course-line)] px-4 py-3 sm:px-6 sm:py-5 md:overflow-y-auto md:border-t-0 md:border-l">
          <label class="grid min-w-0 gap-1 font-medium">测试提示词
            <textarea id="model-prompt" v-model="prompt" rows="2" class="min-h-16 resize-y md:min-h-28" :disabled="loading" placeholder="输入一条测试消息" />
          </label>
          <div class="flex flex-wrap items-center gap-3">
            <el-button v-if="loading" native-type="button" @click="reset"><Square :size="14" />停止等待</el-button>
            <el-button v-else native-type="button" plain type="primary" @click="test"><Send :size="15" />发送测试</el-button>
            <p class="min-w-40 flex-1 text-xs leading-5 text-[var(--course-muted)]">使用当前配置发送真实请求，可能产生费用。测试不会保存配置。</p>
          </div>
          <div ref="replyPanel" aria-live="polite" class="mt-1 grid min-h-36 min-w-0 scroll-mb-4 content-start gap-2 border-t border-[var(--course-line)] pt-4">
            <p class="font-medium">模型回复</p>
            <p v-if="!loading && !response && !testError" class="text-[var(--course-muted)]">暂无回复</p>
            <p v-if="loading" class="text-[var(--course-muted)]">{{ response?.answer ? '正在接收回复…' : '正在等待模型回复…' }}</p>
            <p v-else-if="response" class="flex flex-wrap justify-between gap-1 text-xs tabular-nums">
              <strong :class="testError ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'">{{ testError ? '响应异常' : '测试成功' }}</strong>
              <span>HTTP {{ response.status }} · {{ response.elapsed }} ms</span>
            </p>
            <p v-if="testError" role="alert" class="text-rose-700 dark:text-rose-300">{{ testError }}</p>
            <p v-if="response?.answer" class="whitespace-pre-wrap [overflow-wrap:anywhere]">{{ response.answer }}</p>
            <details v-if="response && testError" class="min-w-0 text-xs">
              <summary class="cursor-pointer">响应原文</summary>
              <pre class="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{{ response.raw || '（空响应体）' }}</pre>
            </details>
          </div>
        </div>
      </div>
      <p v-if="error" role="alert" class="px-4 py-2 text-rose-700 sm:px-6 dark:text-rose-300">{{ error }}</p>
      <footer class="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--course-line)] px-4 py-3 sm:px-6">
        <button v-if="config" type="button" aria-label="清除配置" title="清除配置"
          class="mr-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-1 text-[var(--course-muted)] hover:text-rose-600" @click="persist()">
          <Trash2 :size="15" /><span class="max-[375px]:hidden">清除配置</span>
        </button>
        <el-button native-type="button" @click="dialog?.close()">取消</el-button>
        <el-button type="primary" native-type="submit" :disabled="loading">
          <template v-if="preview">保存并查看请求 <ArrowRight :size="16" /></template>
          <template v-else><Save :size="16" />保存配置</template>
        </el-button>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.model-dialog {
  width: min(54rem, 100% - 1.5rem);
  max-width: none;
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 0;
  border-radius: 12px;
  background: var(--course-bg);
  color: var(--course-ink);
  overscroll-behavior: contain;
}
.model-dialog::backdrop { background: rgb(8 27 41 / 45%); }
.model-dialog form { max-height: calc(100dvh - 2rem); }
.model-dialog :is(input:not([type=checkbox]), select, textarea) {
  width: 100%;
  min-width: 0;
  border: 1px solid var(--course-line);
  border-radius: 8px;
  padding: 9px 12px;
  font-weight: 400;
  background: var(--course-paper);
}
#model-key { padding-right: 2.75rem; }
.model-dialog select { appearance: auto; }
.model-dialog :is(input, textarea)::placeholder { color: var(--course-muted); }
@media (max-width: 375px) {
  .model-dialog footer .el-button { padding-inline: 9px; }
}
</style>
