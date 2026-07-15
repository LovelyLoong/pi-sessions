import type { AgentJobCapability, AgentWorkerExecution } from "pi-agent-router";
import { describe, expect, it } from "vitest";
import {
  assembleHandoffDraft,
  buildExtractionPrompt,
  buildHandoffTaskContract,
  extractHandoffContext,
  generateHandoffDraft,
} from "../extensions/session-handoff/extract.ts";
import { createAgentRouterV2ServiceFixture } from "./helpers/agent-router-v2.ts";

function capability(
  capabilities: readonly AgentJobCapability[] | undefined,
  name: string,
): AgentJobCapability {
  const value = capabilities?.find((item) => item.toolName === name);
  if (!value) throw new Error(`Missing capability ${name}`);
  return value;
}

describe("session handoff extraction", () => {
  it("assembles the draft in the expected order and omits empty sections", () => {
    const draft = assembleHandoffDraft(
      "session-123",
      "/tmp/session.jsonl",
      {
        title: "Implement handoff command",
        summary: "Relevant context only.",
        relevantFiles: ["src/index.ts", "README.md"],
        nextTask: "Implement the command.",
        openQuestions: [],
      },
      "Ignored fallback goal",
    );

    expect(draft).toContain(
      "Continuing work from session session-123. When you lack specific information you can use session_ask.",
    );
    expect(draft).not.toContain("/tmp/session.jsonl");
    expect(draft.indexOf("## Task")).toBeLessThan(draft.indexOf("## Relevant Files"));
    expect(draft.indexOf("## Relevant Files")).toBeLessThan(draft.indexOf("## Context"));
    expect(draft).not.toContain("## Open Questions");
  });

  it("makes response reporting explicit only when requested", () => {
    const draft = assembleHandoffDraft(
      "session-123",
      "/tmp/session.jsonl",
      {
        title: "Research related work",
        summary: "Relevant context only.",
        relevantFiles: [],
        nextTask: "Research unrelated follow-up work.",
        openQuestions: [],
      },
      "Ignored fallback goal",
      true,
    );

    expect(draft).toContain(
      "When this work is complete, send that session a completion report with session_send_message.",
    );
  });

  it("extracts and normalizes structured tool-call arguments", () => {
    const extraction = extractHandoffContext(
      {
        role: "assistant",
        api: "openai-responses",
        provider: "openai",
        model: "gpt-5.4",
        usage: {
          input: 1,
          output: 1,
          cacheRead: 0,
          cacheWrite: 0,
          totalTokens: 2,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
        },
        stopReason: "toolUse",
        timestamp: 0,
        content: [
          {
            type: "toolCall",
            id: "call-1",
            name: "create_handoff_context",
            arguments: {
              title: "  Implement handoff command  ",
              summary: "  Keep this.  ",
              relevantFiles: [" src/index.ts ", "src/index.ts", "", 1],
              nextTask: "  Implement the command. ",
              openQuestions: [" Should tests cover cancel? ", "", null],
            },
          },
        ],
      },
      "fallback goal",
    );

    expect(extraction).toEqual({
      context: {
        title: "Implement handoff command",
        summary: "Keep this.",
        relevantFiles: ["src/index.ts"],
        nextTask: "Implement the command.",
        openQuestions: ["Should tests cover cancel?"],
      },
    });
  });

  it("submits a private owner-bound V2 full-Agent job and builds the existing draft", async () => {
    let payload: AgentWorkerExecution | undefined;
    const fixture = createAgentRouterV2ServiceFixture(async (request) => {
      payload = request.job.execution.payload as AgentWorkerExecution;
      await capability(request.job.execution.capabilities, "create_handoff_context").invoke(
        {
          title: "Finish handoff phase 1",
          summary: "The command is partly implemented.",
          relevantFiles: ["extensions/session-handoff.ts"],
          nextTask: "Finish phase 1 and verify it.",
          openQuestions: ["Should the preview use an overlay?"],
        },
        request.job.signal ?? new AbortController().signal,
      );
      return {
        output: "Worker prose is ignored.",
        model: "openai-codex/gpt-5.4-mini",
        thinkingLevel: "medium",
      };
    });

    const result = await generateHandoffDraft(
      createGenerationContext(),
      "Finish phase 1.",
      "max",
      undefined,
      false,
      { resolveService: async () => fixture.service },
    );

    expect(result?.sessionId).toBe("session-123");
    expect(result?.context.title).toBe("Finish handoff phase 1");
    expect(result?.draft).toContain("## Task\nFinish phase 1 and verify it.");
    expect(result?.draft).toContain("## Relevant Files\n- extensions/session-handoff.ts");
    expect(result?.draft).toContain("## Context\nThe command is partly implemented.");
    expect(result?.draft).toContain("## Open Questions\n- Should the preview use an overlay?");
    expect(payload).toMatchObject({
      kind: "agent",
      prompt: expect.stringContaining("## Goal\nFinish phase 1."),
      appendSystemPrompt: expect.stringContaining("create_handoff_context exactly once"),
    });
    expect(fixture.requests[0]?.job.descriptor).toMatchObject({
      contractVersion: 2,
      jobClass: "full-agent",
      priority: "interactive",
      isolation: "process",
      retention: { mode: "ephemeral" },
      owner: { kind: "session", policy: { mode: "bound" } },
      capabilityNames: ["read", "grep", "find", "ls", "create_handoff_context"],
    });
    expect(JSON.stringify(fixture.requests[0]?.job.descriptor)).not.toContain(
      "Please implement phase 1.",
    );
    expect(JSON.stringify(fixture.requests[0]?.job.descriptor)).not.toContain("Finish phase 1.");
    expect(JSON.stringify(fixture.requests[0]?.job.descriptor)).not.toContain(
      '"thinkingLevel":"max"',
    );
  });

  it("keeps serialized conversation and goal private to the Worker prompt", async () => {
    let payload: AgentWorkerExecution | undefined;
    const fixture = createAgentRouterV2ServiceFixture(async (request) => {
      payload = request.job.execution.payload as AgentWorkerExecution;
      return { output: "No structured call" };
    });

    await expect(
      generateHandoffDraft(
        createGenerationContext(),
        "Finish phase 1.",
        "medium",
        undefined,
        false,
        { resolveService: async () => fixture.service },
      ),
    ).rejects.toThrow("Handoff extraction did not return structured context.");

    expect(payload).toMatchObject({
      kind: "agent",
      prompt: expect.stringContaining("## Conversation\n[User]: Please implement phase 1."),
    });
    expect((payload as Extract<AgentWorkerExecution, { kind: "agent" }>).prompt).toContain(
      "## Goal\nFinish phase 1.",
    );
  });

  it("rejects generated titles longer than 64 characters", async () => {
    const fixture = createAgentRouterV2ServiceFixture(async (request) => {
      await capability(request.job.execution.capabilities, "create_handoff_context").invoke(
        {
          title:
            "This generated handoff title is intentionally much longer than sixty four characters",
          summary: "The command is partly implemented.",
          relevantFiles: [],
          nextTask: "Finish phase 1 and verify it.",
        },
        request.job.signal ?? new AbortController().signal,
      );
      return {};
    });

    await expect(
      generateHandoffDraft(
        createGenerationContext(),
        "Finish phase 1.",
        "medium",
        undefined,
        false,
        { resolveService: async () => fixture.service },
      ),
    ).rejects.toThrow("Handoff title must be 64 characters or less.");
  });

  it("returns undefined when caller cancellation reaches the supervised job", async () => {
    const controller = new AbortController();
    let supervisedSignal: AbortSignal | undefined;
    const fixture = createAgentRouterV2ServiceFixture(async (request) => {
      supervisedSignal = request.job.signal;
      if (!supervisedSignal?.aborted) {
        await new Promise<void>((resolve) =>
          supervisedSignal?.addEventListener("abort", () => resolve(), { once: true }),
        );
      }
      return { status: "cancelled" };
    });

    const running = generateHandoffDraft(
      createGenerationContext(),
      "Finish phase 1.",
      "medium",
      controller.signal,
      false,
      { resolveService: async () => fixture.service },
    );
    controller.abort("cancelled by test");

    await expect(running).resolves.toBeUndefined();
    expect(supervisedSignal?.aborted).toBe(true);
  });

  it("builds minimized task metadata and the unchanged extraction prompt", () => {
    const conversation = "user: PRIVATE_CONVERSATION";
    const task = buildHandoffTaskContract("session-123", conversation);
    const serialized = JSON.stringify(task);
    const prompt = buildExtractionPrompt("user: hello", "Finish phase 1.");

    expect(task.requirements).toMatchObject({
      sideEffectClass: "read",
      dataSensitivity: "sensitive",
      output: { kind: "tool", contractName: "session-handoff-context.v1" },
    });
    expect(task.requirements.allowedTools).toEqual([
      "read",
      "grep",
      "find",
      "ls",
      "create_handoff_context",
    ]);
    expect(serialized).not.toContain("PRIVATE_CONVERSATION");
    expect(serialized).not.toContain("session-123");
    expect(prompt).toContain("## Conversation\nuser: hello");
    expect(prompt).toContain("## Goal\nFinish phase 1.");
    expect(prompt).toContain("Call create_handoff_context exactly once.");
  });
});

function createGenerationContext() {
  return {
    cwd: "/tmp/project",
    model: undefined,
    modelRegistry: { foregroundSentinel: "must-not-select" },
    sessionManager: {
      getEntries() {
        return [
          {
            type: "message",
            id: "user-1",
            parentId: null,
            timestamp: "2026-03-23T00:00:00.000Z",
            message: {
              role: "user",
              content: [{ type: "text", text: "Please implement phase 1." }],
              timestamp: 1,
            },
          },
        ];
      },
      getLeafId() {
        return "user-1";
      },
      getSessionId() {
        return "session-123";
      },
      getSessionFile() {
        return "/tmp/session.jsonl";
      },
    },
  } as never;
}
