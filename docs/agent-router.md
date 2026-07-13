<!-- markdownlint-disable MD013 -->

# Routed `session_ask`: Install, Activate, Maintain, and Roll Back

## Status and baseline

This repository is a local maintained fork of published `pi-sessions@0.8.0`:

- upstream annotated tag object: `66ee8ba6ee19592aaf742927a2eadc69109077b8`;
- peeled source commit: `ebf9bf7aa06e7210f145eb53e29a33ad50f0d0be`;
- tagged `extensions/` tree: byte-identical to installed npm `pi-sessions@0.8.0` before integration;
- root package/lock version: normalized from stale upstream `0.6.0` metadata to published `0.8.0`;
- public fork: `https://github.com/LovelyLoong/pi-sessions`;
- official upstream: `https://github.com/thurstonsand/pi-sessions`;
- verified runtime: Windows, Node.js 24, Pi 0.80.6.

The fork depends on sibling `pi-agent-router`, published at `https://github.com/LovelyLoong/pi-agent-router`. Both repositories are Git-distributed packages; this fork is marked private in npm metadata and is not the official npm package. Exact provenance and the official-update procedure are in [`../UPSTREAM.md`](../UPSTREAM.md). Real explicit Router setup and filtered local-package activation have been verified.

## What changes

Only `session_ask` child execution policy changes:

- the default runner constructs a minimized sensitive `TaskContractV1`;
- Router receives the question summary and aggregate counts/size/budgets, never raw JSONL entries, navigation bodies, project instructions, full execution prompt, or tool closures;
- exact configured executor/model/thinking targets replace foreground `ctx.model` and thinking inheritance;
- each candidate attempt receives fresh result capture, custom tools, and Pi session;
- cancellation, attempt deadlines, overall deadline, and attempt cap are linked;
- only safe technical/read-only output-contract failures may advance;
- answer, relevant files, debug session path, target resolution, navigation, search/read, and `provide_results` semantics remain compatible;
- compact output adds selected route/fallback; expanded output adds candidate/attempt details.

`createLegacySessionAskExtension()` retains the pre-Router runner for explicit rollback/testing. It is never an implicit fallback.

## Prerequisites

1. Clone the public repositories as siblings:

   ```powershell
   mkdir pi-packages
   cd pi-packages
   git clone https://github.com/LovelyLoong/pi-agent-router.git
   git clone https://github.com/LovelyLoong/pi-sessions.git
   ```

2. In each repository:

   ```powershell
   npm ci
   npm run check
   npm audit --audit-level=high
   ```

3. Do not modify `C:\Users\GF\.pi\agent\npm\node_modules\pi-sessions` in place.
4. Back up `~/.pi/agent/settings.json` before activation.
5. Do not load npm and local `pi-sessions` simultaneously; they have different package identities and would register duplicate tools/hooks.

## Generate and review Router configuration

Before changing package settings, load only Router temporarily:

```powershell
pi --no-extensions -e C:\path\to\pi-packages\pi-agent-router
```

Then run:

```text
/agent-router setup
/agent-router status
/agent-router doctor
```

Review `~/.pi/agent/agent-router.json`. The starter chain is mini/low then luna/low for routing and mini → luna → terra → sol for candidate static priority. It admits `medium|high` or `high|xhigh`, not `max`.

Static Doctor sends no model requests. `/agent-router doctor active` is optional, explicit, bounded, and may incur provider usage.

If configuration is missing or no approved target is available, routed `session_ask` fails with setup/Doctor guidance. It never inherits the foreground model.

## Activation (requires separate authorization)

Activation has been verified with the npm entry replaced—not duplicated—by the two sibling paths. On a new computer, preserve the desired resource filter and merge a representative package section like this into existing settings:

```json
{
  "packages": [
    "C:\\path\\to\\pi-packages\\pi-agent-router",
    {
      "source": "C:\\path\\to\\pi-packages\\pi-sessions",
      "extensions": [
        "extensions/session-ask.ts",
        "extensions/session-hooks.ts",
        "extensions/session-index.ts",
        "extensions/session-search.ts"
      ]
    }
  ]
}
```

Merge those entries into the existing package list; do not replace unrelated packages. Remove or disable the existing `npm:pi-sessions@0.8.0` entry in the same edit. Restart Pi so only one copy registers.

The existing `sessions.ask.model` and `sessions.ask.thinkingLevel` settings are legacy-runner inputs. Routed execution ignores them as target authority. They may remain for rollback; they do not admit Router candidates.

## Activation checks

1. `pi list` shows both local paths and no active npm `pi-sessions` duplicate.
2. `/agent-router status` reports the expected config and candidates.
3. Static `/agent-router doctor` has no configuration/schema errors.
4. `/session-index` opens the existing index; no rebuild or data migration is required.
5. Start a foreground `sol@max` session and ask a focused question through `session_ask`.
6. Confirm:
   - the answer/relevant-file shape is unchanged;
   - the child uses an admitted configured target/thinking level, not `max`;
   - compact route output shows decision source, target, elapsed time, health, and fallback count;
   - expanded output shows ranked candidates and attempt/failure details;
   - cancellation stops without a second attempt.

## Rollback

Rollback changes package selection only:

1. Restore the backed-up settings or remove the two local package entries.
2. Restore the pinned filtered npm entry:

   ```json
   {
     "source": "npm:pi-sessions@0.8.0",
     "extensions": [
       "extensions/session-ask.ts",
       "extensions/session-hooks.ts",
       "extensions/session-index.ts",
       "extensions/session-search.ts"
     ]
   }
   ```

3. Restart Pi and run `/session-index` plus a focused npm `session_ask` check.
4. Keep the temporary `sessions.ask.thinkingLevel: "high"` mitigation if the legacy runner should avoid foreground `max`.
5. Optionally retain `agent-router.json` for diagnosis. `agent-router-health.json` is disposable cache data.

No session transcript, index, title, lineage, or handoff data migration is required. Installed npm package files remain untouched throughout.

## Maintenance and upstream updates

The maintained clone uses personal `origin` and official `upstream` remotes. Follow [`../UPSTREAM.md`](../UPSTREAM.md) for every official release: fetch tags, record the selected source/npm baseline, compare the routed customization surface, integrate official changes on a dedicated branch, resolve routed files semantically, and run both full checks plus clean sibling-clone/disposable Pi verification before activation.

The fork deliberately has no npm release workflow and `package.json` is private, preventing accidental publication under the official package name. The repository-local `upstream-sync` skill records the same safety boundary for maintenance Agents.

For Router updates, review config schema/hash changes before replacing the package. A config hash change intentionally invalidates cached health but must never auto-admit new models.

## Verification evidence

At review time:

- `pi-sessions`: 27 test files, 163 tests;
- `pi-agent-router`: 9 test files, 56 tests;
- both npm audits: zero vulnerabilities;
- actual cross-package fallback: mini deadline timeout → fresh luna structured success;
- disposable local-package install and offline Pi RPC: no extension errors;
- disposable setup and static Doctor: pass without active probes;
- real Router config and filtered local-package activation: verified with a timestamped settings rollback backup;
- fresh public sibling clones: required to pass install/check/disposable Pi verification before publication is considered complete.

See [the integration review packet](review-packet.md). The Router operations guide is at `../../pi-agent-router/docs/operations.md`.
