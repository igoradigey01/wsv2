/** Чистые функции формирования robots.txt и sitemap.xml. */

export interface SitemapCategoryNode {
  slug?: string | null;
  children?: readonly SitemapCategoryNode[];
}

export interface SitemapProductNode {
  id: number;
  slug?: string | null;
}

export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function collectCategoryPaths(
  nodes: readonly SitemapCategoryNode[],
): string[] {
  const result = new Set<string>();

  const visit = (items: readonly SitemapCategoryNode[]): void => {
    for (const item of items) {
      const slug = item.slug?.trim();

      if (slug) {
        result.add(`/catalog/${encodeURIComponent(slug)}`);
      }

      if (item.children?.length) {
        visit(item.children);
      }
    }
  };

  visit(nodes);

  return [...result];
}

export function collectProductPaths(
  products: readonly SitemapProductNode[],
): string[] {
  const result = new Set<string>();

  for (const product of products) {
    const key = product.slug?.trim() || String(product.id);

    if (key) {
      result.add(`/product/${encodeURIComponent(key)}`);
    }
  }

  return [...result];
}

export function buildRobotsTxt(origin: string): string {
  const base = normalizeOrigin(origin);

  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /admin/',
    'Disallow: /login',
    'Disallow: /revisions/',
    'Disallow: /stock/',
    'Disallow: /search',
    'Disallow: /cart',
    'Clean-param: utm_source&utm_medium&utm_campaign&utm_term&utm_content&yclid&gclid /',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(
  origin: string,
  categoryPaths: readonly string[],
  productPaths: readonly string[],
): string {
  const base = normalizeOrigin(origin);
  const paths = new Set<string>([
    '/',
    '/menu/kak-zakazat',
    '/menu/oplata-i-dostavka',
    '/menu/garantiya',
    '/menu/about',
  ]);

  for (const path of [...categoryPaths, ...productPaths]) {
    const clean = path.trim();

    if (clean) {
      paths.add(clean.startsWith('/') ? clean : `/${clean}`);
    }
  }

  const urls = [...paths].map((path) => {
    const loc = path === '/'
      ? `${base}/`
      : `${base}${path}`;

    return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`;
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
