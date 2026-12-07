const SESSION_KEY_PREFIX = "pi:session:";

interface SessionErrorActions {
  invalidateSession(): Promise<void>;
  removeProgressReaction(): Promise<void>;
  addFailureReaction(): Promise<void>;
  postReply(reply: string): Promise<void>;
}

interface SessionPromptActions {
  prompt(): Promise<void>;
  recoverPromptError(error: unknown): Promise<void>;
  continueAfterPrompt(): Promise<void>;
  reportPostPromptError(error: unknown): Promise<void>;
}

interface AssistantTurn {
  role: string;
  stopReason?: string;
  errorMessage?: string;
}

// Pi records provider failures (including refusals) on the assistant message
// instead of throwing, so partial output must not be posted as an answer.
export function assistantTurnError(messages: readonly AssistantTurn[]): Error | undefined {
  const last = messages.findLast((m) => m.role === "assistant");
  if (last?.stopReason !== "error" && last?.stopReason !== "aborted") return undefined;
  return new Error(
    `Assistant turn ended with ${last.stopReason}: ${last.errorMessage ?? "unknown"}`,
  );
}

export function sessionPathKey(threadId: string): string {
  return `${SESSION_KEY_PREFIX}${threadId}`;
}

export function sessionErrorReply(_error: unknown): string {
  return "Sorry, there was an error.";
}

export async function recoverSessionError(
  error: unknown,
  actions: SessionErrorActions,
): Promise<void> {
  await actions.invalidateSession();
  await actions.removeProgressReaction();
  await actions.addFailureReaction();
  await actions.postReply(sessionErrorReply(error));
}

export async function handleSessionPrompt(actions: SessionPromptActions): Promise<void> {
  try {
    await actions.prompt();
  } catch (err) {
    await actions.recoverPromptError(err);
    return;
  }

  try {
    await actions.continueAfterPrompt();
  } catch (err) {
    await actions.reportPostPromptError(err);
  }
}
