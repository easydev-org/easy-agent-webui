<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import { store } from '$lib/agents.svelte'
  import AgentList from './components/AgentList.svelte'
  import MessageItem from './components/MessageItem.svelte'
  import RequestsPanel from './components/RequestsPanel.svelte'
  import { t } from '$lib/i18n'

  let scroller: HTMLDivElement | undefined = $state()
  let lastLen = 0

  onMount(() => {
    store.start()
  })
  onDestroy(() => store.stop())

  $effect(() => {
    const n = store.items.length
    const liveLen = (store.live?.text?.length ?? 0) + (store.live?.reasoning?.length ?? 0)
    if ((n !== lastLen || liveLen > 0) && scroller) {
      lastLen = n
      queueMicrotask(() => scroller?.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' }))
    }
  })

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void store.send()
    }
  }
</script>

<div class="app">
  <AgentList />
  <main class="main">
    {#if store.current}
      <header class="head">
        <div>
          <div class="title">{store.current.Name || store.current.ID}</div>
          <div class="sub">
            <code>{store.current.ID}</code>
            {#if store.current.Model} · <span>{store.current.Model}</span>{/if}
          </div>
        </div>
        <div class="state">
          <span class="pill" class:online={store.current.Online} class:working={store.current.Activity === 'working'}>
            {t(store.lang, store.current.Online ? (store.current.Activity === 'working' ? 'online · working' : 'online · idle') : 'offline')}
          </span>
          <button class="btn" onclick={() => store.toggleOnline()} disabled={!store.current}>
            {store.current.Online ? t(store.lang, 'go offline') : t(store.lang, 'go online')}
          </button>
          <select
            class="btn"
            aria-label={t(store.lang, 'language')}
            value={store.lang}
            onchange={(e) => store.setLanguage((e.currentTarget as HTMLSelectElement).value as 'zh' | 'en')}
          >
            <option value="en">EN</option>
            <option value="zh">中文</option>
          </select>
        </div>
      </header>

      {#if store.updateAvailable}
        <div class="errbar updatebar">
          <span>{t(store.lang, 'New frontend version available')}</span>
          {#if store.streaming}
            <span class="muted">{t(store.lang, 'finish the current response before reloading')}</span>
          {:else}
            <button class="btn primary" onclick={() => store.reloadForUpdate()}>{t(store.lang, 'reload')}</button>
          {/if}
        </div>
      {/if}
      {#if store.error}
        <div class="errbar">{store.error}</div>
      {/if}

      <div class="chat" bind:this={scroller}>
        {#each store.items as item (item.key)}
          <MessageItem {item} />
        {/each}
        {#if store.live}
          <div class="bubble assistant live">
            <div class="label">{store.streaming ? 'working…' : 'thinking'}</div>
            {#if store.live.reasoning}
              <details class="bubble assistant thinking" open={false}>
                <summary class="label">{t(store.lang, 'thinking')}</summary>
                <div class="pre">{store.live.reasoning}</div>
              </details>
            {/if}
            {#if store.live.text}
              <div class="pre">{store.live.text}</div>
            {/if}
            {#each store.live.tools as tool (tool.callId)}
              <div class="muted mono">tool: {tool.name}</div>
              {#if tool.progress && !tool.output}
                <div class="muted mono">{tool.progress}</div>
              {/if}
              {#if tool.output}
                <div class="pre">{tool.output}</div>
              {/if}
            {/each}
          </div>
        {/if}
        {#if !store.items.length && !store.live}
          <div class="empty">
            {t(store.lang, store.current.Online ? 'No messages yet — send one below.' : 'Offline: send messages to queue them in the inbox; they are drained when the agent goes online.')}
          </div>
        {/if}
      </div>

      <RequestsPanel />

      <footer class="composer">
        <textarea
          placeholder={t(store.lang, store.current.Online ? 'Message the agent…' : 'Offline — message will wait in the inbox…')}
          bind:value={store.draft}
          onkeydown={onKey}
          rows="1"
        ></textarea>
        <button class="btn primary" onclick={() => store.send()} disabled={store.sending || !store.draft.trim()}>
          {store.sending ? t(store.lang, 'sending…') : t(store.lang, 'send')}
        </button>
      </footer>
    {:else}
      <div class="empty pad">{t(store.lang, 'Select or create an agent on the left.')}</div>
    {/if}
  </main>
</div>

<style>
  .app { display: flex; height: 100%; min-height: 0; }
  .main { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .head { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--border); }
  .title { font-weight: 700; font-size: 15px; }
  .sub { font-size: 12px; color: var(--muted); }
  .state { display: flex; gap: 8px; align-items: center; }
  .pill { font-size: 11px; padding: 2px 8px; border-radius: 99px; background: var(--surface); color: var(--muted); border: 1px solid var(--border); }
  .pill.online { color: var(--ok); }
  .pill.online.working { color: #b45309; }
  .btn { font: inherit; font-size: 12px; padding: 4px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); cursor: pointer; }
  .btn.primary { background: var(--primary); color: #fff; border-color: transparent; }
  .btn:disabled { opacity: .5; cursor: default; }
  .errbar { background: color-mix(in srgb, var(--danger) 12%, transparent); color: var(--danger); padding: 6px 14px; font-size: 12px; }
  .updatebar { background: color-mix(in srgb, var(--primary) 12%, transparent); color: var(--fg); display: flex; gap: 10px; align-items: center; }
  .chat { flex: 1; overflow-y: auto; padding: 8px 16px 16px; min-height: 0; }
  .live { border-style: dashed; }
  .empty { color: var(--muted); font-size: 13px; text-align: center; padding: 28px 10px; }
  .empty.pad { padding-top: 60px; }
  .composer { display: flex; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--border); align-items: flex-end; }
  textarea { flex: 1; resize: none; min-height: 36px; max-height: 160px; font: inherit; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--fg); }
  @media (max-width: 720px) { .app { flex-direction: column; } }
</style>
