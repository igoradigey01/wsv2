import { HttpErrorResponse } from '@angular/common/http';

/**
 * Текст ошибки API: сначала поле `error` из JSON, иначе запасной вариант.
 * Ответ ProblemDetails с `detail` не показываем — там может быть стек.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error;

    if (
      body !== null &&
      typeof body === 'object' &&
      typeof (body as { error?: unknown }).error === 'string'
    ) {
      return (body as { error: string }).error;
    }
  }

  return fallback;
}
