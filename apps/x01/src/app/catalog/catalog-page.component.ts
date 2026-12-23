import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CompanyInformationService } from '@wsv2/app-config';

import {
  buildOrganizationJsonLd,
  buildSoftwareApplicationJsonLd,
} from '../core/seo-jsonld';
import { SeoProfileService } from '../core/seo-profile.service';
import { homeTitle } from '../core/seo-templates';
import { ShopApiService } from '../core/shop-api.service';
import { SeoService } from '../core/seo.service';
import type { ShopWebCategory } from '../core/models';

@Component({
  selector: 'wsv2-catalog-page',
  imports: [RouterLink],
  templateUrl: './catalog-page.component.html',
  styleUrl: './catalog-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogPageComponent {
  private readonly shop = inject(ShopApiService);
  private readonly seo = inject(SeoService);
  private readonly company = inject(CompanyInformationService);
  private readonly seoProfile = inject(SeoProfileService);

  readonly profile = this.seoProfile.profile;
  readonly categories = signal<ShopWebCategory[]>([]);
  readonly loading = signal(true);

  constructor() {
    const profile = this.seoProfile.profile();

    this.seo.set({
      title: homeTitle(profile),
      description: profile.nicheDescription,
      canonicalPath: '/',
      robots: 'index, follow',
      image:
        this.company.company_logo ||
        this.company.company_photo?.[0]?.url ||
        'assets/company_information/photo_1.webp',
      imageAlt: profile.brandName,
      type: 'website',
      keywords: profile.keywords,
      jsonLd: [
        buildOrganizationJsonLd({
          origin: this.seo.origin,
          profile,
          company: this.company,
        }),
        buildSoftwareApplicationJsonLd({
          origin: this.seo.origin,
          profile,
        }),
      ],
    });

    this.shop.getWebCategories().subscribe((categories) => {
      this.categories.set(categories);
      this.loading.set(false);
    });
  }
}
