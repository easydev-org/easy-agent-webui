<script lang="ts">
  import { store } from '$lib/agents.svelte'
  import { fmtTime } from '$lib/format'
  import { t } from '$lib/i18n'

  let open = $state(true)
</script>

{#if store.requests.length}
  <div class="panel">
    <button class="head" onclick={() => (open = !open)}>
      <span>{t(store.lang, 'Resource requests')}</span>
      {#if store.pendingRequests.length}<span class="badge">{store.pendingRequests.length}</span>{/if}
      <span class="chev">{open ? '▾' : '▸'}</span>
    </button>
    {#if open}
      <div class="list">
        {#each store.requests.slice(0, 20) as r}
          <div class="req status-{r.status}">
            <div class="line">
              <b>{r.resource_type}</b>
              <code>{r.resource_id || '—'}</code>
              <span class="status">{r.status}</span>
              <span class="who">{r.agent_id}</span>
              <span class="time">{fmtTime(r.created_at)}</span>
            </div>
            {#if r.reason}<div class="reason">{r.reason}</div>{/if}
            {#if r.status === 'pending'}
              <div class="row">
                <input class="rid" placeholder="resource_id (required if empty)" bind:value={rids[r.id]} />
                <button class="btn primary" onclick={() => store.approve(r.id, rids[r.id] || r.resource_id || undefined)}>{t(store.lang, 'Approve')}</button>
                <button class="btn" onclick={() => store.deny(r.id)}>{t(store.lang, 'Deny')}</button>
              </div>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
{/if}

<script module lang="ts">
  const rids: Record<string, string> = {}
</script>

<style>
  .panel { border-top: 1px solid var(--border); padding: 8px 12px; max-height: 36vh; overflow: auto; }
  .head { display: flex; gap: 6px; align-items: center; background: none; border: none; color: var(--fg); font: inherit; font-weight: 600; cursor: pointer; padding: 0; }
  .badge { background: var(--primary); color: #fff; border-radius: 99px; font-size: 11px; padding: 0 6px; }
  .chev { margin-left: auto; color: var(--muted); }
  .list { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
  .req { border: 1px solid var(--border); border-radius: 8px; padding: 6px 8px; background: var(--surface); }
  .req.status-active { border-left: 3px solid var(--ok); }
  .req.status-denied, .req.status-failed { border-left: 3px solid var(--danger); }
  .line { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; font-size: 12px; }
  .status { font-size: 11px; text-transform: uppercase; color: var(--muted); }
  .who { margin-left: auto; color: var(--muted); font-size: 11px; }
  .time { color: var(--muted); font-size: 11px; }
  .reason { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .row { display: flex; gap: 6px; margin-top: 6px; }
  .rid { flex: 1; font: inherit; font-size: 12px; padding: 3px 6px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); }
  .btn { font: inherit; font-size: 12px; padding: 3px 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); cursor: pointer; }
  .btn.primary { background: var(--primary); color: #fff; border-color: transparent; }
</style>
