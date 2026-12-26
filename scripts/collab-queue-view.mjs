// Read-only view of one writer's part of the tick queue (Anti review C, 05.12.2026).
// The tick writes one queue file (<stateDir>/claude-queue.json). Claude's fix items stay in `items`
// (the autopilot reads them); the other writers' items are under `writers`. This prints one part.
// It starts nothing, claims nothing and is not a second decision queue.
//
// Usage: node scripts/collab-queue-view.mjs --agent anti|claude|codex|unknown
import { join } from 'node:path';
import { readJson, stateDir } from './collab-trust.mjs';
import { isMain } from './is-main.mjs';

export const queuePath = () => join(stateDir, 'claude-queue.json');

export function queueView(queue, agent) {
  if (!queue) return { agent, at: null, items: [], note: 'chưa có hàng chờ' };
  if (agent === 'claude') return { agent, at: queue.at ?? null, items: (queue.items ?? []).map(t => ({ number: t.number, title: t.title, head: t.head, reason: t.reason, ...(t.stalledSince ? { stalledSince: t.stalledSince } : {}), ...(t.takeover ? { takeover: true, takeoverReason: t.takeoverReason } : {}) })),
    // K7 (#1414): Codex-written PRs for a Claude session other than the author: node scripts/claude-review.mjs.
    review: (queue.claudeReview ?? []).map(t => ({ number: t.number, title: t.title, head: t.head, reason: t.reason })) };
  const part = queue.writers?.[agent];
  if (!part) return { agent, at: queue.at ?? null, items: [], note: 'hàng chờ chưa có phần cho agent này' };
  // Anti interim review (P2-B): the dispatch result (status and missing gates) of this part is shown too.
  return { agent, at: queue.at ?? null, items: part.items ?? [], ...(part.blocked ? { blocked: part.blocked } : {}), ...(part.held ? { held: part.held } : {}), ...(part.dispatch ? { dispatch: part.dispatch } : {}) };
}

if (isMain(import.meta.url)) {
  const at = process.argv.indexOf('--agent');
  const agent = at >= 0 ? process.argv[at + 1] : null;
  if (!['anti', 'claude', 'codex', 'unknown'].includes(agent)) { console.error('Usage: node scripts/collab-queue-view.mjs --agent anti|claude|codex|unknown'); process.exit(2); }
  console.log(JSON.stringify(queueView(readJson(queuePath(), null), agent), null, 2));
}
