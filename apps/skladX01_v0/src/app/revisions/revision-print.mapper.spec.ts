import type { IRevisionDetail } from './revision.models';
import { toRevisionSheetDocument } from './revision-print.mapper';

describe('toRevisionSheetDocument', () => {
  it('переносит шапку и строки ведомости', () => {
    const revision: IRevisionDetail = {
      code: 'REV-20261218-0001',
      type: 4,
      status: 1,
      warehouseId: 1,
      warehouse: 'Основной',
      dateStart: '2026-12-18T00:00:00',
      dateEnd: '2026-12-18T00:00:00',
      comment: 'Плановая',
      uetr: '00000000-0000-0000-0000-000000000001',
      linesCount: 1,
      nonZeroLines: 0,
      lines: [
        {
          id: 10,
          nomenclatureId: 5,
          code: 'НМ-00005',
          name: 'Винт цинк 4х35',
          unit: 'кг',
          accountingValue: 18.5,
          actualValue: 18.5,
          delta: 0,
          comment: null,
        },
      ],
    };

    const document = toRevisionSheetDocument(revision);

    expect(document.kind).toBe('revision-sheet');
    expect(document.code).toBe('REV-20261218-0001');
    expect(document.warehouse).toBe('Основной');
    expect(document.comment).toBe('Плановая');
    expect(document.rows).toEqual([
      {
        code: 'НМ-00005',
        name: 'Винт цинк 4х35',
        unit: 'кг',
        accounting: 18.5,
      },
    ]);
  });
});
