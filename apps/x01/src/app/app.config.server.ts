import { mergeApplicationConfig } from '@angular/core';
import type { ApplicationConfig } from '@angular/core';
import { RenderMode, provideServerRendering, withRoutes } from '@angular/ssr';

import { loadSeoProfile } from '../seo/seo-profile.server';
import { appConfig } from './app.config';
import { SEO_PROFILE } from './core/seo-profile';
import {
  INTERNAL_API_URL,
  PUBLIC_ORIGIN,
  SERVER_ORIGIN,
} from './core/ssr-tokens';

/** Конфиг только для сервера: рендеринг + адреса из окружения контейнера. */
export const serverConfig: ApplicationConfig = mergeApplicationConfig(appConfig, {
  providers: [
    // Все маршруты рендерятся на сервере (витрина: SEO + свежие цены).
    provideServerRendering(
      withRoutes([{ path: '**', renderMode: RenderMode.Server }]),
    ),
    {
      provide: INTERNAL_API_URL,
      useFactory: () => process.env['INTERNAL_API_URL'] ?? null,
    },
    {
      provide: SERVER_ORIGIN,
      useFactory: () => process.env['SERVER_ORIGIN'] ?? null,
    },
    {
      provide: PUBLIC_ORIGIN,
      useFactory: () => process.env['PUBLIC_ORIGIN'] ?? null,
    },
    {
      provide: SEO_PROFILE,
      useFactory: () => loadSeoProfile(process.env['BROWSER_DIR'] ?? null),
    },
  ],
});
