# Lá Lành shared task workflow

@AGENTS.md
@docs/operations/codex-claude-collaboration.md

Owner rules in force: the 12 core rules K1–K12 in AGENTS.md (owner 21.12.2026); details and machine
numbers in `docs/operations/luat-dang-hieu-luc.md` (R1…). Never ask the owner in chat (K9, R3). Run `node scripts/collaboration-inbox.mjs` at the start/resume of a task.
You may implement any module. Coordinate overlapping edits in the task Issue.
Update the task Issue with a handoff before stopping. Another agent must be able
to continue using the task's branch, commit and test receipt, without this chat.
Merge into collab/integration only with a matching `Review verdict: APPROVE @ <SHA>` and
`Author check: PASS @ <SHA>`. Use the auto loop in `docs/operations/collab-auto-loop-plan.md`:
`collab-check.mjs` → `codex-review.mjs` → `collab-merge.mjs`; `collab-turn.mjs --report` shows the queue.
These instructions are guidance, not a technical permission boundary.
