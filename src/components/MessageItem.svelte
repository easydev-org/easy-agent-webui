<script lang="ts">
  import type { ChatItem } from '$lib/agents.svelte'
  import { store } from '$lib/agents.svelte'
  import { asString, callIdFromResult } from '$lib/format'
  import { t, messageText } from '$lib/i18n'
  import InvokeCard from './InvokeCard.svelte'

  let { item }: { item: ChatItem } = $props()
  let { msg, parsed } = $derived(item)
  let isUser = $derived(msg.role === 'user')
  let [showRaw, setShowRaw] = $state(false)
  let lang = $derived(store.lang)

  let result = $derived(parsed.kind === 'result' ? (parsed.data as Record<string, unknown>) : null)
  let resultCallId = $derived(result ? callIdFromResult(result) : undefined)
  let resultOk = $derived(result ? result.ok === true : false)
  let requestId = $derived(result && typeof result.request_id === 'string' ? result.request_id : '')
  let isResourceRequest = $derived(
    !!result && typeof result.resource_type === 'string' && (result.request_id !== undefined) && result.ok === undefined && result.text === undefined && result.call_id === undefined,
  )
  let isUsageText = $derived(isUser && typeof result?.text === 'string' && parsed.kind === 'text')

  let askQuestions = $derived(
    parsed.kind === 'ask'
      ? ((Array.isArray((parsed.data as Record<string, unknown>)?.questions)
          ? ((parsed.data as Record<string, unknown>).questions as Array<{
              question: string
              header?: string
              options: Array<{ label: string; description?: string } | string>
              multiple?: boolean
              custom?: boolean
            }>)
          : []))
      : [],
  )
</script>

<div class="row" class:user={isUser}>
  {#if parsed.kind === 'text'}
    <div class="bubble user-bubble">{parsed.text}</div>
  {:else if parsed.kind === 'image'}
    <div class="bubble assistant image-msg">
      <div class="label">{t(lang, 'image')}</div>
      <a href={`/files/${(parsed.data?.image_file as string) ?? ''}`} target="_blank" rel="noreferrer">
        <img src={`/files/${(parsed.data?.image_file as string) ?? ''}`} alt={parsed.text ?? 'image'} />
      </a>
      <div class="muted mono">file:{(parsed.data?.image_file as string) ?? ''}{#if parsed.data?.media_type} · {String(parsed.data.media_type)}{/if}</div>
    </div>
  {:else if parsed.kind === 'report'}
    <div class="bubble assistant report">
      <div class="label">{t(lang, 'report')}</div>
      <div class="pre">{parsed.text}</div>
    </div>
  {:else if parsed.kind === 'assistant-text'}
    {#if (parsed.text && parsed.text.trim()) || (parsed.data?.tool_calls as unknown[] | undefined)?.length}
      <details class="bubble assistant thinking" open={false}>
        <summary class="label">{t(lang, 'thinking')}</summary>
        {#if parsed.text && parsed.text.trim()}<div class="pre">{parsed.text}</div>{/if}
        {#if Array.isArray(parsed.data?.tool_calls) && (parsed.data?.tool_calls as unknown[]).length}
          <div class="muted mono">{t(lang, 'tool')}: {(parsed.data?.tool_calls as Array<{ name?: string }>).map((x) => x.name || '').join(', ')}</div>
        {/if}
      </details>
    {/if}
  {:else if parsed.kind === 'tool'}
    {#if parsed.text}
      <details class="bubble assistant tool-result" open={false}>
        <summary class="label">{t(lang, 'tool')} · {String(parsed.data?.name ?? 'tool')}</summary>
        <div class="pre">{parsed.text}</div>
      </details>
    {/if}
  {:else if parsed.kind === 'system'}
    <div class="bubble system-note">
      <div class="label">{t(lang, 'system')}</div>
      <div>{parsed.data?.i18n_key ? messageText(lang, String(parsed.data.i18n_key), parsed.text) : parsed.text}</div>
    </div>
  {:else if parsed.kind === 'ask'}
    <div class="bubble assistant ask">
      <div class="label">{t(lang, 'ask')}</div>
      {#each askQuestions as q}
        <div class="ask-q">
          {#if q.header}<div class="ask-h">{q.header}</div>{/if}
          <div>{q.question}</div>
          {#if Array.isArray(q.options) && q.options.length}
            <ul class="ask-opts">
              {#each q.options as o}
                <li>{typeof o === 'string' ? o : o.label}{#if typeof o === 'object' && o !== null && 'description' in o && o.description}<span class="muted"> — {o.description}</span>{/if}</li>
              {/each}
            </ul>
          {/if}
        </div>
      {/each}
    </div>
  {:else if parsed.kind === 'result' && result}
    {#if result.call_id}
      <InvokeCard callId={String(result.call_id)} ok={resultOk} fallback={result} />
    {:else if result.event_type}
      <div class="bubble event">
        <div class="label">{t(lang, 'event')} · {String(result.event_type)}</div>
        <div class="muted">{String(result.resource_type ?? '')}/{String(result.resource_id ?? '')}</div>
        <pre>{asString(result.payload)}</pre>
      </div>
    {:else if isResourceRequest}
      <div class="bubble result">
        <div class="label">{t(lang, 'resource request')}</div>
        <div><b>{String(result.resource_type)}</b> {String(result.resource_id ?? '')}</div>
        {#if typeof result.reason === 'string' && result.reason}<div class="muted">{result.reason as string}</div>{/if}
        <div class="actions">
          <button class="btn primary" onclick={() => result && store.approve(String(result.request_id ?? ''))}>{t(lang, 'Approve')}</button>
          <button class="btn" onclick={() => result && store.deny(String(result.request_id ?? ''))}>{t(lang, 'Deny')}</button>
        </div>
      </div>
    {:else if result.request_id && result.ok !== undefined}
      <div class="bubble system" class:ok={resultOk} class:bad={!resultOk}>
        <div class="label">{t(lang, 'request result')} · {String(result.status ?? '')}</div>
        <div>{String(result.message ?? (result.error as Record<string, unknown> | undefined)?.message ?? '')}</div>
        <div class="muted">{String(result.resource_type ?? '')} {String(result.resource_id ?? '')}</div>
      </div>
    {:else}
      <div class="bubble result">
        <div class="label">{t(lang, 'result')}</div>
        <pre>{asString(result)}</pre>
      </div>
    {/if}
  {:else}
    <div class="bubble result">
      <div class="label">{msg.role}</div>
      <pre>{asString(parsed.data ?? msg.content)}</pre>
    </div>
  {/if}
  <div class="meta">
    <span>#{msg.seq} · {msg.role}</span>
    <button class="raw" onclick={() => (showRaw = !showRaw)}>{showRaw ? t(lang, 'hide raw') : t(lang, 'raw')}</button>
  </div>
  {#if showRaw}
    <pre class="rawpre">{JSON.stringify(msg.content, null, 2)}</pre>
  {/if}
</div>

<style>
  .row { display: flex; flex-direction: column; gap: 3px; margin: 10px 0; align-items: flex-start; }
  .row.user { align-items: flex-end; }
  .bubble { max-width: min(760px, 92%); padding: 9px 12px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); }
  .user-bubble { background: var(--primary); color: #fff; border-color: transparent; white-space: pre-wrap; }
  .bubble.assistant { background: var(--surface); }
  .bubble.report { border-left: 3px solid var(--ok); }
  .bubble.ask { border-left: 3px solid #a855f7; }
  .bubble.system.ok { border-left: 3px solid var(--ok); }
  .bubble.system.bad { border-left: 3px solid var(--danger); }
  .bubble.event { border-left: 3px solid #0ea5e9; }
  .bubble.thinking { border-left: 3px solid #a1a1aa; background: color-mix(in srgb, var(--surface) 70%, transparent); }
  .bubble.thinking summary { cursor: pointer; list-style: none; }
  .bubble.tool-result { border-left: 3px solid #64748b; background: color-mix(in srgb, var(--surface) 70%, transparent); }
  .bubble.tool-result summary { cursor: pointer; list-style: none; }
  .bubble.system-note { border-left: 3px solid #eab308; background: color-mix(in srgb, #eab308 10%, var(--surface)); }
  .bubble.image-msg { max-width: min(520px, 92%); }
  .bubble.image-msg img { max-width: 100%; max-height: 360px; display: block; border-radius: 8px; margin-bottom: 4px; background: repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0/16px 16px; }
  .mono { font-family: var(--font-mono); font-size: 11px; }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); margin-bottom: 3px; font-weight: 600; }
  .pre { white-space: pre-wrap; word-break: break-word; }
  .muted { color: var(--muted); }
  .ask-q + .ask-q { margin-top: 8px; }
  .ask-h { font-size: 11px; font-weight: 700; color: var(--muted); }
  .ask-opts { margin: 4px 0 0; padding-left: 18px; }
  pre { margin: 4px 0 0; font-size: 12px; overflow-x: auto; white-space: pre-wrap; word-break: break-word; }
  .actions { display: flex; gap: 6px; margin-top: 8px; }
  .btn { font: inherit; font-size: 12px; padding: 4px 10px; border-radius: 7px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); cursor: pointer; }
  .btn.primary { background: var(--primary); color: #fff; border-color: transparent; }
  .meta { display: flex; gap: 6px; font-size: 10px; color: var(--muted); padding: 0 4px; }
  .raw { background: none; border: none; color: var(--muted); cursor: pointer; font-size: 10px; text-decoration: underline; padding: 0; }
  .rawpre { max-width: min(760px, 92%); font-size: 11px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 8px; overflow-x: auto; }
</style>
