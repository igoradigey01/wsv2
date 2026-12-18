import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { CounterpartySettingsComponent } from './counterparty-settings.component';

describe('CounterpartySettingsComponent', () => {
  let fixture: ComponentFixture<CounterpartySettingsComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CounterpartySettingsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CounterpartySettingsComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('загружает и показывает два переключателя', () => {
    httpMock.expectOne('/api/counterparties/settings').flush({
      разрешитьКлиентов: true,
      разрешитьПоставщиков: false,
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Разрешить кладовщику создавать поставщиков');
    expect(text).toContain('Разрешить кладовщику создавать клиентов');
    expect(text).toContain('Администратор всегда может создавать и редактировать');

    const inputs = fixture.nativeElement.querySelectorAll(
      'input[type="checkbox"]',
    ) as NodeListOf<HTMLInputElement>;
    expect(inputs).toHaveLength(2);
    expect(inputs[0].checked).toBe(false);
    expect(inputs[1].checked).toBe(true);
  });

  it('сохраняет переключатели через PUT', () => {
    httpMock.expectOne('/api/counterparties/settings').flush({
      разрешитьКлиентов: true,
      разрешитьПоставщиков: true,
    });
    fixture.detectChanges();

    const inputs = fixture.nativeElement.querySelectorAll(
      'input[type="checkbox"]',
    ) as NodeListOf<HTMLInputElement>;
    inputs[0].click();
    inputs[1].click();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector(
      '.counterparty-admin__primary',
    ) as HTMLButtonElement).click();
    fixture.detectChanges();

    const put = httpMock.expectOne({
      url: '/api/counterparties/settings',
      method: 'PUT',
    });
    expect(put.request.body).toEqual({
      разрешитьКлиентов: false,
      разрешитьПоставщиков: false,
    });
    put.flush({ разрешитьКлиентов: false, разрешитьПоставщиков: false });
    httpMock.expectOne('/api/counterparties/permissions').flush({});
    fixture.detectChanges();

    expect(fixture.componentInstance.saved()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Настройки сохранены');
  });

  it('показывает отказ 403 для не-администратора', () => {
    httpMock.expectOne('/api/counterparties/settings').flush(
      { error: 'Настройки доступны только администратору.' },
      { status: 403, statusText: 'Forbidden' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Настройки доступны только администратору',
    );
  });

  it('показывает требование входа при 401', () => {
    httpMock.expectOne('/api/counterparties/settings').flush(
      { error: 'Требуется вход.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Требуется вход администратора',
    );
  });
});
