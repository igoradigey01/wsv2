const UNITS_MASCULINE = [
  '',
  'один',
  'два',
  'три',
  'четыре',
  'пять',
  'шесть',
  'семь',
  'восемь',
  'девять',
];

const UNITS_FEMININE = [
  '',
  'одна',
  'две',
  'три',
  'четыре',
  'пять',
  'шесть',
  'семь',
  'восемь',
  'девять',
];

const TEENS = [
  'десять',
  'одиннадцать',
  'двенадцать',
  'тринадцать',
  'четырнадцать',
  'пятнадцать',
  'шестнадцать',
  'семнадцать',
  'восемнадцать',
  'девятнадцать',
];

const TENS = [
  '',
  '',
  'двадцать',
  'тридцать',
  'сорок',
  'пятьдесят',
  'шестьдесят',
  'семьдесят',
  'восемьдесят',
  'девяносто',
];

const HUNDREDS = [
  '',
  'сто',
  'двести',
  'триста',
  'четыреста',
  'пятьсот',
  'шестьсот',
  'семьсот',
  'восемьсот',
  'девятьсот',
];

interface IScale {
  one: string;
  few: string;
  many: string;
  feminine: boolean;
}

/** Разряды выше единиц: тысячи, миллионы, миллиарды… */
const SCALES: IScale[] = [
  { one: 'тысяча', few: 'тысячи', many: 'тысяч', feminine: true },
  { one: 'миллион', few: 'миллиона', many: 'миллионов', feminine: false },
  { one: 'миллиард', few: 'миллиарда', many: 'миллиардов', feminine: false },
  { one: 'триллион', few: 'триллиона', many: 'триллионов', feminine: false },
];

/** Окончание существительного: 1 рубль, 2 рубля, 5 рублей. */
function plural(
  value: number,
  one: string,
  few: string,
  many: string,
): string {
  const mod100 = value % 100;

  if (mod100 >= 11 && mod100 <= 14) {
    return many;
  }

  switch (value % 10) {
    case 1:
      return one;
    case 2:
    case 3:
    case 4:
      return few;
    default:
      return many;
  }
}

/** Число от 1 до 999 словами. */
function groupToWords(value: number, feminine: boolean): string {
  const units = feminine ? UNITS_FEMININE : UNITS_MASCULINE;
  const parts: string[] = [];
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;

  if (hundreds > 0) {
    parts.push(HUNDREDS[hundreds]);
  }

  if (rest >= 10 && rest <= 19) {
    parts.push(TEENS[rest - 10]);
  } else {
    const tens = Math.floor(rest / 10);
    const unit = rest % 10;

    if (tens > 0) {
      parts.push(TENS[tens]);
    }

    if (unit > 0) {
      parts.push(units[unit]);
    }
  }

  return parts.filter(Boolean).join(' ');
}

/** Целая часть суммы с названием валюты. */
function roublesToWords(value: number): string {
  if (value === 0) {
    return 'ноль рублей';
  }

  const groups: string[] = [];
  let rest = value;
  let scaleIndex = 0;

  while (rest > 0) {
    const group = rest % 1000;

    if (group > 0) {
      if (scaleIndex === 0) {
        groups.unshift(groupToWords(group, false));
      } else {
        const scale = SCALES[scaleIndex - 1] ?? SCALES[SCALES.length - 1];
        const words = groupToWords(group, scale.feminine);
        const suffix = plural(group, scale.one, scale.few, scale.many);

        groups.unshift(`${words} ${suffix}`);
      }
    }

    rest = Math.floor(rest / 1000);
    scaleIndex += 1;
  }

  const currency = plural(value, 'рубль', 'рубля', 'рублей');

  return `${groups.join(' ')} ${currency}`;
}

/**
 * Сумма прописью: «Пять тысяч триста пятьдесят рублей 00 копеек».
 * Копейки печатаются цифрами, как в кассовых документах.
 * Отрицательные суммы печатаются с приставкой «минус».
 */
export function amountInWords(amount: number): string {
  if (!Number.isFinite(amount)) {
    return 'Ноль рублей 00 копеек';
  }

  const negative = amount < 0;
  const kopecksTotal = Math.round(Math.abs(amount) * 100);
  const roubles = Math.floor(kopecksTotal / 100);
  const kopecks = kopecksTotal % 100;
  const words = `${roublesToWords(roubles)} ${String(kopecks).padStart(
    2,
    '0',
  )} ${plural(kopecks, 'копейка', 'копейки', 'копеек')}`;
  const result = negative ? `минус ${words}` : words;

  return result.charAt(0).toUpperCase() + result.slice(1);
}
