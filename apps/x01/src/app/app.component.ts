import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { CartStore } from './core/cart.store';
import { ShopApiService } from './core/shop-api.service';
import { FooterComponent } from './shared/footer.component';
import { HeaderComponent } from './shared/header.component';

@Component({
  imports: [RouterOutlet, HeaderComponent, FooterComponent],
  selector: 'wsv2-root',
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./app.component.scss'],
})
export class AppComponent {
  private readonly cart = inject(CartStore);
  private readonly shop = inject(ShopApiService);

  constructor() {
    if (this.cart.isEmpty()) {
      return;
    }

    this.shop
      .validateCart(this.cart.toValidationRequest())
      .subscribe((items) => {
        if (items) {
          this.cart.applyValidation(items);
        }
      });
  }
}
