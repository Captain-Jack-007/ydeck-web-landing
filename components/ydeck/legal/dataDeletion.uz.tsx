import { LegalContactDetails, LegalSection } from '../LegalDocument';
import { legalCompany } from '../data/legal';
import type { LegalContent } from './i18n';

const sections = [
  { id: 'overview', label: 'Umumiy ma’lumot' },
  { id: 'disconnect', label: '1-variant: Instagram’ni uzish' },
  { id: 'revoke', label: '2-variant: Meta’da ruxsatni bekor qilish' },
  { id: 'request', label: '3-variant: o‘chirishni so‘rash' },
  { id: 'account-deletion', label: 'YDeck akkauntini o‘chirish' },
  { id: 'what-happens', label: 'Keyin nima bo‘ladi' },
  { id: 'contact', label: 'Aloqa' },
] as const satisfies LegalContent['sections'];

export const dataDeletionUz: LegalContent = {
  title: 'Foydalanuvchi ma’lumotlarini o‘chirish',
  description: 'Instagram’ni qanday uzish va YDeck bilan bog‘liq ma’lumotlarni o‘chirishni qanday so‘rash.',
  sections,
  body: (
    <>
      <LegalSection id="overview" title="Umumiy ma’lumot">
        <p>
          YDeck’ni GLOBANCE GROUP LIMITED kompaniyasi («Globance», «YDeck», «biz» yoki «bizning»)
          boshqaradi. Bu sahifada foydalanuvchi yoki kompaniyaning vakolatli vakili Instagram
          integratsiyasini qanday uzishi, Meta’dagi ruxsatni qanday bekor qilishi yoki YDeck bilan
          bog‘liq ma’lumotlarni o‘chirishni qanday so‘rashi tushuntirilgan.
        </p>
        <p>
          Quyidagi variantlardan istalganidan foydalanishingiz mumkin. Integratsiyani uzish yoki
          ruxsatni bekor qilish, Meta platformasi ishlashini hisobga olgan holda, shu ruxsat orqali
          keyingi kirishni to‘xtatadi. Agar allaqachon qayta ishlangan integratsiya ma’lumotlarini ham
          o‘chirishni ko‘rib chiqishimizni istasangiz, alohida o‘chirish so‘rovini yuboring.
        </p>
      </LegalSection>

      <LegalSection id="disconnect" title="1-variant: Instagram’ni uzish">
        <p>
          Ish maydoni administratori Instagram’ni Sales Operator’dagi «Kanallar» sahifasida uzishi
          mumkin. Uzilgandan keyin YDeck yangi Instagram xabarlarini olishni to‘xtatadi va YDeck shu
          akkaunt uchun saqlagan kirish tokeni bekor qilinadi.
        </p>
        <p>
          YDeck allaqachon olgan suhbatlar uzilgandan keyin ham ish maydonida qoladi. Ularni ham
          o‘chirish uchun 3-variantdan foydalaning yoki YDeck akkauntini o‘chiring. Uzish tugmasini
          topa olmasangiz, 2- yoki 3-variantdan foydalaning.
        </p>
      </LegalSection>

      <LegalSection id="revoke" title="2-variant: Meta’da ruxsatni bekor qilish">
        <p>
          YDeck kirishini Meta yoki Instagram’ning ulangan ilovalar va biznes integratsiyalari
          sozlamalarida olib tashlashingiz yoki bekor qilishingiz mumkin. Bu sozlamalar qayerda
          joylashgani va qanday ishlashini Meta belgilaydi, shuning uchun nomlari va ularga yo‘l
          o‘zgarishi mumkin.
        </p>
        <p>
          Ruxsatni bekor qilish, Meta platformasi ishlashini hisobga olgan holda, shu Meta ruxsati
          orqali keyingi kirishni to‘xtatadi. Uning o‘zi YDeck allaqachon qayta ishlagan
          ma’lumotlarning darhol o‘chirilishini kafolatlamaydi. Bu ma’lumotlarni o‘chirishni so‘rash
          uchun 3-variantdan foydalaning.
        </p>
      </LegalSection>

      <LegalSection id="request" title="3-variant: o‘chirishni so‘rash">
        <p>
          <a href={`mailto:${legalCompany.email}`}>{legalCompany.email}</a> manziliga{' '}
          <strong>YDeck Data Deletion Request</strong> mavzusi bilan xat yuboring.
        </p>
        <p>Tegishli akkaunt va ma’lumotlarni topishimiz uchun yetarli ma’lumot yozing, masalan:</p>
        <ul>
          <li>YDeck akkauntiga bog‘langan email manzil;</li>
          <li>agar bo‘lsa, tashkilot yoki ish maydoni nomi;</li>
          <li>agar ma’lum bo‘lsa, ulangan Instagram professional akkaunti nomi yoki identifikatori;</li>
          <li>o‘chirish uchun nimani ko‘rib chiqish kerak: integratsiya ma’lumotlari, YDeck akkaunti yoki ikkalasi.</li>
        </ul>
        <p>
          <strong>
            Xatda parol, API kalitlari, kirish tokenlari, tasdiqlash kodlari yoki boshqa maxfiy
            ma’lumotlarni yubormang.
          </strong>{' '}
          Shaxsingiz yoki tegishli biznes akkaunt bo‘yicha vakolatingizni tasdiqlash uchun qo‘shimcha
          maxfiy bo‘lmagan ma’lumot so‘rashimiz mumkin.
        </p>
      </LegalSection>

      <LegalSection id="account-deletion" title="YDeck akkauntini o‘chirish">
        <p>
          YDeck’ga kirgan foydalanuvchilar o‘z YDeck akkauntini akkaunt va ma’lumotlar sozlamalarida
          o‘chirishni ham so‘rashi mumkin. Buning uchun{' '}
          <a href="/settings/account?action=delete-account">YDeck akkauntini o‘chirish</a> havolasidan
          foydalaning. Tasodifiy yoki ruxsatsiz o‘chirishdan himoya qilish uchun tasdiqlash oynasida{' '}
          <strong>DELETE</strong> so‘zini va, agar akkauntga parol o‘rnatilgan bo‘lsa, joriy parolni
          kiritish kerak. Shundan so‘ng akkaunt 30 kundan keyin o‘chiriladi. Shu 30 kun ichida tizimga
          kirib, o‘chirishni bekor qilishingiz mumkin. Undan keyin akkauntning shaxsiy ma’lumotlarini
          o‘chiramiz.
        </p>
        <p>
          O‘chirish yakunlanishidan oldin ish maydoniga egalik yoki faol pullik tarif masalasini hal
          qilish kerak bo‘lishi mumkin. Boshqa a’zolarga tegishli umumiy ish maydoni kontenti shu ish
          maydonida qolishi mumkin. To‘g‘ri o‘chirish usulini tanlashda yordam kerak bo‘lsa, bizga
          yozing.
        </p>
      </LegalSection>

      <LegalSection id="what-happens" title="Keyin nima bo‘ladi">
        <p>
          Asosli o‘chirish so‘rovlarini amaldagi qonunlarga muvofiq ko‘rib chiqamiz va bajaramiz. Avval
          so‘rov yuboruvchining shaxsi, vakolati va so‘rovga tegishli ma’lumotlarni tekshirishimiz
          mumkin. O‘chirish qo‘llansa, tegishli ma’lumotlarni ishchi tizimlardan oqilona zarur
          darajada o‘chiramiz yoki shaxssizlashtiramiz.
        </p>
        <p>
          Cheklangan ma’lumotlar zaxira nusxalarda, xavfsizlik jurnallarida, firibgarlikning oldini
          olish yozuvlarida yoki qonuniy majburiyatlar, nizolarni hal qilish va huquqlarni himoya qilish
          uchun kerakli yozuvlarda vaqtincha qolishi mumkin. Bunday ma’lumotlardan boshqa maqsadlarda
          foydalanilmaydi va ular{' '}
          <a href="/privacy?lang=uz">Maxfiylik siyosatimizga</a> muvofiq qayta ishlanadi.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Aloqa">
        <p>Ma’lumotlarni o‘chirish so‘rovlari va savollarni quyidagi manzilga yuborishingiz mumkin:</p>
        <LegalContactDetails locale="uz" />
      </LegalSection>
    </>
  ),
};
