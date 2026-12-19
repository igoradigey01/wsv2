import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { HelpPageComponent } from './help-page.component';

describe('HelpPageComponent', () => {
  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      imports: [HelpPageComponent],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => localStorage.clear());

  it('показывает раздел «Голосовой ввод»', () => {
    const fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Голосовой ввод');
    expect(text).toContain('Накладная клиента');
    expect(text).toContain('Приход от поставщика');
  });

  it('показывает разделы «Ревизии и остатки» и «Остатки»', () => {
    const fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent as string;

    expect(text).toContain('Ревизии и остатки');
    expect(text).toContain('Остатки');
    expect(text).toContain('Новая ревизия');
    expect(text).toContain('Печать ведомости');
    expect(text).toContain('Пересчитать остатки');
    expect(text).toContain('Завершить ревизию');
    expect(text).toContain('Добавить строку');
    expect(element.querySelector('#revisions')).not.toBeNull();
    expect(element.querySelector('#stock')).not.toBeNull();
  });

  it('показывает раздел «Поставщики» с планом работы', () => {
    const fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent as string;

    expect(element.querySelector('#suppliers')).not.toBeNull();
    expect(element.querySelector('a[href="#suppliers"]')).not.toBeNull();
    expect(text).toContain('Новый поставщик');
    expect(text).toContain('Админ → Контрагенты');
    expect(text).toContain('Редактировать существующую карточку может только администратор');
    expect(text).toContain('Новая сделка поставщика');
    expect(text).toContain('Принять товар');
    expect(text).toContain('Оформить возврат');
    expect(text).toContain('Выплатить');
    expect(text).toContain('Возврат от поставщика');
    expect(text).toContain('Закрытый период после ревизии');
  });

  it('показывает раздел «Клиенты» с планом работы', () => {
    const fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent as string;

    expect(element.querySelector('#clients')).not.toBeNull();
    expect(element.querySelector('a[href="#clients"]')).not.toBeNull();
    expect(text).toContain('Новый клиент');
    expect(text).toContain('Админ → Контрагенты');
    expect(text).toContain('Редактировать существующую карточку может только администратор');
    expect(text).toContain('Отгружено');
    expect(text).toContain('Оплачено');
    expect(text).toContain('Новая сделка клиента');
    expect(text).toContain('Выписать накладную');
    expect(text).toContain('Оформить возврат');
    expect(text).toContain('Принять деньги');
    expect(text).toContain('Вернуть деньги');
    expect(text).toContain('Закрытый период после ревизии');
  });

  it('описывает разграничение прав в разделе «Ревизии и остатки»', () => {
    const fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Права по ролям');
    expect(text).toContain('Шаг 4. Проверка и завершение (только Администратор)');
    expect(text).toContain(
      'Завершение ревизии и закрытие периода доступно только администратору',
    );
    expect(text).toContain('Почему кнопка «Завершить ревизию» неактивна?');
  });

  it('показывает раздел «Пользователи и роли»', () => {
    const fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent as string;

    expect(element.querySelector('#users')).not.toBeNull();
    expect(element.querySelector('a[href="#users"]')).not.toBeNull();
    expect(text).toContain('Пользователи и роли');
    expect(text).toContain('Новый пользователь');
    expect(text).toContain('Сбросить пароль');
    expect(text).toContain('Нельзя снять роль администратора с самого себя');
    expect(text).toContain('Все рабочие разделы требуют входа');
    expect(text).toContain('история изменений');
    expect(text).toContain('admin');
    expect(text).toContain('manager');
  });

  it('показывает выбранный режим', () => {
    localStorage.setItem('x01.voice-mode', 'server');

    const fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('X-01 Whisper (локально)');
  });
});
