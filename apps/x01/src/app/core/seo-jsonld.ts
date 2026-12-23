import type { SeoProfile } from './seo-profile';

export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

export function absoluteUrlFromOrigin(
  origin: string,
  value?: string | null,
): string | undefined {
  if (!value?.trim()) {
    return undefined;
  }

  const raw = value.trim();

  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }

  const base = normalizeOrigin(origin);

  if (!base) {
    return raw;
  }

  if (raw.startsWith('//')) {
    return `${new URL(base).protocol}${raw}`;
  }

  return `${base}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function organizationId(origin: string): string {
  const base = normalizeOrigin(origin);
  return `${base}/#organization`;
}

export interface OrganizationJsonLdInput {
  origin: string;
  profile: SeoProfile;
  company?: {
    company_phone?: string;
    company_email_for_privacy_police?: string;
    company_logo?: string;
    company_photo?: readonly { url: string }[];
  };
}

export function buildOrganizationJsonLd({
  origin,
  profile,
  company,
}: OrganizationJsonLdInput): Record<string, unknown> {
  const base = normalizeOrigin(origin);
  const logo = absoluteUrlFromOrigin(
    base,
    company?.company_logo || 'assets/company_information/logo.webp',
  );
  const image = absoluteUrlFromOrigin(
    base,
    company?.company_photo?.[0]?.url ||
      company?.company_logo ||
      'assets/company_information/photo_1.webp',
  );
  const type = profile.schemaOrgType === 'Organization'
    ? 'Organization'
    : ['Organization', profile.schemaOrgType];

  const result: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': type,
    '@id': organizationId(base),
    name: profile.brandName,
    url: `${base}/`,
    logo,
    image,
    description: profile.nicheDescription,
  };

  if (company?.company_phone?.trim()) {
    result['telephone'] = company.company_phone.trim();
  }

  if (company?.company_email_for_privacy_police?.trim()) {
    result['email'] = company.company_email_for_privacy_police.trim();
  }

  return result;
}

export interface SoftwareApplicationJsonLdInput {
  origin: string;
  profile: SeoProfile;
}

export function buildSoftwareApplicationJsonLd({
  origin,
  profile,
}: SoftwareApplicationJsonLdInput): Record<string, unknown> {
  const base = normalizeOrigin(origin);

  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${base}/#software`,
    name: 'X-01',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: `${base}/`,
    description: profile.platformTagline,
    publisher: { '@id': organizationId(base) },
  };
}

export interface ProductJsonLdInput {
  origin: string;
  profile: SeoProfile;
  canonicalUrl: string;
  fallbackImage?: string | null;
  product: {
    id: number;
    title: string;
    description?: string | null;
    category?: string | null;
    price?: number | null;
    inStock: boolean;
    photos: readonly { url?: string | null }[];
  };
}

export function buildProductJsonLd({
  origin,
  profile,
  canonicalUrl,
  fallbackImage,
  product,
}: ProductJsonLdInput): Record<string, unknown> {
  const base = normalizeOrigin(origin);
  const images = new Set<string>();

  for (const photo of product.photos) {
    const url = absoluteUrlFromOrigin(base, photo.url);

    if (url) {
      images.add(url);
    }
  }

  const fallback = absoluteUrlFromOrigin(base, fallbackImage);

  if (fallback) {
    images.add(fallback);
  }

  const offer: Record<string, unknown> = {
    '@type': 'Offer',
    url: canonicalUrl,
    priceCurrency: 'RUB',
    availability: product.inStock
      ? 'https://schema.org/InStock'
      : 'https://schema.org/MadeToOrder',
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@id': organizationId(base) },
  };

  if (typeof product.price === 'number' && Number.isFinite(product.price)) {
    offer['price'] = product.price;
  }

  const result: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${canonicalUrl}#product`,
    name: product.title,
    description: product.description?.trim() || profile.nicheDescription,
    image: [...images],
    sku: String(product.id),
    brand: { '@type': 'Brand', name: profile.brandName },
    offers: offer,
  };

  if (product.category?.trim()) {
    result['category'] = product.category.trim();
  }

  return result;
}
