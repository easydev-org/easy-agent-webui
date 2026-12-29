// zh/en UI + system-message localization. The active language follows the
// agent's working language (agents.language: 'zh' | 'en'), which also drives
// the language of core-generated system messages.
export type Lang = 'zh' | 'en'

const dict: Record<string, Record<Lang, string>> = {
  'agents': { zh: '智能体', en: 'agents' },
  'no agents yet': { zh: '还没有智能体', en: 'no agents yet' },
  'agent id': { zh: '智能体 ID', en: 'agent id' },
  'name (optional)': { zh: '名称（可选）', en: 'name (optional)' },
  'create agent': { zh: '创建智能体', en: 'create agent' },
  'online · working': { zh: '在线 · 工作中', en: 'online · working' },
  'online · idle': { zh: '在线 · 空闲', en: 'online · idle' },
  'offline': { zh: '离线', en: 'offline' },
  'go offline': { zh: '下线', en: 'go offline' },
  'go online': { zh: '上线', en: 'go online' },
  'No messages yet — send one below.': { zh: '还没有消息，在下方发送一条。', en: 'No messages yet — send one below.' },
  'Offline: send messages to queue them in the inbox; they are drained when the agent goes online.': { zh: '离线：发送的消息会先进入信箱排队，智能体上线后处理。', en: 'Offline: send messages to queue them in the inbox; they are drained when the agent goes online.' },
  'Select or create an agent on the left.': { zh: '在左侧选择或创建一个智能体。', en: 'Select or create an agent on the left.' },
  'Message the agent…': { zh: '给智能体发消息…', en: 'Message the agent…' },
  'Offline — message will wait in the inbox…': { zh: '离线 — 消息会在信箱中等待…', en: 'Offline — message will wait in the inbox…' },
  'sending…': { zh: '发送中…', en: 'sending…' },
  'send': { zh: '发送', en: 'send' },
  'Resource requests': { zh: '资源申请', en: 'Resource requests' },
  'Approve': { zh: '批准', en: 'Approve' },
  'Deny': { zh: '拒绝', en: 'Deny' },
  'thinking': { zh: '思考', en: 'thinking' },
  'report': { zh: '汇报', en: 'report' },
  'ask': { zh: '提问', en: 'ask' },
  'image': { zh: '图片', en: 'image' },
  'event': { zh: '事件', en: 'event' },
  'result': { zh: '结果', en: 'result' },
  'system': { zh: '系统', en: 'system' },
  'resource request': { zh: '资源申请', en: 'resource request' },
  'request result': { zh: '申请结果', en: 'request result' },
  'hide raw': { zh: '收起原始数据', en: 'hide raw' },
  'raw': { zh: '原始数据', en: 'raw' },
  'language': { zh: '语言', en: 'language' },
  'New frontend version available': { zh: '前端有新版本可用', en: 'New frontend version available' },
  'finish the current response before reloading': { zh: '当前回复结束后再刷新', en: 'finish the current response before reloading' },
  'reload': { zh: '刷新页面', en: 'reload' },
  // core system messages (mirrors coreMessages in easy-agent-core/internal/core/i18n.go)
  'stop.requires_report': {
    zh: '如果你想停止工作，必须调用 report 工具做最终汇报。',
    en: 'If you want to stop working, you must call the report tool to deliver the final report.',
  },
  'checker.plain_text': {
    zh: 'CHECKER：不允许只输出纯文本而不调用工具。你现在必须调用一个工具：用 report(content) 结束，用 ask(question) 提问，或用 resource(...) 行动。可以有思考，但每一步都必须有工具调用。',
    en: 'CHECKER: plain text without a tool call is not allowed. You must call a tool now: use report(content) to finish, ask(question) to ask the user, or resource(...) to act. Thinking is fine, but a tool call is required in every step.',
  },
}

export function t(lang: string | undefined, key: string): string {
  const l: Lang = (lang || '').toLowerCase().startsWith('zh') ? 'zh' : 'en'
  const row = dict[key]
  if (!row) return key
  return row[l] || row.en || key
}

export function messageText(lang: string | undefined, key: string, fallback?: string): string {
  const l: Lang = (lang || '').toLowerCase().startsWith('zh') ? 'zh' : 'en'
  const row = dict[key]
  if (!row) return fallback || key
  return row[l] || fallback || row.en || key
}
