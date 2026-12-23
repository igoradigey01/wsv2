import type { SeoProfile } from './seo-profile';

/** Шаблоны SEO-текстов: нишевые формулировки берутся только из профиля. */

export function homeTitle(profile: SeoProfile): string {
  return `${profile.nicheTitle} — ${profile.brandName}`;
}

export function categoryTitle(profile: SeoProfile, categoryName: string): string {
  return `${categoryName} — ${profile.brandName}`;
}

export function categoryDescription(
  profile: SeoProfile,
  categoryName: string,
): string {
  return `${categoryName}. ${profile.nicheDescription}`;
}

export function productTitle(profile: SeoProfile, title: string): string {
  return `${title} — ${profile.brandName}`;
}

export function productMetaTitle(
  profile: SeoProfile,
  title: string,
  metaTitle?: string | null,
): string {
  return metaTitle?.trim() || productTitle(profile, title);
}

export function productDescription(
  profile: SeoProfile,
  title: string,
  metaDescription?: string | null,
  shortDescription?: string | null,
): string {
  return (
    metaDescription?.trim() ||
    shortDescription?.trim() ||
    `${title}. ${profile.nicheDescription}`
  );
}

export function searchTitle(profile: SeoProfile, query: string): string {
  const clean = query.trim();
  return clean
    ? `Поиск: ${clean} — ${profile.brandName}`
    : `Поиск — ${profile.brandName}`;
}

export function cartTitle(profile: SeoProfile): string {
  return `Корзина — ${profile.brandName}`;
}

export function notFoundTitle(profile: SeoProfile): string {
  return `Страница не найдена — ${profile.brandName}`;
}

export function keywordsWith(
  profile: SeoProfile,
  extras: readonly (string | null | undefined)[] = [],
  limit = 12,
): string[] {
  const result = new Set<string>();

  for (const item of [...extras, ...profile.keywords]) {
    const clean = item?.trim();

    if (clean) {
      result.add(clean);
    }
  }

  return [...result].slice(0, limit);
}
