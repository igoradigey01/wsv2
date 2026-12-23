import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';

import { PageMetaService } from './page-meta.service';

describe('PageMetaService', () => {
  let service: PageMetaService;
  let router: Router;
  let document: Document;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'login',
            data: {
              title: 'Вход',
              description: 'Описание платформы X-01 для входа.',
            },
            children: [],
          },
          {
            path: 'stock',
            data: { title: 'Остатки' },
            children: [],
          },
        ]),
      ],
    }).compileComponents();

    service = TestBed.inject(PageMetaService);
    router = TestBed.inject(Router);
    document = TestBed.inject(DOCUMENT);
  });

  function metaContent(selector: string): string | null {
    return document.head
      .querySelector(selector)
      ?.getAttribute('content') ?? null;
  }

  it('по умолчанию ставит noindex, nofollow и описание платформы', () => {
    service.init();

    expect(TestBed.inject(Title).getTitle()).toContain('X-01');
    expect(metaContent('meta[name="robots"]')).toBe('noindex, nofollow');
    expect(metaContent('meta[name="description"]')).toContain(
      'ПО складского учёта',
    );
  });

  it('обновляет title и description по data маршрута, оставляя noindex', async () => {
    service.init();
    await router.navigateByUrl('/login');

    expect(TestBed.inject(Title).getTitle()).toBe('Вход — X-01');
    expect(metaContent('meta[name="description"]')).toBe(
      'Описание платформы X-01 для входа.',
    );
    expect(metaContent('meta[name="robots"]')).toBe('noindex, nofollow');
    expect(metaContent('meta[property="og:locale"]')).toBe('ru_RU');
  });

  it('сохраняет noindex при переходе в рабочий раздел', async () => {
    service.init();
    await router.navigateByUrl('/stock');

    expect(TestBed.inject(Title).getTitle()).toBe('Остатки — X-01');
    expect(metaContent('meta[name="robots"]')).toBe('noindex, nofollow');
    expect(metaContent('meta[name="description"]')).toContain(
      'современное ПО складского учёта',
    );
  });
});
