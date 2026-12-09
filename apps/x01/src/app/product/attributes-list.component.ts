import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { ShopAttribute } from '../core/models';

@Component({
  selector: 'wsv2-attributes-list',
  templateUrl: './attributes-list.component.html',
  styleUrl: './attributes-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttributesListComponent {
  readonly attributes = input.required<ShopAttribute[]>();
}
