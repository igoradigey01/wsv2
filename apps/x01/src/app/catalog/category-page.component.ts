import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CompanyInformationService } from '@wsv2/app-config';

import { ShopApiService } from '../core/shop-api.service';
import { SeoService } from '../core/seo.service';
import type { ShopCategory, ShopProductListItem } from '../core/models';
import { ProductCardComponent } from './product-card.component';

@Component({
  selector: 'wsv2-category-page',
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './category-page.component.html',
  styleUrl: './category-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryPageComponent {
  private readonly shop = inject(ShopApiService);
  private readonly seo = inject(SeoService);
  private readonly company = inject(CompanyInformationService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = signal<ShopCategory[]>([]);
  readonly breadcrumbs = signal<ShopCategory[]>([]);
  readonly products = signal<ShopProductListItem[]>([]);
  readonly loading = signal(true);
  readonly groupId = signal(0);

  constructor() {
    this.shop.getCategories().subscribe((categories) => {
      this.categories.set(categories);
      this.syncGroup();
    });

    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const id = Number(params.get('groupId'));
        this.groupId.set(Number.isFinite(id) ? id : 0);
        this.syncGroup();
        this.loadProducts();
      });
  }

  private syncGroup(): void {
    const id = this.groupId();

    if (!id) {
      return;
    }

    const path = findPath(this.categories(), id);
    this.breadcrumbs.set(path);

    const group = path.at(-1);
    const companyName = this.company.company_name || 'Магазин';

    if (group) {
      this.seo.set(
        `${group.name} — ${companyName}`,
        `Товары раздела «${group.name}» в каталоге ${companyName}.`,
      );
    }
  }

  private loadProducts(): void {
    const id = this.groupId();

    if (!id) {
      return;
    }

    this.loading.set(true);
    this.shop.getProducts(id, null, 200).subscribe((products) => {
      this.products.set(products);
      this.loading.set(false);
    });
  }
}

function findPath(
  categories: ReadonlyArray<ShopCategory>,
  id: number,
): ShopCategory[] {
  for (const category of categories) {
    if (category.id === id) {
      return [category];
    }

    const childPath = findPath(category.children, id);

    if (childPath.length > 0) {
      return [category, ...childPath];
    }
  }

  return [];
}
