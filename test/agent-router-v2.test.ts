import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentTool, AgentToolResult } from "@earendil-works/pi-agent-core";
import type { ModelRegistry } from "@earendil-works/pi-coding-agent";
import {
  type AgentJobEventV2,
  type AgentJobResultV2,
  type AgentJobStreamV2,
  type AgentRouterJobAuditRecordV2,
  type AgentRouterServiceJobRequestV2,
  type AgentRouterServiceV2,
  type TaskContract,
  validateAgentJobDescriptorV2,
} from "pi-agent-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createAgentRouterServiceV2Resolver,
  createBoundedJobSignal,
  createReadOnlyJobCapabilities,
  createSessionOwnerId,
  createSupervisedJobDescriptor,
  runSupervisedJob,
  SupervisedJobError,
  toAgentJobCapability,
  toCompatibleRouteAudit,
} from "../extensions/shared/agent-router-v2.ts";

const task: TaskContract = {
  contractVersion: 1,
  taskId: "task:fixture",
  taskKind: "fixture",
  goalSummary: "Exercise the supervised job fixture.",
  requirements: {
    requiredCapabilities: ["analysis"],
    preferredCapabilities: [],
    allowedTools: [],
    inputModalities: ["text"],
    minimumContextWindow: 1,
    requiresReasoning: false,
    sideEffectClass: "none",
    dataSensitivity: "internal",
    output: { kind: "text" },
  },
  context: { estimatedTokens: 1, bytes: 1, itemCount: 1 },
  budget: {
    routeTimeoutMs: 1_000,
    attemptTimeoutMs: 2_000,
    overallTimeoutMs: 3_000,
    maxAttempts: 1,
  },
  preferences: {},
};

function resultFor(
  request: AgentRouterServiceJobRequestV2,
  options: {
    status?: AgentJobResultV2["status"];
    cleanupComplete?: boolean;
    output?: unknown;
  } = {},
): AgentJobResultV2 {
  const { descriptor } = request.job;
  const status = options.status ?? "succeeded";
  return {
    contractVersion: 2,
    jobId: descriptor.jobId,
    status,
    cleanupComplete: options.cleanupComplete ?? true,
    ...(options.output !== undefined ? { output: options.output } : {}),
    inspection: {
      contractVersion: 2,
      jobId: descriptor.jobId,
      jobClass: descriptor.jobClass,
      priority: descriptor.priority,
      owner: descriptor.owner,
      dependencyIds: [],
      lifecycleState: "released",
      terminalStatus: status,
      attempt: {
        attemptId: `attempt:${descriptor.jobId}`,
        jobId: descriptor.jobId,
        ordinal: 1,
        state: "released",
        candidateId: "candidate-fixture",
        model: "fixture/model",
        thinkingLevel: "minimal",
        startedAt: descriptor.submittedAt,
        finishedAt: new Date(Date.parse(descriptor.submittedAt) + 25).toISOString(),
        terminalStatus: status,
      },
      submittedAt: descriptor.submittedAt,
      deadlineAt: descriptor.deadlineAt,
      cleanupPhase: "released",
    },
  };
}

class FixtureStream implements AgentJobStreamV2 {
  readonly jobId: string;

  constructor(
    private readonly value: AgentJobResultV2,
    private readonly events: AgentJobEventV2[],
  ) {
    this.jobId = value.jobId;
  }

  async result(): Promise<AgentJobResultV2> {
    return this.value;
  }

  async cancel(): Promise<void> {}

  async inspect() {
    return undefined;
  }

  async *[Symbol.asyncIterator](): AsyncIterator<AgentJobEventV2> {
    for (const event of this.events) yield event;
  }
}

function serviceFixture(options: {
  result: AgentJobResultV2;
  audit?: AgentRouterJobAuditRecordV2;
  events?: AgentJobEventV2[];
}): AgentRouterServiceV2 {
  return {
    contractVersion: 2,
    serviceId: "pi-agent-router",
    packageVersion: "0.1.0",
    instanceId: "service-fixture",
    capabilities: [
      "supervisor.jobs.v2",
      "supervisor.stream.v2",
      "supervisor.ownership.v2",
      "supervisor.dependencies.v2",
      "supervisor.audit.v2",
      "supervisor.operations.v2",
    ],
    streamJob: () => new FixtureStream(options.result, options.events ?? []),
    runJob: async () => options.result,
    withAgent: async <TResult, _TPayload, TConsumed>(
      _request: AgentRouterServiceJobRequestV2<_TPayload>,
      consume: (job: AgentJobStreamV2<TResult>) => Promise<TConsumed>,
    ) =>
      consume(
        new FixtureStream(
          options.result,
          options.events ?? [],
        ) as unknown as AgentJobStreamV2<TResult>,
      ),
    inspectAudit: async () => (options.audit ? [options.audit] : []),
  } as unknown as AgentRouterServiceV2;
}

describe("Agent Router Service V2 consumer boundary", () => {
  afterEach(() => vi.useRealTimers());

  it("discovers one configured V2 service once and fails closed without an event bus", async () => {
    const service = serviceFixture({
      result: resultFor({
        modelRegistry: {} as ModelRegistry,
        cwd: "C:/repo",
        job: {
          descriptor: createSupervisedJobDescriptor({
            feature: "fixture",
            jobClass: "completion",
            priority: "maintenance",
            sessionId: "session",
            task,
            capabilityNames: [],
            timeoutMs: 1_000,
          }),
          execution: { payload: { kind: "completion", systemPrompt: "x", messages: [] } },
          signal: new AbortController().signal,
        },
      }),
    });
    const discoverService = vi.fn(async () => service);
    const resolve = createAgentRouterServiceV2Resolver({
      events: { emit: vi.fn(), on: vi.fn(() => () => {}) },
      discoverService,
    });

    await expect(resolve()).resolves.toBe(service);
    await expect(resolve()).resolves.toBe(service);
    expect(discoverService).toHaveBeenCalledTimes(1);
    await expect(createAgentRouterServiceV2Resolver({})()).rejects.toThrow(
      "Agent Router Service V2 is unavailable",
    );
  });

  it("creates opaque, valid, owner-bound process descriptors", () => {
    const descriptor = createSupervisedJobDescriptor({
      feature: "session ask",
      jobClass: "full-agent",
      priority: "interactive",
      sessionId: "RAW_PRIVATE_SESSION_ID",
      task,
      capabilityNames: ["session_read"],
      timeoutMs: 5_000,
      now: 1_700_000_000_000,
      jobId: "pi-sessions:session-ask:fixture",
    });

    expect(validateAgentJobDescriptorV2(descriptor)).toEqual({
      ok: true,
      descriptor,
      errors: [],
    });
    expect(descriptor.owner).toEqual({
      ownerId: createSessionOwnerId("session ask", "RAW_PRIVATE_SESSION_ID"),
      kind: "session",
      policy: { mode: "bound" },
    });
    expect(JSON.stringify(descriptor)).not.toContain("RAW_PRIVATE_SESSION_ID");
    expect(descriptor).toMatchObject({
      contractVersion: 2,
      jobClass: "full-agent",
      isolation: "process",
      retention: { mode: "ephemeral" },
      capabilityNames: ["session_read"],
    });
    expect(Date.parse(descriptor.deadlineAt) - Date.parse(descriptor.submittedAt)).toBe(5_000);
  });

  it("combines caller cancellation and a finite deadline", () => {
    vi.useFakeTimers();
    const parent = new AbortController();
    const callerBound = createBoundedJobSignal(5_000, parent.signal);
    parent.abort("owner-ended");
    expect(callerBound.signal.aborted).toBe(true);
    expect(callerBound.timedOut()).toBe(false);
    callerBound.dispose();

    const deadlineBound = createBoundedJobSignal(50);
    vi.advanceTimersByTime(50);
    expect(deadlineBound.signal.aborted).toBe(true);
    expect(deadlineBound.timedOut()).toBe(true);
    deadlineBound.dispose();
  });

  it("adapts private Pi tools and preserves their results", async () => {
    const root = await mkdtemp(join(tmpdir(), "pi-sessions-v2-tools-"));
    try {
      await writeFile(join(root, "evidence.txt"), "PRIVATE_EVIDENCE", "utf8");
      const capabilities = createReadOnlyJobCapabilities(root, "fixture");
      expect(capabilities.map((capability) => capability.toolName)).toEqual([
        "read",
        "grep",
        "find",
        "ls",
      ]);
      const read = capabilities[0];
      const output = await read?.invoke({ path: "evidence.txt" }, new AbortController().signal);
      expect(JSON.stringify(output)).toContain("PRIVATE_EVIDENCE");

      const tool: AgentTool = {
        name: "structured_result",
        label: "Structured result",
        description: "Capture structured output.",
        parameters: { type: "object" } as AgentTool["parameters"],
        execute: async (): Promise<AgentToolResult<unknown>> => ({
          content: [{ type: "text", text: "captured" }],
          details: { ok: true },
          terminate: true,
        }),
      };
      const capability = toAgentJobCapability(tool, "fixture");
      await expect(capability.invoke({}, new AbortController().signal)).resolves.toMatchObject({
        details: { ok: true },
        terminate: true,
      });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("streams lifecycle, waits for cleanup, and maps redacted V2 route evidence", async () => {
    const descriptor = createSupervisedJobDescriptor({
      feature: "fixture",
      jobClass: "completion",
      priority: "background",
      sessionId: "session",
      task,
      capabilityNames: [],
      timeoutMs: 3_000,
      now: 1_700_000_000_000,
      jobId: "pi-sessions:fixture:success",
    });
    const request: AgentRouterServiceJobRequestV2 = {
      modelRegistry: {} as ModelRegistry,
      cwd: "C:/repo",
      job: {
        descriptor,
        execution: { payload: { kind: "completion", systemPrompt: "private", messages: [] } },
        signal: new AbortController().signal,
      },
    };
    const result = resultFor(request, { output: "TITLE" });
    const audit: AgentRouterJobAuditRecordV2 = {
      contractVersion: 2,
      auditId: "audit-fixture",
      jobId: descriptor.jobId,
      ownerKind: "session",
      ownerIdHash: "0123456789abcdef",
      jobClass: "completion",
      dependencyIds: [],
      dependencyOutcomes: [],
      submittedAt: descriptor.submittedAt,
      startedAt: descriptor.submittedAt,
      finishedAt: new Date(Date.parse(descriptor.submittedAt) + 25).toISOString(),
      attemptId: `attempt:${descriptor.jobId}`,
      candidateId: "candidate-fixture",
      model: "fixture/model",
      thinkingLevel: "minimal",
      terminalStatus: "succeeded",
      processEscalated: false,
      processExited: true,
      cleanup: {
        ok: true,
        attempts: 1,
        retained: false,
        quarantined: false,
        pathHash: "0123456789abcdef",
      },
      lifecycle: [],
    };
    const event: AgentJobEventV2 = {
      contractVersion: 2,
      type: "job.state",
      jobId: descriptor.jobId,
      state: "running",
      at: descriptor.submittedAt,
    };
    const onEvent = vi.fn();
    const supervised = await runSupervisedJob({
      service: serviceFixture({ result, audit, events: [event] }),
      request,
      onEvent,
    });

    expect(supervised.result.output).toBe("TITLE");
    expect(onEvent).toHaveBeenCalledWith(event);
    expect(toCompatibleRouteAudit(task, supervised.result, supervised.audit)).toMatchObject({
      success: true,
      decisionSource: "supervisor-v2",
      selectedTarget: {
        executorId: "candidate-fixture",
        model: "fixture/model",
        thinkingLevel: "minimal",
      },
      elapsedMs: 25,
      fallbackCount: 0,
    });
  });

  it.each([
    ["failed", true, "ended with 'failed'"],
    ["succeeded", false, "did not complete cleanup"],
  ] as const)("rejects status %s with cleanup=%s", async (status, cleanupComplete, message) => {
    const descriptor = createSupervisedJobDescriptor({
      feature: "fixture",
      jobClass: "completion",
      priority: "background",
      sessionId: "session",
      task,
      capabilityNames: [],
      timeoutMs: 3_000,
    });
    const request: AgentRouterServiceJobRequestV2 = {
      modelRegistry: {} as ModelRegistry,
      cwd: "C:/repo",
      job: {
        descriptor,
        execution: { payload: { kind: "completion", systemPrompt: "private", messages: [] } },
        signal: new AbortController().signal,
      },
    };
    const error = runSupervisedJob({
      service: serviceFixture({ result: resultFor(request, { status, cleanupComplete }) }),
      request,
    });
    await expect(error).rejects.toBeInstanceOf(SupervisedJobError);
    await expect(error).rejects.toThrow(message);
  });
});
