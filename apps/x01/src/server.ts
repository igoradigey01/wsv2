import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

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
