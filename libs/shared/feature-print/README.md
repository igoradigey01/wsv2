# shared-feature-print

Печатные формы склада: приходная накладная, кассовый ордер, акт сверки и
реестр операций. Standalone-компоненты, `ChangeDetectionStrategy.OnPush`,
сигналы. Без сторонних UI-библиотек и PDF-генераторов — только `window.print()`.

## Использование

```ts
import {
  PrintService,
  toReconciliationDocument,
} from '@wsv2/shared-feature-print';

const document = toReconciliationDocument(supplier, deal, products, payments);
printService.open(document);
```

`PrintService` живёт в корне приложения. `AppComponent` один раз рендерит
`<app-print-preview />`; окно переживает переход между страницами, поэтому
печать после сохранения работает без повторной загрузки документа.

```html
<app-print-preview />
```

## Документы

- `IGoodsReceiptDocument` — приход/возврат товара;
- `IPaymentOrderDocument` — расходный или приходный кассовый ордер;
- `IReconciliationDocument` — акт сверки по сделке;
- `IOperationsRegistryDocument` — хронологический реестр операций.

Сумма прописью: `amountInWords()` (чистая функция) и пайп `amountInWords`.

## Печать

Предпросмотр ставит на `body` класс `print-preview-active`. Глобальные стили
приложения должны:

- определить токены `--c-print-ink`, `--c-print-line`, `--c-print-muted`,
  `--c-print-paper`, `--c-print-head`;
- в `@media print` скрыть всё, кроме `app-print-preview`, и снять экранные
  отступы/тени листа.

Кнопки печати в кликабельных строках обязаны гасить `click`, `dblclick`,
`keydown` и `keyup`: `dblclick` — отдельное событие и иначе откроет редактор.

## Моковые данные

`MOCK_GOODS_RECEIPT`, `MOCK_PAYMENT_ORDER`, `MOCK_RECONCILIATION`,
`MOCK_OPERATIONS_REGISTRY` — для тестов и демонстрации предпросмотра.
