import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Компактная SVG-иконка карандаша для кнопок редактирования. */
@Component({
  selector: 'app-edit-icon',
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
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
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
export class EditIconComponent {}
