import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { CompanyInformationService } from '@wsv2/app-config';

import { SeoProfileService } from '../core/seo-profile.service';
import { SeoService } from '../core/seo.service';
import { keywordsWith } from '../core/seo-templates';

interface InfoSection {
  heading?: string;
  paragraphs?: readonly string[];
  list?: readonly string[];
}

interface InfoPageContent {
  title: string;
  description: string;
  intro?: string;
  sections: readonly InfoSection[];
}

@Component({
  selector: 'wsv2-info-page',
  imports: [RouterLink],
  templateUrl: './info-page.component.html',
  styleUrl: './info-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InfoPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly company = inject(CompanyInformationService);
  private readonly seo = inject(SeoService);
  private readonly seoProfile = inject(SeoProfileService);

  private readonly slug = String(this.route.snapshot.data['slug'] ?? '');

  readonly content = this.buildContent(this.slug);

  constructor() {
    const profile = this.seoProfile.profile();

    this.seo.set({
      title: `${this.content.title} — ${profile.brandName}`,
      description: this.content.description,
      canonicalPath: `/menu/${this.slug}`,
      keywords: keywordsWith(profile, [this.content.title]),
    });
  }

  private buildContent(slug: string): InfoPageContent {
    switch (slug) {
      case 'kak-zakazat':
        return this.kakZakazat();
      case 'oplata-i-dostavka':
        return this.oplataIDostavka();
      case 'garantiya':
        return this.garantiya();
      case 'about':
        return this.about();
      default:
        return {
          title: 'Информация',
          description: 'Информация для покупателей.',
          sections: [],
        };
    }
  }

  private kakZakazat(): InfoPageContent {
    const phones = this.company.company_phones ?? [];
    const phoneLines = phones.map(
      (item) => `${item.employee}: ${item.phone}`,
    );
    const primaryPhone = this.company.company_phone
      ? [`Телефон: ${this.company.company_phone}`]
      : [];

    return {
      title: 'Как заказать?',
      description:
        'Как оформить заказ: по телефону или через корзину на сайте, с подтверждением менеджером.',
      intro:
        'Заказ можно оформить по телефону или самостоятельно через корзину на сайте.',
      sections: [
        {
          heading: 'Позвонить менеджеру',
          paragraphs: [
            'Вы можете позвонить нам по любому из номеров, назвать менеджеру код модели, получить информацию о товаре и оформить заказ.',
            'Сразу можно указать удобный способ оплаты, способ и время доставки.',
          ],
          list: phoneLines.length > 0 ? phoneLines : primaryPhone,
        },
        {
          heading: 'Оформить заказ на сайте',
          paragraphs: [
            '1. Положите в корзину все интересующие товары.',
            '2. Перейдите к оформлению и нажмите «Оформить заказ».',
            '3. Заполните контактные данные и адрес доставки.',
            '4. Менеджер свяжется с вами для подтверждения заказа, уточнит адрес, способ оплаты и стоимость доставки.',
          ],
        },
      ],
    };
  }

  private oplataIDostavka(): InfoPageContent {
    const workTime = this.company.company_work_time;
    const dayOff = (this.company.company_day_off ?? []).join(', ');
    const deliveryEnabled = Boolean(this.company.company_delivery);
    const schedule = [
      workTime ? `Пн–Пт: с ${workTime.start} до ${workTime.end}` : null,
      dayOff ? `Выходной: ${dayOff}` : null,
    ].filter((item): item is string => Boolean(item));

    return {
      title: 'Оплата и доставка',
      description:
        'Способы оплаты, условия доставки и режим работы интернет-магазина.',
      sections: [
        {
          heading: 'Оплата',
          paragraphs: [
            'Наш интернет-магазин предполагает оплату заказов только по факту доставки товара.',
          ],
        },
        {
          heading: 'Доставка',
          paragraphs: [
            deliveryEnabled
              ? 'Доставка товара производится в удобное для вас время по предварительной договоренности.'
              : 'Доставка товара не производится.',
          ],
        },
        {
          heading: 'Время работы',
          list: schedule,
        },
      ],
    };
  }

  private garantiya(): InfoPageContent {
    return {
      title: 'Гарантии',
      description:
        'Условия гарантии, порядок обращения при обнаружении недостатков товара.',
      sections: [
        {
          paragraphs: [
            this.company.company_guarantees ||
              'Информация об условиях гарантии уточняется у менеджера.',
            'В случае поломки позвоните нам — мы подумаем, как вам помочь.',
          ],
        },
        {
          heading: 'При обращении уточните',
          list: [
            'Как давно вы покупали товар',
            'Что сломалось',
            'Фото повреждения',
            'Предположительная причина поломки',
          ],
        },
      ],
    };
  }

  private about(): InfoPageContent {
    const profile = this.seoProfile.profile();
    const activity = this.company.company_activities?.trim();

    return {
      title: 'О нас',
      description:
        'Информация о компании: направление деятельности, опыт работы и контакты.',
      intro: profile.nicheDescription,
      sections: [
        {
          heading: 'Наша деятельность',
          paragraphs: [
            activity || profile.nicheTitle,
            this.company.company_time_create
              ? `Опыт работы — с ${this.company.company_time_create} года.`
              : '',
          ].filter(Boolean),
        },
        {
          heading: 'Контакты',
          paragraphs: [
            this.company.company_phone
              ? `Телефон: ${this.company.company_phone}`
              : '',
            this.company.company_work_time
              ? `Режим работы: ${this.company.company_work_time.start}–${this.company.company_work_time.end}`
              : '',
          ].filter(Boolean),
        },
      ],
    };
  }
}
