import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  set(title: string, description?: string | null, canonicalUrl?: string | null): void {
    const cleanTitle = title.trim();
    this.title.setTitle(cleanTitle);

    if (description?.trim()) {
      const content = description.trim();
      this.meta.updateTag({ name: 'description', content });
      this.meta.updateTag({ property: 'og:title', content: cleanTitle });
      this.meta.updateTag({ property: 'og:description', content });
    } else {
      this.meta.removeTag('name="description"');
      this.meta.removeTag('property="og:description"');
    }

    this.setCanonical(canonicalUrl);
  }

  private setCanonical(url?: string | null): void {
    if (!url?.trim()) {
      this.document.querySelector('link[rel="canonical"]')?.remove();
      return;
    }

    let link = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');

    if (!link) {
      link = this.document.createElement('link');
      link.rel = 'canonical';
      this.document.head.appendChild(link);
    }

    link.href = url;
  }
}
