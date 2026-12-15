import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  DealCreateDialogComponent,
  type IDealCreatePayload,
} from './deal-create-dialog.component';

describe('DealCreateDialogComponent', () => {
  let fixture: ComponentFixture<DealCreateDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DealCreateDialogComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DealCreateDialogComponent);
    fixture.detectChanges();
  });

  function submitForm(): void {
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
  }

  it('отправляет обрезанные номер и комментарий', () => {
    const component = fixture.componentInstance;
    let payload: IDealCreatePayload | null = null;
    component.submitted.subscribe((value) => (payload = value));

    component.setNumber({
      target: { value: '  ДОГ-2026-01  ' },
    } as unknown as Event);
    component.setComment({
      target: { value: '  Первая поставка  ' },
    } as unknown as Event);

    submitForm();

    expect(payload).toEqual({
      number: 'ДОГ-2026-01',
      comment: 'Первая поставка',
    });
  });

  it('превращает пустые поля в null', () => {
    const component = fixture.componentInstance;
    let payload: IDealCreatePayload | null = null;
    component.submitted.subscribe((value) => (payload = value));

    component.setNumber({ target: { value: '   ' } } as unknown as Event);
    component.setComment({ target: { value: '' } } as unknown as Event);

    submitForm();

    expect(payload).toEqual({ number: null, comment: null });
  });

  it('не отправляет форму во время сохранения', () => {
    fixture.componentRef.setInput('saving', true);
    fixture.detectChanges();

    let emitted = false;
    fixture.componentInstance.submitted.subscribe(() => (emitted = true));

    submitForm();

    expect(emitted).toBe(false);
    expect(
      (
        fixture.nativeElement.querySelector(
          'button[type="submit"]',
        ) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('испускает cancelled по кнопке «Отмена»', () => {
    let cancelled = false;
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));

    const button = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((item) => item.textContent?.includes('Отмена'));

    button?.click();

    expect(cancelled).toBe(true);
  });

  it('показывает текст ошибки', () => {
    fixture.componentRef.setInput('error', 'Сделка с таким номером уже существует.');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Сделка с таким номером уже существует.',
    );
  });
});
