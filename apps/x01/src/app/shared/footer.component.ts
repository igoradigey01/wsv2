import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CompanyInformationService } from '@wsv2/app-config';

import { SeoProfileService } from '../core/seo-profile.service';

interface FooterLink {
  id: number;
  name: string;
  url: string;
}

@Component({
  selector: 'wsv2-shop-footer',
  imports: [RouterLink],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'closeMenu()',
  },
})
export class FooterComponent {
  private readonly company = inject(CompanyInformationService);
  private readonly seoProfile = inject(SeoProfileService);

  readonly footerLinks: readonly FooterLink[] = [
    { id: 0, name: 'Как заказать?', url: '/menu/kak-zakazat' },
    { id: 1, name: 'Оплата и доставка', url: '/menu/oplata-i-dostavka' },
    { id: 2, name: 'Гарантии', url: '/menu/garantiya' },
    { id: 3, name: 'О нас', url: '/menu/about' },
  ];

  readonly menuOpen = signal(false);

  readonly profile = this.seoProfile.profile;
  readonly phone = this.company.company_phone;
  readonly normalizedPhone = this.company.company_normalize_phone;
  readonly copyright = this.company.company_copyright;
  readonly workTime = this.company.company_work_time;
  readonly logoUrl = this.resolveLogo();

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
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
