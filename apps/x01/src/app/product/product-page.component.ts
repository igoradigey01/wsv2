import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CartStore } from '../core/cart.store';
import { ShopApiService } from '../core/shop-api.service';
import { SeoService } from '../core/seo.service';
import { PUBLIC_ORIGIN } from '../core/ssr-tokens';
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
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly publicOrigin = inject(PUBLIC_ORIGIN);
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
        this.seo.set('Товар не найден');
        return;
      }

      this.seo.set(
        product.metaTitle || product.title,
        product.metaDescription || product.shortDescription,
        this.canonical(`/product/${product.slug || product.id}`),
      );
    });
  }

  /** canonical: в браузере — из location, на сервере — из PUBLIC_ORIGIN. */
  private canonical(path: string): string | null {
    const origin =
      typeof window !== 'undefined' && window.location
        ? window.location.origin
        : this.publicOrigin;

    return origin ? `${origin.replace(/\/+$/, '')}${path}` : null;
  }
}
