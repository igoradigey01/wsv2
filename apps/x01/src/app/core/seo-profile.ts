import { InjectionToken } from '@angular/core';

/** Runtime-профиль SEO и нишевых текстов витрины. */
export interface SeoProfile {
  brandName: string;
  nicheTitle: string;
  nicheDescription: string;
  keywords: string[];
  schemaOrgType: string;
  footerAboutText: string;
  platformTagline: string;
}

/**
 * Аварийный fallback на случай, если встроенный JSON недоступен.
 * Должен совпадать с `src/assets/seo-profile.default.json`.
 */
export const DEFAULT_SEO_PROFILE: SeoProfile = {
  brandName: 'X-01',
  nicheTitle:
    'Производство корпусной мебели на заказ и продажа напрямую со склада',
  nicheDescription:
    'Изготавливаем корпусную мебель на заказ от производителя и продаём напрямую со склада через собственный онлайн-каталог — без посредников.',
  keywords: [
    'корпусная мебель на заказ',
    'мебель от производителя',
    'кухни и шкафы на заказ',
    'прямые продажи мебели',
  ],
  schemaOrgType: 'FurnitureStore',
  footerAboutText:
    'Специализируемся на производстве корпусной мебели под заказ и прямых продажах без посредников через собственный веб-магазин.',
  platformTagline:
    'ПО складского учёта с интегрированным веб-магазином для прямой работы с клиентами',
};

/** Внешний профиль, загруженный на сервере или полученный из `/api/seo-profile`. */
export const SEO_PROFILE = new InjectionToken<SeoProfile>('SEO_PROFILE', {
  providedIn: 'root',
  factory: () => DEFAULT_SEO_PROFILE,
});

const SCHEMA_ORG_TYPE_PATTERN = /^[A-Za-z][A-Za-z0-9]*$/;

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim()
    ? value.trim()
    : fallback;
}

function schemaType(value: unknown): string {
  if (typeof value === 'string') {
    const candidate = value.trim();

    if (SCHEMA_ORG_TYPE_PATTERN.test(candidate)) {
      return candidate;
    }
  }

  return DEFAULT_SEO_PROFILE.schemaOrgType;
}

function keywords(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [...DEFAULT_SEO_PROFILE.keywords];
  }

  const items = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);

  return items.length > 0 ? items : [...DEFAULT_SEO_PROFILE.keywords];
}

/** Приводит произвольный JSON к валидному профилю, подставляя default. */
export function normalizeSeoProfile(raw: unknown): SeoProfile {
  const source =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  return {
    brandName: text(source['brandName'], DEFAULT_SEO_PROFILE.brandName),
    nicheTitle: text(source['nicheTitle'], DEFAULT_SEO_PROFILE.nicheTitle),
    nicheDescription: text(
      source['nicheDescription'],
      DEFAULT_SEO_PROFILE.nicheDescription,
    ),
    keywords: keywords(source['keywords']),
    schemaOrgType: schemaType(source['schemaOrgType']),
    footerAboutText: text(
      source['footerAboutText'],
      DEFAULT_SEO_PROFILE.footerAboutText,
    ),
    platformTagline: text(
      source['platformTagline'],
      DEFAULT_SEO_PROFILE.platformTagline,
    ),
  };
}
