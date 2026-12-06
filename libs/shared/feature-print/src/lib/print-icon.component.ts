import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Компактная SVG-иконка принтера для кнопок печати. */
@Component({
  selector: 'app-print-icon',
  template: `
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 9V3h12v6" />
      <path
        d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"
      />
      <rect x="6" y="14" width="12" height="7" />
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        width: 1.125rem;
        height: 1.125rem;
      }

      svg {
        width: 100%;
        height: 100%;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintIconComponent {}
