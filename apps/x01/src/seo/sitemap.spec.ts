import {
  buildRobotsTxt,
  buildSitemapXml,
  collectCategoryPaths,
  collectProductPaths,
} from './sitemap';

describe('sitemap', () => {
  it('собирает пути вложенных категорий без дублей', () => {
    expect(
      collectCategoryPaths([
        {
          slug: 'shkafy',
          children: [
            { slug: 'garderobnye' },
            { slug: 'shkafy-kup' },
            { slug: '' },
          ],
        },
        { slug: 'shkafy' },
      ]),
    ).toEqual([
      '/catalog/shkafy',
      '/catalog/garderobnye',
      '/catalog/shkafy-kup',
    ]);
  });

  it('использует slug товара, а при его отсутствии — id', () => {
    expect(
      collectProductPaths([
        { id: 1, slug: 'shkaf-1' },
        { id: 2, slug: null },
        { id: 1, slug: 'shkaf-1' },
      ]),
    ).toEqual(['/product/shkaf-1', '/product/2']);
  });

  it('формирует robots.txt с Disallow, Clean-param и Sitemap', () => {
    const robots = buildRobotsTxt('https://x01.x-01.ru/');

    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain('Disallow: /admin/');
    expect(robots).toContain('Disallow: /login');
    expect(robots).toContain('Disallow: /revisions/');
    expect(robots).toContain('Disallow: /stock/');
    expect(robots).toContain('Clean-param:');
    expect(robots).toContain(
      'Sitemap: https://x01.x-01.ru/sitemap.xml',
    );
  });

  it('формирует валидный XML с главной, категориями и товарами', () => {
    const xml = buildSitemapXml(
      'https://x01.x-01.ru',
      ['/catalog/shkafy', '/catalog/a&b'],
      ['/product/1'],
    );

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    );
    expect(xml).toContain('<loc>https://x01.x-01.ru/</loc>');
    expect(xml).toContain('<loc>https://x01.x-01.ru/catalog/shkafy</loc>');
    expect(xml).toContain(
      '<loc>https://x01.x-01.ru/catalog/a&amp;b</loc>',
    );
    expect(xml).toContain('<loc>https://x01.x-01.ru/product/1</loc>');
  });
});
