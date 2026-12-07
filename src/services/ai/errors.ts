export type AIErrorCode =
  | "AI_PROVIDER_NOT_CONFIGURED"
  | "AI_TIMEOUT"
  | "AI_PROVIDER_ERROR"
  | "AI_MALFORMED_OUTPUT"
  | "AI_OUTPUT_VALIDATION_FAILED";

export class AIServiceError extends Error {
  constructor(
    public readonly code: AIErrorCode,
    message: string,
    public readonly statusCode: number = 502,
    public readonly retryable: boolean = false
  ) {
    super(message);
    this.name = "AIServiceError";
  }
}
