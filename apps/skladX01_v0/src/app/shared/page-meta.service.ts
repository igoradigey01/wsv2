import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import {
  type ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
} from '@angular/router';
import { filter } from 'rxjs';

const DEFAULT_TITLE = 'X-01 — складской учёт и автоматизация производства';
const DEFAULT_DESCRIPTION =
  'X-01 — современное ПО складского учёта и автоматизации производства с интегрированным веб-магазином для прямой работы с клиентами без посредников.';

/**
 * Метатеги служебного UI склада: всегда noindex/nofollow, но с корректными
 * title/description по маршруту (включая публичную страницу входа).
 */
@Injectable({ providedIn: 'root' })
export class PageMetaService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private started = false;

  init(): void {
    if (this.started) {
      return;
    }

    this.started = true;
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => this.apply());
    this.apply();
  }

  private apply(): void {
    const data = this.collectData(this.router.routerState.snapshot.root);
    const routeTitle =
      typeof data['title'] === 'string' ? data['title'].trim() : '';
    const title = routeTitle ? `${routeTitle} — X-01` : DEFAULT_TITLE;
    const description =
      typeof data['description'] === 'string' && data['description'].trim()
        ? data['description'].trim()
        : DEFAULT_DESCRIPTION;

    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    this.meta.updateTag({ property: 'og:locale', content: 'ru_RU' });
    this.meta.updateTag({ property: 'og:site_name', content: 'X-01' });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary' });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    this.document.documentElement.setAttribute('lang', 'ru');
  }

  private collectData(root: ActivatedRouteSnapshot): Record<string, unknown> {
    let data: Record<string, unknown> = {};
    let node: ActivatedRouteSnapshot | null = root;

    while (node) {
      if (node.data) {
        data = { ...data, ...node.data };
      }

      node = node.firstChild;
    }

    return data;
  }
}
