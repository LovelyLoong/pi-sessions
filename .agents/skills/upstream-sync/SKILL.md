---
name: upstream-sync
description: Update the LovelyLoong pi-sessions maintained fork from official thurstonsand/pi-sessions while preserving the Router integration.
---

# Upstream Sync

## When to use

Use only when updating this maintained fork from `https://github.com/thurstonsand/pi-sessions`. This repository is Git-only and private in npm metadata; never publish the official `pi-sessions` package name from this fork.

## Procedure

1. Require a clean worktree and inspect `git remote -v`; `origin` must be `LovelyLoong/pi-sessions` and `upstream` must be `thurstonsand/pi-sessions`.
2. Fetch upstream branches and tags without force-pushing or rewriting published fork history.
3. Record the upstream tag, peeled commit, published npm version, Node/Pi requirements, and package-artifact comparison.
4. Compare upstream changes first, especially `extensions/session-ask.ts`, `extensions/session-ask/**`, shared settings/index contracts, package metadata, tests, and CI.
5. Integrate upstream changes into a dedicated branch. Preserve the mandatory Router service client, minimized task/private payload split, configured-only target selection, bounded fresh attempts, cancellation, output contract, audit, and explicit legacy rollback.
6. Resolve conflicts semantically; do not blindly choose either side for routed files.
7. Keep `pi-agent-router` as a sibling dependency and do not restore tag-triggered npm publication.
8. Run `npm ci`, `npm run check`, `npm audit --audit-level=high`, strict OpenSpec validation, and the clean sibling-clone/disposable Pi verification described in `UPSTREAM.md`.
9. Update `UPSTREAM.md`, baseline metadata, verification evidence, and the review packet before merging and activating.

## Pitfalls

- Do not load official npm and this fork simultaneously.
- Do not inherit the foreground model/thinking level when resolving conflicts.
- Do not expose raw session content to Router input or telemetry.
- Do not push tags that can imply an official npm release.

## Verification

- All Router and pi-sessions checks pass from fresh sibling clones.
- Exactly one configured Router service and routed `session_ask` register in disposable Pi.
- Missing/duplicate/unconfigured Router states still fail closed.
- The diff from the selected upstream baseline contains only intentional fork maintenance and Router customization.
