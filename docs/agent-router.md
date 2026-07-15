<!-- markdownlint-disable MD013 -->

# Global Supervisor Service V2: Install, Operate, and Roll Back

## Status and baseline

This maintained fork is derived from published `pi-sessions@0.8.0` and the official `v0.8.0` source at `ebf9bf7aa06e7210f145eb53e29a33ad50f0d0be`. The fork keeps the official session/index/navigation/UI ownership and depends on sibling `pi-agent-router`.

Global Supervisor task T109 migrates all Pi-model work owned by this package to Router Service V2:

| Workload | V2 job class | Private package-owned data/capabilities |
| --- | --- | --- |
| `session_ask` | `full-agent` | question, navigation, session JSONL/index closures, read-only workspace tools, `session_search`, `session_read`, `provide_results` |
| handoff extraction | `full-agent` | serialized conversation/goal, read-only workspace tools, `create_handoff_context`, draft assembly |
| manual/periodic/bulk auto-title | `completion` | conversation/title prompt, normalization, title state and application |

The implementation baseline is Windows, Node `v24.14.1`, Pi `0.80.6`, and Router continuation commit `0cf50a4e2e2077b4abedc76966b3f0b72019e359`.

T109 is source-verified locally. It does **not** activate or attest the real package set. Settings backup, active-package audit, compliance attestation, and cutover remain global Supervisor task T113.

## Ownership boundary

`pi-agent-router` owns:

- configured Service V2 discovery and fail-closed admission;
- target/model/thinking selection;
- global quotas, queueing, dependencies, deadlines, and owners;
- fresh child-process execution;
- cancellation escalation and confirmed process exit;
- cleanup before terminal result publication;
- redacted lifecycle, inspection, audit, Doctor, drain, and janitor surfaces.

`pi-sessions` owns:

- session files, index handles, navigation and lineage;
- full prompts and conversation/title bodies;
- read-only workspace and session-domain capability closures;
- structured result capture and validation;
- handoff draft assembly, title state, output rendering, and UI behavior.

Public task/descriptor/audit metadata contains generic goals and aggregate counts/bytes/tokens, not questions, titles, conversation bodies, tool arguments/results, project instructions, or filesystem paths. Owner and task identifiers hash the Pi session ID.

## Execution guarantees

Every migrated job has:

- contract version 2 and an opaque unique job ID;
- an explicit hashed session owner with bound policy;
- a caller/session signal and finite deadline;
- process isolation and ephemeral retention;
- an exact capability-name manifest;
- no undeclared dependency;
- output acceptance only after `status: succeeded` and `cleanupComplete: true`.

Ask and handoff additionally require valid parent-side structured capability capture. Worker prose is never substituted for `provide_results` or `create_handoff_context`.

There is no executable direct-Agent, direct-completion, Service V1, or local Router runtime fallback. Rollback is package/Git/settings rollback, not an admitted bypass.

## Target settings compatibility

Router V2 configuration is the sole target authority.

- `sessions.ask.model` and `sessions.ask.thinkingLevel` remain readable for settings compatibility but do not select the ask Worker.
- `sessions.autoTitle.model` remains readable and may still appear in legacy UI/state, but it does not select completion targets.
- foreground `ctx.model` and foreground thinking do not select ask, extraction, or title Workers.
- `sessions.autoTitle.timeoutSecs` still bounds title work; ask/handoff use their declared task/deadline budgets.

## Prerequisites

Clone Router and this fork as siblings:

```powershell
mkdir pi-packages
cd pi-packages
git clone https://github.com/LovelyLoong/pi-agent-router.git
git clone https://github.com/LovelyLoong/pi-sessions.git

cd pi-agent-router
npm ci
npm run check
npm audit --audit-level=high

cd ..\pi-sessions
npm ci
npm run check
npm audit --audit-level=high
```

Use Node `>=24 <26`. Never patch installed npm package files or load local and npm `pi-sessions` copies together.

## Router V2 preparation

Before any future cutover:

1. Back up `~/.pi/agent/settings.json` and Router configuration.
2. Load the reviewed Router source in a disposable environment.
3. Run static operations only:

   ```text
   /agent-router status
   /agent-router doctor
   ```

4. If configuration is V1, use the reviewed migration command:

   ```text
   /agent-router migrate-v2
   ```

5. Review candidates, Supervisor quotas/deadlines/cleanup policy, and compliance status.
6. Do not use active Doctor or paid model probes without separate authorization.

Missing, ambiguous, unconfigured, migration-required, compliance-degraded, or drained Service V2 state fails all three managed workloads closed while Router status/Doctor remains available.

## Controlled activation is T113

Do not treat this example as authorization to mutate live settings. T113 must resolve the effective package/filter set with Pi's package manager, scan it, create exact-source attestations, and make an atomic backed-up change.

A future reviewed local package filter must include every desired extension. For all three migrated workloads, the relevant entries are:

```json
{
  "source": "C:\\path\\to\\pi-packages\\pi-sessions",
  "extensions": [
    "extensions/session-ask.ts",
    "extensions/session-auto-title.ts",
    "extensions/session-handoff.ts",
    "extensions/session-hooks.ts",
    "extensions/session-index.ts",
    "extensions/session-messaging.ts",
    "extensions/session-search.ts"
  ]
}
```

The same settings transaction must select one Router source, remove rather than duplicate the npm `pi-sessions` source, preserve unrelated settings/filters, and retain a timestamped last-compliant backup.

## Operational checks after an authorized cutover

1. `pi list` resolves the attested local Router and fork sources only once.
2. `/agent-router status` reports Service V2 configured and accepting.
3. `/agent-router doctor` reports compliant lifecycle/cleanup state.
4. `/session-index` opens existing data without migration.
5. A focused `session_ask` returns compatible answer/relevant-file rendering and a redacted Supervisor route line.
6. `/handoff` produces the same reviewable draft through structured supervised extraction.
7. Manual and automatic titles normalize/apply exactly once through completion jobs.
8. Cancelling each workload leaves no owned Worker or attempt root.
9. No prompt/session body appears in jobs, audit, status, or Doctor output.

These are future operational/human checks; T109 automated tests are not human acceptance.

## Failure behavior

- Ask surfaces Router remediation or supervised terminal failure; caller cancellation remains `Session ask was cancelled.` at the tool boundary.
- Handoff returns cancellation without applying a draft, and malformed/missing structured capture fails explicitly.
- Auto-title retains its command/background failure channels, empty-title rejection, timeout text, state tracking, and session-epoch protection.
- Incomplete cleanup is rejected even if Worker output exists.
- No feature retries through direct dispatch or a foreground model.

## Rollback

T113 must record the exact rollback transaction. Conceptually:

1. Restore the timestamped last-compliant settings backup.
2. Restore its matching Router config/attestation set.
3. Restart Pi; do not hot-load both package copies.
4. Verify package resolution, `/session-index`, and affected feature registration.

The source-level rollback before T113 is checking out the prior reviewed package commit/branch. There is no transcript, index, lineage, handoff, or title-state data migration.

## Verification evidence

T109 local automated evidence:

- package-wide Router compliance scanner: zero direct Agent/completion findings;
- shared/ask/handoff/title focused gate: 5 files / 31 tests;
- exact Node `v24.14.1` package gate: 29 files / 177 tests;
- TypeScript: clean;
- protected-source Biome stdin verification: 102/102 managed files valid UTF-8 and byte-identical;
- `npm audit --audit-level=high`: 0 vulnerabilities;
- strict OpenSpec and `git diff --check`: clean;
- no `agent-worker.mjs` process or Router attempt/quarantine root after verification.

Native Biome/Lens and part of LSP cannot decode transparently protected files on this Windows host. Node TypeScript and Node-fed byte-identical Biome checks provide the trusted source evidence; the environmental diagnostic is not represented as a product failure or human acceptance.

See [the T109 review packet](review-packet.md) and the durable Change at [`../openspec/changes/migrate-pi-sessions-to-supervisor-v2/`](../openspec/changes/migrate-pi-sessions-to-supervisor-v2/).
