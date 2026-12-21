import { LegalContactDetails, LegalSection } from '../LegalDocument';
import type { LegalContent } from './i18n';

const sections = [
  { id: 'acceptance', label: 'Shartlarni qabul qilish' },
  { id: 'about', label: 'YDeck haqida' },
  { id: 'accounts', label: 'Akkaunt uchun javobgarlik' },
  { id: 'authorized-use', label: 'Biznes va ruxsat etilgan foydalanish' },
  { id: 'integrations', label: 'Tashqi integratsiyalar' },
  { id: 'instagram-sales-agent', label: 'Instagram’dagi Sales Agent' },
  { id: 'voice-agent', label: 'Voice Agent' },
  { id: 'ai-content', label: 'AI yaratgan kontent' },
  { id: 'prohibited-uses', label: 'Taqiqlangan foydalanish' },
  { id: 'customer-content', label: 'Mijoz kontenti va ma’lumotlari' },
  { id: 'intellectual-property', label: 'Intellektual mulk' },
  { id: 'availability', label: 'Mavjudlik va o‘zgarishlar' },
  { id: 'fees', label: 'Kreditlar, sinov muddati va to‘lovlar' },
  { id: 'termination', label: 'To‘xtatish va tugatish' },
  { id: 'disclaimers', label: 'Kafolatlardan voz kechish' },
  { id: 'liability', label: 'Javobgarlikni cheklash' },
  { id: 'indemnity', label: 'Zararni qoplash' },
  { id: 'law', label: 'Amaldagi huquq' },
  { id: 'changes', label: 'Shartlardagi o‘zgarishlar' },
  { id: 'contact', label: 'Aloqa' },
] as const satisfies LegalContent['sections'];

export const termsUz: LegalContent = {
  title: 'Foydalanish shartlari',
  description: 'YDeck’ga kirish va undan foydalanish shartlari.',
  sections,
  body: (
    <>
      <LegalSection id="acceptance" title="Shartlarni qabul qilish">
        <p>
          Ushbu Foydalanish shartlari («Shartlar») siz bilan Gonkongda ro‘yxatdan o‘tgan GLOBANCE
          GROUP LIMITED («Globance», «YDeck», «biz» yoki «bizning») o‘rtasidagi kelishuvdir. YDeck’ga
          kirib yoki undan foydalanib, siz ushbu Shartlarni qabul qilasiz. Agar YDeck’dan tashkilot
          uchun foydalansangiz, uning nomidan ushbu Shartlarni qabul qilishga vakolatingiz borligini
          tasdiqlaysiz.
        </p>
        <p>
          Agar ushbu Shartlarga rozi bo‘lmasangiz, xizmatdan foydalanmang. Korporativ joriy etish,
          pullik tarif yoki alohida integratsiyaga qo‘shimcha yozma shartlar qo‘llanishi mumkin. Agar
          ular ushbu Shartlarga zid bo‘lsa, tegishli xizmat uchun aniqroq yozma shartlar amal qiladi.
        </p>
      </LegalSection>

      <LegalSection id="about" title="YDeck haqida">
        <p>
          YDeck — kompaniyalar o‘z bilimlariga tayanib ishlaydigan AI agentlardan foydalanadigan ish
          maydoni. Xizmatni GLOBANCE GROUP LIMITED boshqaradi. Bugun YDeck ulangan kanallarda, masalan
          Instagram’da mijozlar xabarlariga javob beradigan Sales Agent’ni va kompaniya jamoasi
          suhbatlarni ko‘rib chiqadigan hamda o‘z qo‘liga oladigan Sales Operator’ni taqdim etadi.
          Voice Agent, boshqa agentlar va Telegram kabi boshqa kanallar tayyorlanmoqda va hali hamma
          uchun mavjud emas.
        </p>
        <p>
          Ayrim funksiyalar faqat muayyan tariflar yoki hududlarda mavjud bo‘lishi mumkin. Mahsulot
          tavsifi har bir funksiya har bir foydalanuvchiga mavjudligini kafolatlamaydi.
        </p>
      </LegalSection>

      <LegalSection id="accounts" title="Akkaunt uchun javobgarlik">
        <p>Siz quyidagilar uchun javobgarsiz:</p>
        <ul>
          <li>akkaunt va tashkilot haqida aniq va dolzarb ma’lumot berish;</li>
          <li>parollar, kirish usullari, kirish tokenlari va qurilmalarni himoya qilish;</li>
          <li>akkauntingiz orqali bajarilgan barcha harakatlar, bizning qoidabuzarligimiz sabab bo‘lgan hollar bundan mustasno;</li>
          <li>ruxsatsiz foydalanish yoki xavfsizlik hodisasidan shubha qilsangiz, bizga darhol xabar berish;</li>
          <li>xodimlar, pudratchilar va boshqa ruxsat berilgan foydalanuvchilar ushbu Shartlarga rioya qilishini ta’minlash.</li>
        </ul>
        <p>
          Kirish ma’lumotlarini akkaunt nazoratini chetlab o‘tadigan tarzda boshqalarga bermang va
          begona shaxsga akkauntingizdan foydalanishga yo‘l qo‘ymang.
        </p>
      </LegalSection>

      <LegalSection id="authorized-use" title="Biznes va ruxsat etilgan foydalanish">
        <p>
          Faqat shu maqsadda foydalanishga ruxsatingiz bor tizimlar, akkauntlar, kontent va
          ma’lumotlarni ulashingiz yoki yuborishingiz mumkin. YDeck’ga tashkilotingiz nomidan
          ma’lumotlarni qayta ishlashni topshirish uchun barcha ruxsatlar va qonuniy asoslarga ega
          bo‘lishingiz kerak.
        </p>
        <p>Quyidagilarni ulash mumkin emas:</p>
        <ul>
          <li>boshqa shaxsning Instagram yoki boshqa akkauntini ruxsatsiz;</li>
          <li>kompaniya tizimlari yoki biznes ma’lumotlarini ruxsatsiz;</li>
          <li>kirish yoki qayta ishlashga huquqingiz bo‘lmagan maxfiy tizimlar yoki ma’lumotlarni.</li>
        </ul>
      </LegalSection>

      <LegalSection id="integrations" title="Tashqi integratsiyalar">
        <p>
          YDeck Instagram, Meta platformalari va siz tanlagan boshqa biznes tizimlari yoki API’lar
          bilan ulanishi mumkin. Bu xizmatlardan foydalanishingiz tegishli uchinchi tomonning
          shartlari, qoidalari, ruxsatlari va texnik cheklovlariga bo‘ysunadi.
        </p>
        <p>
          Biz tashqi xizmatlarning mavjudligi, ruxsat berish qarorlari, API ishlashi yoki qoidalar
          o‘zgarishini nazorat qilmaymiz. Uchinchi tomon kirishni o‘zgartirsa yoki bekor qilsa,
          integratsiya cheklanishi, uzilishi yoki to‘xtatilishi mumkin. Integratsiya mavjudligi Meta
          yoki boshqa integratsiya provayderi YDeck’ni ma’qullaganini anglatmaydi.
        </p>
      </LegalSection>

      <LegalSection id="instagram-sales-agent" title="Instagram’dagi Sales Agent">
        <p>
          Kompaniya Instagram professional akkauntini ulaganda, u YDeck’ga Meta’ning rasmiy
          avtorizatsiyasi va API’lari orqali ruxsat beradi. YDeck Sales Agent funksiyalari orqali
          kompaniyaga mijozlar xabarlarini qabul qilish, tartibga solish, tahlil qilish va ularga
          javob berishda yordam berishi mumkin.
        </p>
        <p>
          Kompaniya mijozlar bilan muloqoti, javoblarni tasdiqlash, ma’lumotlarni oshkor qilish,
          yozuvlarni yuritish hamda amaldagi qonunlar va Meta qoidalariga rioya qilish uchun javobgar
          bo‘lib qoladi. Foydalanuvchilar AI yaratgan javoblarni yuborishdan yoki ularga tayanishdan
          oldin, kerak bo‘lganda tekshirishi lozim.
        </p>
        <p>
          Kompaniya yoqmaguncha kanalda avtomatik javoblar o‘chiq turadi. Yoqilgandan keyin Sales Agent
          har bir javobni avval inson tekshirmasdan mijozlarga javob berishi mumkin, va bu javoblar
          uchun kompaniya javobgar bo‘lib qoladi.
        </p>
        <p>
          YDeck’dan spam yuborish, foydalanuvchilarni bezovta qilish, ruxsatsiz avtomatik xabarlar
          yuborish, platforma cheklovlarini chetlab o‘tish yoki Meta shartlari va qoidalarini boshqacha
          buzish uchun foydalanmang.
        </p>
      </LegalSection>

      <LegalSection id="voice-agent" title="Voice Agent">
        <p>
          Voice Agent mavjud bo‘lgach, u kompaniya bilimlariga tayanib, uning mijozlari telefon
          qo‘ng‘iroqlariga javob beradi. Qonun talab qilsa, qo‘ng‘iroq qiluvchilarga ular AI agent
          bilan gaplashayotganini aytish, qo‘ng‘iroqni yozib olishdan oldin kerakli rozilikni olish va
          o‘zi ulagan telefon raqamlari uchun kompaniya javobgar. Qo‘ng‘iroqlarni yozib olish sukut
          bo‘yicha o‘chiq.
        </p>
      </LegalSection>

      <LegalSection id="ai-content" title="AI yaratgan kontent">
        <p>
          AI yaratgan kontentda xatolar, kamchiliklar yoki eskirgan ma’lumotlar bo‘lishi mumkin. YDeck
          har bir natija aniq, to‘liq, noyob yoki har qanday biznes, huquqiy, moliyaviy, me’yoriy yoki
          operatsion maqsadga mos bo‘lishini kafolatlamaydi.
        </p>
        <p>
          Tegishli inson tekshiruvini qo‘llash, muhim faktlar va manba materiallarini tekshirish hamda
          natijadan foydalanish yoki foydalanmaslik va qanday foydalanishni hal qilish uchun siz
          javobgarsiz. Bu tekshirish majburiyatlari YDeck’dan oddiy avtomatlashtirish uchun
          foydalanishga to‘sqinlik qilmaydi; ular avtomatik tizimlarning amaliy cheklovlarini va
          mijozning o‘z biznes qarorlari ustidan nazoratini aks ettiradi.
        </p>
      </LegalSection>

      <LegalSection id="prohibited-uses" title="Taqiqlangan foydalanish">
        <p>YDeck’dan quyidagilar uchun foydalanmang:</p>
        <ul>
          <li>noqonuniy faoliyat bilan shug‘ullanish yoki boshqa shaxslar huquqlarini buzish;</li>
          <li>akkaunt, tarmoq, tizim yoki maxfiy ma’lumotlarga ruxsatsiz kirish;</li>
          <li>spam, fishing xabarlari, zararli dasturlar yoki boshqa zararli kontent yuborish;</li>
          <li>kirish ma’lumotlarini o‘g‘irlash, aldov yo‘li bilan o‘zini boshqa shaxs qilib ko‘rsatish yoki firibgarlikka ko‘maklashish;</li>
          <li>boshqa shaxsni bezovta qilish, unga tahdid qilish, uni ekspluatatsiya qilish yoki noqonuniy kamsitish;</li>
          <li>intellektual mulk, shaxsiy hayot daxlsizligi, tasvir yoki boshqa huquqlarni buzish;</li>
          <li>texnik nazorat vositalari, so‘rovlar chegaralari, xavfsizlik choralari yoki platforma cheklovlarini chetlab o‘tish;</li>
          <li>ruxsatsiz yoki qonuniy asossiz ma’lumot yig‘ish;</li>
          <li>Meta, Instagram yoki boshqa ulangan platforma shartlari yoki qoidalarini buzish;</li>
          <li>YDeck yoki uning infratuzilmasini zaifliklarga tekshirish, ishini buzish, ortiqcha yuklash yoki xavf ostiga qo‘yish;</li>
          <li>boshqa shaxsga har qanday taqiqlangan faoliyatda yordam berish.</li>
        </ul>
      </LegalSection>

      <LegalSection id="customer-content" title="Mijoz kontenti va ma’lumotlari">
        <p>
          Siz va YDeck o‘rtasida xizmatga yuborgan yoki ulagan biznes ma’lumotlari, xabarlar, fayllar,
          ko‘rsatmalar va boshqa kontentingizga («Mijoz kontenti») bo‘lgan huquqlaringiz o‘zingizda
          qoladi. Mijozlaringiz xabarlari yoki yuklangan biznes ma’lumotlariga egalik da’vo
          qilmaymiz.
        </p>
        <p>
          Siz YDeck va uning xizmat ko‘rsatuvchilariga Mijoz kontentini faqat siz so‘ragan xizmatlarni
          taqdim etish, himoya qilish, qo‘llab-quvvatlash va yaxshilash hamda qonunga rioya qilish uchun
          oqilona zarur bo‘lgan darajada joylashtirish, nusxalash, uzatish, qayta ishlash, ko‘rsatish
          va boshqacha foydalanish uchun cheklangan huquq berasiz. Siz Mijoz kontentini shu maqsadlarda
          berish uchun kerakli huquq va ruxsatlarga ega ekaningizni tasdiqlaysiz.
        </p>
      </LegalSection>

      <LegalSection id="intellectual-property" title="Intellektual mulk">
        <p>
          YDeck dasturiy ta’minoti, brendi, interfeysi, texnologiyalari, hujjatlari va platformaning
          asl kontenti GLOBANCE GROUP LIMITED yoki uning litsenziarlariga tegishli va intellektual
          mulk hamda boshqa qonunlar bilan himoyalangan. Ushbu Shartlar bo‘yicha YDeck’dan foydalanish
          uchun cheklangan huquqdan tashqari sizga hech qanday mulk huquqi o‘tmaydi.
        </p>
        <p>
          YDeck haqida fikr-mulohaza bildirishingiz mumkin. Biz undan cheklovsiz va to‘lovsiz
          foydalanishimiz mumkin, lekin ruxsatingizsiz sizni uning muallifi sifatida ommaga
          ko‘rsatmaymiz.
        </p>
      </LegalSection>

      <LegalSection id="availability" title="Mavjudlik va o‘zgarishlar">
        <p>
          YDeck xizmatlari va funksiyalari rivojlanib boradi. Biz texnik xizmat ko‘rsatishimiz,
          funksiyalarni qo‘shishimiz yoki olib tashlashimiz, texnik talablarni o‘zgartirishimiz,
          funksiyalarni o‘zgartirishimiz yoki to‘xtatishimiz mumkin. Integratsiyalar uchinchi tomonlarning
          API va qoidalar bo‘yicha qarorlari tufayli ham o‘zgarishi mumkin.
        </p>
        <p>
          Biz YDeck ishonchli ishlashiga intilamiz, lekin uzluksiz yoki xatosiz kirishni va muayyan
          integratsiya mavjud bo‘lib qolishini kafolatlamaymiz.
        </p>
      </LegalSection>

      <LegalSection id="fees" title="Kreditlar, sinov muddati va to‘lovlar">
        <p>
          YDeck AI ishi uchun kreditlarda haq oladi. Har bir AI vazifasi model o‘qiydigan va yozadigan
          matn hajmiga qarab kredit sarflaydi: Sales Agent’ning oddiy javobi taxminan bir kredit,
          uzunroq javoblar ko‘proq sarflaydi. Ish maydonidagi sinov suhbatlari kredit sarflamaydi.
          Amaldagi tariflar, narxlar va kredit miqdorlari xariddan oldin YDeck’da ko‘rsatiladi.
        </p>
        <h3>Bepul sinov muddati</h3>
        <p>
          Yangi ish maydoni Sales Agent’ni 14 kun sinab ko‘rish uchun 300 ta bepul kredit oladi.
          Sinov muddati ish maydoni birinchi kanalni ulaganda boshlanadi. Ishlatilmagan sinov
          kreditlari sinov muddati tugaganda kuyadi. Biz yangi ish maydonlari uchun sinov taklifini
          istalgan vaqtda o‘zgartirishimiz yoki to‘xtatishimiz mumkin.
        </p>
        <h3>Pullik tariflar va kredit paketlari</h3>
        <p>
          Pullik tariflar har oy o‘zbek so‘mida (UZS) to‘lanadi va ish maydoniga har oylik kredit
          beradi. Ishlatilmagan oylik kreditlar hisob oyi oxirida kuyadi. Ish maydonlari qo‘shimcha
          kredit paketlarini ham sotib olishi mumkin. Kreditlar tugaganda Sales Agent davom etayotgan
          suhbatlarni yakunlaydi, lekin yangi kreditlar paydo bo‘lguncha yangilariga javob bermaydi.
        </p>
        <p>
          To‘lovlarni O‘zbekistondagi mahalliy to‘lov tizimlari, masalan Payme va Click, o‘z shartlari
          asosida qayta ishlaydi. Ruxsat berilgan to‘lovlar va tegishli soliqlar uchun siz javobgarsiz.
          Kreditlarning pul qiymati yo‘q va ularni boshqa ish maydoniga o‘tkazib bo‘lmaydi.
        </p>
        <h3>Bekor qilish va pulni qaytarish</h3>
        <p>
          Tariflar va kredit paketlari uchun to‘lovlar qaytarilmaydi, ishlatilmagan kreditlar, shu
          jumladan sinov kreditlari, qoplanmaydi va pulga almashtirilmaydi. Pullik tarifni istalgan
          vaqtda bekor qilishingiz mumkin; u to‘langan hisob oyi oxirigacha faol qoladi va
          uzaytirilmaydi. Bu amaldagi qonun talab qiladigan pul qaytarishlarga ta’sir qilmaydi. Katta
          joriy etishlar alohida yozma kelishuv bilan tartibga solinishi mumkin, va u ushbu Shartlardan
          farq qiladigan joylarda ustun turadi.
        </p>
      </LegalSection>

      <LegalSection id="termination" title="To‘xtatish va tugatish">
        <p>
          Ushbu Shartlar buzilganda, xavfsizlikka tahdid, firibgarlik gumoni, noqonuniy foydalanish,
          integratsiyani suiiste’mol qilish, tegishli bo‘lsa to‘lov qilinmagani yoki qonun yoki
          platforma talabi sabab oqilona zarur bo‘lsa, kirishni cheklashimiz, to‘xtatib turishimiz yoki
          tugatishimiz mumkin. Tegishli hollarda muammoning tabiati va jiddiyligini hamda uni kirishni
          tugatmasdan hal qilish mumkinligini hisobga olamiz.
        </p>
        <p>
          YDeck’dan istalgan vaqtda foydalanishni to‘xtatishingiz va akkauntni uning sozlamalarida
          o‘chirishingiz mumkin. Shundan so‘ng akkaunt 30 kundan keyin o‘chiriladi, va shu muddat ichida
          tizimga kirib, o‘chirishni bekor qilishingiz mumkin. Tabiatiga ko‘ra tugatishdan keyin ham
          amal qilishi kerak bo‘lgan qoidalar, jumladan mulk huquqi, kafolatlardan voz kechish,
          javobgarlik cheklovlari va allaqachon yuzaga kelgan to‘lov majburiyatlari kuchda qoladi.
        </p>
      </LegalSection>

      <LegalSection id="disclaimers" title="Kafolatlardan voz kechish">
        <p>
          Qonun ruxsat bergan eng yuqori darajada YDeck «qanday bo‘lsa shunday» va «mavjud bo‘lgan
          darajada» taqdim etiladi. Bunday voz kechishga ruxsat berilgan hollarda tovar yaroqliligi,
          muayyan maqsadga mosligi va huquqlarni buzmaslik bo‘yicha nazarda tutilgan kafolatlardan voz
          kechamiz.
        </p>
        <p>
          Xizmat, AI natijalari yoki tashqi integratsiyalar har doim uzluksiz, xatosiz, xavfsiz
          ishlashini yoki har qanday maqsadga mos bo‘lishini kafolatlamaymiz. Ushbu Shartlardagi hech
          narsa qonun bo‘yicha istisno qilib bo‘lmaydigan kafolat yoki huquqni cheklamaydi.
        </p>
      </LegalSection>

      <LegalSection id="liability" title="Javobgarlikni cheklash">
        <p>
          Qonun ruxsat bergan eng yuqori darajada GLOBANCE GROUP LIMITED va uning affillangan shaxslari,
          direktorlari, mansabdor shaxslari, xodimlari va litsenziarlari YDeck bilan bog‘liq bilvosita,
          tasodifiy, maxsus, oqibatli, jarima tariqasidagi zararlar yoki boy berilgan foyda, daromad,
          biznes imkoniyati, obro‘ yoki ma’lumotlar uchun javobgar emas.
        </p>
        <p>
          Bizning umumiy javobgarligimiz amaldagi qonun va ustun turadigan har qanday yozma tijorat
          kelishuvi oqilona ruxsat bergan darajada cheklanadi. Bu cheklovlar qonun bo‘yicha cheklab
          bo‘lmaydigan javobgarlikka, jumladan tegishli hollarda iste’molchilarning majburiy
          huquqlariga qo‘llanmaydi.
        </p>
      </LegalSection>

      <LegalSection id="indemnity" title="Zararni qoplash">
        <p>
          Qonun ruxsat bergan darajada, agar YDeck’dan biznes nomidan foydalansangiz, YDeck’dan
          noqonuniy foydalanishingiz, Mijoz kontentingiz, ushbu Shartlarni buzishingiz yoki boshqa
          shaxs huquqlarini buzishingiz natijasida uchinchi shaxslar da’volari bo‘yicha yuzaga kelgan
          zararlar va oqilona xarajatlarni GLOBANCE GROUP LIMITED’ga qoplashga rozilik bildirasiz.
          Bunday da’vo haqida sizni oqilona xabardor qilamiz va himoyada oqilona ishtirok etish
          imkonini beramiz.
        </p>
      </LegalSection>

      <LegalSection id="law" title="Amaldagi huquq">
        <p>
          Ushbu Shartlar kollizion normalarni hisobga olmagan holda Gonkong qonunlari bilan tartibga
          solinadi. Ushbu Shartlardan kelib chiqadigan nizolarni Gonkong sudlari ko‘rib chiqadi, bunda
          iste’molchilarning majburiy himoyasi yoki qonuniy ravishda voz kechib bo‘lmaydigan boshqa
          sudga da’vo bilan murojaat qilish huquqi saqlanib qoladi.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Shartlardagi o‘zgarishlar">
        <p>
          YDeck, amaldagi qonunlar yoki uchinchi tomon talablari o‘zgarganda ushbu Shartlarni
          yangilashimiz mumkin. Yangilangan Shartlar shu sahifada yangi kuchga kirish sanasi bilan
          joylanadi. Qonun talab qilsa, muhim o‘zgarishlar haqida qo‘shimcha xabar beramiz. Yangilangan
          Shartlar kuchga kirgandan keyin foydalanishni davom ettirish, qonun ruxsat bergan darajada,
          ularni qabul qilishni anglatadi.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Aloqa">
        <p>Ushbu Shartlar bo‘yicha savollarni quyidagi manzilga yuborishingiz mumkin:</p>
        <LegalContactDetails locale="uz" />
      </LegalSection>
    </>
  ),
};
