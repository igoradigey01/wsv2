import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { CompanyInformationService } from '@wsv2/app-config';

@Component({
  selector: 'wsv2-shop-footer',
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterComponent {
  private readonly company = inject(CompanyInformationService);

  readonly companyName = this.company.company_name || 'Магазин';
  readonly phone = this.company.company_phone;
  readonly normalizedPhone = this.company.company_normalize_phone;
  readonly activities = this.company.company_activities;
  readonly copyright = this.company.company_copyright;
  readonly workTime = this.company.company_work_time;
}
