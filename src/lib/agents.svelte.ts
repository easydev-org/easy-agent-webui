// Reactive store: agents, current agent, messages, live stream state, open resource requests.
//
// Messages and chain changes arrive as DURABLE frames projected from the core
// event log (GET /v1/agents/{id}/events, SSE). Token deltas and tool progress
// arrive as EPHEMERAL frames (no seq) and are shown only while the step is
// streaming; the persisted step message replaces them. Reconnects resume from
// the last durable `seq` (`?since=`), so nothing durable is missed.
import { api, type Agent, type Message, type ResourceRequest, type StreamFrame } from './api'
import { parseMessage } from './format'
import type { Lang } from './i18n'

export interface ChatItem {
  key: string
  msg: Message
  parsed: ReturnType<typeof parseMessage>
}

export interface LiveTool {
  callId: string
  name: string
  input: string
  output?: string
  progress?: string
}

export interface LiveState {
  stepId: string
  text: string
  reasoning: string
  tools: LiveTool[]
}

const STREAM_EVENTS = [
  'message-added',
  'chain-changed',
  'report-added',
  'usage-updated',
  'status',
  'start-step',
  'text-delta',
  'reasoning-delta',
  'tool-call',
  'tool-input-start',
  'tool-input-delta',
  'tool-input-end',
  'tool-result',
  'finish-step',
  'error',
  'retry',
  'compacted',
  'turn-complete',
  'todo-updated',
  'tool-progress',
]

const GLOBAL_EVENTS = ['connected', 'webui-updated']

class AgentStore {
  agents = $state<Agent[]>([])
  currentId = $state<string>('')
  messages = $state<Message[]>([])
  requests = $state<ResourceRequest[]>([])
  error = $state<string>('')
  loading = $state(false)
  sending = $state(false)
  draft = $state('')
  live = $state<LiveState | null>(null)
  streaming = $state(false)
  // Frontend build the page was loaded with (from /healthz) and the latest
  // build announced by the server; a mismatch offers a reload.
  pageBuild = $state('')
  serverBuild = $state('')
  updateAvailable = $state(false)

  current = $derived(this.agents.find((a) => a.ID === this.currentId) ?? null)
  lang = $derived<Lang>(((this.current?.Language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en'))
  pendingRequests = $derived(this.requests.filter((r) => r.status === 'pending'))
  items = $derived<ChatItem[]>(
    this.messages.map((m) => ({ key: m.id, msg: m, parsed: parseMessage(m) })),
  )

  private timer: ReturnType<typeof setInterval> | null = null
  private lastCount = -1
  private es: EventSource | null = null
  private esAgent = ''
  private lastSeq = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private ges: EventSource | null = null
  private greconnect: ReturnType<typeof setTimeout> | null = null

  async refreshAgents() {
    try {
      this.agents = await api.agents()
      if (!this.currentId && this.agents.length) {
        this.currentId = this.agents[0].ID
      }
      this.requests = await api.requests()
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
    }
  }

  async selectAgent(id: string) {
    this.currentId = id
    this.connectStream(id)
    await this.loadMessages(true)
  }

  async loadMessages(force = false) {
    if (!this.currentId) return
    try {
      const msgs = await api.messages(this.currentId)
      if (force || msgs.length !== this.lastCount) {
        this.messages = msgs
        this.lastCount = msgs.length
      }
      const agents = await api.agents()
      this.agents = agents
      this.requests = await api.requests()
      this.error = ''
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
    }
  }

  start() {
    if (this.timer) return
    this.connectGlobal()
    this.refreshAgents().then(() => {
      if (this.currentId) {
        this.connectStream(this.currentId)
        void this.loadMessages(true)
      }
    })
    // Agents/requests list refresh (light); messages come from the SSE stream.
    this.timer = setInterval(() => {
      void this.refreshAgents()
      if (!this.es && this.currentId) this.connectStream(this.currentId)
    }, 5000)
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.disconnectStream()
    if (this.greconnect) clearTimeout(this.greconnect)
    if (this.ges) {
      this.ges.close()
      this.ges = null
    }
  }

  // connectGlobal subscribes to GET /v1/events: the connected handshake
  // (carrying the served webui build) and webui-updated notifications.
  connectGlobal() {
    if (this.ges) return
    const es = new EventSource(api.globalEventsURL())
    this.ges = es
    for (const name of GLOBAL_EVENTS) {
      es.addEventListener(name, (e) => {
        try {
          const f = JSON.parse((e as MessageEvent).data) as StreamFrame
          this.onGlobalFrame(f)
        } catch {
          /* ignore */
        }
      })
    }
    es.onerror = () => {
      if (this.ges === es) {
        es.close()
        this.ges = null
        this.greconnect = setTimeout(() => this.connectGlobal(), 1500)
      }
    }
  }

  private onGlobalFrame(f: StreamFrame) {
    const build = String(f.params?.build || '')
    if (f.event === 'connected') {
      this.serverBuild = build
      if (!this.pageBuild) {
        this.pageBuild = build
      } else if (build && this.pageBuild !== build) {
        this.updateAvailable = true
      }
      return
    }
    if (f.event === 'webui-updated') {
      if (build) this.serverBuild = build
      if (this.pageBuild && build && build !== this.pageBuild) {
        this.updateAvailable = true
      }
    }
  }

  // reloadForUpdate reloads the page to pick up the new frontend build.
  reloadForUpdate() {
    location.reload()
  }

  private disconnectStream() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.es) {
      this.es.close()
      this.es = null
    }
  }

  // connectStream opens (or re-opens) the SSE stream for one agent, resuming
  // durable frames from lastSeq.
  connectStream(id: string) {
    if (!id) return
    if (this.esAgent !== id) {
      this.esAgent = id
      this.lastSeq = 0
      this.live = null
      this.streaming = false
    }
    this.disconnectStream()
    const url = api.eventsURL(id, this.lastSeq || undefined)
    const es = new EventSource(url)
    this.es = es
    for (const name of STREAM_EVENTS) {
      es.addEventListener(name, (e) => {
        try {
          const frame = JSON.parse((e as MessageEvent).data) as StreamFrame
          this.onFrame(id, frame)
        } catch {
          /* ignore malformed frame */
        }
      })
    }
    es.onerror = () => {
      // EventSource auto-reconnects with the SAME url (stale since); close and
      // reconnect ourselves so the resume anchor advances.
      if (this.es === es) {
        es.close()
        this.es = null
        this.reconnectTimer = setTimeout(() => {
          if (this.currentId === id) this.connectStream(id)
        }, 1000)
      }
    }
  }

  private onFrame(id: string, f: StreamFrame) {
    if (id !== this.currentId) return
    const p = f.params || {}
    if (f.seq && f.seq > this.lastSeq) this.lastSeq = f.seq

    switch (f.event) {
      case 'status': {
        const typ = String(p.type || '')
        this.streaming = typ === 'busy'
        if (typ === 'idle') this.live = null
        break
      }
      case 'start-step':
        this.live = { stepId: String(p.message_id || ''), text: '', reasoning: '', tools: [] }
        break
      case 'text-delta':
        if (!this.live) this.live = { stepId: String(p.message_id || ''), text: '', reasoning: '', tools: [] }
        this.live.text += String(p.text || '')
        break
      case 'reasoning-delta':
        if (!this.live) this.live = { stepId: String(p.message_id || ''), text: '', reasoning: '', tools: [] }
        this.live.reasoning += String(p.text || '')
        break
      case 'tool-call': {
        if (!this.live) this.live = { stepId: String(p.message_id || ''), text: '', reasoning: '', tools: [] }
        const cid = String(p.toolCallId || p.id || '')
        if (!this.live.tools.some((t) => t.callId === cid)) {
          this.live.tools = [...this.live.tools, { callId: cid, name: String(p.toolName || 'tool'), input: String(p.input || '') }]
        }
        break
      }
      case 'tool-result': {
        if (!this.live) break
        const cid = String(p.toolCallId || '')
        const out = (p.output as Record<string, unknown> | undefined)?.content
        this.live.tools = this.live.tools.map((t) =>
          t.callId === cid ? { ...t, output: typeof out === 'string' ? out : JSON.stringify(out ?? '') } : t,
        )
        break
      }
      case 'tool-progress': {
        if (!this.live) break
        const cid = String(p.toolCallId || p.call_id || '')
        const msg = p.message != null ? String(p.message) : undefined
        const pct = p.percent != null ? `${p.percent}%` : undefined
        const text = [pct, msg].filter(Boolean).join(' · ') || JSON.stringify(p.metadata ?? {})
        this.live.tools = this.live.tools.map((t) =>
          t.callId === cid ? { ...t, progress: text } : t,
        )
        break
      }
      case 'finish-step':
        break
      case 'compacted':
        // Durable compaction checkpoint appended to the chain.
        void this.loadMessages(true)
        break
      case 'todo-updated':
        // Todo list changed (durable todo.set event).
        void this.refreshAgents()
        break
      case 'message-added':
      case 'chain-changed':
        // Durable state change: reload the projected message chain and clear
        // the live step bubble (the persisted message supersedes it).
        if (f.event === 'message-added' && String(p.role || '') === 'assistant') this.live = null
        if (f.event === 'chain-changed') this.live = null
        void this.loadMessages(true)
        break
      case 'report-added':
        void this.loadMessages(true)
        break
      case 'turn-complete':
        this.live = null
        void this.loadMessages(true)
        break
      case 'error':
        this.error = String(p.message || p.error || 'stream error')
        break
    }
  }

  async toggleOnline() {
    const a = this.current
    if (!a) return
    try {
      if (a.Online) await api.offline(a.ID)
      else await api.online(a.ID)
      await this.refreshAgents()
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
    }
  }

  async createAgent(id: string, name: string) {
    this.loading = true
    try {
      const a = await api.createAgent({ id, name, online: false })
      this.agents = [...this.agents.filter((x) => x.ID !== a.ID), a]
      this.currentId = a.ID
      this.connectStream(a.ID)
      await this.loadMessages(true)
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
    } finally {
      this.loading = false
    }
  }

  async setLanguage(lang: Lang) {
    const a = this.current
    if (!a) return
    try {
      await api.setLanguage(a.ID, lang)
      await this.refreshAgents()
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
    }
  }

  async send() {
    const text = this.draft.trim()
    const a = this.current
    if (!text || !a || this.sending) return
    this.sending = true
    try {
      await api.send(a.ID, text)
      this.draft = ''
      await this.loadMessages(true)
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
    } finally {
      this.sending = false
    }
  }

  async approve(id: string, resourceId?: string) {
    try {
      await api.approve(id, resourceId ? { resource_id: resourceId } : {})
      await this.refreshAgents()
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
    }
  }

  async deny(id: string) {
    try {
      await api.deny(id)
      await this.refreshAgents()
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
    }
  }
}

export const store = new AgentStore()
