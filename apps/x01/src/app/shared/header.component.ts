import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { CompanyInformationService } from '@wsv2/app-config';

import { CartStore } from '../core/cart.store';
import { SeoProfileService } from '../core/seo-profile.service';

@Component({
  selector: 'wsv2-shop-header',
  imports: [RouterLink],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  private readonly router = inject(Router);
  private readonly company = inject(CompanyInformationService);
  private readonly cart = inject(CartStore);
  private readonly seoProfile = inject(SeoProfileService);

  readonly cartCount = this.cart.count;
  readonly companyName =
    this.seoProfile.profile().brandName ||
    this.company.company_name ||
    'Магазин';
  readonly phone = this.company.company_phone;
  readonly normalizedPhone = this.company.company_normalize_phone;
  readonly logoUrl = this.resolveLogo();

  onSearch(value: string): void {
    const query = value.trim();
    this.router.navigate(['/search'], {
      queryParams: query ? { q: query } : {},
    });
  }

  private resolveLogo(): string {
    const logo = this.company.company_logo?.trim();

    if (!logo) {
      return 'assets/company_information/logo.webp';
    }

    if (/^(https?:)?\/\//i.test(logo) || logo.startsWith('assets/')) {
      return logo;
    }

    return `assets/company_information/${logo}`;
  }
}
