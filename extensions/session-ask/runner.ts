import type { ThinkingLevel } from "@earendil-works/pi-agent-core";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { SessionLineageRow } from "../shared/session-index/index.ts";
import type { AskSettings } from "../shared/settings.ts";
import type { SessionAskAgentResult } from "./agent.ts";

export interface SessionAskRunRequest {
  ctx: ExtensionContext;
  target: SessionLineageRow;
  question: string;
  indexPath: string;
  askSettings: AskSettings | undefined;
  thinkingLevel: ThinkingLevel | undefined;
  signal?: AbortSignal | undefined;
  onProgress?: ((message: string) => void) | undefined;
}

export type SessionAskRunner = (
  request: SessionAskRunRequest,
) => Promise<SessionAskAgentResult | undefined>;
