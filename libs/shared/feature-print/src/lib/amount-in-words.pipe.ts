import { Pipe, PipeTransform } from '@angular/core';

import { amountInWords } from './amount-in-words';

/** Angular-обёртка над чистой функцией перевода суммы в пропись. */
@Pipe({
  name: 'amountInWords',
  standalone: true,
})
export class AmountInWordsPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return amountInWords(value ?? 0);
  }
}
