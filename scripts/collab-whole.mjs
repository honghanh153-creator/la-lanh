// "One PR does a whole task" (owner 26.12.2026, #1497). A task of size S or M is done in ONE PR with
// every criterion of its issue; only size L is split, and the first PR then says who does the rest:
//   PR sau: AC3, AC4 (Codex)            (S/M: also says what it waits for: chờ chủ, chờ Codex, chờ đo)
// The preflight turns the lack of that line into a problem. A PR that claims a criterion another
// merged PR already met is stopped too: a follow-up claims only what is still missing.
// The check fails open: an issue or merged list that could not be read blocks nothing.
import { claimedCriteria, issueCriteria, itemStatus, workRef } from './collab-work.mjs';

const labelled = (body, label) => {
  const m = new RegExp(`^[ \\t]*[-*]?[ \\t]*\\**${label}[ \\t]*:\\**[ \\t]*(.*)$`, 'mu').exec(String(body ?? '').normalize('NFC'));
  return m ? m[1].replace(/[*_`]/g, '').trim() : null;
};

const idsIn = text => new Set([...String(text ?? '').toUpperCase().matchAll(/\b(TC\d+|AC[\w-]*\d+)\b/g)].map(m => m[1]));
const levelOf = body => /^\s*[-*]?\s*\**Mức\**\s*:\s*\**\s*([SML])\b(?!\s*\|)/m.exec(String(body ?? ''))?.[1] ?? null;
const waits = /chờ|đo\b|owner|chủ/iu;
const person = /claude|codex|anti|\bL\d\b|line|phiên|ai\s+làm/iu;

/**
 * `item` is { body, prs } as ghFetch returns it (issue body, merged PRs naming the issue), or null.
 * `level` overrides the level read from the body. Returns problem strings; [] when fine or unknown.
 */
export function wholeProblems(body, item, { level = levelOf(body), reviewed } = {}) {
  const number = workRef(body);
  if (!number || !item) return [];
  const criteria = issueCriteria(item.body);
  if (!criteria.length) return [];
  const status = itemStatus(item.body, item.prs ?? [], reviewed ? { reviewed } : undefined);
  if (status.ambiguous) return [];
  const claimed = [...claimedCriteria(body)].filter(id => criteria.includes(id));
  const problems = [];
  const again = claimed.filter(id => status.met.includes(id));
  if (again.length) problems.push(`"Tiêu chí đạt" ghi ${again.join(', ')} mà PR khác đã gộp cho #${number}: PR việc tiếp chỉ ghi tiêu chí còn thiếu`);
  if (!claimed.length) return problems;
  const rest = status.missing.filter(id => !claimed.includes(id));
  if (!rest.length) return problems;
  const line = labelled(body, 'PR sau');
  const named = idsIn(line);
  const unnamed = rest.filter(id => !named.has(id));
  const ask = `ghi dòng "PR sau: ${rest.join(', ')} (ai làm)"`;
  if (line === null || unnamed.length) {
    problems.push(`#${number} còn tiêu chí ${(line === null ? rest : unnamed).join(', ')} mà PR này không làm: ${level === 'L' ? ask : `việc cỡ ${level ?? 'S/M'} làm đủ trong một PR, hoặc ${ask} kèm chờ ai hoặc chờ gì`}`);
  } else if (!person.test(line)) {
    problems.push(`dòng "PR sau:" chưa nói ai làm (Claude, Codex, Anti hoặc line L1–L9)`);
  } else if (level !== 'L' && !waits.test(line)) {
    problems.push(`việc cỡ ${level ?? 'S/M'} chỉ được chia khi dòng "PR sau:" nói rõ chờ ai hoặc chờ gì (chờ chủ, chờ Codex, chờ đo); không thì làm đủ trong một PR`);
  }
  return problems;
}
