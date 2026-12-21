import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { CompanyInformationService } from '@wsv2/app-config';

import { SeoProfileService } from '../core/seo-profile.service';

@Component({
  selector: 'wsv2-shop-footer',
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterComponent {
  private readonly company = inject(CompanyInformationService);
  private readonly seoProfile = inject(SeoProfileService);

  readonly profile = this.seoProfile.profile;
  readonly phone = this.company.company_phone;
  readonly normalizedPhone = this.company.company_normalize_phone;
  readonly copyright = this.company.company_copyright;
  readonly workTime = this.company.company_work_time;
  readonly logoUrl = this.resolveLogo();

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
