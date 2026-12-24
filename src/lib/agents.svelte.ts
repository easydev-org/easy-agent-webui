// Reactive store: agents, current agent, messages, open resource requests.
// Polling is simple and robust for the prototype; SSE can replace it later.
import { api, type Agent, type Message, type ResourceRequest } from './api'
import { parseMessage } from './format'
import type { Lang } from './i18n'

export interface ChatItem {
  key: string
  msg: Message
  parsed: ReturnType<typeof parseMessage>
}

class AgentStore {
  agents = $state<Agent[]>([])
  currentId = $state<string>('')
  messages = $state<Message[]>([])
  requests = $state<ResourceRequest[]>([])
  error = $state<string>('')
  loading = $state(false)
  sending = $state(false)
  draft = $state('')

  current = $derived(this.agents.find((a) => a.ID === this.currentId) ?? null)
  lang = $derived<Lang>(((this.current?.Language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en'))
  pendingRequests = $derived(this.requests.filter((r) => r.status === 'pending'))
  items = $derived<ChatItem[]>(
    this.messages.map((m) => ({ key: m.id, msg: m, parsed: parseMessage(m) })),
  )

  private timer: ReturnType<typeof setInterval> | null = null
  private lastCount = -1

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
    this.refreshAgents().then(() => this.loadMessages(true))
    this.timer = setInterval(() => {
      void this.refreshAgents()
      void this.loadMessages()
    }, 1500)
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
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
