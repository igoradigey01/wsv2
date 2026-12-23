import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { SuppliersPageComponent } from './suppliers-page.component';
import { SupplierFormDialogComponent } from './supplier-form-dialog.component';

@Component({ template: '' })
class DummyRouteComponent {}

const SUPPLIERS = [
  { id: 2, название: 'Брянск', город: 'Брянск', телефон: null },
  { id: 1, название: 'Смоленск', город: 'Смоленск', телефон: '89180000000' },
];

describe('SuppliersPageComponent', () => {
  let fixture: ComponentFixture<SuppliersPageComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SuppliersPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'suppliers/:id', component: DummyRouteComponent },
        ]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SuppliersPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushPermissions(canCreateSuppliers = true): void {
    httpMock.expectOne('/api/counterparties/permissions').flush({
      можноСоздаватьПоставщиков: canCreateSuppliers,
    });
    fixture.detectChanges();
  }

  it('загружает и показывает поставщиков', () => {
    flushPermissions();
    httpMock.expectOne('/api/suppliers?sort=name&dir=asc').flush(SUPPLIERS);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Брянск');
    expect(text).toContain('Смоленск');
    expect(fixture.componentInstance.suppliers().length).toBe(2);
  });

  it('переключает сортировку по названию', () => {
    flushPermissions();
    httpMock.expectOne('/api/suppliers?sort=name&dir=asc').flush(SUPPLIERS);

    fixture.componentInstance.toggleSort('name');
    fixture.detectChanges();

    httpMock.expectOne('/api/suppliers?sort=name&dir=desc').flush(SUPPLIERS);
    expect(fixture.componentInstance.dir()).toBe('desc');
  });

  it('показывает сообщение, если поставщиков нет', () => {
    flushPermissions();
    httpMock.expectOne('/api/suppliers?sort=name&dir=asc').flush([]);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Ничего не найдено');
  });

  it('скрывает кнопку «Новый поставщик» без права', () => {
    flushPermissions(false);
    httpMock.expectOne('/api/suppliers?sort=name&dir=asc').flush(SUPPLIERS);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.create-btn')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Новый поставщик');
  });

  it('создаёт поставщика через форму и показывает ошибку 409', () => {
    flushPermissions();
    httpMock.expectOne('/api/suppliers?sort=name&dir=asc').flush(SUPPLIERS);

    (fixture.nativeElement.querySelector('.create-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    const dialog = fixture.debugElement
      .query(By.directive(SupplierFormDialogComponent))
      .componentInstance as SupplierFormDialogComponent;

    dialog.submitted.emit({ name: 'Курск', city: 'Курск', phone: '' });
    fixture.detectChanges();

    const request = httpMock.expectOne('/api/suppliers');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      название: 'Курск',
      город: 'Курск',
      телефон: null,
    });
    request.flush(
      { error: 'Поставщик с названием «Курск» уже существует.' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('уже существует');
    expect(fixture.componentInstance.formOpen()).toBe(true);
  });

  it('после создания переходит в карточку поставщика', () => {
    flushPermissions();
    httpMock.expectOne('/api/suppliers?sort=name&dir=asc').flush(SUPPLIERS);

    (fixture.nativeElement.querySelector('.create-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    const dialog = fixture.debugElement
      .query(By.directive(SupplierFormDialogComponent))
      .componentInstance as SupplierFormDialogComponent;
    dialog.submitted.emit({ name: 'Курск', city: '', phone: '89180000000' });
    fixture.detectChanges();

    httpMock
      .expectOne('/api/suppliers')
      .flush({ id: 9, название: 'Курск', город: null, телефон: '89180000000' });
    fixture.detectChanges();

    expect(fixture.componentInstance.formOpen()).toBe(false);
  });
});
