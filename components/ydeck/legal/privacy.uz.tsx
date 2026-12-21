import { LegalContactDetails, LegalSection } from '../LegalDocument';
import { legalCompany } from '../data/legal';
import type { LegalContent } from './i18n';

const sections = [
  { id: 'introduction', label: 'Kirish' },
  { id: 'information-we-collect', label: 'Qanday ma’lumotlarni yig‘amiz' },
  { id: 'how-we-use-information', label: 'Ma’lumotlardan qanday foydalanamiz' },
  { id: 'ai-processing', label: 'AI va avtomatik qayta ishlash' },
  { id: 'company-files', label: 'Kompaniya bilimlari va fayllar' },
  { id: 'instagram-meta-data', label: 'Instagram va Meta platformasi ma’lumotlari' },
  { id: 'voice-agent', label: 'Voice Agent va telefon qo‘ng‘iroqlari' },
  { id: 'service-providers', label: 'Xizmat ko‘rsatuvchilar' },
  { id: 'sharing', label: 'Ma’lumotlarni uzatish' },
  { id: 'retention', label: 'Ma’lumotlarni saqlash' },
  { id: 'deletion', label: 'Ma’lumotlarni o‘chirish' },
  { id: 'security', label: 'Ma’lumotlar xavfsizligi' },
  { id: 'international', label: 'Xalqaro qayta ishlash' },
  { id: 'rights', label: 'Sizning huquqlaringiz' },
  { id: 'children', label: 'Bolalar maxfiyligi' },
  { id: 'changes', label: 'Siyosatdagi o‘zgarishlar' },
  { id: 'contact', label: 'Aloqa' },
] as const satisfies LegalContent['sections'];

export const privacyUz: LegalContent = {
  title: 'Maxfiylik siyosati',
  description: 'YDeck ma’lumotlar bilan qanday ishlashi va ularni qanday himoya qilishi.',
  sections,
  body: (
    <>
      <LegalSection id="introduction" title="Kirish">
        <p>
          YDeck’ni Gonkongda ro‘yxatdan o‘tgan GLOBANCE GROUP LIMITED kompaniyasi («Globance»,
          «YDeck», «biz» yoki «bizning») boshqaradi. YDeck — bu kompaniyalar o‘z bilimlariga tayanib
          ishlaydigan AI agentlardan foydalanadigan ish maydoni. Bugun bular: ulangan kanallarda,
          masalan Instagram’da mijozlar xabarlariga javob beradigan Sales Agent va kompaniya jamoasi
          suhbatlarni ko‘rib chiqadigan hamda o‘z qo‘liga oladigan Sales Operator. Mijozlarning
          telefon qo‘ng‘iroqlariga javob beradigan Voice Agent tayyorlanmoqda.
        </p>
        <p>
          Ushbu Maxfiylik siyosati YDeck’ga kirganingizda, akkaunt yaratganingizda, xizmatlarimizdan
          foydalanganingizda yoki ruxsat berilgan tashqi xizmatni ulaganingizda shaxsiy va biznes
          ma’lumotlarini qanday yig‘ishimiz, qayta ishlashimiz, saqlashimiz, ishlatishimiz,
          uzatishimiz va o‘chirishimizni tushuntiradi. U YDeck kompaniya uchun qayta ishlaydigan
          kompaniya mijozlari haqidagi ma’lumotlarni ham qamrab oladi, masalan mijoz Sales Agent’dan
          foydalanadigan kompaniyaga Instagram’da yozganda.
        </p>
        <p>
          YDeck mijozlar bilan suhbatlar, kompaniya bilimlari yoki qo‘ng‘iroq ma’lumotlarini qayta
          ishlaganda, ularni nima maqsadda qayta ishlashni kompaniya belgilaydi, YDeck esa ularni
          kompaniya topshirig‘i bilan qayta ishlaydi. Qonun talab qilsa, kompaniya o‘z mijozlariga
          YDeck’dan qanday foydalanishini aytishi shart.
        </p>
      </LegalSection>

      <LegalSection id="information-we-collect" title="Qanday ma’lumotlarni yig‘amiz">
        <p>
          Yig‘iladigan ma’lumotlar siz foydalanadigan funksiyalarga, o‘zingiz bergan ma’lumotlarga va
          siz ruxsat bergan integratsiyalarga bog‘liq. Quyidagilarning hammasini har bir
          foydalanuvchidan yig‘maymiz.
        </p>

        <h3>Akkaunt va kompaniya ma’lumotlari</h3>
        <p>YDeck akkaunti yoki ish maydonini yaratganingizda yoki boshqarganingizda quyidagilarni qayta ishlashimiz mumkin:</p>
        <ul>
          <li>ismingiz, ko‘rinadigan ismingiz, email manzilingiz va profil rasmingiz;</li>
          <li>tashkilot, ish maydoni, a’zolik va rol haqidagi ma’lumotlar;</li>
          <li>kirish usuli, akkaunt holati va seans ma’lumotlari;</li>
          <li>til, hudud va vaqt mintaqasi kabi sozlamalar.</li>
        </ul>

        <h3>Kompaniya bilimlari</h3>
        <p>
          Kompaniya YDeck’ga o‘z mahsulotlari, xizmatlari, narxlari, qoidalari va tasdiqlangan
          javoblari haqidagi ma’lumotni qo‘lda kiritib yoki hujjat va jadval kabi fayllarni yuklab
          berishi mumkin. YDeck agentlari mijozlar savollariga javob berish uchun shu kompaniya
          bilimlaridan foydalanadi. Nimani yuklashni kompaniya o‘zi hal qiladi va uni o‘zgartirishi
          yoki o‘chirishi mumkin.
        </p>

        <h3>Mijozlar bilan suhbatlar</h3>
        <p>
          Kompaniya kanalni ulaganda YDeck shu kanaldagi suhbatlarni qayta ishlaydi: kiruvchi
          xabarlar, Sales Agent yoki kompaniya jamoasi yuborgan javoblar, xabar metama’lumotlari va
          Sales Agent suhbatdan yozib oladigan mijoz ma’lumotlari, masalan mijozning qiziqishi, jamoa
          hajmi yoki keyingi qadam.
        </p>

        <h3>Integratsiya ma’lumotlari</h3>
        <p>
          Agar siz o‘z xohishingiz bilan Instagram kabi tashqi xizmatni ulasangiz, YDeck shu xizmatga
          berishga ruxsat bergan ma’lumotlaringizni olishi mumkin. Instagram professional akkaunti
          uchun bunga berilgan ruxsatlarga qarab quyidagilar kirishi mumkin:
        </p>
        <ul>
          <li>Instagram professional akkaunti identifikatorlari va akkaunt yoki profil ma’lumotlari;</li>
          <li>suhbat identifikatorlari, kiruvchi xabarlar va xabar metama’lumotlari;</li>
          <li>ulangan kompaniya nomidan YDeck orqali yuborilgan xabarlar;</li>
          <li>ruxsat berilgan ulanishni o‘rnatish va saqlash uchun kerakli ma’lumotlar.</li>
        </ul>
        <p>
          YDeck faqat foydalanuvchi ruxsati va tegishli Meta API’lari bilan ruxsat etilgan
          ma’lumotlarga kiradi.
        </p>

        <h3>OAuth va kirish ma’lumotlari</h3>
        <p>
          Integratsiyalar uchun OAuth kirish tokenlari yoki shunga o‘xshash ma’lumotlar kerak bo‘lishi
          mumkin. Biz ulardan faqat mijoz ruxsat bergan integratsiyalarni o‘rnatish, saqlash va
          ishlatish uchun foydalanamiz, integratsiya uzilganda esa saqlangan nusxani bekor qilamiz.
        </p>

        <h3>To‘lov va foydalanish ma’lumotlari</h3>
        <p>
          YDeck AI ishi uchun kreditlarda haq oladi. Biz ish maydoni oladigan va sarflaydigan
          kreditlarni, uning tarifini, sinov muddatini hamda hisob-faktura va to‘lovlar uchun kerakli
          yozuvlarni hisobga olamiz. To‘lov kartalarining to‘liq raqamlarini YDeck serverlarida
          saqlamaymiz.
        </p>

        <h3>Texnik va foydalanish ma’lumotlari</h3>
        <p>
          YDeck’dan foydalanganingizda xizmat yaratadigan texnik ma’lumotlarni qayta ishlashimiz
          mumkin: brauzer yoki qurilma ma’lumotlari, IP manzil, seans va xavfsizlik hodisalari, vaqt
          belgilari, funksiyalardan foydalanish, so‘rov identifikatorlari, ilova jurnallari va xato
          jurnallari. YDeck foydalanuvchilarni tizimga kiritish, seanslarni himoya qilish va til kabi
          sozlamalarni eslab qolish uchun zarur cookie fayllari va shunga o‘xshash texnologiyalardan
          foydalanadi. Reklama cookie fayllaridan foydalanmaymiz.
        </p>
      </LegalSection>

      <LegalSection id="how-we-use-information" title="Ma’lumotlardan qanday foydalanamiz">
        <p>Biz ma’lumotlardan quyidagilar uchun foydalanishimiz mumkin:</p>
        <ul>
          <li>YDeck funksiyalarini taqdim etish, qo‘llab-quvvatlash va yaxshilash;</li>
          <li>akkauntlar yaratish, foydalanuvchilarni tekshirish va ish maydonlarini boshqarish;</li>
          <li>AI agentlar ishini ta’minlash va mijoz so‘ragan vazifalarni bajarish;</li>
          <li>mijoz ruxsat bergan tashqi xizmatlarni ulash va qo‘llab-quvvatlash;</li>
          <li>mijozlar xabarlarini qabul qilish va kompaniyalarga ularga javob berish imkonini berish;</li>
          <li>suhbat konteksti, mijoz ma’lumotlari va tegishli biznes jarayonlarini saqlash;</li>
          <li>kredit sarfini hisoblash, sinov muddati va tariflarni yuritish va foydalanish haqida xabar yuborish;</li>
          <li>xatolarni aniqlash, ishonchlilikni kuzatish va yordam ko‘rsatish;</li>
          <li>akkauntlarni himoya qilish, suiiste’molni aniqlash va xavfsizlik tahdidlariga javob berish;</li>
          <li>amaldagi qonunlarga rioya qilish va kelishuvlarimiz bajarilishini ta’minlash.</li>
        </ul>
        <p>
          Biz kompaniyaning mijozlar bilan suhbatlari, kompaniya bilimlari yoki qo‘ng‘iroq
          ma’lumotlaridan boshqa mijozlar ham foydalanadigan AI modellarni o‘qitish uchun
          foydalanmaymiz.
        </p>
      </LegalSection>

      <LegalSection id="ai-processing" title="AI va avtomatik qayta ishlash">
        <p>
          YDeck AI modellaridan mijozlar xabarlarini o‘qish, javoblarni tayyorlash va yuborish,
          mijozga nima kerakligini tushunish, mijoz ma’lumotlarini yozib olish, kompaniya bilimlari
          asosida savollarga javob berish va suhbatlarni qisqacha jamlash uchun foydalanadi.
        </p>
        <p>
          Buning uchun YDeck har bir vazifa uchun kerakli matnni, masalan suhbat tarixi va tegishli
          kompaniya bilimlarini, <a href="#service-providers">Xizmat ko‘rsatuvchilar</a> bo‘limidagi
          AI model provayderiga yuboradi. YDeck’ning asosiy AI provayderi — DeepSeek. DeepSeek ishlamay
          qolsa, xuddi shu so‘rov Qwen (Alibaba Cloud) yoki OpenAI’ga yuborilishi mumkin. Bu
          provayderlar natija qaytarish uchun matnni qayta ishlaydi.
        </p>
        <p>
          Kompaniya yoqmaguncha kanalda avtomatik javoblar o‘chiq turadi, kompaniya jamoasi esa
          istalgan suhbatni istalgan paytda ko‘rib chiqib, o‘z qo‘liga olishi mumkin. AI javoblari
          to‘liq bo‘lmasligi yoki noto‘g‘ri bo‘lishi mumkin, va kompaniyalar bu javoblardan o‘z ishi
          hamda muloqotida qanday foydalanishi uchun javobgar.
        </p>
      </LegalSection>

      <LegalSection id="company-files" title="Kompaniya bilimlari va fayllar">
        <p>
          Kompaniya yuklagan fayllar YDeck serverlarida saqlanadi. Fayl bo‘yicha qidirish mumkin
          bo‘lishi uchun YDeck uni qismlarga bo‘ladi va YDeck’ning o‘z serverida ishlaydigan qidiruv
          modeli bilan indekslaydi. Bu bosqichda fayl tashqi provayderga yuborilmaydi.
        </p>
        <p>
          YDeck fayldan o‘rganganda, masalan mahsulotlar, narxlar va ko‘p beriladigan savollarga
          javoblarni ajratib olish uchun, fayl matnini AI model provayderiga qismlab yuboradi. Sales
          Agent mijozga javob berganda savolga tegishli qismlar suhbat bilan birga AI model
          provayderiga yuboriladi.
        </p>
        <p>
          Kompaniyalar agentlarga mijozlarga javob berish uchun kerak bo‘lmagan ma’lumotlarni, masalan
          parollar, to‘lov kartasi raqamlari yoki boshqa odamlarning nozik shaxsiy ma’lumotlarini
          yuklamasligi kerak.
        </p>
      </LegalSection>

      <LegalSection id="instagram-meta-data" title="Instagram va Meta platformasi ma’lumotlari">
        <p>
          Kompaniya o‘zi Instagram professional akkauntini ulashni tanlamaguncha YDeck Instagram
          akkauntiga kirmaydi. Kompaniya Meta’ning rasmiy avtorizatsiyasi — Instagram Login orqali
          ulanadi, YDeck esa faqat Sales Agent uchun kerakli ruxsatlarni so‘raydi: akkauntning asosiy
          ma’lumotlarini o‘qish hamda shaxsiy xabarlarni qabul qilish va yuborish.
        </p>
        <p>
          Ruxsat berilgan Instagram ma’lumotlaridan faqat xabarlar va tegishli Sales Agent
          funksiyalari uchun foydalanamiz: mijozlar bilan suhbatlarni qabul qilish, ko‘rsatish,
          tartibga solish, ularga javob berish va mijoz ma’lumotlarini yozib olish. Sales Agent javob
          berishi uchun xabar matni yuqorida aytilgan AI model provayderiga yuboriladi.
        </p>
        <p>
          <strong>YDeck Instagram xabarlari ma’lumotlarini sotmaydi.</strong> Biz Meta platformasi
          ma’lumotlaridan reklama uchun, reklama profillarini yaratish yoki boshqa mijozlar ham
          foydalanadigan AI modellarni o‘qitish uchun foydalanmaymiz, ularni reklama beruvchilar yoki
          ma’lumot brokerlariga sotmaymiz va bermaymiz.
        </p>
        <p>
          Kompaniya Instagram’ni YDeck kanal sozlamalarida uzishi yoki YDeck kirishini Instagram
          sozlamalarida bekor qilishi mumkin. Har ikkala holatda YDeck yangi xabarlarni olishni
          to‘xtatadi va YDeck saqlagan kirish tokeni bekor qilinadi. Allaqachon olingan suhbatlar
          kompaniya akkauntini o‘chirmaguncha yoki ularni o‘chirishni bizdan so‘ramaguncha ish
          maydonida qoladi. Bu{' '}
          <a href="/data-deletion?lang=uz">Foydalanuvchi ma’lumotlarini o‘chirish</a> sahifasida
          tushuntirilgan.
        </p>
        <p>Meta YDeck’ga homiylik qilmaydi va uni ma’qullamaydi.</p>
      </LegalSection>

      <LegalSection id="voice-agent" title="Voice Agent va telefon qo‘ng‘iroqlari">
        <p>
          Voice Agent kompaniya bilimlariga tayanib, uning mijozlari telefon qo‘ng‘iroqlariga javob
          beradi. U tayyorlanmoqda va hali hamma uchun mavjud emas. Kompaniya undan foydalanganda:
        </p>
        <ul>
          <li>
            qo‘ng‘iroq qiluvchining nutqi matnga, agent javoblari esa nutqqa{' '}
            <a href="#service-providers">Xizmat ko‘rsatuvchilar</a> bo‘limidagi nutq provayderlari
            orqali aylantiriladi;
          </li>
          <li>
            kompaniya qo‘ng‘iroqni ko‘rib chiqishi va mijoz bilan ishni davom ettirishi uchun har bir
            qo‘ng‘iroq matni qo‘ng‘iroq qiluvchining telefon raqami va qo‘ng‘iroq vaqti bilan birga
            saqlanadi;
          </li>
          <li>
            ovoz yozib olish sukut bo‘yicha o‘chiq. Qo‘ng‘iroqlar faqat bu imkoniyat paydo bo‘lgach,
            kompaniya yozib olishni yoqsagina yoziladi, va qonun talab qilsa, qo‘ng‘iroq qiluvchilarni
            ogohlantirish hamda ularning roziligini olish uchun kompaniya javobgar.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="service-providers" title="Xizmat ko‘rsatuvchilar">
        <p>
          YDeck ishlashi uchun quyidagi xizmat ko‘rsatuvchilardan foydalanamiz. Har biri faqat o‘z
          vazifasi uchun kerakli ma’lumotni oladi.
        </p>
        <ul>
          <li>
            <strong>DigitalOcean</strong> YDeck serverlari va ma’lumotlar bazalarini Singapurda
            joylashtiradi.
          </li>
          <li>
            <strong>Vercel</strong> YDeck sayti va veb-ilovasini joylashtiradi.
          </li>
          <li>
            <strong>DeepSeek</strong> — YDeck’ning asosiy AI model provayderi.{' '}
            <strong>Qwen (Alibaba Cloud)</strong> va <strong>OpenAI</strong> DeepSeek ishlamay qolganda
            ishlatiladi.
          </li>
          <li>
            <strong>Aisha</strong> va <strong>VoiceLab</strong> Voice Agent uchun nutqni matnga va
            matnni nutqqa aylantiradi.
          </li>
          <li>
            <strong>Resend</strong> kirish, tasdiqlash va akkaunt bo‘yicha xatlarni yuboradi.
          </li>
          <li>
            <strong>Meta</strong> Instagram’ni ulagan kompaniyalar uchun Instagram xabarlarini yetkazadi
            va yuboradi.
          </li>
          <li>
            O‘zbekistondagi mahalliy to‘lov tizimlari, masalan <strong>Payme</strong> va{' '}
            <strong>Click</strong>, pullik tariflar va kredit paketlari uchun to‘lovlarni qayta
            ishlaydi. Ular siz ularda kiritgan to‘lov ma’lumotlarini oladi, YDeck esa to‘lov natijasini
            oladi.
          </li>
        </ul>
        <p>
          Shaxsiy ma’lumotlarni qayta ishlaydigan provayderni qo‘shsak yoki almashtirsak, bu ro‘yxatni
          yangilaymiz.
        </p>
      </LegalSection>

      <LegalSection id="sharing" title="Ma’lumotlarni uzatish">
        <p>Biz ma’lumotlarni faqat oqilona zarur bo‘lgan hollarda quyidagilarga beramiz:</p>
        <ul>
          <li>yuqorida sanab o‘tilgan xizmat ko‘rsatuvchilarga;</li>
          <li>mijoz o‘zi tanlagan integratsiyalar va tashqi xizmatlarga;</li>
          <li>oshkor qilish oqilona zarur bo‘lganda professional maslahatchilarga;</li>
          <li>qonun talab qilganda sudlar, tartibga soluvchilar, huquqni muhofaza qiluvchi va boshqa organlarga.</li>
        </ul>
        <p>
          Shuningdek, korporativ bitim munosabati bilan, tegishli maxfiylik va qonun talablariga rioya
          qilgan holda, ma’lumotlarni oshkor qilishimiz mumkin.
        </p>
        <p>
          <strong>
            YDeck shaxsiy ma’lumotlarni yoki Instagram xabarlari mazmunini reklama beruvchilar yoki
            ma’lumot brokerlariga sotmaydi.
          </strong>
        </p>
      </LegalSection>

      <LegalSection id="retention" title="Ma’lumotlarni saqlash">
        <p>
          Kompaniya ularni ertaroq o‘chirmasa, akkaunt, ish maydoni, kompaniya bilimlari va suhbatlar
          ma’lumotlarini akkaunt yoki ish maydoni mavjud ekan saqlaymiz. Kirish va tasdiqlash kodlari
          kabi qisqa muddatli xavfsizlik yozuvlari avtomatik ravishda, odatda bir kun ichida
          o‘chiriladi. To‘lov yozuvlari soliq va buxgalteriya qonunlari talab qilgan muddat davomida
          saqlanadi.
        </p>
        <p>
          O‘chirilgandan keyin cheklangan ma’lumotlar zaxira nusxalar va xavfsizlik jurnallarida ular
          almashtirilgunga qadar qisqa vaqt qolishi mumkin. Bunday ma’lumotlardan boshqa hech qanday
          maqsadda foydalanmaymiz.
        </p>
      </LegalSection>

      <LegalSection id="deletion" title="Ma’lumotlarni o‘chirish">
        <p>
          Shaxsiy ma’lumotlaringizni yoki ruxsat berilgan integratsiya ma’lumotlarini o‘chirishni{' '}
          <a href={`mailto:${legalCompany.email}`}>{legalCompany.email}</a> manziliga yozib so‘rashingiz
          mumkin. Meta va Instagram ma’lumotlari bo‘yicha ko‘rsatmalar{' '}
          <a href="/data-deletion?lang=uz">Foydalanuvchi ma’lumotlarini o‘chirish</a> sahifasida.
        </p>
        <p>
          YDeck’ga kirgan foydalanuvchilar akkauntini o‘zlari ham o‘chirishi mumkin. Buning uchun{' '}
          <a href="/settings/account?action=delete-account">YDeck akkauntini o‘chirish</a> havolasidan
          foydalaning. Sizdan tasdiqlash va, agar parol o‘rnatilgan bo‘lsa, uni kiritish so‘raladi.
          Shundan so‘ng akkaunt 30 kundan keyin o‘chiriladi, va shu 30 kun ichida tizimga kirib,
          o‘chirishni bekor qilishingiz mumkin. Undan keyin akkauntning shaxsiy ma’lumotlarini
          o‘chiramiz. Umumiy ish maydoniga egalik qiladigan akkaunt avval egalikni boshqaga berishi
          kerak bo‘lishi mumkin.
        </p>
      </LegalSection>

      <LegalSection id="security" title="Ma’lumotlar xavfsizligi">
        <p>
          Ma’lumotlarni ruxsatsiz kirish, o‘zgartirish, oshkor qilish, yo‘qotish yoki yo‘q qilishdan
          himoya qilish uchun ma’muriy, tashkiliy va texnik choralarni qo‘llaymiz, jumladan
          shifrlangan ulanishlar va faqat serverlarimizda saqlanadigan kirish tokenlari. Batafsil
          ma’lumot <a href="/security?lang=uz">Xavfsizlik</a> sahifasida.
        </p>
        <p>
          Ma’lumotlarni uzatish yoki saqlashning hech bir usuli to‘liq xavfsiz bo‘la olmaydi.
          Foydalanuvchilar o‘z kirish ma’lumotlarini himoya qilish va ruxsatsiz kirishdan shubha
          qilsa, darhol bizga xabar berish uchun javobgar.
        </p>
      </LegalSection>

      <LegalSection id="international" title="Xalqaro qayta ishlash">
        <p>
          YDeck asosan O‘zbekiston va Markaziy Osiyodagi kompaniyalar bilan ishlaydi. Serverlarimiz
          Singapurda joylashgan, ayrim xizmat ko‘rsatuvchilar, jumladan AI model provayderlari esa
          ma’lumotlarni boshqa mamlakatlarda, shu jumladan Xitoy va AQShda qayta ishlaydi. YDeck’dan
          foydalanadigan kompaniyalar bizga ushbu siyosatdagi maqsadlar uchun ma’lumotlarni shu
          mamlakatlarga uzatishni topshiradi. Amaldagi qonun talab qilsa, bunday uzatishda tegishli
          himoya choralarini qo‘llaymiz.
        </p>
      </LegalSection>

      <LegalSection id="rights" title="Sizning huquqlaringiz">
        <p>
          Yashash joyingizga qarab, amaldagi qonun sizga ma’lum huquqlarni berishi mumkin, jumladan
          ma’lumotlarga kirish, ularni tuzatish, o‘chirish, qayta ishlashni cheklash, e’tiroz
          bildirish, qayta ishlash roziligingizga asoslangan bo‘lsa rozilikni qaytarib olish va qonun
          nazarda tutgan hollarda ma’lumotlarni ko‘chirish.
        </p>
        <p>
          So‘rov yuborish uchun <a href={`mailto:${legalCompany.email}`}>{legalCompany.email}</a>{' '}
          manziliga yozing. Agar so‘rov YDeck’dan foydalanadigan kompaniya bilan yozishmangiz haqida
          bo‘lsa, masalan unga Instagram’da yozgan xabaringiz, shu kompaniyaga to‘g‘ridan-to‘g‘ri ham
          murojaat qilishingiz mumkin. So‘rovni bajarishdan oldin shaxsingiz yoki vakolatingizni
          tasdiqlashimiz kerak bo‘lishi mumkin.
        </p>
      </LegalSection>

      <LegalSection id="children" title="Bolalar maxfiyligi">
        <p>
          YDeck biznes uchun xizmat, YDeck akkauntlari esa 18 yosh va undan katta shaxslar uchun.
          YDeck akkauntlari orqali bolalarning shaxsiy ma’lumotlarini ataylab yig‘maymiz. Agar bola
          YDeck’ga shaxsiy ma’lumot bergan deb hisoblasangiz, vaziyatni ko‘rib chiqishimiz uchun biz
          bilan bog‘laning.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Siyosatdagi o‘zgarishlar">
        <p>
          YDeck, amaldagi qonunlar yoki ma’lumotlar bilan ishlash tartibimiz o‘zgarganda ushbu
          Maxfiylik siyosatini yangilashimiz mumkin. Yangilangan siyosat shu sahifada yangi sana bilan
          joylanadi. Qonun talab qilsa, muhim o‘zgarishlar haqida qo‘shimcha xabar beramiz.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Aloqa">
        <p>Maxfiylik masalalari, huquqlar bo‘yicha va ma’lumotlarni o‘chirish so‘rovlari uchun murojaat qiling:</p>
        <LegalContactDetails locale="uz" />
      </LegalSection>
    </>
  ),
};
