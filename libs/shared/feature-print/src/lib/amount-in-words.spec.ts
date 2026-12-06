import { amountInWords } from './amount-in-words';

describe('amountInWords', () => {
  it('печатает нулевую сумму', () => {
    expect(amountInWords(0)).toBe('Ноль рублей 00 копеек');
  });

  it('согласует рубли: 1, 2, 5, 11, 21', () => {
    expect(amountInWords(1)).toBe('Один рубль 00 копеек');
    expect(amountInWords(2)).toBe('Два рубля 00 копеек');
    expect(amountInWords(5)).toBe('Пять рублей 00 копеек');
    expect(amountInWords(11)).toBe('Одиннадцать рублей 00 копеек');
    expect(amountInWords(21)).toBe('Двадцать один рубль 00 копеек');
  });

  it('использует женский род для тысяч', () => {
    expect(amountInWords(1000)).toBe('Одна тысяча рублей 00 копеек');
    expect(amountInWords(2000)).toBe('Две тысячи рублей 00 копеек');
    expect(amountInWords(5000)).toBe('Пять тысяч рублей 00 копеек');
  });

  it('печатает миллионы и копейки', () => {
    expect(amountInWords(1_000_000)).toBe(
      'Один миллион рублей 00 копеек',
    );
    expect(amountInWords(11_370.5)).toBe(
      'Одиннадцать тысяч триста семьдесят рублей 50 копеек',
    );
  });

  it('согласует копейки', () => {
    expect(amountInWords(0.01)).toBe('Ноль рублей 01 копейка');
    expect(amountInWords(0.02)).toBe('Ноль рублей 02 копейки');
    expect(amountInWords(0.05)).toBe('Ноль рублей 05 копеек');
    expect(amountInWords(0.11)).toBe('Ноль рублей 11 копеек');
  });

  it('поддерживает отрицательную сумму', () => {
    expect(amountInWords(-12.34)).toBe(
      'Минус двенадцать рублей 34 копейки',
    );
  });

  it('не падает на некорректном числе', () => {
    expect(amountInWords(Number.NaN)).toBe('Ноль рублей 00 копеек');
  });
});
