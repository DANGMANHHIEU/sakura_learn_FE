import type { ProblemDetail } from '@/types/curriculum';

export class ApiError extends Error {
  readonly problem: ProblemDetail;
  readonly retryAfterSeconds?: number;
  constructor(problem: ProblemDetail, retryAfterSeconds?: number) {
    super(problem.detail ?? problem.title);
    this.name = 'ApiError';
    this.problem = problem;
    this.retryAfterSeconds = retryAfterSeconds;
  }
  get status() {
    return this.problem.status;
  }
  get code() {
    return this.problem.code;
  }
  get fieldErrors() {
    return this.problem.fieldErrors ?? [];
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** Thông điệp thân thiện theo mã lỗi chuẩn (FE.md §10.2). */
export function describeError(e: unknown): string {
  if (!isApiError(e)) return 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  switch (e.code) {
    case 'DEPENDENCY_UNAVAILABLE':
      return 'Hệ thống đang bận, vui lòng thử lại sau.';
    case 'RATE_LIMITED':
      return e.retryAfterSeconds
        ? `Bạn thao tác quá nhanh. Thử lại sau ${e.retryAfterSeconds} giây.`
        : 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.';
    case 'INVALID_CREDENTIALS':
      return 'Email hoặc mật khẩu không đúng.';
    case 'EMAIL_TAKEN':
      return 'Email này đã được đăng ký.';
    default:
      return e.problem.detail ?? e.problem.title ?? 'Đã xảy ra lỗi.';
  }
}
