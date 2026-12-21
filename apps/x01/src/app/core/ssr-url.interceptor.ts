import { isPlatformServer } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';
import type { HttpInterceptorFn } from '@angular/common/http';

import { INTERNAL_API_URL, SERVER_ORIGIN } from './ssr-tokens';

/**
 * При серверном рендеринге относительные адреса не разрешаются: у Node нет origin.
 * Правила:
 *   `/api/...`   → `INTERNAL_API_URL` (внутренний адрес ShopApi в docker-сети);
 *   остальное    → `SERVER_ORIGIN` (свои `assets/*.json`, отдаёт этот же SSR-сервер).
 * В браузере интерцептор ничего не меняет: работают относительные `/api/shop/...`.
 */
export const ssrUrlInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isPlatformServer(inject(PLATFORM_ID))) {
    return next(request);
  }

  if (/^https?:\/\//i.test(request.url)) {
    return next(request);
  }

  const origin = request.url.startsWith('/api/seo-profile')
    ? inject(SERVER_ORIGIN)
    : request.url.startsWith('/api/')
      ? inject(INTERNAL_API_URL)
      : inject(SERVER_ORIGIN);

  if (!origin) {
    return next(request);
  }

  const path = request.url.startsWith('/') ? request.url : `/${request.url}`;

  return next(
    request.clone({ url: `${origin.replace(/\/+$/, '')}${path}` }),
  );
};
