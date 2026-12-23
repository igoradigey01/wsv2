import { HttpErrorResponse } from '@angular/common/http';

/**
 * Текст ошибки API: сначала поле `error` из JSON, иначе запасной вариант.
 * Ответ ProblemDetails с `detail` не показываем — там может быть стек.
 */
/**
 * Текст ошибки для разделов с ролями: 401/403 объясняют требование входа
 * или роль, остальные случаи — обычный apiErrorMessage.
 */
export function accessErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 401) {
      return 'Требуется вход (роль Администратор или Кладовщик).';
    }

    if (error.status === 403) {
      return 'Доступно только администратору и кладовщику.';
    }
  }

  return apiErrorMessage(error, fallback);
}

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
