<script setup lang="ts">
import { Bot, SquareTerminal, UserRound } from '@lucide/vue'

defineProps<{ step: number }>()
defineEmits<{ select: [step: number] }>()

const nodes = [
  { label: '你', icon: UserRound, receives: [4] },
  { label: '模型', icon: Bot, receives: [1, 3] },
  { label: '本地程序', icon: SquareTerminal, receives: [2] },
]
const connections = [
  [{ step: 1, label: '提出任务' }, { step: 4, label: '返回简介' }],
  [{ step: 2, label: '请求读取' }, { step: 3, label: '回传原文' }],
]
const arc = 'M8 25 Q80 -10 152 25'
</script>

<template>
  <div class="flow" role="group" aria-label="模型与本地程序的交互步骤">
    <template v-for="(node, i) in nodes" :key="node.label">
      <div class="node" :class="{ receiving: node.receives.includes(step) }">
        <component :is="node.icon" :stroke-width="1.7" aria-hidden="true" class="size-6 sm:size-8" />
        {{ node.label }}
      </div>
      <div v-if="connections[i]" class="flex min-w-0 flex-col gap-2 sm:gap-3">
        <button v-for="edge in connections[i]" :key="edge.step" class="edge" type="button"
          :aria-pressed="edge.step === step" :aria-label="'第 ' + edge.step + ' 步，' + edge.label"
          @click="$emit('select', edge.step)">
          <span><span class="mr-1 hidden font-mono sm:inline">0{{ edge.step }}</span>{{ edge.label }}</span>
          <svg aria-hidden="true" viewBox="0 0 160 32" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
            <path :d="arc" />
            <path d="m146 15 6 10-12 1" />
            <path v-if="edge.step === step" class="packet" :d="arc" pathLength="1" />
          </svg>
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.flow {
  display: grid;
  grid-template-columns: auto 1fr auto 1fr auto;
  align-items: center;
  gap: 15px;
  margin: 27px auto 28px;
  width: min(736px, 100%);
  text-align: center;
}
.node {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: .375rem;
  width: 90px;
  height: 90px;
  border: 1px solid var(--track);
  border-radius: 18%;
  background: var(--course-bg);
  font-size: 15px;
  font-weight: 600;
}
.receiving {
  color: var(--c-brand);
  border-color: var(--course-sky);
  box-shadow: 0 0 0 5px color-mix(in srgb, var(--course-sky) 9%, transparent);
}
.edge {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 14px;
  color: var(--course-muted);
}
.edge svg { width: 100%; height: 30px; color: light-dark(#95b4c1, #628fa5); }
.edge > span { align-self: center; white-space: nowrap; }
@media (width < 800px) {
  .flow { gap: 8px; }
  .node { width: 68px; height: 74px; font-size: 14px; }
  .edge { font-size: 13px; }
  .edge svg { height: 19px; }
}
@media (max-width: 520px) {
  .flow { gap: 6px; }
  .node { width: 60px; height: 68px; font-size: 12px; }
  .edge { font-size: 12px; }
}
@media (max-width: 365px) {
  .node { width: 53px; }
  .flow { gap: 3px; }
}
.edge path { vector-effect: non-scaling-stroke; stroke-width: 1.5; }
.edge:last-child { flex-direction: column-reverse; }
.edge:last-child svg { transform: rotate(180deg); }
.edge[aria-pressed="true"] { color: var(--c-brand); font-weight: 600; }
.edge:hover, .edge:hover svg, .edge[aria-pressed="true"] svg { color: var(--c-brand); }
.edge[aria-pressed="true"] path { stroke-width: 2; }
.edge .packet {
  stroke-width: 9;
  stroke-dasharray: .001 2;
  opacity: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .packet { animation: travel 1s ease-in-out; }
}
@keyframes travel {
  from { stroke-dashoffset: 0; }
  10%, 85% { opacity: 1; }
  to { stroke-dashoffset: -1; }
}
</style>
