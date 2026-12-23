import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DEFAULT_SEO_PROFILE } from './seo-profile';
import { SeoProfileService } from './seo-profile.service';

describe('SeoProfileService', () => {
  let service: SeoProfileService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    service = TestBed.inject(SeoProfileService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('загружает профиль из /api/seo-profile в браузере', async () => {
    const loaded = service.ensureLoaded();
    const request = httpMock.expectOne('/api/seo-profile');

    expect(request.request.method).toBe('GET');
    request.flush({ brandName: 'Ламинат-Про', schemaOrgType: 'HomeGoodsStore' });

    await loaded;

    expect(service.profile().brandName).toBe('Ламинат-Про');
    expect(service.profile().schemaOrgType).toBe('HomeGoodsStore');
  });

  it('оставляет встроенный default при ошибке запроса', async () => {
    const loaded = service.ensureLoaded();
    httpMock
      .expectOne('/api/seo-profile')
      .flush(null, { status: 500, statusText: 'Server Error' });

    await loaded;

    expect(service.profile()).toEqual(DEFAULT_SEO_PROFILE);
  });
});
