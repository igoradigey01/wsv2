import { TestBed } from '@angular/core/testing';

import type { IRevisionSheetDocument } from '../print.models';
import { RevisionSheetPrintComponent } from './revision-sheet-print.component';

const DOC: IRevisionSheetDocument = {
  kind: 'revision-sheet',
  code: 'REV-20261218-0001',
  warehouse: 'Основной',
  dateStart: '2026-12-18T00:00:00',
  dateEnd: '2026-12-18T00:00:00',
  comment: 'Плановая',
  rows: [
    { code: 'НМ-00005', name: 'Винт цинк 4х35', unit: 'кг', accounting: 18.5 },
  ],
};

describe('RevisionSheetPrintComponent', () => {
  it('печатает шапку и пустые колонки Факт и Примечание', async () => {
    await TestBed.configureTestingModule({
      imports: [RevisionSheetPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(RevisionSheetPrintComponent);
    fixture.componentRef.setInput('document', DOC);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Ведомость ревизии');
    expect(text).toContain('REV-20261218-0001');
    expect(text).toContain('Основной');
    expect(text).toContain('Винт цинк 4х35');
    expect(text).toContain('НМ-00005');
    expect(text).toContain('18.500');

    const factCells = fixture.nativeElement.querySelectorAll(
      '.fact-cell',
    ) as NodeListOf<HTMLTableCellElement>;
    expect(factCells.length).toBe(2);
    expect(factCells[0].textContent?.trim()).toBe('');
    expect(factCells[1].textContent?.trim()).toBe('');
  });
});
