import { DOCUMENT } from '@angular/common';
import { PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DEFAULT_SEO_PROFILE } from './seo-profile';
import { SeoProfileService } from './seo-profile.service';
import { SeoService, serializeJsonLd } from './seo.service';
import { PUBLIC_ORIGIN } from './ssr-tokens';

describe('SeoService', () => {
  let service: SeoService;
  let document: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: PUBLIC_ORIGIN, useValue: 'https://shop.example/' },
        {
          provide: SeoProfileService,
          useValue: {
            profile: signal(DEFAULT_SEO_PROFILE).asReadonly(),
          },
        },
      ],
    });

    service = TestBed.inject(SeoService);
    document = TestBed.inject(DOCUMENT);
  });

  function metaContent(selector: string): string | null {
    return document.head
      .querySelector(selector)
      ?.getAttribute('content') ?? null;
  }

  it('устанавливает title, description, canonical, OpenGraph и robots', () => {
    service.set({
      title: 'Шкафы — X-01',
      description: 'Описание раздела',
      canonicalPath: '/catalog/shkafy',
      robots: 'index, follow',
      image: 'assets/company_information/photo_1.webp',
      imageAlt: 'Шкафы',
      type: 'website',
      keywords: ['шкафы', 'мебель'],
    });

    expect(document.title).toBe('Шкафы — X-01');
    expect(metaContent('meta[name="description"]')).toBe('Описание раздела');
    expect(metaContent('meta[name="robots"]')).toBe('index, follow');
    expect(metaContent('meta[name="keywords"]')).toBe('шкафы, мебель');
    expect(metaContent('meta[property="og:title"]')).toBe('Шкафы — X-01');
    expect(metaContent('meta[property="og:description"]')).toBe(
      'Описание раздела',
    );
    expect(metaContent('meta[property="og:type"]')).toBe('website');
    expect(metaContent('meta[property="og:locale"]')).toBe('ru_RU');
    expect(metaContent('meta[property="og:site_name"]')).toBe('X-01');
    expect(metaContent('meta[property="og:url"]')).toBe(
      'https://shop.example/catalog/shkafy',
    );
    expect(metaContent('meta[property="og:image"]')).toBe(
      'https://shop.example/assets/company_information/photo_1.webp',
    );
    expect(metaContent('meta[property="og:image:alt"]')).toBe('Шкафы');
    expect(
      document.head
        .querySelector('link[rel="canonical"]')
        ?.getAttribute('href'),
    ).toBe('https://shop.example/catalog/shkafy');
  });

  it('рендерит JSON-LD и удаляет старые блоки при следующем set', () => {
    service.set({
      title: 'Товар <тест>',
      jsonLd: [
        { '@type': 'Organization', name: 'X-01' },
        { '@type': 'Product', name: 'Товар' },
      ],
    });

    let scripts = document.head.querySelectorAll(
      'script[data-seo-jsonld]',
    );
    expect(scripts.length).toBe(2);
    expect(scripts[0].textContent).toContain('Organization');
    expect(scripts[1].textContent).toContain('Product');
    expect(scripts[0].textContent).not.toContain('<');
    expect(serializeJsonLd({ value: '</script>' })).not.toContain('</script>');

    service.set({
      title: 'Корзина — X-01',
      robots: 'noindex, nofollow',
    });

    scripts = document.head.querySelectorAll('script[data-seo-jsonld]');
    expect(scripts.length).toBe(0);
    expect(metaContent('meta[name="robots"]')).toBe('noindex, nofollow');
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(metaContent('meta[property="og:url"]')).toBeNull();
  });

  it('очищает description и image, если они не переданы', () => {
    service.set({
      title: 'Поиск',
      description: 'Есть',
      image: 'assets/a.webp',
    });
    service.set({ title: 'Поиск', robots: 'noindex, follow' });

    expect(metaContent('meta[name="description"]')).toBeNull();
    expect(metaContent('meta[property="og:image"]')).toBeNull();
  });
});
