import type { IRevisionSheetDocument } from '@wsv2/shared-feature-print';

import type { IRevisionDetail } from './revision.models';

export function toRevisionSheetDocument(
  revision: IRevisionDetail,
): IRevisionSheetDocument {
  return {
    kind: 'revision-sheet',
    code: revision.code,
    warehouse: revision.warehouse,
    dateStart: revision.dateStart,
    dateEnd: revision.dateEnd,
    comment: revision.comment,
    rows: revision.lines.map((line) => ({
      code: line.code,
      name: line.name || '—',
      unit: line.unit,
      accounting: line.accountingValue,
    })),
  };
}
