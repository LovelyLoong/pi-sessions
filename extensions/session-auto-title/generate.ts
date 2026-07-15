import { appendFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Api, Model, UserMessage } from "@earendil-works/pi-ai";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { AgentJobPriority, AgentWorkerExecution, TaskContract } from "pi-agent-router";
import {
  type AgentRouterServiceV2Resolver,
  createAgentRouterServiceV2Resolver,
  createBoundedJobSignal,
  createSessionOwnerId,
  createSupervisedJobDescriptor,
  runSupervisedJob,
  SupervisedJobError,
} from "../shared/agent-router-v2.ts";
import type { AutoTitleContext } from "./context.ts";
import type { AutoTitleTrigger } from "./state.ts";

const AUTO_TITLE_MAX_TOKENS = 64;
const AUTO_TITLE_CHAR_MAX = 80;

export interface AutoTitleFailure {
  at: string;
  trigger: AutoTitleTrigger;
  model: string;
  message: string;
}

export type AutoTitleGenerationResult =
  | {
      ok: true;
      title: string;
    }
  | {
      ok: false;
      failure: AutoTitleFailure;
    };

export interface AutoTitleSupervisorDependencies {
  resolveService?: AgentRouterServiceV2Resolver | undefined;
  sessionId?: string | undefined;
  signal?: AbortSignal | undefined;
  priority?: AgentJobPriority | undefined;
}

function boundedTimeout(timeoutMs: number): number {
  return Math.min(7_200_000, Math.max(1, Math.floor(timeoutMs)));
}

export function buildAutoTitleTaskContract(
  context: AutoTitleContext,
  trigger: AutoTitleTrigger,
  sessionId: string,
  timeoutMs: number,
): TaskContract {
  const bytes = Buffer.byteLength(context.conversationText, "utf8");
  return {
    contractVersion: 1,
    taskId: createSessionOwnerId("auto-title-task", sessionId),
    taskKind: "session-auto-title",
    goalSummary: "Generate a concise title from private session context.",
    requirements: {
      requiredCapabilities: ["text-generation"],
      preferredCapabilities: ["low-latency"],
      allowedTools: [],
      inputModalities: ["text"],
      minimumContextWindow: Math.max(8_192, Math.ceil(bytes / 4) + 2_048),
      requiresReasoning: false,
      sideEffectClass: "none",
      dataSensitivity: "sensitive",
      output: { kind: "text" },
    },
    context: {
      estimatedTokens: Math.ceil(bytes / 4),
      bytes,
      itemCount: context.userTurnCount + context.assistantTurnCount,
    },
    budget: {
      routeTimeoutMs: Math.min(600_000, boundedTimeout(timeoutMs)),
      attemptTimeoutMs: Math.min(3_600_000, boundedTimeout(timeoutMs)),
      overallTimeoutMs: boundedTimeout(timeoutMs),
      maxAttempts: 1,
    },
    preferences: {
      quality: trigger === "manual" ? 65 : 55,
      cost: 85,
      latency: 90,
    },
  };
}

export async function generateAutoTitle(
  ctx: ExtensionContext,
  model: Model<Api> | undefined,
  context: AutoTitleContext,
  trigger: AutoTitleTrigger,
  systemPrompt: string,
  timeoutMs: number,
  dependencies: AutoTitleSupervisorDependencies = {},
): Promise<AutoTitleGenerationResult> {
  if (!context.conversationText) {
    return {
      ok: false,
      failure: createAutoTitleFailure(
        trigger,
        model,
        "No conversation available for auto-title generation.",
      ),
    };
  }

  const shouldPreserveTitle = trigger === "periodic" && Boolean(context.currentTitle?.trim());
  const resolvedSystemPrompt = buildAutoTitleSystemPrompt(systemPrompt, shouldPreserveTitle);
  const userPrompt = buildAutoTitlePrompt(context, resolvedSystemPrompt, shouldPreserveTitle);
  const message: UserMessage = {
    role: "user",
    content: [{ type: "text", text: userPrompt }],
    timestamp: Date.now(),
  };
  const timeout = boundedTimeout(timeoutMs);
  const sessionId = dependencies.sessionId ?? ctx.sessionManager.getSessionId();
  const task = buildAutoTitleTaskContract(context, trigger, sessionId, timeout);
  const bounded = createBoundedJobSignal(timeout, dependencies.signal);
  const resolveService = dependencies.resolveService ?? createAgentRouterServiceV2Resolver({});

  try {
    const requestContext = {
      systemPrompt: resolvedSystemPrompt,
      messages: [message],
    };
    writeAutoTitleDebugEntry({
      phase: "request",
      trigger,
      model: "Agent Router V2",
      request: requestContext,
    });
    const service = await resolveService(bounded.signal);
    const descriptor = createSupervisedJobDescriptor({
      feature: "session-auto-title",
      jobClass: "completion",
      priority: dependencies.priority ?? (trigger === "periodic" ? "background" : "interactive"),
      sessionId,
      task,
      capabilityNames: [],
      timeoutMs: timeout,
    });
    const supervised = await runSupervisedJob<string, AgentWorkerExecution>({
      service,
      request: {
        modelRegistry: ctx.modelRegistry,
        cwd: ctx.cwd,
        job: {
          descriptor,
          execution: {
            payload: {
              kind: "completion",
              systemPrompt: resolvedSystemPrompt,
              messages: [message],
              maxTokens: AUTO_TITLE_MAX_TOKENS,
            },
          },
          signal: bounded.signal,
        },
      },
    });
    writeAutoTitleDebugEntry({
      phase: "response",
      trigger,
      model:
        supervised.audit?.model ?? supervised.result.inspection.attempt?.model ?? "Agent Router V2",
      response: supervised.result.output,
    });
    const normalizedTitle = normalizeGeneratedAutoTitle(supervised.result.output ?? "");
    if (!normalizedTitle) {
      return {
        ok: false,
        failure: createAutoTitleFailureWithLabel(
          trigger,
          supervised.audit?.model ?? supervised.result.inspection.attempt?.model,
          "Model returned an empty title.",
        ),
      };
    }
    return { ok: true, title: normalizedTitle };
  } catch (error) {
    const modelLabel =
      error instanceof SupervisedJobError
        ? (error.audit?.model ?? error.result?.inspection.attempt?.model)
        : undefined;
    return {
      ok: false,
      failure: createAutoTitleFailureWithLabel(
        trigger,
        modelLabel,
        bounded.timedOut() ? "Request was aborted." : extractErrorMessage(error),
      ),
    };
  } finally {
    bounded.dispose();
  }
}

export function createAutoTitleFailure(
  trigger: AutoTitleTrigger,
  model: Model<Api> | undefined,
  message: string,
): AutoTitleFailure {
  return createAutoTitleFailureWithLabel(trigger, formatModelLabel(model), message);
}

function createAutoTitleFailureWithLabel(
  trigger: AutoTitleTrigger,
  model: string | undefined,
  message: string,
): AutoTitleFailure {
  return {
    at: new Date().toISOString(),
    trigger,
    model: model?.trim() || "Agent Router V2",
    message,
  };
}

function buildAutoTitleSystemPrompt(systemPrompt: string, shouldPreserveTitle: boolean): string {
  if (!shouldPreserveTitle) return systemPrompt;
  return `${systemPrompt}\n\nPreserve the current title unless the conversation has meaningfully shifted.`;
}

function buildAutoTitlePrompt(
  context: AutoTitleContext,
  titleInstructions: string,
  shouldPreserveTitle: boolean,
): string {
  const sections = ["Generate the title from this session context.", "<session_context>"];
  if (context.cwd) sections.push(`<cwd>${context.cwd}</cwd>`);
  sections.push(`<counts>\n${formatCounts(context)}\n</counts>`);
  if (shouldPreserveTitle) {
    sections.push(`<current_title>${context.currentTitle ?? ""}</current_title>`);
  }
  sections.push(`<conversation>\n${context.conversationText || "(none)"}\n</conversation>`);
  sections.push("</session_context>");
  sections.push(`<title_instructions>\n${titleInstructions}\n</title_instructions>`);
  return sections.join("\n\n");
}

function normalizeGeneratedAutoTitle(value: string): string | undefined {
  const withoutQuotes = value.trim().replace(/^["'`]+|["'`]+$/g, "");
  const collapsed = withoutQuotes
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/g, "")
    .trim();
  if (!collapsed) return undefined;
  const truncated = collapsed.slice(0, AUTO_TITLE_CHAR_MAX).trim();
  return truncated || undefined;
}

function writeAutoTitleDebugEntry(entry: Record<string, unknown>): void {
  try {
    const dir = join(homedir(), ".pi", "agent", "pi-sessions");
    mkdirSync(dir, { recursive: true });
    appendFileSync(
      join(dir, "auto-title-debug.jsonl"),
      `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`,
    );
  } catch {
    // Debug logging must not affect title generation.
  }
}

function formatCounts(context: AutoTitleContext): string {
  return [
    `user_turns: ${context.userTurnCount}`,
    `assistant_turns: ${context.assistantTurnCount}`,
  ].join("\n");
}

function formatModelLabel(model: Model<Api> | undefined): string {
  return model ? `${model.provider}/${model.id}` : "Agent Router V2";
}

function extractErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  if (typeof error === "string" && error.trim()) return error.trim();
  return "Unknown provider error.";
}
