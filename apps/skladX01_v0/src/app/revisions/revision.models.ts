// Сырые ответы API — camelCase с кириллицей (System.Text.Json).
// В шаблонах кириллица недопустима (NG5002), сервис приводит к латинице.

export interface IRevisionApi {
  code: string;
  type: number;
  status: number;
  складId: number;
  склад: string;
  dateStart: string;
  dateEnd: string;
  comment?: string | null;
  uetr: string;
  linesCount: number;
  nonZeroLines: number;
}

export interface IRevisionLineApi {
  id: number;
  номенклатураId?: number | null;
  код?: string | null;
  название?: string | null;
  единица?: string | null;
  accountingValue: number;
  actualValue: number;
  delta: number;
  comment?: string | null;
}

export interface IRevisionDetailApi extends IRevisionApi {
  lines: IRevisionLineApi[];
}

export interface IStockRowApi {
  складId: number;
  номенклатураId: number;
  код: string;
  название: string;
  единица?: string | null;
  остаток: number;
}

export interface ICreateRevisionsRequest {
  warehouseIds: number[];
  dateEnd?: string | null;
  comment?: string | null;
}

export interface ICreateRevisionLineRequest {
  номенклатураId: number;
  comment?: string | null;
}

export interface IUpdateRevisionLineRequest {
  actualValue: number;
  comment?: string | null;
}

export interface IRevision {
  code: string;
  type: number;
  status: number;
  warehouseId: number;
  warehouse: string;
  dateStart: string;
  dateEnd: string;
  comment: string | null;
  uetr: string;
  linesCount: number;
  nonZeroLines: number;
}

export interface IRevisionLine {
  id: number;
  nomenclatureId: number | null;
  code: string | null;
  name: string;
  unit: string;
  accountingValue: number;
  actualValue: number;
  delta: number;
  comment: string | null;
}

export interface IRevisionDetail extends IRevision {
  lines: IRevisionLine[];
}

export interface IStockRow {
  warehouseId: number;
  nomenclatureId: number;
  code: string;
  name: string;
  unit: string;
  balance: number;
}

export interface ICompleteRevisionResult {
  code: string;
  status: number;
  receiptsCreated: number;
  issuesCreated: number;
  zeroDeltaLines: number;
}

export function revisionStatusLabel(status: number): string {
  switch (status) {
    case 1:
      return 'Черновик';
    case 2:
      return 'В работе';
    case 3:
      return 'Завершена';
    case 4:
      return 'Отменена';
    default:
      return `Статус ${status}`;
  }
}

export function isRevisionEditable(status: number): boolean {
  return status === 1 || status === 2;
}

export function mapRevision(raw: IRevisionApi): IRevision {
  return {
    code: raw.code,
    type: raw.type,
    status: raw.status,
    warehouseId: raw.складId,
    warehouse: raw.склад,
    dateStart: raw.dateStart,
    dateEnd: raw.dateEnd,
    comment: raw.comment ?? null,
    uetr: raw.uetr,
    linesCount: raw.linesCount,
    nonZeroLines: raw.nonZeroLines,
  };
}

export function mapRevisionLine(raw: IRevisionLineApi): IRevisionLine {
  return {
    id: raw.id,
    nomenclatureId: raw.номенклатураId ?? null,
    code: raw.код ?? null,
    name: raw.название ?? '',
    unit: raw.единица ?? '',
    accountingValue: raw.accountingValue,
    actualValue: raw.actualValue,
    delta: raw.delta,
    comment: raw.comment ?? null,
  };
}

export function mapRevisionDetail(raw: IRevisionDetailApi): IRevisionDetail {
  return {
    ...mapRevision(raw),
    lines: (raw.lines ?? []).map(mapRevisionLine),
  };
}

export function mapStockRow(raw: IStockRowApi): IStockRow {
  return {
    warehouseId: raw.складId,
    nomenclatureId: raw.номенклатураId,
    code: raw.код,
    name: raw.название,
    unit: raw.единица ?? '',
    balance: raw.остаток,
  };
}
