<!-- markdownlint-disable MD013 -->

# Routed `session_ask` — Developer Review Packet

## Decision requested

Review this fork and choose one:

- **Accept** the public maintained fork and current routed activation.
- **Request changes** with the criterion or behavior to revise.
- **Reject** routed activation and restore pinned npm `pi-sessions@0.8.0` from the settings backup.

Machine criteria are verified independently from developer acceptance. Explicit real activation and public GitHub source publication are part of the current reviewed outcome; npm publication, GitHub Releases, installed-package patches, and paid acceptance requests are not.

## Reading order

1. [`docs/agent-router.md`](agent-router.md) — baseline, behavior, exact activation, maintenance, and rollback.
2. [`extensions/session-ask.ts`](../extensions/session-ask.ts) — default/injected/legacy runner seam and rendering.
3. [`extensions/session-ask/routed-agent.ts`](../extensions/session-ask/routed-agent.ts) — minimized task and private payload boundary.
4. [`extensions/session-ask/agent.ts`](../extensions/session-ask/agent.ts) — preserved navigation/tools and legacy runner.
5. [`test/session-ask.routed.integration.test.ts`](../test/session-ask.routed.integration.test.ts) — actual runtime/executor timeout fallback.
6. OpenSpec [`proposal.md`](../openspec/changes/route-session-ask-through-agent-router/proposal.md), [`design.md`](../openspec/changes/route-session-ask-through-agent-router/design.md), [`tasks.md`](../openspec/changes/route-session-ask-through-agent-router/tasks.md), and [`verification.md`](../openspec/changes/route-session-ask-through-agent-router/verification.md).
7. Router `../pi-agent-router/README.md`, `docs/operations.md`, and `docs/api.md` in the sibling repository.

## Acceptance criteria and evidence

| Criterion | Evidence |
| --- | --- |
| Auditable v0.8.0 baseline | tag object/peeled commit recorded; tagged extensions byte-match installed npm; package/lock normalized; personal `origin` plus official `upstream` strategy documented |
| Narrow reversible integration | sibling public dependency, `SessionAskRunner`, injected factory, explicit legacy factory, npm rollback guide |
| Minimized private input | sentinel absent from task/judge/events; private `session_read` retrieves it |
| No foreground inheritance | root `sol@max` test selects configured mini/luna@medium; missing config fails closed |
| Bounded safe fallback | actual 40ms mini deadline abort/disposal then fresh luna structured success; fallback audit is one |
| Session behavior compatibility | exact id, navigation branches, search/read/provide-results, answer/files/debug path, cancellation, collapsed/expanded rendering tests |
| Visible redacted routing | compact target/fallback and expanded candidates/attempt classes; no sentinel in telemetry |

## Repeatable checks

```powershell
cd C:\Users\GF\Documents\pi-agent-router
npm ci
npm run check
npm audit --audit-level=high

cd C:\Users\GF\Documents\pi-sessions
npm ci
npm run check
npm audit --audit-level=high
```

Expected totals:

- Router: 8 files / 51 tests.
- pi-sessions: 27 files / 163 tests.

Also strict-validate both OpenSpec changes, run LSP/Lens, load both local packages in a disposable `PI_CODING_AGENT_DIR`, verify offline Pi RPC has no extension errors, and run static Doctor without active probes.

## Human checks after restarting Pi

1. Back up settings and generate/review Router config.
2. Verify `max` is not admitted.
3. Replace—not duplicate—the npm package entry with the two local sibling entries.
4. Confirm existing `/session-index` data remains available.
5. Invoke routed `session_ask` from root `sol@max` and inspect compact/expanded audit.
6. Cancel an in-flight ask and verify no fallback.
7. Restore pinned npm settings and verify rollback without index/session migration.

## Limitations

- V1 public Git package layout depends on the two sibling repositories and their installed dependencies.
- npm publication/bundling and GitHub Releases are not in scope or authorized; this fork is private in npm metadata.
- Router ships only the Pi SDK executor and no answer evaluator/learning loop.
- Other Agent-backed pi-sessions features remain unchanged.
- Active Doctor may cost tokens and is opt-in.
- Real configuration and activation plus fresh-process static verification are complete; paid routed-answer and active-Doctor checks remain optional explicit human acceptance steps.
