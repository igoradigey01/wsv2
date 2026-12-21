import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  RESPONSE_INIT,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CompanyInformationService } from '@wsv2/app-config';

import { CartStore } from '../core/cart.store';
import {
  buildOrganizationJsonLd,
  buildProductJsonLd,
} from '../core/seo-jsonld';
import { SeoProfileService } from '../core/seo-profile.service';
import {
  keywordsWith,
  notFoundTitle,
  productDescription,
  productMetaTitle,
} from '../core/seo-templates';
import { ShopApiService } from '../core/shop-api.service';
import { SeoService } from '../core/seo.service';
import type { ShopProduct } from '../core/models';
import { PricePipe } from '../shared/price.pipe';
import { AttributesListComponent } from './attributes-list.component';
import { PhotoGalleryComponent } from './photo-gallery.component';

@Component({
  selector: 'wsv2-product-page',
  imports: [
    RouterLink,
    PricePipe,
    PhotoGalleryComponent,
    AttributesListComponent,
  ],
  templateUrl: './product-page.component.html',
  styleUrl: './product-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductPageComponent {
  private readonly shop = inject(ShopApiService);
  private readonly cart = inject(CartStore);
  private readonly seo = inject(SeoService);
  private readonly company = inject(CompanyInformationService);
  private readonly seoProfile = inject(SeoProfileService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });
  private timer?: ReturnType<typeof setTimeout>;

  readonly product = signal<ShopProduct | null>(null);
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly justAdded = signal(false);

  constructor() {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const value = params.get('slug');

        if (!value) {
          this.notFound.set(true);
          this.loading.set(false);
          this.applyNotFoundSeo();
          return;
        }

        this.load(value);
      });

    this.destroyRef.onDestroy(() => {
      if (this.timer) {
        clearTimeout(this.timer);
      }
    });
  }

  addToCart(): void {
    const product = this.product();

    if (!product || !product.inStock) {
      return;
    }

    this.cart.add(product);
    this.justAdded.set(true);

    if (this.timer) {
      clearTimeout(this.timer);
    }

    this.timer = setTimeout(() => this.justAdded.set(false), 1600);
  }

  private load(value: string): void {
    this.loading.set(true);
    this.notFound.set(false);

    this.shop.getProduct(value).subscribe((product) => {
      this.product.set(product);
      this.loading.set(false);

      if (!product) {
        this.notFound.set(true);
        this.applyNotFoundSeo();
        return;
      }

      this.applySeo(product);
    });
  }

  private applySeo(product: ShopProduct): void {
    const profile = this.seoProfile.profile();
    const canonicalPath = `/product/${encodeURIComponent(
      product.slug || String(product.id),
    )}`;
    const canonicalUrl = this.seo.absoluteUrl(canonicalPath) ?? canonicalPath;
    const description = productDescription(
      profile,
      product.title,
      product.metaDescription,
      product.shortDescription,
    );
    const mainPhoto =
      product.photos.find((photo) => photo.isMain)?.url ||
      product.photos[0]?.url ||
      null;
    const fallbackImage = 'assets/company_information/photo_1.webp';

    this.seo.set({
      title: productMetaTitle(profile, product.title, product.metaTitle),
      description,
      canonicalPath,
      robots: 'index, follow',
      image: mainPhoto || fallbackImage,
      imageAlt: product.title,
      type: 'product',
      keywords: keywordsWith(profile, [
        product.title,
        product.category ?? null,
      ]),
      jsonLd: [
        buildOrganizationJsonLd({
          origin: this.seo.origin,
          profile,
          company: this.company,
        }),
        buildProductJsonLd({
          origin: this.seo.origin,
          profile,
          canonicalUrl,
          fallbackImage,
          product: {
            id: product.id,
            title: product.title,
            description: product.fullDescription?.trim() || description,
            category: product.category,
            price: product.price,
            inStock: product.inStock,
            photos: product.photos,
          },
        }),
      ],
    });
  }

  private applyNotFoundSeo(): void {
    const profile = this.seoProfile.profile();

    this.seo.set({
      title: notFoundTitle(profile),
      description: `${profile.brandName}: товар не найден или снят с публикации.`,
      robots: 'noindex, nofollow',
    });

    if (this.responseInit) {
      this.responseInit.status = 404;
    }
  }
}
