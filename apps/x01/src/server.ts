import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

import { loadSeoProfile } from './seo/seo-profile.server';
import {
  buildRobotsTxt,
  buildSitemapXml,
  collectCategoryPaths,
  collectProductPaths,
  normalizeOrigin,
  type SitemapCategoryNode,
  type SitemapProductNode,
} from './seo/sitemap';

/**
 * SSR-сервер витрины x01.
 *  - статика собирается `nx build x01` в каталог `browser/` рядом с этим файлом;
 *  - всё остальное рендерит Angular (`AngularNodeAppEngine`);
 *  - адрес ShopApi приходит в `INTERNAL_API_URL` (см. app.config.server.ts).
 */
const port = Number(process.env['PORT'] ?? 4000);
const browserDistFolder = resolve(
  process.env['BROWSER_DIR'] ?? join(process.cwd(), 'browser'),
);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** Хосты, с которых разрешены запросы (защита от SSRF): NG_ALLOWED_HOSTS=10.42.0.100 */
const allowedHosts = (process.env['NG_ALLOWED_HOSTS'] ?? '*')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const angularApp = new AngularNodeAppEngine({ allowedHosts });

const SITEMAP_TTL_MS = 10 * 60 * 1000;
const SITEMAP_PAGE_SIZE = 200;
const SITEMAP_MAX_PAGES = 1000;

interface RawCategoryNode {
  slug?: string | null;
  дети?: RawCategoryNode[];
}

interface RawProductListItem {
  id: number;
  slug?: string | null;
}

interface SitemapCacheEntry {
  origin: string;
  xml: string;
  expiresAt: number;
}

let sitemapCache: SitemapCacheEntry | null = null;
let sitemapInFlight: Promise<string> | null = null;

function firstHeader(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.split(',')[0]?.trim() ?? '';
}

function getPublicOrigin(request: IncomingMessage): string {
  const configured = process.env['PUBLIC_ORIGIN']?.trim();

  if (configured) {
    return normalizeOrigin(configured);
  }

  const proto = firstHeader(request.headers['x-forwarded-proto']) || 'http';
  const host =
    firstHeader(request.headers['x-forwarded-host']) ||
    firstHeader(request.headers['host']) ||
    `localhost:${port}`;

  return normalizeOrigin(`${proto}://${host}`);
}

function getShopApiBase(origin: string): string {
  const configured =
    process.env['INTERNAL_API_URL']?.trim() ||
    process.env['SHOP_API_URL']?.trim();

  return normalizeOrigin(configured || origin);
}

async function fetchJson<T>(url: string, timeoutMs = 5000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} для ${url}`);
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function mapCategoryNode(raw: RawCategoryNode): SitemapCategoryNode {
  return {
    slug: raw.slug ?? null,
    children: (raw.дети ?? []).map((child) => mapCategoryNode(child)),
  };
}

async function fetchAllProducts(
  apiBase: string,
): Promise<SitemapProductNode[]> {
  const products: SitemapProductNode[] = [];
  const seen = new Set<number>();
  let offset = 0;

  for (let page = 0; page < SITEMAP_MAX_PAGES; page++) {
    const url =
      `${apiBase}/api/shop/products?limit=${SITEMAP_PAGE_SIZE}&offset=${offset}`;
    const items = await fetchJson<RawProductListItem[]>(url);

    if (!Array.isArray(items)) {
      break;
    }

    for (const item of items) {
      if (
        item &&
        typeof item.id === 'number' &&
        Number.isFinite(item.id) &&
        !seen.has(item.id)
      ) {
        seen.add(item.id);
        products.push({ id: item.id, slug: item.slug ?? null });
      }
    }

    if (items.length < SITEMAP_PAGE_SIZE) {
      break;
    }

    offset += SITEMAP_PAGE_SIZE;
  }

  return products;
}

async function buildSitemapForOrigin(origin: string): Promise<string> {
  const apiBase = getShopApiBase(origin);
  const [tree, products] = await Promise.all([
    fetchJson<{ категории?: RawCategoryNode[] }>(
      `${apiBase}/api/shop/categories`,
    ),
    fetchAllProducts(apiBase),
  ]);

  const categories = (tree.категории ?? []).map((item) =>
    mapCategoryNode(item),
  );

  return buildSitemapXml(
    origin,
    collectCategoryPaths(categories),
    collectProductPaths(products),
  );
}

async function getSitemap(origin: string): Promise<string> {
  const now = Date.now();

  if (
    sitemapCache &&
    sitemapCache.origin === origin &&
    sitemapCache.expiresAt > now
  ) {
    return sitemapCache.xml;
  }

  if (sitemapInFlight) {
    return sitemapInFlight;
  }

  sitemapInFlight = (async () => {
    try {
      const xml = await buildSitemapForOrigin(origin);
      sitemapCache = {
        origin,
        xml,
        expiresAt: Date.now() + SITEMAP_TTL_MS,
      };
      return xml;
    } catch (error) {
      console.error('[sitemap] не удалось собрать sitemap.xml:', error);

      if (sitemapCache && sitemapCache.origin === origin) {
        return sitemapCache.xml;
      }

      throw error;
    } finally {
      sitemapInFlight = null;
    }
  })();

  return sitemapInFlight;
}

function sendBody(
  request: IncomingMessage,
  response: ServerResponse,
  statusCode: number,
  contentType: string,
  body: string,
  cacheControl?: string,
): void {
  response.statusCode = statusCode;
  response.setHeader('Content-Type', contentType);

  if (cacheControl) {
    response.setHeader('Cache-Control', cacheControl);
  }

  if (request.method?.toUpperCase() === 'HEAD') {
    response.end();
    return;
  }

  response.end(body);
}

/** Отдать файл из browser-dist, если он там есть. */
function serveStatic(pathname: string, response: ServerResponse): boolean {
  const candidate = normalize(join(browserDistFolder, pathname));

  if (!candidate.startsWith(browserDistFolder)) {
    return false;
  }

  if (!existsSync(candidate) || !statSync(candidate).isFile()) {
    return false;
  }

  const ext = extname(candidate).toLowerCase();
  response.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream');
  response.setHeader(
    'Cache-Control',
    pathname.startsWith('/assets/') || ext === '.ico'
      ? 'public, max-age=86400'
      : 'public, max-age=3600',
  );
  createReadStream(candidate).pipe(response);

  return true;
}

const requestHandler = async (
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> => {
  const pathname = decodeURIComponent((request.url ?? '/').split('?')[0]);
  const method = (request.method ?? 'GET').toUpperCase();
  const isGetOrHead = method === 'GET' || method === 'HEAD';

  if (isGetOrHead && pathname === '/robots.txt') {
    sendBody(
      request,
      response,
      200,
      'text/plain; charset=utf-8',
      buildRobotsTxt(getPublicOrigin(request)),
      'public, max-age=3600',
    );
    return;
  }

  if (isGetOrHead && pathname === '/api/seo-profile') {
    sendBody(
      request,
      response,
      200,
      'application/json; charset=utf-8',
      JSON.stringify(loadSeoProfile(browserDistFolder)),
      'public, max-age=300',
    );
    return;
  }

  if (isGetOrHead && pathname === '/sitemap.xml') {
    try {
      const xml = await getSitemap(getPublicOrigin(request));
      sendBody(
        request,
        response,
        200,
        'application/xml; charset=utf-8',
        xml,
        'public, max-age=900',
      );
    } catch {
      sendBody(
        request,
        response,
        503,
        'text/plain; charset=utf-8',
        'Sitemap temporarily unavailable\n',
        'no-store',
      );
    }
    return;
  }

  if (pathname !== '/' && !pathname.endsWith('/') && serveStatic(pathname, response)) {
    return;
  }

  try {
    const rendered = await angularApp.handle(request);

    if (rendered) {
      await writeResponseToNodeResponse(rendered, response);
      return;
    }
  } catch (error) {
    console.error('[ssr] render failed', error);
    response.statusCode = 500;
    response.end('Ошибка серверного рендеринга');
    return;
  }

  response.statusCode = 404;
  response.end('Not found');
};

const server = createServer(requestHandler);

server.listen(port, '0.0.0.0', () => {
  console.log(
    `[ssr] x01 витрина слушает :${port}, browser=${browserDistFolder}, hosts=${allowedHosts.join(',')}`,
  );
});

export const reqHandler = createNodeRequestHandler(requestHandler);
