# shared-feature-print

Печатные формы склада: приходная/расходная накладная, кассовый ордер, акт
сверки, реестр операций и ведомость ревизии. Standalone-компоненты,
`ChangeDetectionStrategy.OnPush`, сигналы. Без сторонних UI-библиотек и
PDF-генераторов — только `window.print()`.

## Использование

```ts
import { PrintService } from '@wsv2/shared-feature-print';

// Документ собирает маппер приложения: supplier-print.mapper.ts
// или client-print.mapper.ts — библиотека не знает доменных моделей.
const document = toGoodsReceiptDocument(supplier, deal, header, rows);
printService.open(document);
```

`PrintService` живёт в корне приложения. `AppComponent` один раз рендерит
`<app-print-preview />`; окно переживает переход между страницами, поэтому
печать после сохранения работает без повторной загрузки документа.

```html
<app-print-preview />
```

## Документы

Поставщик:

- `IGoodsReceiptDocument` (`goods-receipt`) — приход/возврат товара;
- `IPaymentOrderDocument` (`payment-order`) — расходный или приходный кассовый ордер;
- `IReconciliationDocument` (`reconciliation`) — акт сверки по сделке;
- `IOperationsRegistryDocument` (`operations-registry`) — хронологический реестр операций.

Клиент:

- `IGoodsIssueDocument` (`goods-issue`) — расходная накладная / товарный чек,
  возврат подписывается как «Возвратная накладная»;
- `ICashReceiptDocument` (`cash-receipt`) — ПКО, при возврате — РКО;
- `IClientReconciliationDocument` (`client-reconciliation`) — акт сверки с
  клиентом, отрицательное сальдо показывается как «Переплата»;
- `IClientOperationsRegistryDocument` (`client-operations-registry`) — реестр
  операций клиента.

Ревизия:

- `IRevisionSheetDocument` (`revision-sheet`) — печатная ведомость ревизии:
  склад, период, комментарий, строки (код, название, единица, учётный остаток)
  и пустые колонки «Факт» / «Примечание» для заполнения от руки.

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
`MOCK_OPERATIONS_REGISTRY`, `MOCK_GOODS_ISSUE`, `MOCK_CASH_RECEIPT`,
`MOCK_CLIENT_RECONCILIATION`, `MOCK_CLIENT_OPERATIONS_REGISTRY`,
`MOCK_REVISION_SHEET` — для тестов и демонстрации предпросмотра.
