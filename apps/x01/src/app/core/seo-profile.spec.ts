import {
  DEFAULT_SEO_PROFILE,
  normalizeSeoProfile,
} from './seo-profile';

describe('normalizeSeoProfile', () => {
  it('возвращает default для пустого или невалидного объекта', () => {
    expect(normalizeSeoProfile(null)).toEqual(DEFAULT_SEO_PROFILE);
    expect(normalizeSeoProfile({})).toEqual(DEFAULT_SEO_PROFILE);
    expect(normalizeSeoProfile('broken')).toEqual(DEFAULT_SEO_PROFILE);
  });

  it('берёт переданные поля и подставляет default для отсутствующих', () => {
    const profile = normalizeSeoProfile({
      brandName: ' Ламинат-Про ',
      nicheTitle: 'Ламинат со склада',
      keywords: [' ламинат ', '', 42, 'плинтус'],
      schemaOrgType: 'HomeGoodsStore',
    });

    expect(profile.brandName).toBe('Ламинат-Про');
    expect(profile.nicheTitle).toBe('Ламинат со склада');
    expect(profile.nicheDescription).toBe(DEFAULT_SEO_PROFILE.nicheDescription);
    expect(profile.keywords).toEqual(['ламинат', 'плинтус']);
    expect(profile.schemaOrgType).toBe('HomeGoodsStore');
    expect(profile.footerAboutText).toBe(DEFAULT_SEO_PROFILE.footerAboutText);
    expect(profile.platformTagline).toBe(DEFAULT_SEO_PROFILE.platformTagline);
  });

  it('откатывает неизвестный schemaOrgType к FurnitureStore', () => {
    expect(normalizeSeoProfile({ schemaOrgType: 'bad type!' }).schemaOrgType).toBe(
      'FurnitureStore',
    );
    expect(normalizeSeoProfile({ schemaOrgType: 'HardwareStore' }).schemaOrgType).toBe(
      'HardwareStore',
    );
  });
});
