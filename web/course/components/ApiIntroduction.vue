<script setup lang="ts">
import { ArrowRight, SlidersHorizontal } from '@lucide/vue'
import { isConfigured, type ModelConfig } from './modelConfig'

defineProps<{ config?: ModelConfig }>()
defineEmits<{ configure: []; start: [] }>()

const request = `POST /v1/chat/completions
Content-Type: application/json
Authorization: Bearer <已隐藏>

{
  "model": "example-model",
  "messages": [{
    "role": "user",
    "content": "写一句简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。"
  }]
}`
const response = `HTTP/1.1 200 OK
Content-Type: application/json

{
  "choices": [{
    "message": {
      "role": "assistant",
      "content": "这门课带你从一次 API 调用开始构建 Agent。"
    },
    "finish_reason": "stop"
  }]
}`
</script>

<template>
  <div class="grid gap-4 leading-7">
    <h2 class="text-lg font-semibold">一段 README 怎样变成一句简介？</h2>
    <p>上一章你自己读原文、写简介。这次把起草交给模型。API 约定了程序把问题发到哪里、用什么格式发送，以及从哪里读回答。网页或终端里的 <code>curl</code> 就是发出请求的客户端。</p>
    <div class="grid min-w-0 gap-3 lg:grid-cols-2">
      <figure v-for="(packet, index) in [request, response]" :key="index" class="min-w-0 overflow-hidden rounded-lg bg-[var(--course-code)] text-sky-50">
        <figcaption class="border-b border-white/10 px-4 py-2 text-xs leading-6 text-sky-200">
          {{ index ? '服务返回 · 模拟响应节选' : '客户端发送 · Chat Completions 示例' }}
        </figcaption>
        <pre class="whitespace-pre-wrap px-4 py-3 text-xs leading-5"><code>{{ packet }}</code></pre>
      </figure>
    </div>
    <div class="grid gap-2 text-sm leading-6">
      <p><strong>读请求。</strong>第一行的 <code>POST</code> 表示向指定路径提交数据。接下来的请求头说明数据格式和调用者身份。空行后的 JSON 是请求体，<code>model</code> 选模型，<code>messages</code> 里有用户（<code>user</code>）的问题和原文。</p>
      <p><strong>读响应。</strong>HTTP 状态码 <code>200</code> 表示请求成功。沿着 <code>choices[0].message.content</code> 找到助手（<code>assistant</code>）写的草稿。对照原文看看它漏了什么。此时模型只收到了摘录，简介还没有写入文件。</p>
      <p>上例一次返回整段正文。网页发起真实请求时默认开启流式输出（<code>stream: true</code>），浏览器会把每次收到的 <code>choices[0].delta.content</code> 依次拼成回答。第 07 章会逐条拆解这些事件。</p>
    </div>
    <h3 class="mt-2 text-lg font-semibold">准备第一次请求</h3>
    <dl class="grid gap-3 text-sm leading-6">
      <div><dt>服务基址 · Base URL</dt><dd>从服务商的接口文档复制，例如 <code>https://api.example.com/v1</code>。网页会补上 <code>/chat/completions</code>。</dd></div>
      <div><dt>模型名 · Model ID</dt><dd>从可用模型列表复制准确的 ID，替换请求体里占位的 <code>example-model</code>。</dd></div>
      <div><dt>密钥 · API Key</dt><dd>在服务商的开发者控制台创建允许浏览器调用的限额测试密钥。网页将它放进 <code>Authorization</code> 请求头，别粘贴到问题里。本机免密服务可留空。</dd></div>
    </dl>
    <p class="text-sm leading-6 text-[var(--course-muted)]" aria-live="polite">
      真实调用可能按输入和输出的文本单位（Token）计费。
      <template v-if="isConfigured(config)">已配置 <strong>{{ config?.model }}</strong>。先核对请求，再决定是否发送。</template>
      <template v-else>{{ config ? '基址和模型名已保存，请重新填写密钥。' : '在「模型配置」里选择厂商，核对基址并填好模型名和密钥。初次使用可保留默认参数，直接在同一页点击「发送测试」。' }}暂时没有服务也可以用模拟示例完成本章。</template>
    </p>
    <div class="flex flex-wrap gap-3">
      <el-button :type="isConfigured(config) ? 'default' : 'primary'" @click="$emit('configure')">
        <SlidersHorizontal :size="16" />{{ isConfigured(config) ? '修改模型配置' : '模型配置' }}
      </el-button>
      <el-button :type="isConfigured(config) ? 'primary' : 'default'" @click="$emit('start')">
        {{ isConfigured(config) ? '查看请求' : '先用模拟示例' }}<ArrowRight :size="16" />
      </el-button>
    </div>
  </div>
</template>

<style scoped>
dl > div { display: grid; grid-template-columns: 10rem 1fr; gap: .75rem; }
dt { color: var(--c-brand); font-weight: 600; }
@media (max-width: 639px) {
  dl > div { grid-template-columns: 1fr; gap: 0; }
}
</style>
