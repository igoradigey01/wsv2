// Сырой ответ API. Ключи — camelCase с кириллицей, как отдаёт System.Text.Json.
// В шаблонах Angular такие имена использовать нельзя (NG5002), поэтому
// сервис приводит их к IClient / IClientSummary.
export interface IClientApi {
  id: number;
  псевдоним: string;
  фио: string;
  телефон: string;
  город: string;
  пределКредита: number;
  активен: boolean;
}

export interface IClientSummaryApi {
  клиентId: number;
  псевдоним: string;
  пределКредита: number;
  активен: boolean;
  сделок: number;
  активныхСделок: number;
  отгружено: number;
  оплачено: number;
  долг: number;
  переплата: number;
  превышенЛимит: boolean;
}

export interface IMarkApi {
  id: string;
  номер: string;
  долг: number;
  комментарий?: string | null;
}

export interface IShippedGoodApi {
  id: number;
  номер: string;
  дата: string;
  сумма: number;
  сделкаId: string;
  изменялась?: boolean;
}

export interface IPaymentApi {
  id: number;
  дата: string;
  сумма: number;
  сделкаId: string;
  способОплаты?: number;
  номерДокумента?: string | null;
  комментарий?: string | null;
  /** 1 — оплата получена, 2 — оплата выдана (возврат), 4 — аванс. */
  операцияТип?: number;
  изменялась?: boolean;
}

export interface IInvoiceRowApi {
  id: number;
  номенклатураId: number;
  номенклатура: string;
  единица?: string;
  количество: number;
  цена: number;
  сумма: number;
}

export interface IClient {
  id: number;
  alias: string;
  fullName: string;
  phone: string;
  city: string;
  creditLimit: number;
  active: boolean;
}

/** Тело POST/PUT карточки клиента в терминах UI. */
export interface IClientSave {
  alias: string;
  fullName: string;
  phone: string;
  city: string;
  creditLimit: number;
  active: boolean;
}

export interface IMark {
  id: string;
  number: string;
  debt: number;
  comment: string | null;
}

export interface IShippedGood {
  id: number;
  number: string;
  date: string;
  amount: number;
  dealId: string;
  /** Документ правился — строка подсвечивается лёгким фоном. */
  edited: boolean;
}

export interface IPayment {
  id: number;
  date: string;
  amount: number;
  dealId: string;
  /** 1 — наличные, 2 — безналичный расчёт, 3 — банковская карта. */
  paymentMethod: number;
  documentNumber: string | null;
  comment: string | null;
  /** 1 — оплата получена, 2 — оплата выдана (возврат), 4 — аванс. */
  operationType: number;
  /** Документ правился — строка подсвечивается лёгким фоном. */
  edited: boolean;
}

/** Строка накладной для окна редактирования (количество и цена меняются). */
export interface IInvoiceRow {
  id: number;
  nomenclatureId: number;
  name: string;
  unit: string | null;
  quantity: number;
  price: number;
  amount: number;
}

/** Тело PUT: сервер сам пересчитывает сумму строки. */
export interface IInvoiceRowUpdate {
  id: number;
  quantity: number;
  price: number;
}

export interface IClientSummary {
  clientId: number;
  alias: string;
  creditLimit: number;
  active: boolean;
  deals: number;
  activeDeals: number;
  shipped: number;
  paid: number;
  debt: number;
  overpayment: number;
  limitExceeded: boolean;
}

export type ClientSortKey = 'id' | 'alias' | 'name' | 'phone' | 'city';
export type SortDirection = 'asc' | 'desc';
