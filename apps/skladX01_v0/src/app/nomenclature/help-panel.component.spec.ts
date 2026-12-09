import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HelpPanelComponent } from './help-panel.component';

describe('HelpPanelComponent', () => {
  let fixture: ComponentFixture<HelpPanelComponent>;
  let component: HelpPanelComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HelpPanelComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HelpPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    document.body.style.overflow = '';
  });

  it('показывает четыре раздела справки', () => {
    const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]');

    expect(tabs.length).toBe(4);
    expect(fixture.nativeElement.textContent).toContain('Основное и склад');
    expect(fixture.nativeElement.textContent).toContain('Группа');
  });

  it('переключает разделы', () => {
    const tabs = fixture.nativeElement.querySelectorAll(
      '[role="tab"]',
    ) as NodeListOf<HTMLButtonElement>;

    tabs[2].click();
    fixture.detectChanges();

    expect(component.activeTab()).toBe('photos');
    expect(fixture.nativeElement.textContent).toContain('До 8 МБ на файл');
  });

  it('закрывается кнопкой X', () => {
    const closed = jest.fn();
    component.closed.subscribe(closed);

    fixture.nativeElement
      .querySelector('.help-panel__close')
      .click();

    expect(closed).toHaveBeenCalled();
  });

  it('закрывается кнопкой «Понятно»', () => {
    const closed = jest.fn();
    component.closed.subscribe(closed);

    fixture.nativeElement.querySelector('.help-panel__done').click();

    expect(closed).toHaveBeenCalled();
  });

  it('закрывается по Esc', () => {
    const closed = jest.fn();
    component.closed.subscribe(closed);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(closed).toHaveBeenCalled();
  });

  it('ставит фокус на кнопку закрытия', () => {
    const close = fixture.nativeElement.querySelector('.help-panel__close');

    expect(document.activeElement).toBe(close);
  });

  it('блокирует прокрутку фона и восстанавливает исходное значение', () => {
    expect(document.body.style.overflow).toBe('hidden');

    document.body.style.overflow = 'auto';
    const fresh = TestBed.createComponent(HelpPanelComponent);
    fresh.detectChanges();

    expect(document.body.style.overflow).toBe('hidden');

    fresh.destroy();

    expect(document.body.style.overflow).toBe('auto');
    document.body.style.overflow = '';
  });
});
