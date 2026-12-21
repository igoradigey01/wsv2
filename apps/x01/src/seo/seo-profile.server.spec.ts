/**
 * @jest-environment node
 */
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { DEFAULT_SEO_PROFILE } from '../app/core/seo-profile';
import {
  loadSeoProfile,
  resetSeoProfileCache,
} from './seo-profile.server';

describe('seo-profile.server', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'seo-profile-'));
    delete process.env['SEO_PROFILE_PATH'];
    resetSeoProfileCache();
  });

  afterEach(() => {
    delete process.env['SEO_PROFILE_PATH'];
    resetSeoProfileCache();
    rmSync(dir, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it('читает встроенный seo-profile.default.json', () => {
    const profile = loadSeoProfile();

    expect(profile.brandName).toBe(DEFAULT_SEO_PROFILE.brandName);
    expect(profile.schemaOrgType).toBe('FurnitureStore');
  });

  it('читает внешний JSON из SEO_PROFILE_PATH', () => {
    const file = join(dir, 'profile.json');
    writeFileSync(
      file,
      JSON.stringify({
        brandName: 'Ламинат-Про',
        nicheTitle: 'Ламинат со склада',
        schemaOrgType: 'HomeGoodsStore',
      }),
      'utf-8',
    );
    process.env['SEO_PROFILE_PATH'] = file;

    const profile = loadSeoProfile();

    expect(profile.brandName).toBe('Ламинат-Про');
    expect(profile.nicheTitle).toBe('Ламинат со склада');
    expect(profile.schemaOrgType).toBe('HomeGoodsStore');
    expect(profile.nicheDescription).toBe(DEFAULT_SEO_PROFILE.nicheDescription);
  });

  it('откатывается на default, если файл не найден', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    process.env['SEO_PROFILE_PATH'] = join(dir, 'missing.json');

    expect(loadSeoProfile()).toEqual(DEFAULT_SEO_PROFILE);
    expect(warn).toHaveBeenCalled();
  });

  it('откатывается на default при битом JSON', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const file = join(dir, 'broken.json');
    writeFileSync(file, '{not-json', 'utf-8');
    process.env['SEO_PROFILE_PATH'] = file;

    expect(loadSeoProfile()).toEqual(DEFAULT_SEO_PROFILE);
    expect(warn).toHaveBeenCalled();
  });
});
