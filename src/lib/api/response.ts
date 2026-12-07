export interface StandardSuccessBody<T> {
  success: true;
  data: T;
  message: string;
}

export interface StandardErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    requestId?: string;
    issues?: unknown[];
  };
}

export function apiSuccess<T>(
  data: T,
  message = "Request completed successfully",
  status = 200,
  headers?: HeadersInit
): Response {
  const body: StandardSuccessBody<T> = {
    success: true,
    data,
    message
  };
  return Response.json(body, { status, headers });
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  options?: { requestId?: string; issues?: unknown[]; headers?: HeadersInit }
): Response {
  const body: StandardErrorBody = {
    success: false,
    error: {
      code,
      message,
      ...(options?.requestId ? { requestId: options.requestId } : {}),
      ...(options?.issues ? { issues: options.issues } : {})
    }
  };
  return Response.json(body, { status, headers: options?.headers });
}
