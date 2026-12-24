<script lang="ts">
  import { store } from '$lib/agents.svelte'
  import { t } from '$lib/i18n'

  let newId = $state('')
  let newName = $state('')
  let creating = $state(false)

  async function create() {
    const id = newId.trim()
    if (!id) return
    creating = true
    await store.createAgent(id, newName.trim() || id)
    newId = ''
    newName = ''
    creating = false
  }
</script>

<aside class="side">
  <div class="brand">EasyAgent</div>
  <div class="label">{t(store.lang, 'agents')}</div>
  <div class="agents">
    {#each store.agents as a}
      <button
        class="agent"
        class:active={a.ID === store.currentId}
        onclick={() => store.selectAgent(a.ID)}
      >
        <span class="dot" class:online={a.Online} class:working={a.Activity === 'working'}></span>
        <span class="txt">
          <span class="name">{a.Name || a.ID}</span>
          <span class="sub">{t(store.lang, a.Online ? (a.Activity === 'working' ? 'online · working' : 'online · idle') : 'offline')}</span>
        </span>
      </button>
    {/each}
    {#if !store.agents.length}
      <div class="empty">{t(store.lang, 'no agents yet')}</div>
    {/if}
  </div>
  <div class="new">
    <input placeholder={t(store.lang, 'agent id')} bind:value={newId} />
    <input placeholder={t(store.lang, 'name (optional)')} bind:value={newName} />
    <button onclick={create} disabled={creating || !newId.trim()}>{t(store.lang, 'create agent')}</button>
  </div>
</aside>

<style>
  .side { width: 232px; border-right: 1px solid var(--border); display: flex; flex-direction: column; padding: 12px 10px; gap: 8px; min-height: 0; }
  .brand { font-weight: 700; font-size: 15px; }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); }
  .agents { display: flex; flex-direction: column; gap: 2px; overflow: auto; flex: 1; min-height: 0; }
  .agent { display: flex; gap: 7px; align-items: center; background: none; border: 1px solid transparent; border-radius: 8px; padding: 6px 7px; cursor: pointer; text-align: left; color: var(--fg); font: inherit; width: 100%; }
  .agent:hover { background: var(--surface); }
  .agent.active { background: var(--surface); border-color: var(--border); }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: #9ca3af; flex: none; }
  .dot.online { background: var(--ok); }
  .dot.online.working { background: #f59e0b; }
  .txt { display: flex; flex-direction: column; min-width: 0; }
  .name { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sub { font-size: 11px; color: var(--muted); }
  .empty { color: var(--muted); font-size: 12px; padding: 6px; }
  .new { display: flex; flex-direction: column; gap: 5px; border-top: 1px solid var(--border); padding-top: 8px; }
  .new input { font: inherit; font-size: 12px; padding: 5px 7px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); color: var(--fg); }
  .new button { font: inherit; font-size: 12px; padding: 5px 8px; border-radius: 7px; border: none; background: var(--primary); color: #fff; cursor: pointer; }
  .new button:disabled { opacity: .5; cursor: default; }
  @media (max-width: 720px) { .side { width: 100%; border-right: none; border-bottom: 1px solid var(--border); max-height: 40vh; } }
</style>
