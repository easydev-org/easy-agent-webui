// Typed HTTP client for the easy-agent core API (prototype).

export interface Agent {
  ID: string
  Name: string
  Model: string
  SystemPrompt: string
  Online: boolean
  Activity: string
  Language?: string
}

export interface Message {
  id: string
  agent_id: string
  seq: number
  prev_id: string
  role: string
  content: Record<string, unknown>
}

export interface Invocation {
  call_id: string
  agent_id: string
  service_id: string
  resource_type: string
  resource_id: string
  method: string
  args: Record<string, unknown>
  status: string
  result?: Record<string, unknown> | null
  error?: Record<string, unknown> | null
  ui?: {
    card?: string
    detail?: string
    base?: string
    version?: string
    height?: number
  }
}

// One SSE frame from GET /v1/agents/{id}/events.
// Durable frames carry seq > 0 (projections of the event log, replayable);
// ephemeral frames have seq == 0 (live-only: deltas, tool progress, status).
export interface StreamFrame {
  event: string
  seq?: number
  at?: number
  params: Record<string, unknown>
}

export interface ResourceRequest {
  id: string
  agent_id: string
  resource_type: string
  resource_id: string
  reason: string
  scope: string
  role: string
  ttl_seconds: number
  status: string
  created_at?: string
  error?: string
}

const base = ''

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(base + path, init)
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = await res.json()
      if (j?.error) msg = typeof j.error === 'string' ? j.error : JSON.stringify(j.error)
    } catch {
      /* ignore */
    }
    throw new Error(`${res.status} ${msg}`)
  }
  return res.json() as Promise<T>
}

function post<T>(path: string, body?: unknown): Promise<T> {
  return json<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export const api = {
  agents: () => json<Agent[]>('/v1/agents'),
  createAgent: (req: {
    id: string
    name?: string
    model?: string
    system_prompt?: string
    online?: boolean
  }) => post<Agent>('/v1/agents', req),
  agent: (id: string) => json<Agent>(`/v1/agents/${encodeURIComponent(id)}`),
  online: (id: string) => post<Agent>(`/v1/agents/${encodeURIComponent(id)}/online`),
  setLanguage: (id: string, language: 'zh' | 'en') =>
    post<Agent>(`/v1/agents/${encodeURIComponent(id)}/language`, { language }),
  offline: (id: string) => post<Agent>(`/v1/agents/${encodeURIComponent(id)}/offline`),
  messages: (id: string) => json<Message[]>(`/v1/agents/${encodeURIComponent(id)}/messages`),
  eventsURL: (id: string, since?: number) =>
    `/v1/agents/${encodeURIComponent(id)}/events${since ? `?since=${since}` : ''}`,
  globalEventsURL: () => '/v1/events',
  send: (id: string, text: string) =>
    post<{ ok: boolean }>(`/v1/agents/${encodeURIComponent(id)}/send`, { text }),
  reports: (id: string) =>
    json<Record<string, unknown>[]>(`/v1/agents/${encodeURIComponent(id)}/reports`),
  plan: (id: string) =>
    json<{ plan: { todos?: unknown[] } | null }>(`/v1/agents/${encodeURIComponent(id)}/plan`),
  invocations: (id: string) =>
    json<Invocation[]>(`/v1/agents/${encodeURIComponent(id)}/invocations`),
  invocation: (callId: string) =>
    json<Invocation>(`/v1/invocations/${encodeURIComponent(callId)}`),
  requests: () => json<ResourceRequest[]>('/v1/resource-requests'),
  approve: (id: string, body: Record<string, unknown> = {}) =>
    post<{ status: string }>(`/v1/resource-requests/${encodeURIComponent(id)}/approve`, {
      decided_by: 'console',
      ...body,
    }),
  deny: (id: string, reason = '') =>
    post<{ status: string }>(`/v1/resource-requests/${encodeURIComponent(id)}/deny`, {
      decided_by: 'console',
      reason,
    }),
}
