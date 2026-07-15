import {
  type AgentJobEventV2,
  type AgentJobResultV2,
  type AgentJobStreamV2,
  type AgentRouterJobAuditRecordV2,
  type AgentRouterServiceJobRequestV2,
  type AgentRouterServiceV2,
  validateAgentJobDescriptorV2,
} from "pi-agent-router";

export interface AgentRouterV2FixtureResponse {
  status?: AgentJobResultV2["status"] | undefined;
  cleanupComplete?: boolean | undefined;
  output?: unknown;
  candidateId?: string | undefined;
  model?: string | undefined;
  thinkingLevel?: string | undefined;
  failureCode?: string | undefined;
}

export type AgentRouterV2FixtureHandler = (
  request: AgentRouterServiceJobRequestV2,
) => Promise<AgentRouterV2FixtureResponse> | AgentRouterV2FixtureResponse;

export interface AgentRouterV2ServiceFixture {
  service: AgentRouterServiceV2;
  requests: AgentRouterServiceJobRequestV2[];
}

function createResult(
  request: AgentRouterServiceJobRequestV2,
  response: AgentRouterV2FixtureResponse,
): { result: AgentJobResultV2; audit: AgentRouterJobAuditRecordV2 } {
  const { descriptor } = request.job;
  const status = response.status ?? "succeeded";
  const cleanupComplete = response.cleanupComplete ?? true;
  const candidateId = response.candidateId ?? "fixture-candidate";
  const model = response.model ?? "fixture/model";
  const thinkingLevel = response.thinkingLevel ?? "minimal";
  const finishedAt = new Date(Date.parse(descriptor.submittedAt) + 25).toISOString();
  const result: AgentJobResultV2 = {
    contractVersion: 2,
    jobId: descriptor.jobId,
    status,
    cleanupComplete,
    ...(response.output !== undefined ? { output: response.output } : {}),
    inspection: {
      contractVersion: 2,
      jobId: descriptor.jobId,
      jobClass: descriptor.jobClass,
      priority: descriptor.priority,
      owner: descriptor.owner,
      dependencyIds: [...descriptor.dependencies.dependsOn],
      lifecycleState: "released",
      terminalStatus: status,
      attempt: {
        attemptId: `attempt:${descriptor.jobId}`,
        jobId: descriptor.jobId,
        ordinal: 1,
        state: "released",
        candidateId,
        model,
        thinkingLevel,
        startedAt: descriptor.submittedAt,
        finishedAt,
        terminalStatus: status,
      },
      submittedAt: descriptor.submittedAt,
      deadlineAt: descriptor.deadlineAt,
      cleanupPhase: "released",
    },
  };
  const audit: AgentRouterJobAuditRecordV2 = {
    contractVersion: 2,
    auditId: `audit:${descriptor.jobId}`,
    jobId: descriptor.jobId,
    ownerKind: descriptor.owner.kind,
    ownerIdHash: "0123456789abcdef",
    jobClass: descriptor.jobClass,
    dependencyIds: [...descriptor.dependencies.dependsOn],
    dependencyOutcomes: [],
    submittedAt: descriptor.submittedAt,
    startedAt: descriptor.submittedAt,
    finishedAt,
    attemptId: `attempt:${descriptor.jobId}`,
    candidateId,
    model,
    thinkingLevel,
    terminalStatus: status,
    ...(response.failureCode ? { failureCode: response.failureCode } : {}),
    processEscalated: false,
    processExited: true,
    cleanup: {
      ok: cleanupComplete,
      attempts: 1,
      retained: false,
      quarantined: !cleanupComplete,
      pathHash: "0123456789abcdef",
    },
    lifecycle: [],
  };
  return { result, audit };
}

class FixtureJobStream implements AgentJobStreamV2 {
  readonly jobId: string;
  readonly #run: Promise<{ result: AgentJobResultV2; audit: AgentRouterJobAuditRecordV2 }>;

  constructor(
    request: AgentRouterServiceJobRequestV2,
    run: Promise<{ result: AgentJobResultV2; audit: AgentRouterJobAuditRecordV2 }>,
  ) {
    this.jobId = request.job.descriptor.jobId;
    this.#run = run;
  }

  async result(): Promise<AgentJobResultV2> {
    return (await this.#run).result;
  }

  async cancel(): Promise<void> {}

  async inspect() {
    return (await this.#run).result.inspection;
  }

  async *[Symbol.asyncIterator](): AsyncIterator<AgentJobEventV2> {
    const { result } = await this.#run;
    const at = result.inspection.submittedAt;
    yield {
      contractVersion: 2,
      type: "job.state",
      jobId: result.jobId,
      state: "routing",
      at,
    };
    if (result.output !== undefined) {
      yield {
        contractVersion: 2,
        type: "job.output",
        jobId: result.jobId,
        output: result.output,
        at,
      };
    }
    yield {
      contractVersion: 2,
      type: "job.terminal",
      jobId: result.jobId,
      status: result.status,
      cleanupComplete: result.cleanupComplete,
      at,
    };
  }
}

export function createAgentRouterV2ServiceFixture(
  handler: AgentRouterV2FixtureHandler,
): AgentRouterV2ServiceFixture {
  const requests: AgentRouterServiceJobRequestV2[] = [];
  const audits = new Map<string, AgentRouterJobAuditRecordV2>();
  const streamJob = (request: AgentRouterServiceJobRequestV2): AgentJobStreamV2 => {
    const validation = validateAgentJobDescriptorV2(request.job.descriptor);
    if (!validation.ok) {
      throw new Error(`Invalid fixture descriptor: ${validation.errors.join("; ")}`);
    }
    const declared = [...request.job.descriptor.capabilityNames].sort((left, right) =>
      left.localeCompare(right),
    );
    const supplied = (request.job.execution.capabilities ?? [])
      .map((capability) => capability.toolName)
      .sort((left, right) => left.localeCompare(right));
    if (JSON.stringify(declared) !== JSON.stringify(supplied)) {
      throw new Error("Fixture capability names do not match the private capability set.");
    }
    requests.push(request);
    const run = Promise.resolve(handler(request)).then((response) => {
      const created = createResult(request, response);
      audits.set(created.audit.jobId, created.audit);
      return created;
    });
    return new FixtureJobStream(request, run);
  };
  const service = {
    contractVersion: 2,
    serviceId: "pi-agent-router",
    packageVersion: "0.1.0",
    instanceId: "service-v2-fixture",
    capabilities: [
      "supervisor.jobs.v2",
      "supervisor.stream.v2",
      "supervisor.ownership.v2",
      "supervisor.dependencies.v2",
      "supervisor.audit.v2",
      "supervisor.operations.v2",
    ],
    streamJob,
    runJob: async (request: AgentRouterServiceJobRequestV2) => streamJob(request).result(),
    withAgent: async <TResult, TPayload, TConsumed>(
      request: AgentRouterServiceJobRequestV2<TPayload>,
      consume: (job: AgentJobStreamV2<TResult>) => Promise<TConsumed>,
    ) => consume(streamJob(request) as AgentJobStreamV2<TResult>),
    inspectAudit: async (query: { jobId?: string; limit?: number } = {}) =>
      [...audits.values()]
        .filter((audit) => !query.jobId || audit.jobId === query.jobId)
        .slice(-(query.limit ?? 100)),
  } as unknown as AgentRouterServiceV2;
  return { service, requests };
}
