export class AppError extends Error {
  readonly status: number;
  readonly code: number;
  readonly details?: unknown;

  constructor(status: number, code: number, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
