import { InjectionToken } from '@angular/core';

/**
 * Адрес ShopApi для серверного рендеринга, например `http://client1-shop-api:8080`.
 * В браузере токен равен `null`: запросы уходят относительными (`/api/shop/...`)
 * и попадают в тот же origin, что отдал страницу.
 */
export const INTERNAL_API_URL = new InjectionToken<string | null>(
  'INTERNAL_API_URL',
  { providedIn: 'root', factory: () => null },
);

/**
 * Собственный адрес SSR-сервера (`http://127.0.0.1:4000`). Нужен только на сервере,
 * чтобы во время рендера читать `assets/*.json` с того же инстанса.
 */
export const SERVER_ORIGIN = new InjectionToken<string | null>('SERVER_ORIGIN', {
  providedIn: 'root',
  factory: () => null,
});

/**
 * Публичный адрес витрины для `canonical`/OpenGraph. В браузере не нужен —
 * берётся из `window.location`, на сервере приходит из `PUBLIC_ORIGIN`.
 */
export const PUBLIC_ORIGIN = new InjectionToken<string | null>('PUBLIC_ORIGIN', {
  providedIn: 'root',
  factory: () => null,
});
