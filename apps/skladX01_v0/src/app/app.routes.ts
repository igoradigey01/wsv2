import type { Route } from '@angular/router';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'clients' },
  {
    path: 'clients',
    loadComponent: () =>
      import('./clients/clients-page.component').then(
        (m) => m.ClientsPageComponent,
      ),
  },
  {
    path: 'clients/:id/invoice/new',
    loadComponent: () =>
      import('./invoice/invoice-page.component').then(
        (m) => m.InvoicePageComponent,
      ),
  },
  {
    path: 'suppliers',
    loadComponent: () =>
      import('./suppliers/suppliers-page.component').then(
        (m) => m.SuppliersPageComponent,
      ),
    data: { title: 'Поставщики' },
  },
  {
    path: 'suppliers/:id',
    loadComponent: () =>
      import('./suppliers/supplier-detail.component').then(
        (m) => m.SupplierDetailComponent,
      ),
    data: { title: 'Поставщик' },
  },
  {
    path: 'suppliers/:id/receipt/new',
    loadComponent: () =>
      import('./suppliers/receipt-page.component').then(
        (m) => m.ReceiptPageComponent,
      ),
    data: { title: 'Приход товара' },
  },
  {
    path: 'suppliers/:id/payment/new',
    loadComponent: () =>
      import('./suppliers/payment-page.component').then(
        (m) => m.SupplierPaymentPageComponent,
      ),
    data: { title: 'Выплата поставщику' },
  },  
  {
    path: 'nomenclature/card/:id',
    loadComponent: () =>
      import('./nomenclature/item-card.component').then(
        (m) => m.ItemCardComponent,
      ),
    data: { title: 'Карточка товара' },
  },
  {
    path: 'nomenclature/card',
    loadComponent: () =>
      import('./nomenclature/item-card.component').then(
        (m) => m.ItemCardComponent,
      ),
    data: { title: 'Карточка товара' },
  },
  {
    path: 'clients/:id/payment/new',
    loadComponent: () =>
      import('./clients/payment-page.component').then(
        (m) => m.PaymentPageComponent,
      ),
    data: { title: 'Приём денег' },
  },
  {
    path: 'clients/:id',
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
    loadComponent: () =>
      import('./nomenclature/admin-item-card.component').then(
        (m) => m.AdminItemCardComponent,
      ),
    data: { title: 'Номенклатура' },
  },
  {
    path: 'admin/types',
    loadComponent: () =>
      import('./nomenclature/reference-admin.component').then(
        (m) => m.ReferenceAdminComponent,
      ),
    data: { title: 'Тип номенклатуры', kind: 'types' },
  },
  {
    path: 'admin/groups',
    loadComponent: () =>
      import('./nomenclature/reference-admin.component').then(
        (m) => m.ReferenceAdminComponent,
      ),
    data: { title: 'Группа номенклатуры', kind: 'groups' },
  },
  {
    path: 'admin/kinds',
    loadComponent: () =>
      import('./nomenclature/reference-admin.component').then(
        (m) => m.ReferenceAdminComponent,
      ),
    data: { title: 'Вид номенклатуры', kind: 'kinds' },
  },
  {
    path: 'admin/llm',
    loadComponent: () =>
      import('./admin/llm-settings.component').then(
        (m) => m.LlmSettingsComponent,
      ),
    data: { title: 'LLM' },
  },
  {
    path: 'admin/voice',
    loadComponent: () =>
      import('./admin/voice-settings.component').then(
        (m) => m.VoiceSettingsComponent,
      ),
    data: { title: 'Голосовой ввод' },
  },
  {
    path: 'admin/counterparties',
    loadComponent: () =>
      import('./admin/counterparty-settings.component').then(
        (m) => m.CounterpartySettingsComponent,
      ),
    data: { title: 'Доступ к контрагентам' },
  },
  {
    path: 'admin/users',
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
    data: { title: 'Вход' },
  },
  {
    path: 'admin/web-categories',
    loadComponent: () =>
      import('./admin/web-categories-admin.component').then(
        (m) => m.WebCategoriesAdminComponent,
      ),
    data: { title: 'Категории сайта' },
  },
  {
    path: 'revisions',
    loadComponent: () =>
      import('./revisions/revisions-page.component').then(
        (m) => m.RevisionsPageComponent,
      ),
    data: { title: 'Ревизии' },
  },
  {
    path: 'revisions/:code',
    loadComponent: () =>
      import('./revisions/revision-page.component').then(
        (m) => m.RevisionPageComponent,
      ),
    data: { title: 'Ревизия' },
  },
  {
    path: 'stock',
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
    data: { title: 'Справка' },
  },
  { path: '**', redirectTo: 'clients' },
];
