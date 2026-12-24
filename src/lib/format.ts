// Small helpers to turn agent message content into human-friendly cards.

import type { Message } from './api'

export type CardKind =
  | 'text'
  | 'assistant-text'
  | 'report'
  | 'ask'
  | 'todo'
  | 'result'
  | 'event'
  | 'image'
  | 'ask-answer'
  | 'tool'
  | 'system'
  | 'unknown'

export interface ParsedMessage {
  kind: CardKind
  text?: string
  data?: Record<string, unknown>
}

export function parseMessage(m: Message): ParsedMessage {
  const c = m.content || {}
  if (m.role === 'user') {
    if (typeof c.image_file === 'string' && c.image_file) return { kind: 'image', text: typeof c.text === 'string' ? c.text : undefined, data: c }
    if (c.system === true) return { kind: 'system', text: typeof c.text === 'string' ? c.text : undefined, data: c }
    if (typeof c.text === 'string') return { kind: 'text', text: c.text }
    if (c.call_id || c.ok !== undefined) return { kind: 'result', data: c }
    if (c.event_type) return { kind: 'event', data: c }
    if (c.request_id || c.status) return { kind: 'result', data: c }
    return { kind: 'unknown', data: c }
  }
  if (m.role === 'assistant') {
    if (typeof c.content === 'string') return { kind: 'report', text: c.content, data: c }
    if (c.kind === 'ask') return { kind: 'ask', data: c }
    if (typeof c.text === 'string' || Array.isArray(c.tool_calls)) {
      // Assistant text is shown as THINKING in the UI (both text-delta and
      // thinking-delta); in the DB it stays a `text` block so the next request
      // is unchanged (keeps the provider prompt cache hit).
      return { kind: 'assistant-text', text: typeof c.text === 'string' ? c.text : '', data: c }
    }
    if (typeof c.content === 'string') return { kind: 'report', text: c.content, data: c }
    return { kind: 'unknown', data: c }
  }
  if (m.role === 'tool') return { kind: 'tool', text: typeof c.content === 'string' ? c.content : undefined, data: c }
  return { kind: 'unknown', data: c }
}

export function callIdFromResult(data?: Record<string, unknown>): string | undefined {
  if (!data) return undefined
  return typeof data.call_id === 'string' ? data.call_id : undefined
}

export function fmtTime(s?: string): string {
  if (!s) return ''
  const d = new Date(s.replace(' ', 'T') + (s.includes('Z') ? '' : 'Z'))
  if (Number.isNaN(d.getTime())) return s
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function asString(v: unknown): string {
  if (v === null || v === undefined) return ''
  return typeof v === 'string' ? v : JSON.stringify(v, null, 2)
}
