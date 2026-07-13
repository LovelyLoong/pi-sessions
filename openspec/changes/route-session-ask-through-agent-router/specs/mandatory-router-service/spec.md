<!-- markdownlint-disable MD013 -->

# Mandatory Router Service Integration Specification Delta

## ADDED Requirements

### Requirement: AC-008 Routed session_ask requires the loaded Router service

The production routed session-ask runner SHALL discover exactly one compatible V1 Router service through the typed Pi event-bus client before creating execution work. It SHALL not construct `AgentRouterRuntime` directly or silently fall back to the legacy runner.

#### Scenario: Router service is missing or duplicated

- **WHEN** `session_ask` cannot discover exactly one compatible configured Router service
- **THEN** it stops before child execution with install/setup/restart guidance and does not inherit the foreground model

### Requirement: AC-009 Service execution preserves private session ownership

The discovered Router service SHALL receive the minimized task and private per-attempt payload factory through its controlled execution method. Session JSONL, navigation, custom tools, result capture, and full prompt SHALL remain owned by pi-sessions and available only to selected attempts.

#### Scenario: Router service executes a fallback

- **WHEN** the first configured attempt fails safely and the second succeeds
- **THEN** both attempts are orchestrated by the one service host while each receives a fresh private session payload and the public answer/audit remains compatible

### Requirement: AC-010 Local package replacement is atomic and reversible

Activation SHALL load local `pi-agent-router` and this local modified package, remove rather than duplicate the npm pi-sessions package entry, preserve the existing ask/hooks/index/search resource filter and unrelated settings, and create a rollback backup. Installed npm package files and session/index data SHALL remain untouched.

#### Scenario: The developer activates the local package set

- **WHEN** explicit setup and activation are approved
- **THEN** real config contains the reviewed starter, one Router service and one modified pi-sessions package load, service-backed session_ask succeeds, and the backup can restore pinned npm `pi-sessions@0.8.0`

### Requirement: AC-011 The maintained fork is publicly reproducible and update-safe

The fork SHALL identify official `thurstonsand/pi-sessions` plus the exact tag/commit/npm baseline, use personal `origin` and official `upstream` maintenance semantics, remain private in npm metadata with no tag-triggered npm publication, and document the routed customization surface and semantic update procedure. Fresh public Router/fork sibling clones SHALL pass committed-lockfile installation, full checks, and disposable offline Pi exactly-one-service/`session_ask` registration without paid model requests.

#### Scenario: A new computer installs the maintained fork

- **WHEN** the developer clones `LovelyLoong/pi-agent-router` and `LovelyLoong/pi-sessions` as siblings and follows the documented setup
- **THEN** both packages install/check, the fork identifies its official provenance, exactly one configured Router service and routed `session_ask` register, and no npm publication or paid inference occurs
