import { isPlatformServer } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { catchError, of } from 'rxjs';

import {
  SEO_PROFILE,
  normalizeSeoProfile,
  type SeoProfile,
} from './seo-profile';

/**
 * Держит runtime-профиль SEO. На SSR профиль приходит из серверного загрузчика
 * (`SEO_PROFILE`), в браузере догружается через `GET /api/seo-profile`.
 */
@Injectable({ providedIn: 'root' })
export class SeoProfileService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly initialProfile = inject(SEO_PROFILE);

  private readonly state = signal<SeoProfile>(this.initialProfile);
  private loadPromise: Promise<void> | null = null;

  readonly profile = this.state.asReadonly();

  ensureLoaded(): Promise<void> {
    if (this.loadPromise) {
      return this.loadPromise;
    }

    if (isPlatformServer(this.platformId)) {
      this.loadPromise = Promise.resolve();
      return this.loadPromise;
    }

    this.loadPromise = new Promise<void>((resolve) => {
      this.http
        .get<unknown>('/api/seo-profile')
        .pipe(catchError(() => of(null)))
        .subscribe((raw) => {
          if (raw) {
            this.state.set(normalizeSeoProfile(raw));
          }

          resolve();
        });
    });

    return this.loadPromise;
  }
}
