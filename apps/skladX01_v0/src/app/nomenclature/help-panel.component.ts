import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  output,
  signal,
} from '@angular/core';

import {
  ITEM_CARD_HELP,
  ITEM_CARD_HELP_INTRO,
  type THelpTab,
} from './item-card-help';

/**
 * Выезжающая справа справка по карточке товара.
 * Содержимое повторяет вкладки карточки, закрывается по X, «Понятно»
 * или Esc. Пока панель открыта, прокрутка фона заблокирована.
 */
@Component({
  selector: 'app-help-panel',
  templateUrl: './help-panel.component.html',
  styleUrl: './help-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpPanelComponent implements AfterViewInit, OnDestroy {
  readonly intro = ITEM_CARD_HELP_INTRO;
  readonly sections = ITEM_CARD_HELP;
  readonly activeTab = signal<THelpTab>('general');
  readonly closed = output<void>();

  @ViewChild('closeButton')
  private closeButton?: ElementRef<HTMLButtonElement>;

  private previousOverflow = '';

  ngAfterViewInit(): void {
    this.previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    this.closeButton?.nativeElement.focus();
  }

  ngOnDestroy(): void {
    document.body.style.overflow = this.previousOverflow;
  }

  selectTab(tab: THelpTab): void {
    this.activeTab.set(tab);
  }

  close(): void {
    this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }
}
