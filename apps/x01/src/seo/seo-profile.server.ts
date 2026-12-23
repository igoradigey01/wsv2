import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import {
  DEFAULT_SEO_PROFILE,
  normalizeSeoProfile,
} from '../app/core/seo-profile';
import type { SeoProfile } from '../app/core/seo-profile';

const DEFAULT_FILE_NAME = 'seo-profile.default.json';

interface CachedProfile {
  path: string;
  mtimeMs: number;
  profile: SeoProfile;
}

let cached: CachedProfile | null = null;

/** Сбрасывает кеш (используется в тестах). */
export function resetSeoProfileCache(): void {
  cached = null;
}

function defaultCandidates(browserDistFolder?: string | null): string[] {
  const candidates: string[] = [];

  if (browserDistFolder?.trim()) {
    candidates.push(join(browserDistFolder.trim(), 'assets', DEFAULT_FILE_NAME));
  }

  const browserDir = process.env['BROWSER_DIR']?.trim();

  if (browserDir) {
    candidates.push(join(browserDir, 'assets', DEFAULT_FILE_NAME));
  }

  candidates.push(
    join(process.cwd(), 'browser', 'assets', DEFAULT_FILE_NAME),
    join(process.cwd(), 'assets', DEFAULT_FILE_NAME),
    join(process.cwd(), DEFAULT_FILE_NAME),
    join(process.cwd(), 'src', 'assets', DEFAULT_FILE_NAME),
    join(process.cwd(), 'apps', 'x01', 'src', 'assets', DEFAULT_FILE_NAME),
  );

  return candidates;
}

function resolveDefaultFile(browserDistFolder?: string | null): string | null {
  for (const candidate of defaultCandidates(browserDistFolder)) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return candidate;
    }
  }

  return null;
}

function readProfile(filePath: string): SeoProfile {
  const stats = statSync(filePath);

  if (
    cached &&
    cached.path === filePath &&
    cached.mtimeMs === stats.mtimeMs
  ) {
    return cached.profile;
  }

  const raw = JSON.parse(readFileSync(filePath, 'utf-8')) as unknown;
  const profile = normalizeSeoProfile(raw);
  cached = { path: filePath, mtimeMs: stats.mtimeMs, profile };

  return profile;
}

/**
 * Читает профиль из `SEO_PROFILE_PATH` (если файл задан и существует),
 * иначе — из встроенного `seo-profile.default.json`.
 * При любой ошибке возвращает безопасный fallback без падения SSR.
 */
export function loadSeoProfile(browserDistFolder?: string | null): SeoProfile {
  const externalPath = process.env['SEO_PROFILE_PATH']?.trim();

  if (externalPath) {
    if (existsSync(externalPath) && statSync(externalPath).isFile()) {
      try {
        return readProfile(externalPath);
      } catch (error) {
        console.warn(
          `[seo-profile] Не удалось прочитать "${externalPath}", использую default:`,
          error,
        );
        return loadDefaultProfile(browserDistFolder);
      }
    }

    console.warn(
      `[seo-profile] Файл SEO_PROFILE_PATH="${externalPath}" не найден, использую default.`,
    );
  }

  return loadDefaultProfile(browserDistFolder);
}

function loadDefaultProfile(browserDistFolder?: string | null): SeoProfile {
  const file = resolveDefaultFile(browserDistFolder);

  if (!file) {
    return { ...DEFAULT_SEO_PROFILE, keywords: [...DEFAULT_SEO_PROFILE.keywords] };
  }

  try {
    return readProfile(file);
  } catch (error) {
    console.warn(
      `[seo-profile] Не удалось прочитать встроенный профиль "${file}":`,
      error,
    );
    return { ...DEFAULT_SEO_PROFILE, keywords: [...DEFAULT_SEO_PROFILE.keywords] };
  }
}
