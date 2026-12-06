import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

import type { PrintDocument } from './print.models';

/** Класс на body: блокирует прокрутку и включает печать только предпросмотра. */
export const PRINT_PREVIEW_BODY_CLASS = 'print-preview-active';

/**
 * Состояние предпросмотра печати. Живёт в корне приложения, поэтому окно
 * не закрывается при переходе на другую страницу (печать после сохранения).
 */
@Injectable({ providedIn: 'root' })
export class PrintService {
  private readonly document = inject(DOCUMENT);
  private readonly jobSignal = signal<PrintDocument | null>(null);

  readonly job = this.jobSignal.asReadonly();

  open(document: PrintDocument): void {
    this.jobSignal.set(document);
    this.document.body.classList.add(PRINT_PREVIEW_BODY_CLASS);
  }

  close(): void {
    this.jobSignal.set(null);
    this.document.body.classList.remove(PRINT_PREVIEW_BODY_CLASS);
  }

  /** Открывает системный диалог печати; PDF сохраняется оттуда же. */
  print(): void {
    this.document.defaultView?.print();
  }
}
