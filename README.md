# easy-agent-webui

Web console for **easy-agent** (Svelte 5 + Vite + Tailwind v4 + TypeScript, same stack as the
old `easyagent-webui`; data layer talks to the new core HTTP API).

Phase 1: **message view**.

## Features

- **Agent sidebar**: list agents with online/offline + idle/working dot; create agent (id + name).
- **Header**: agent id/model, state pill (`offline` / `online · idle` / `online · working`),
  `go online` / `go offline` toggle.
- **Message view** — each message rendered by kind:
  - user text bubble; agent `report` card; `ask` card (question, header, options, free-form note);
    plain assistant text;
  - `invoke` result card: if the resource service declared `ui.card` in its manifest for
    `(resource_type, method)`, mounts the bundle iframe from `ui.base` (`#/card/<template>`) and
    pushes `card-data` via postMessage, resizing on `card-height`; otherwise a JSON fallback card
    (`ok/failed`, args/result/error);
  - resource request cards from the agent (inline Approve/Deny);
  - `request_result` / event / raw system cards; expandable `raw` JSON per message.
- **Resource requests panel** (approve with optional `resource_id`, deny; status badges).
- **Composer**: send text (offline → queues in inbox; online → starts a turn); Enter sends,
  Shift+Enter newline. Polls core every 1.5s.

## Development

```sh
npm install
npm run dev      # http://localhost:18410
```

`vite.config.ts` proxies `/v1` and `/files` → `http://127.0.0.1:8080`, `/res-ui` → `http://127.0.0.1:8090`.
Override targets for another host by editing `vite.config.ts`.

## Production

```sh
npm run build    # dist/
# served by core at /webui/ (same origin as /v1):
WEBUI_DIR=/work/ea-webui/dist ./easy-agent -addr :8080 -data ./data ...
```

## Layout

```
src/lib/api.ts             typed HTTP client for /v1/agents, messages, invoke cards, requests
src/lib/format.ts          message-content → card kind classification
src/lib/agents.svelte.ts   reactive store (agents, current, messages, requests; 1.5s poll)
src/components/AgentList.svelte
src/components/MessageItem.svelte
src/components/InvokeCard.svelte   iframe UI-bundle slot + JSON fallback
src/components/RequestsPanel.svelte
src/App.svelte
```

## Not yet

- SSE (`/v1/events`) instead of polling; streaming text deltas; resource detail panels (`ui.detail`);
  message-chain history pagination; auth/multi-tenant UI; PWA.
