import { contactEmail } from '../constants';
import type { Locale } from '../types';

export type LegalPageKey = 'privacy' | 'terms' | 'security';

type LegalPageCopy = {
  eyebrow: string;
  title: string;
  intro: string;
  sections: {
    title: string;
    body: string;
  }[];
};

type LegalCopy = {
  back: string;
  updated: string;
  contact: string;
  pages: Record<LegalPageKey, LegalPageCopy>;
};

export const legalCopy: Record<Locale, LegalCopy> = {
  en: {
    back: 'Back to YDeck',
    updated: 'Updated December 21, 2026',
    contact: `Questions: ${contactEmail}`,
    pages: {
      privacy: {
        eyebrow: 'Privacy policy',
        title: 'Privacy for recurring reporting work.',
        intro:
          'YDeck is being developed for teams working with sensitive report packs, source data, templates, comments, and company rules. This page explains the privacy approach for the reporting-audit form and pilot.',
        sections: [
          {
            title: 'Reporting-audit information',
            body: 'When you request a reporting-process audit, we collect the details you submit in the form, such as name, email, company, role, contact details, recurring report workflow, final report format, and reporting frequency.',
          },
          {
            title: 'Product files',
            body: 'YDeck is designed around private reporting workflows. Pilot handling of uploaded or processed report packs, source files, and templates will be explained clearly before teams are invited into the product.',
          },
          {
            title: 'Contact and deletion',
            body: `You can ask us to update or remove your waitlist information by emailing ${contactEmail} from the address used in your request.`,
          },
        ],
      },
      terms: {
        eyebrow: 'Terms',
        title: 'Pilot access terms.',
        intro:
          'YDeck is preparing a reporting-agent pilot for selected teams. These terms summarize the expected pilot relationship and will be replaced by full product terms before public launch.',
        sections: [
          {
            title: 'Pilot availability',
            body: 'Submitting the waitlist form does not guarantee access. We may invite users in stages based on fit, capacity, region, and product readiness.',
          },
          {
            title: 'Use of the service',
            body: 'Pilot users should only submit report packs, source data, and templates they have permission to use and should review any generated reporting draft before relying on it in business settings.',
          },
          {
            title: 'Changes',
            body: 'YDeck features, pricing, availability, and export options may change during the pilot as the product is tested and improved.',
          },
        ],
      },
      security: {
        eyebrow: 'Security',
        title: 'How YDeck protects your workspace.',
        intro:
          'This page explains, in plain terms, how YDeck protects company knowledge, customer conversations, and connected accounts today. We do not claim certifications we have not earned.',
        sections: [
          {
            title: 'Where data is stored',
            body: 'YDeck\'s servers and databases run on DigitalOcean in Singapore. The YDeck website and web app are hosted on Vercel. Connections to YDeck use HTTPS.',
          },
          {
            title: 'Connected accounts',
            body: 'Access tokens for connected accounts such as Instagram are kept only on YDeck\'s servers and are never sent to the browser. Disconnecting a channel revokes the stored token.',
          },
          {
            title: 'AI processing',
            body: 'For each task, YDeck sends only the text the AI model needs, such as the conversation and the relevant company knowledge, to its AI provider. Indexing uploaded files for search runs on YDeck\'s own server.',
          },
          {
            title: 'People stay in control',
            body: 'Automatic replies are off until a workspace turns them on for a channel, and the team can review any conversation and take it over at any time. Workspace roles limit who can change channels and agent settings.',
          },
          {
            title: 'Reporting a problem',
            body: `If you find a security issue, email ${contactEmail} with the details. Please do not include passwords or access tokens.`,
          },
        ],
      },
    },
  },
  ru: {
    back: 'Назад к YDeck',
    updated: 'Обновлено 21 декабря 2026',
    contact: `Вопросы: ${contactEmail}`,
    pages: {
      privacy: {
        eyebrow: 'Политика приватности',
        title: 'Приватность для регулярной отчетности.',
        intro:
          'YDeck создается для команд, которые работают с чувствительными пакетами отчетов, исходными данными, шаблонами, комментариями и правилами компании. Здесь описан подход к приватности для формы аудита и пилота.',
        sections: [
          {
            title: 'Данные аудита отчетности',
            body: 'Когда вы запрашиваете аудит отчетного процесса, мы собираем данные из формы: имя, email, компанию, роль, контакт, регулярный отчетный процесс, финальный формат отчета и частоту отчетности.',
          },
          {
            title: 'Файлы продукта',
            body: 'YDeck проектируется вокруг приватных отчетных процессов. Обработка пакетов отчетов, исходных файлов и шаблонов в пилоте будет объяснена до приглашения команд в продукт.',
          },
          {
            title: 'Контакт и удаление',
            body: `Вы можете попросить обновить или удалить данные листа ожидания, написав на ${contactEmail} с email, который использовали в заявке.`,
          },
        ],
      },
      terms: {
        eyebrow: 'Условия',
        title: 'Условия пилотного доступа.',
        intro:
          'YDeck готовит пилот отчетного агента для выбранных команд. Эти условия кратко описывают ожидаемые правила пилота и будут заменены полными условиями до публичного запуска.',
        sections: [
          {
            title: 'Доступ к пилоту',
            body: 'Отправка формы не гарантирует доступ. Мы можем приглашать пользователей поэтапно с учетом соответствия, емкости, региона и готовности продукта.',
          },
          {
            title: 'Использование сервиса',
            body: 'Пилотные пользователи должны отправлять только пакеты отчетов, исходные данные и шаблоны, которые имеют право использовать, и проверять созданный черновик отчета перед применением.',
          },
          {
            title: 'Изменения',
            body: 'Функции YDeck, цены, доступность и варианты экспорта могут меняться во время пилота по мере тестирования и улучшения продукта.',
          },
        ],
      },
      security: {
        eyebrow: 'Безопасность',
        title: 'Как YDeck защищает ваше рабочее пространство.',
        intro:
          'Здесь простыми словами описано, как YDeck сегодня защищает знания компании, диалоги с клиентами и подключенные аккаунты. Мы не заявляем о сертификациях, которых у нас нет.',
        sections: [
          {
            title: 'Где хранятся данные',
            body: 'Серверы и базы данных YDeck работают в DigitalOcean в Сингапуре. Сайт и веб-приложение YDeck размещены на Vercel. Подключение к YDeck идет по HTTPS.',
          },
          {
            title: 'Подключенные аккаунты',
            body: 'Токены доступа подключенных аккаунтов, например Instagram, хранятся только на серверах YDeck и никогда не передаются в браузер. При отключении канала сохраненный токен отзывается.',
          },
          {
            title: 'Обработка ИИ',
            body: 'Для каждой задачи YDeck отправляет провайдеру ИИ только нужный текст, например диалог и подходящие знания компании. Индексация загруженных файлов для поиска выполняется на собственном сервере YDeck.',
          },
          {
            title: 'Контроль у людей',
            body: 'Автоответы выключены, пока рабочее пространство не включит их для канала, и команда может в любой момент проверить диалог и взять его на себя. Роли в рабочем пространстве ограничивают, кто может менять каналы и настройки агента.',
          },
          {
            title: 'Сообщить о проблеме',
            body: `Если вы нашли проблему безопасности, напишите на ${contactEmail} с подробностями. Пожалуйста, не отправляйте пароли и токены доступа.`,
          },
        ],
      },
    },
  },
  uz: {
    back: 'YDeck sahifasiga qaytish',
    updated: '2026-yil 21-dekabrda yangilangan',
    contact: `Savollar: ${contactEmail}`,
    pages: {
      privacy: {
        eyebrow: 'Maxfiylik siyosati',
        title: 'Takroriy hisobot ishlari uchun maxfiylik.',
        intro:
          'YDeck sezgir report pack’lar, manba ma’lumotlari, shablonlar, izohlar va kompaniya qoidalari bilan ishlaydigan jamoalar uchun ishlab chiqilmoqda.',
        sections: [
          {
            title: 'Hisobot auditi ma’lumotlari',
            body: 'Hisobot jarayoni auditini so‘raganingizda formadagi ism, email, kompaniya, rol, kontakt, takroriy hisobot jarayoni, yakuniy hisobot formati va hisobot davriyligi kabi ma’lumotlarni olamiz.',
          },
          {
            title: 'Mahsulot fayllari',
            body: 'YDeck maxfiy hisobot jarayonlari atrofida loyihalanmoqda. Pilotdagi report pack’lar, manba fayllari va shablonlarni qayta ishlash tartibi jamoalar mahsulotga kirishidan oldin tushuntiriladi.',
          },
          {
            title: 'Kontakt va o‘chirish',
            body: `Ariza ma’lumotlarini yangilash yoki o‘chirish uchun arizada ishlatgan emailingizdan ${contactEmail} manziliga yozishingiz mumkin.`,
          },
        ],
      },
      terms: {
        eyebrow: 'Shartlar',
        title: 'Pilotga kirish shartlari.',
        intro:
          'YDeck tanlangan jamoalar uchun hisobot agenti pilotini tayyorlamoqda. Bu sahifa pilot munosabatini qisqacha tushuntiradi va ommaviy ishga tushirishdan oldin to‘liq shartlar bilan almashtiriladi.',
        sections: [
          {
            title: 'Pilot mavjudligi',
            body: 'Ariza formasini yuborish pilotga kirishni kafolatlamaydi. Foydalanuvchilarni moslik, imkoniyat, region va mahsulot tayyorligiga qarab bosqichma-bosqich taklif qilamiz.',
          },
          {
            title: 'Servisdan foydalanish',
            body: 'Pilot foydalanuvchilar faqat foydalanishga ruxsat bor report pack’lar, manba ma’lumotlari va shablonlarni yuborishi hamda yaratilgan hisobot loyihasini biznesda ishlatishdan oldin tekshirishi kerak.',
          },
          {
            title: 'O‘zgarishlar',
            body: 'YDeck funksiyalari, narxlari, mavjudligi va eksport variantlari pilot davomida test va yaxshilash jarayonida o‘zgarishi mumkin.',
          },
        ],
      },
      security: {
        eyebrow: 'Xavfsizlik',
        title: 'YDeck ish maydoningizni qanday himoya qiladi.',
        intro:
          'Bu sahifa YDeck bugun kompaniya bilimlari, mijozlar bilan suhbatlar va ulangan akkauntlarni qanday himoya qilishini oddiy so‘zlar bilan tushuntiradi. Bizda yo‘q sertifikatlarni da’vo qilmaymiz.',
        sections: [
          {
            title: 'Ma’lumotlar qayerda saqlanadi',
            body: 'YDeck serverlari va ma’lumotlar bazalari Singapurdagi DigitalOcean’da ishlaydi. YDeck sayti va veb-ilovasi Vercel’da joylashgan. YDeck’ga ulanish HTTPS orqali bo‘ladi.',
          },
          {
            title: 'Ulangan akkauntlar',
            body: 'Instagram kabi ulangan akkauntlarning kirish tokenlari faqat YDeck serverlarida saqlanadi va brauzerga hech qachon yuborilmaydi. Kanal uzilganda saqlangan token bekor qilinadi.',
          },
          {
            title: 'AI orqali qayta ishlash',
            body: 'Har bir vazifa uchun YDeck AI provayderiga faqat kerakli matnni, masalan suhbat va tegishli kompaniya bilimlarini yuboradi. Yuklangan fayllarni qidiruv uchun indekslash YDeck’ning o‘z serverida bajariladi.',
          },
          {
            title: 'Nazorat odamlarda',
            body: 'Ish maydoni kanal uchun yoqmaguncha avtomatik javoblar o‘chiq turadi, jamoa esa istalgan suhbatni istalgan paytda ko‘rib chiqib, o‘z qo‘liga olishi mumkin. Ish maydonidagi rollar kanallar va agent sozlamalarini kim o‘zgartira olishini cheklaydi.',
          },
          {
            title: 'Muammo haqida xabar berish',
            body: `Xavfsizlik muammosini topsangiz, tafsilotlari bilan ${contactEmail} manziliga yozing. Iltimos, parol va kirish tokenlarini yubormang.`,
          },
        ],
      },
    },
  },
};

export function isLegalPageKey(value: string): value is LegalPageKey {
  return value === 'privacy' || value === 'terms' || value === 'security';
}
