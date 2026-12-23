import { DOCUMENT, isPlatformServer } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import {
  absoluteUrlFromOrigin,
  normalizeOrigin,
} from './seo-jsonld';
import { SeoProfileService } from './seo-profile.service';
import { PUBLIC_ORIGIN } from './ssr-tokens';

export type SeoOgType = 'website' | 'product' | 'article';

export interface SeoPageOptions {
  title: string;
  description?: string | null;
  canonicalPath?: string | null;
  canonicalUrl?: string | null;
  robots?: string | null;
  image?: string | null;
  imageAlt?: string | null;
  type?: SeoOgType;
  keywords?: readonly string[] | string | null;
  jsonLd?: readonly Record<string, unknown>[];
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly publicOrigin = inject(PUBLIC_ORIGIN);
  private readonly seoProfile = inject(SeoProfileService);

  /** Публичный origin: PUBLIC_ORIGIN на сервере, window.location в браузере. */
  get origin(): string {
    if (isPlatformServer(this.platformId)) {
      return normalizeOrigin(this.publicOrigin ?? '');
    }

    if (typeof window !== 'undefined' && window.location?.origin) {
      return normalizeOrigin(window.location.origin);
    }

    return normalizeOrigin(this.publicOrigin ?? '');
  }

  absoluteUrl(value?: string | null): string | undefined {
    return absoluteUrlFromOrigin(this.origin, value);
  }

  set(options: SeoPageOptions): void {
    const profile = this.seoProfile.profile();
    const title = options.title.trim() || profile.brandName;
    const description = options.description?.trim() ?? '';
    const canonical =
      options.canonicalUrl?.trim() ||
      this.absoluteUrl(options.canonicalPath);

    this.title.setTitle(title);

    if (description) {
      this.meta.updateTag({ name: 'description', content: description });
      this.meta.updateTag({ property: 'og:description', content: description });
      this.meta.updateTag({ name: 'twitter:description', content: description });
    } else {
      this.meta.removeTag('name="description"');
      this.meta.removeTag('property="og:description"');
      this.meta.removeTag('name="twitter:description"');
    }

    this.meta.updateTag({
      name: 'robots',
      content: options.robots?.trim() || 'index, follow',
    });

    const keywords = this.normalizeKeywords(options.keywords);

    if (keywords.length > 0) {
      this.meta.updateTag({ name: 'keywords', content: keywords.join(', ') });
    } else {
      this.meta.removeTag('name="keywords"');
    }

    if (canonical) {
      this.setCanonical(canonical);
      this.meta.updateTag({ property: 'og:url', content: canonical });
    } else {
      this.removeCanonical();
      this.meta.removeTag('property="og:url"');
    }

    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({
      property: 'og:type',
      content: options.type ?? 'website',
    });
    this.meta.updateTag({ property: 'og:locale', content: 'ru_RU' });
    this.meta.updateTag({
      property: 'og:site_name',
      content: profile.brandName,
    });

    const image = this.absoluteUrl(options.image);

    if (image) {
      this.meta.updateTag({ property: 'og:image', content: image });
      this.meta.updateTag({ name: 'twitter:image', content: image });

      if (options.imageAlt?.trim()) {
        this.meta.updateTag({
          property: 'og:image:alt',
          content: options.imageAlt.trim(),
        });
      } else {
        this.meta.removeTag('property="og:image:alt"');
      }
    } else {
      this.meta.removeTag('property="og:image"');
      this.meta.removeTag('property="og:image:alt"');
      this.meta.removeTag('name="twitter:image"');
    }

    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: title });

    this.setJsonLd(options.jsonLd ?? []);
  }

  clearJsonLd(): void {
    this.document
      .querySelectorAll('script[data-seo-jsonld]')
      .forEach((script) => script.remove());
  }

  private setJsonLd(items: readonly Record<string, unknown>[]): void {
    this.clearJsonLd();

    for (const item of items) {
      const script = this.document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo-jsonld', 'true');
      script.textContent = serializeJsonLd(item);
      this.document.head.appendChild(script);
    }
  }

  private setCanonical(url: string): void {
    let link = this.document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );

    if (!link) {
      link = this.document.createElement('link');
      link.rel = 'canonical';
      this.document.head.appendChild(link);
    }

    link.setAttribute('href', url);
  }

  private removeCanonical(): void {
    this.document.querySelector('link[rel="canonical"]')?.remove();
  }

  private normalizeKeywords(
    value: readonly string[] | string | null | undefined,
  ): string[] {
    const source = Array.isArray(value)
      ? value
      : typeof value === 'string'
        ? value.split(',')
        : [];

    return source
      .map((item) => item.trim())
      .filter(Boolean);
  }
}
