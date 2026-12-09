import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { CartStore } from '../core/cart.store';
import type { ShopProductListItem } from '../core/models';
import { PricePipe } from '../shared/price.pipe';

@Component({
  selector: 'wsv2-product-card',
  imports: [RouterLink, PricePipe],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCardComponent {
  readonly product = input.required<ShopProductListItem>();

  private readonly cart = inject(CartStore);
  private readonly destroyRef = inject(DestroyRef);
  private timer?: ReturnType<typeof setTimeout>;

  readonly justAdded = signal(false);
  readonly link = computed(() => {
    const product = this.product();
    return ['/product', product.slug || product.id];
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.timer) {
        clearTimeout(this.timer);
      }
    });
  }

  add(): void {
    this.cart.addFromList(this.product());
    this.justAdded.set(true);

    if (this.timer) {
      clearTimeout(this.timer);
    }

    this.timer = setTimeout(() => this.justAdded.set(false), 1500);
  }
}
