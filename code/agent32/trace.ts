export interface TraceEvent { at: string; sequence: number; type: string; detail: Record<string, unknown> }
export class TraceBus {
  private sequence = 0
  private readonly listeners = new Set<(event: TraceEvent) => void>()
  subscribe(listener: (event: TraceEvent) => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  emit(type: string, detail: Record<string, unknown> = {}): TraceEvent {
    const event = { at: new Date().toISOString(), sequence: ++this.sequence, type, detail }
    for (const listener of this.listeners) listener(event)
    return event
  }
}

export interface Evaluation { passed: boolean; missing: string[]; emptyDescription: boolean }
export function evaluateDelivery(events: TraceEvent[], description: string): Evaluation {
  const required = ['clone_repo', 'read_readme', 'write_description', 'readback_description']
  const missing: string[] = []
  let cursor = 0
  for (const step of required) {
    const index = events.findIndex((event, i) => i >= cursor && event.type === step &&
      (step === 'clone_repo' || step === 'write_description' ? event.detail.status === 'succeeded' : true))
    if (index === -1) missing.push(step)
    else cursor = index + 1
  }
  return { passed: missing.length === 0 && Boolean(description.trim()), missing, emptyDescription: !description.trim() }
}
