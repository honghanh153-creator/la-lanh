import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// L116 (#1294): e2e specs write screenshots. Written into the tracked docs/reviews folders they
// leave the working tree dirty after any run, and an author check run in a clone fails on a dirty
// tree. So by default the captures go to a temporary folder outside the repository.
//
// To refresh the committed evidence of a PR on purpose:  LA_LANH_E2E_EVIDENCE=write pnpm web:e2e
// To keep the captures somewhere else:                    LA_LANH_E2E_EVIDENCE_DIR=/path pnpm web:e2e
//
// `folder` is the name under docs/reviews, for example "2026-12-17-locked-reason-1243".
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");

export function evidenceDir(folder: string, env: Record<string, string | undefined> = process.env): string {
  if (env.LA_LANH_E2E_EVIDENCE === "write") return resolve(REPO_ROOT, "docs/reviews", folder);
  return resolve(env.LA_LANH_E2E_EVIDENCE_DIR ?? join(tmpdir(), "la-lanh-e2e-evidence"), folder);
}
