export type ProblemDetails = {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  trace_id: string;
  errors?: Array<{ field: string; message: string }>;
};

export type AppErrorOptions = {
  status: number;
  code: string;
  title: string;
  detail: string;
  errors?: Array<{ field: string; message: string }>;
  cause?: unknown;
};

/**
 * Domänen-/Anwendungsfehler mit HTTP-Problem-Details-Metadaten (RFC 9457).
 * Stacktraces werden niemals an Clients ausgeliefert.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly title: string;
  readonly detail: string;
  readonly errors?: Array<{ field: string; message: string }>;

  constructor(options: AppErrorOptions) {
    super(options.detail, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'AppError';
    this.status = options.status;
    this.code = options.code;
    this.title = options.title;
    this.detail = options.detail;
    if (options.errors !== undefined) {
      this.errors = options.errors;
    }
  }

  toProblem(traceId: string, instance?: string): ProblemDetails {
    return {
      type: `https://errors.modular-ai-platform.eu/${this.code}`,
      title: this.title,
      status: this.status,
      detail: this.detail,
      ...(instance === undefined ? {} : { instance }),
      trace_id: traceId,
      ...(this.errors === undefined ? {} : { errors: this.errors }),
    };
  }
}

export function notFound(detail: string): AppError {
  return new AppError({ status: 404, code: 'not_found', title: 'Not Found', detail });
}

export function notImplemented(detail: string): AppError {
  return new AppError({
    status: 501,
    code: 'not_implemented',
    title: 'Not Implemented',
    detail,
  });
}

export function validationError(
  detail: string,
  errors?: Array<{ field: string; message: string }>,
): AppError {
  return new AppError({
    status: 400,
    code: 'validation_error',
    title: 'Validation Error',
    detail,
    ...(errors === undefined ? {} : { errors }),
  });
}

export function dependencyUnavailable(detail: string): AppError {
  return new AppError({
    status: 503,
    code: 'dependency_unavailable',
    title: 'Service Unavailable',
    detail,
  });
}
