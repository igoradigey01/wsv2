import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CompanyInformationService } from '@wsv2/app-config';

import { CartStore } from '../core/cart.store';
import type { CartLine } from '../core/cart.store';
import { PricePipe } from '../shared/price.pipe';

@Component({
  selector: 'wsv2-cart-page',
  imports: [RouterLink, PricePipe],
  templateUrl: './cart-page.component.html',
  styleUrl: './cart-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CartPageComponent {
  private readonly company = inject(CompanyInformationService);
  readonly cart = inject(CartStore);

  readonly phone = this.company.company_phone;
  readonly normalizedPhone = this.company.company_normalize_phone;

  lineTotal(line: CartLine): number {
    return line.price * line.qty;
  }

  onQty(line: CartLine, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.cart.setQty(line.productId, value);
  }

  remove(line: CartLine): void {
    this.cart.remove(line.productId);
  }

  clear(): void {
    if (window.confirm('Очистить корзину?')) {
      this.cart.clear();
    }
  }
}
