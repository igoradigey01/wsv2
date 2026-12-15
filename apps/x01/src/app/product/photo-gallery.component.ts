import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import type { ShopPhoto } from '../core/models';

@Component({
  selector: 'wsv2-photo-gallery',
  templateUrl: './photo-gallery.component.html',
  styleUrl: './photo-gallery.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoGalleryComponent {
  readonly photos = input.required<ShopPhoto[]>();
  readonly title = input.required<string>();

  readonly activeIndex = signal(0);
  readonly activePhoto = computed(() => {
    const photos = this.photos();
    return photos[this.activeIndex()] ?? photos[0] ?? null;
  });

  select(index: number): void {
    this.activeIndex.set(index);
  }
}
