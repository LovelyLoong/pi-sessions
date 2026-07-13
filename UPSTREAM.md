<!-- markdownlint-disable MD013 -->

# Maintained Fork and Upstream Sync

## Repository identity

This repository is the public, Git-only maintained fork at:

```text
https://github.com/LovelyLoong/pi-sessions
```

It is derived from the official project:

```text
https://github.com/thurstonsand/pi-sessions
```

Initial baseline:

- official annotated tag: `v0.8.0`;
- tag object: `66ee8ba6ee19592aaf742927a2eadc69109077b8`;
- peeled source commit: `ebf9bf7aa06e7210f145eb53e29a33ad50f0d0be`;
- official npm artifact: `pi-sessions@0.8.0`;
- tagged `extensions/` and npm extension files were byte-identical before customization;
- stale upstream root version metadata was normalized to the published `0.8.0` baseline.

This fork is not the official npm package. `package.json` is marked `private` to prevent accidental publication under the upstream package name. Source is distributed through GitHub only.

## Intentional customization

The fork preserves the official session index, navigation, search, handoff, messaging, title, hooks, and UI ownership. Its intentional change is the `session_ask` execution boundary:

- discover exactly one compatible configured `pi-agent-router` service;
- submit only a minimized task contract to Router;
- keep raw session content, navigation, prompts, tools, and result capture private to selected attempts;
- use configured model/thinking targets rather than foreground inheritance;
- enforce cancellation, attempt/overall deadlines, fresh sessions, output validation, and safe fallback;
- add redacted compact/expanded route audit details;
- retain an explicit legacy runner and pinned official npm settings backup for rollback.

The primary customization surface is:

```text
extensions/session-ask.ts
extensions/session-ask/agent.ts
extensions/session-ask/runner.ts
extensions/session-ask/routed-agent.ts
package.json
package-lock.json
test/session-ask*.test.ts
```

Shared settings/index contracts and CI may also require compatibility changes when upstream evolves.

## Clone layout

Clone both public repositories as siblings; the fork intentionally uses `file:../pi-agent-router`:

```powershell
mkdir pi-packages
cd pi-packages
git clone https://github.com/LovelyLoong/pi-agent-router.git
git clone https://github.com/LovelyLoong/pi-sessions.git

cd pi-agent-router
npm ci
npm run check

cd ..\pi-sessions
npm ci
npm run check

git remote add upstream https://github.com/thurstonsand/pi-sessions.git
git remote set-url --push upstream DISABLED
```

## Remotes

The maintained working clone should use:

```text
origin   https://github.com/LovelyLoong/pi-sessions.git
upstream https://github.com/thurstonsand/pi-sessions.git (fetch)
upstream DISABLED (push)
```

Verify before synchronization:

```powershell
git remote -v
git status --short --branch
git fetch origin
git fetch upstream --tags
```

Keep the upstream push URL disabled (`git remote set-url --push upstream DISABLED`). Never force-push `main` or an existing release tag. Never restore the upstream tag-triggered npm publication workflow in this Git-only fork.

## Update procedure

1. Start from a clean, tested `main` and create a dedicated update branch.
2. Fetch official branches and tags from `upstream`.
3. Select and record the target official tag/commit and published npm version.
4. Inspect official release notes, Node/Pi bounds, package metadata, and extension-vs-npm artifact differences.
5. Compare the selected upstream range against this fork, prioritizing the customization surface listed above.
6. Integrate upstream changes. For routed files, resolve behavior deliberately rather than choosing all upstream or all fork changes.
7. Preserve these invariants:
   - `agent-router.json` remains the only target-admission authority;
   - one compatible configured Router service is mandatory;
   - no foreground model/thinking fallback;
   - raw session content never enters Router input/events;
   - cancellation and bounded safe fallback remain intact;
   - npm and local fork copies are never loaded together.
8. Keep both repositories as siblings and refresh the lockfile only after the Router dependency resolves locally.
9. Run the complete verification below.
10. Update this file, package fork metadata, OpenSpec baseline/evidence, and review documentation before merging and activating.

If upstream restructures session internals so the narrow integration is no longer viable, stop and redesign the adapter boundary instead of silently weakening privacy, admission, or cancellation behavior.

## Verification before merge or activation

Run in the sibling clone root:

```powershell
cd pi-agent-router
npm ci
npm run check
npm audit --audit-level=high

cd ..\pi-sessions
npm ci
npm run check
npm audit --audit-level=high
```

Also verify:

- strict OpenSpec validation in both repositories;
- no blocking LSP/Lens diagnostics;
- fresh disposable Pi package loading from the two sibling paths;
- exactly one configured Router service and one `session_ask` registration;
- missing/duplicate/unconfigured Router service fails closed;
- root `sol@max` does not cause child `max` inheritance;
- sentinel session text remains absent from Router task/judge/events;
- timeout-to-fresh-fallback, cancellation, result, and route-audit tests pass;
- `npm pack --dry-run` contains expected source/docs and no credentials/runtime state.

Active Doctor and real model requests are separate, explicit acceptance steps; they are not required for ordinary source synchronization.
