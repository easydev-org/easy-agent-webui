<script lang="ts">
  // Renders one invocation result. If the resource service declared a UI card
  // for (resource_type, method), mount its iframe bundle (ui.base) and hand it
  // the invocation via postMessage `card-data`; otherwise show a JSON fallback.
  import { onMount } from 'svelte'
  import { api, type Invocation } from '$lib/api'
  import { asString } from '$lib/format'

  let {
    callId,
    ok,
    fallback,
  }: { callId: string; ok: boolean; fallback?: Record<string, unknown> } = $props()

  let inv = $state<Invocation | null>(null)
  let err = $state('')
  let iframe: HTMLIFrameElement | undefined = $state()
  let height = $state(180)
  let ready = $state(false)
  let baseLoaded = $state(false)

  function frameSrc(i: Invocation): string {
    const ui = i.ui || {}
    const sep = (ui.base || '').includes('?') ? '&' : '?'
    return `${ui.base || ''}index.html${sep}theme=light#/card/${encodeURIComponent(ui.card || '')}?call_id=${encodeURIComponent(i.call_id)}`
  }

  function postData() {
    if (!iframe?.contentWindow || !inv) return
    iframe.contentWindow.postMessage({ type: 'card-data', data: inv }, '*')
  }

  function onMessage(ev: MessageEvent) {
    if (!iframe || ev.source !== iframe.contentWindow) return
    const m = ev.data || {}
    if (m.type === 'card-height' && typeof m.height === 'number') {
      height = Math.max(60, Math.min(1200, m.height))
    }
    if (m.type === 'card-ready') {
      ready = true
      postData()
    }
  }

  onMount(() => {
    let alive = true
    window.addEventListener('message', onMessage)
    api
      .invocation(callId)
      .then((i) => {
        if (!alive) return
        inv = i
        if (i.ui?.height) height = i.ui.height
        if (i.ui?.card && i.ui?.base) {
          // iframe onload is the reliable point to push card-data; in dev the
          // bundle may also send card-ready (handled above).
          queueMicrotask(() => {
            baseLoaded = true
          })
        }
      })
      .catch((e) => {
        if (alive) err = e instanceof Error ? e.message : String(e)
      })
    return () => {
      alive = false
      window.removeEventListener('message', onMessage)
    }
  })

  let data = $derived(fallback ?? (inv as unknown as Record<string, unknown> | null) ?? {})
  let r = $derived((data?.result as Record<string, unknown> | undefined) ?? null)
  let e = $derived((data?.error as Record<string, unknown> | undefined) ?? null)
</script>

{#if err}
  <div class="card err"><div class="label">invocation</div>{err}</div>
{:else if inv?.ui?.card && inv?.ui?.base}
  <div class="card frame-wrap" style={`height:${height}px`}>
    {#if !baseLoaded}<div class="fallback">loading card…</div>{/if}
    {#if baseLoaded}
      <iframe
        bind:this={iframe}
        title={`card ${inv.ui.card}`}
        src={frameSrc(inv)}
        onload={postData}
        sandbox="allow-scripts allow-same-origin"
      ></iframe>
    {/if}
  </div>
{:else}
  <div class="card" class:ok={ok} class:bad={!ok}>
    <div class="label">
      invoke · {inv?.resource_type ?? String(data?.resource_type ?? '')}/{inv?.resource_id ?? String(data?.resource_id ?? '')} · {inv?.method ?? String(data?.method ?? '')}
      {#if ok}<span class="pill ok">ok</span>{:else}<span class="pill bad">failed</span>{/if}
    </div>
    {#if r}
      <pre>{asString(r)}</pre>
    {:else if e}
      <pre class="errtext">{asString(e)}</pre>
    {:else}
      <pre>{asString(data)}</pre>
    {/if}
  </div>
{/if}

<style>
  .card { max-width: min(760px, 92%); border: 1px solid var(--border); border-radius: 12px; background: var(--surface); padding: 8px 10px; }
  .card.ok { border-left: 3px solid var(--ok); }
  .card.bad, .card.err { border-left: 3px solid var(--danger); }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); margin-bottom: 4px; font-weight: 600; display: flex; gap: 6px; align-items: center; }
  .pill { font-size: 10px; padding: 0 6px; border-radius: 99px; text-transform: none; }
  .pill.ok { background: color-mix(in srgb, var(--ok) 15%, transparent); color: var(--ok); }
  .pill.bad { background: color-mix(in srgb, var(--danger) 15%, transparent); color: var(--danger); }
  pre { margin: 0; font-size: 12px; white-space: pre-wrap; word-break: break-word; overflow-x: auto; }
  .errtext { color: var(--danger); }
  .frame-wrap { padding: 0; overflow: hidden; width: min(760px, 92%); }
  iframe { width: 100%; height: 100%; border: 0; display: block; background: transparent; }
  .fallback { padding: 8px 10px; font-size: 12px; color: var(--muted); }
</style>
