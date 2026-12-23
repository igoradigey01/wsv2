import type { Route } from '@angular/router';

import { adminGuard, authGuard } from './shared/auth.guard';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'clients' },
  {
    path: 'clients',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./clients/clients-page.component').then(
        (m) => m.ClientsPageComponent,
      ),
  },
  {
    path: 'clients/:id/invoice/new',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./invoice/invoice-page.component').then(
        (m) => m.InvoicePageComponent,
      ),
  },
  {
    path: 'suppliers',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./suppliers/suppliers-page.component').then(
        (m) => m.SuppliersPageComponent,
      ),
    data: { title: 'Поставщики' },
  },
  {
    path: 'suppliers/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./suppliers/supplier-detail.component').then(
        (m) => m.SupplierDetailComponent,
      ),
    data: { title: 'Поставщик' },
  },
  {
    path: 'suppliers/:id/receipt/new',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./suppliers/receipt-page.component').then(
        (m) => m.ReceiptPageComponent,
      ),
    data: { title: 'Приход товара' },
  },
  {
    path: 'suppliers/:id/payment/new',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./suppliers/payment-page.component').then(
        (m) => m.SupplierPaymentPageComponent,
      ),
    data: { title: 'Выплата поставщику' },
  },
  {
    path: 'nomenclature/card/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./nomenclature/item-card.component').then(
        (m) => m.ItemCardComponent,
      ),
    data: { title: 'Карточка товара' },
  },
  {
    path: 'nomenclature/card',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./nomenclature/item-card.component').then(
        (m) => m.ItemCardComponent,
      ),
    data: { title: 'Карточка товара' },
  },
  {
    path: 'clients/:id/payment/new',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./clients/payment-page.component').then(
        (m) => m.PaymentPageComponent,
      ),
    data: { title: 'Приём денег' },
  },
  {
    path: 'clients/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./clients/client-detail.component').then(
        (m) => m.ClientDetailComponent,
      ),
  },
  {
    path: 'admin',
    pathMatch: 'full',
    redirectTo: 'admin/card',
  },
  {
    path: 'admin/card',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./nomenclature/admin-item-card.component').then(
        (m) => m.AdminItemCardComponent,
      ),
    data: { title: 'Номенклатура' },
  },
  {
    path: 'admin/types',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./nomenclature/reference-admin.component').then(
        (m) => m.ReferenceAdminComponent,
      ),
    data: { title: 'Тип номенклатуры', kind: 'types' },
  },
  {
    path: 'admin/groups',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./nomenclature/reference-admin.component').then(
        (m) => m.ReferenceAdminComponent,
      ),
    data: { title: 'Группа номенклатуры', kind: 'groups' },
  },
  {
    path: 'admin/kinds',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./nomenclature/reference-admin.component').then(
        (m) => m.ReferenceAdminComponent,
      ),
    data: { title: 'Вид номенклатуры', kind: 'kinds' },
  },
  {
    path: 'admin/llm',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./admin/llm-settings.component').then(
        (m) => m.LlmSettingsComponent,
      ),
    data: { title: 'LLM' },
  },
  {
    path: 'admin/voice',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./admin/voice-settings.component').then(
        (m) => m.VoiceSettingsComponent,
      ),
    data: { title: 'Голосовой ввод' },
  },
  {
    path: 'admin/counterparties',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./admin/counterparty-settings.component').then(
        (m) => m.CounterpartySettingsComponent,
      ),
    data: { title: 'Доступ к контрагентам' },
  },
  {
    path: 'admin/users',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./admin/users-admin.component').then(
        (m) => m.UsersAdminComponent,
      ),
    data: { title: 'Пользователи' },
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./auth/login-page.component').then(
        (m) => m.LoginPageComponent,
      ),
    data: {
      title: 'Вход',
      description:
        'X-01 — современное ПО складского учёта и автоматизации производства с интегрированным веб-магазином для прямой работы с клиентами без посредников. Вход для администратора и кладовщика.',
    },
  },
  {
    path: 'admin/web-categories',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./admin/web-categories-admin.component').then(
        (m) => m.WebCategoriesAdminComponent,
      ),
    data: { title: 'Категории сайта' },
  },
  {
    path: 'revisions',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./revisions/revisions-page.component').then(
        (m) => m.RevisionsPageComponent,
      ),
    data: { title: 'Ревизии' },
  },
  {
    path: 'revisions/:code',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./revisions/revision-page.component').then(
        (m) => m.RevisionPageComponent,
      ),
    data: { title: 'Ревизия' },
  },
  {
    path: 'stock',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./stock/stock-page.component').then(
        (m) => m.StockPageComponent,
      ),
    data: { title: 'Остатки' },
  },
  {
    path: 'help',
    loadComponent: () =>
      import('./help/help-page.component').then(
        (m) => m.HelpPageComponent,
      ),
    data: {
      title: 'Справка',
      description:
        'Справка по работе с X-01: складской учёт, автоматизация производства и прямые продажи через встроенный веб-магазин.',
    },
  },
  { path: '**', redirectTo: 'clients' },
];
