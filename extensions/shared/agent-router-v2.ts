import { createHash, randomUUID } from "node:crypto";
import type { AgentTool } from "@earendil-works/pi-agent-core";
import {
  createFindTool,
  createGrepTool,
  createLsTool,
  createReadTool,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import {
  type AgentJobCapability,
  type AgentJobDescriptorV2,
  type AgentJobEventV2,
  type AgentJobResultV2,
  type AgentRouterJobAuditRecordV2,
  type AgentRouterServiceEventBus,
  type AgentRouterServiceJobRequestV2,
  type AgentRouterServiceV2,
  type RouteAuditRecord,
  requireConfiguredAgentRouterServiceV2,
  type TaskContract,
} from "pi-agent-router";

export type AgentRouterServiceV2Resolver = (signal?: AbortSignal) => Promise<AgentRouterServiceV2>;

export interface AgentRouterServiceV2ResolverDependencies {
  service?: AgentRouterServiceV2 | undefined;
  events?: AgentRouterServiceEventBus | undefined;
  discoverService?:
    | ((events: AgentRouterServiceEventBus, signal?: AbortSignal) => Promise<AgentRouterServiceV2>)
    | undefined;
}

export interface SupervisedJobDescriptorOptions {
  feature: string;
  jobClass: AgentJobDescriptorV2["jobClass"];
  priority: AgentJobDescriptorV2["priority"];
  sessionId: string;
  task: TaskContract;
  capabilityNames: string[];
  timeoutMs: number;
  now?: number | undefined;
  jobId?: string | undefined;
}

export interface SupervisedJobRunResult<TResult> {
  result: AgentJobResultV2<TResult>;
  audit?: AgentRouterJobAuditRecordV2 | undefined;
}

export interface BoundedJobSignal {
  signal: AbortSignal;
  timedOut(): boolean;
  dispose(): void;
}

export class SupervisedJobError<TResult = unknown> extends Error {
  constructor(
    message: string,
    readonly result?: AgentJobResultV2<TResult> | undefined,
    readonly audit?: AgentRouterJobAuditRecordV2 | undefined,
  ) {
    super(message);
    this.name = "SupervisedJobError";
  }
}

function opaqueId(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}

function positiveTimeout(value: number): number {
  if (!Number.isFinite(value) || value < 1) {
    throw new Error("Supervised job timeout must be a positive finite number.");
  }
  return Math.floor(value);
}

export function createAgentRouterServiceV2Resolver(
  dependencies: AgentRouterServiceV2ResolverDependencies,
): AgentRouterServiceV2Resolver {
  let service = dependencies.service;
  return async (signal) => {
    if (service) return service;
    if (!dependencies.events) {
      throw new Error(
        "Agent Router Service V2 is unavailable. Install/enable pi-agent-router and restart Pi.",
      );
    }
    const discover =
      dependencies.discoverService ??
      ((events: AgentRouterServiceEventBus, discoverySignal?: AbortSignal) =>
        requireConfiguredAgentRouterServiceV2(events, {
          ...(discoverySignal ? { signal: discoverySignal } : {}),
        }));
    service = await discover(dependencies.events, signal);
    return service;
  };
}

export function createSessionOwnerId(feature: string, sessionId: string): string {
  const normalizedFeature = feature.replaceAll(/[^A-Za-z0-9._-]/g, "-").slice(0, 40);
  if (!normalizedFeature || !sessionId.trim()) {
    throw new Error("Supervised job feature and session id must be non-empty.");
  }
  return `pi-sessions:${normalizedFeature}:${opaqueId(sessionId)}`;
}

export function createSupervisedJobDescriptor(
  options: SupervisedJobDescriptorOptions,
): AgentJobDescriptorV2 {
  const timeoutMs = positiveTimeout(options.timeoutMs);
  const now = options.now ?? Date.now();
  const feature = options.feature.replaceAll(/[^A-Za-z0-9._-]/g, "-").slice(0, 40);
  if (!feature) throw new Error("Supervised job feature must be non-empty.");
  return {
    contractVersion: 2,
    jobId: options.jobId ?? `pi-sessions:${feature}:${randomUUID()}`,
    submittedAt: new Date(now).toISOString(),
    deadlineAt: new Date(now + timeoutMs).toISOString(),
    jobClass: options.jobClass,
    priority: options.priority,
    owner: {
      ownerId: createSessionOwnerId(feature, options.sessionId),
      kind: "session",
      policy: { mode: "bound" },
    },
    dependencies: { dependsOn: [], onFailure: "skip" },
    isolation: "process",
    retention: { mode: "ephemeral" },
    task: options.task,
    capabilityNames: [...options.capabilityNames],
  };
}

export function createBoundedJobSignal(
  timeoutMs: number,
  parentSignal?: AbortSignal,
): BoundedJobSignal {
  const controller = new AbortController();
  let timeoutReached = false;
  const abortFromParent = () => controller.abort(parentSignal?.reason ?? "caller-aborted");
  if (parentSignal?.aborted) abortFromParent();
  else parentSignal?.addEventListener("abort", abortFromParent, { once: true });
  const timeout = setTimeout(() => {
    timeoutReached = true;
    controller.abort("deadline");
  }, positiveTimeout(timeoutMs));
  timeout.unref?.();
  let disposed = false;
  return {
    signal: controller.signal,
    timedOut: () => timeoutReached,
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(timeout);
      parentSignal?.removeEventListener("abort", abortFromParent);
    },
  };
}

export function toAgentJobCapability(tool: AgentTool, namespace: string): AgentJobCapability;
export function toAgentJobCapability(tool: ToolDefinition, namespace: string): AgentJobCapability;
export function toAgentJobCapability(
  tool: AgentTool | ToolDefinition,
  namespace: string,
): AgentJobCapability {
  const execute = tool.execute as unknown as (
    toolCallId: string,
    parameters: unknown,
    signal: AbortSignal,
  ) => Promise<unknown>;
  return {
    capabilityId: `${namespace}:${tool.name}:${randomUUID()}`,
    toolName: tool.name,
    label: tool.label,
    description: tool.description,
    parameters: tool.parameters,
    async invoke(argumentsValue, signal) {
      const prepared = tool.prepareArguments
        ? tool.prepareArguments(argumentsValue)
        : argumentsValue;
      return execute(randomUUID(), prepared, signal);
    },
  };
}

export function createReadOnlyJobCapabilities(
  cwd: string,
  namespace: string,
): AgentJobCapability[] {
  return [createReadTool(cwd), createGrepTool(cwd), createFindTool(cwd), createLsTool(cwd)].map(
    (tool) => toAgentJobCapability(tool, namespace),
  );
}

async function readJobAudit(
  service: AgentRouterServiceV2,
  jobId: string,
): Promise<AgentRouterJobAuditRecordV2 | undefined> {
  try {
    const audits = await service.inspectAudit({ jobId, limit: 1 });
    return audits.find((audit) => audit.jobId === jobId);
  } catch {
    return undefined;
  }
}

export async function runSupervisedJob<TResult, TPayload>(options: {
  service: AgentRouterServiceV2;
  request: AgentRouterServiceJobRequestV2<TPayload>;
  onEvent?: ((event: AgentJobEventV2<TResult>) => void) | undefined;
}): Promise<SupervisedJobRunResult<TResult>> {
  const stream = options.service.streamJob<TResult, TPayload>(options.request);
  for await (const event of stream) {
    options.onEvent?.(event);
  }
  const result = await stream.result();
  const audit = await readJobAudit(options.service, result.jobId);
  if (result.status !== "succeeded") {
    throw new SupervisedJobError(
      `Supervised job '${result.jobId}' ended with '${result.status}'.`,
      result,
      audit,
    );
  }
  if (!result.cleanupComplete) {
    throw new SupervisedJobError(
      `Supervised job '${result.jobId}' did not complete cleanup.`,
      result,
      audit,
    );
  }
  return { result, ...(audit ? { audit } : {}) };
}

function elapsedMs(audit: AgentRouterJobAuditRecordV2 | undefined): number {
  if (!audit) return 0;
  const elapsed = Date.parse(audit.finishedAt) - Date.parse(audit.submittedAt);
  return Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0;
}

export function toCompatibleRouteAudit(
  task: TaskContract,
  result: AgentJobResultV2,
  audit?: AgentRouterJobAuditRecordV2,
): RouteAuditRecord {
  const attempt = result.inspection.attempt;
  const model = audit?.model ?? attempt?.model;
  const thinkingLevel = audit?.thinkingLevel ?? attempt?.thinkingLevel;
  const executorId = audit?.candidateId ?? attempt?.candidateId ?? "supervisor-v2";
  const elapsed = elapsedMs(audit);
  const selected = model && thinkingLevel ? { executorId, model, thinkingLevel } : undefined;
  return {
    version: 1,
    routeId: result.jobId,
    taskId: task.taskId,
    taskKind: task.taskKind,
    success: result.status === "succeeded" && result.cleanupComplete,
    decisionSource: "supervisor-v2",
    ...(selected ? { selectedTarget: selected } : {}),
    selectedHealth: { status: "supervised" },
    elapsedMs: elapsed,
    fallbackCount: 0,
    ranked: selected
      ? [
          {
            rank: 1,
            ...selected,
            confidence: 1,
            reason: "Selected by the global Agent Supervisor.",
          },
        ]
      : [],
    attempts: selected
      ? [
          {
            ...selected,
            elapsedMs: elapsed,
            ...(audit?.failureCode ? { failureClass: audit.failureCode } : {}),
          },
        ]
      : [],
    ...(result.status !== "succeeded" ? { terminalFailure: result.status } : {}),
  };
}
