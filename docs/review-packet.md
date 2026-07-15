<!-- markdownlint-disable MD013 -->

# Global Supervisor T109 — Developer Review Packet

## Decision requested

Review the local `pi-sessions` T109 migration and choose one:

- **Approve T109 as implemented** and separately decide whether to push the branch or authorize T110.
- **Request changes** with the workload, criterion, or behavior to revise.
- **Reject the migration** and retain the previous reviewed package commit/settings state.

Automated criteria are verified independently from human acceptance. No push, merge, publication, paid probe, active settings change, compliance attestation, or T113 cutover is part of this packet.

## Scope

The fork now routes every package-owned Pi-model workload through configured Router Service V2:

- `session_ask` → `full-agent` with private workspace/session/result capabilities;
- handoff extraction → `full-agent` with private read-only and `create_handoff_context` capabilities;
- manual/periodic/bulk auto-title → `completion` with private title context.

Executable direct-Agent, direct-completion, Service V1, local Router runtime, and legacy direct ask fallbacks are removed.

## Reading order

1. [`docs/agent-router.md`](agent-router.md) — ownership, privacy, operations, deferred activation, and rollback.
2. [`extensions/shared/agent-router-v2.ts`](../extensions/shared/agent-router-v2.ts) — configured discovery, descriptors, deadlines, capabilities, stream/cleanup gate, compatible audit.
3. [`extensions/session-ask/routed-agent.ts`](../extensions/session-ask/routed-agent.ts) and [`agent.ts`](../extensions/session-ask/agent.ts) — ask task, private tools, structured result.
4. [`extensions/session-handoff/extract.ts`](../extensions/session-handoff/extract.ts) — supervised extraction and draft validation.
5. [`extensions/session-auto-title/generate.ts`](../extensions/session-auto-title/generate.ts) plus [`retitle.ts`](../extensions/session-auto-title/retitle.ts) — supervised completion and title flows.
6. [`test/supervisor-compliance.test.ts`](../test/supervisor-compliance.test.ts) and focused V2 workload tests.
7. OpenSpec [`proposal.md`](../openspec/changes/migrate-pi-sessions-to-supervisor-v2/proposal.md), [`design.md`](../openspec/changes/migrate-pi-sessions-to-supervisor-v2/design.md), [`tasks.md`](../openspec/changes/migrate-pi-sessions-to-supervisor-v2/tasks.md), and [`verification.md`](../openspec/changes/migrate-pi-sessions-to-supervisor-v2/verification.md).

The completed `route-session-ask-through-agent-router` Change is retained as read-only historical V1 evidence, not current behavior.

## Acceptance criteria and evidence

| Criterion | Automated evidence |
| --- | --- |
| AC-001 Service V2-only execution | Router compliance scanner finds zero direct dispatch; all three sources use the shared configured V2 boundary; no executable legacy/V1/local runtime path |
| AC-002 compatible private ask | private read/session/result capabilities, descriptor privacy, structured capture, cancellation, missing capture/service, output and rendering tests |
| AC-003 compatible private handoff | private prompt and read-only/structured capabilities, no foreground target requirement, normalized draft, malformed output and cancellation plus all handoff regressions |
| AC-004 compatible auto-title completion | no-model Router completion, private prompts, manual/periodic/bulk priority, normalization, error/empty/deadline, shutdown cancellation, state/settings/UI tests |
| AC-005 bounded lifecycle/privacy | validated V2 descriptors, hashed owners, bound signals, finite deadlines, process isolation, ephemeral retention, exact capability manifests, cleanup gate, zero residue |
| AC-006 reviewable migration | strict durable Change, package/docs/global ledger evidence, local commits, clean full gate, activation/human acceptance explicitly pending |

## Repeatable source checks

Use Node `v24.14.1` (or supported Node 24–25):

```powershell
cd C:\PiWorkbench\packages\pi-sessions
npm run check
npm audit --audit-level=high
```

Expected T109 totals:

- full package: 29 test files / 177 tests;
- focused shared/ask/handoff/title/compliance gate: 5 files / 31 tests;
- audit: 0 vulnerabilities;
- strict Change validation: valid.

On this host, transparent source protection causes native Biome/Lens and some LSP reads to report invalid UTF-8/timeouts. The trusted workaround feeds Node-read bytes to `biome check --write --stdin-file-path` and requires byte-identical output. T109 verifies 102/102 managed files this way. TypeScript runs under Node 24 and is clean.

## Review questions

1. Is the shared V2 seam narrow enough, with Router retaining all scheduling/execution ownership?
2. Are task/descriptor/audit fields sufficiently minimized while private capabilities preserve behavior?
3. Is rejecting structured Agent prose without the final tool capture the desired fail-closed behavior?
4. Is retaining ask/auto-title model settings as readable but non-authoritative compatibility state acceptable?
5. Is source/Git/settings rollback sufficient now that an executable direct bypass is intentionally removed?
6. Should the branch be pushed, or should T110 begin? Either requires a separate explicit decision.

## Limitations and deferred work

- Current V2 jobs perform one selected Worker attempt; consumer-side quality/fallback loops are intentionally absent.
- V2 Workers use in-memory sessions, so `session_ask.debugSessionPath` remains optional and is normally absent.
- Real effective-package audit, exact-source attestation, backed-up settings/config migration, and cutover remain T113.
- Stress/fault verification remains T114; final docs/reconciliation remain T115/T117.
- No paid inference or active Doctor test is claimed.
- No automated result in this packet is developer acceptance.
