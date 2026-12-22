// Asosi tools/html2next.py da yaratilgan, keyin QO'LDA to'ldirilgan: interaktiv slaydlar (LiveSlides.tsx) qo'shilgan.
// Konverter qayta ishga tushirilsa, interaktiv slaydlarni qaytadan qo'shing.
import type { SlideDef } from "./types";
import Slide1 from "./Slide1";
import Slide2 from "./Slide2";
import Slide3 from "./Slide3";
import Slide4 from "./Slide4";
import Slide5 from "./Slide5";
import SlideExperts from "./SlideExperts";
import { Gg1, Gg2, Gg3, Gg4, Gg5, Gg6, Gg7, Gg9, Gg10 } from "./GoingGlobal";
import { SlideJoin, SlidePollTanishuv, SlideReview } from "./LiveSlides";
import type { Step } from "./types";

/** Interaktiv slaydda qadam bitta: hammasi birdan ko'rinadi. */
const one: Step[] = [{ hidden: [], events: [], auto: false }];

export { deck, title } from "./config";

export const slides: SlideDef[] = [
  {
    Component: Slide1,
    label: "ENAEE BOSH ASSAMBLEYASI",
    notes: "Hamkasblar, bu oyning oxirida Istanbulda ENAEE Bosh Assambleyasi bo'ladi. Unda agentligimizning to'liq a'zolik arizasi ovozga qo'yiladi. Qisqacha aytib beraman: ENAEE nima, bu biz uchun nega kerak va qaytgandan keyin ishimizda nima o'zgaradi.",
    bg: "#0a1c33",
    transition: "fade",
    steps: [{"hidden": ["e2-1ftwghs", "e3-1ftwghs", "e4-1ftwghs", "e5-1ftwghs"], "events": [], "auto": false}, {"hidden": ["e3-1ftwghs", "e4-1ftwghs", "e5-1ftwghs"], "events": [{"id": "e2-1ftwghs", "dir": "in", "effect": "drop"}], "auto": true}, {"hidden": ["e4-1ftwghs", "e5-1ftwghs"], "events": [{"id": "e3-1ftwghs", "dir": "in", "effect": "rise"}], "auto": true}, {"hidden": ["e5-1ftwghs"], "events": [{"id": "e4-1ftwghs", "dir": "in", "effect": "scale"}], "auto": true}, {"hidden": [], "events": [{"id": "e5-1ftwghs", "dir": "in", "effect": "pop"}], "auto": true}],
  },
  {
    Component: SlideJoin,
    label: "Qo'shiling: telefondan qatnashish",
    notes: "Telefonlaringizni oling: QR kodni skanerlang yoki ekrandagi manzilni brauzerda oching. Ro'yxatdan o'tish shart emas. Savol chiqqanda telefonda o'zi paydo bo'ladi, natija shu ekranda darhol ko'rinadi. Qo'shilganlar soni pastda yangilanib turadi.",
    bg: "#f5f7fb",
    transition: "fade",
    steps: one,
  },
  {
    Component: SlidePollTanishuv,
    label: "So'rovnoma: ENAEE haqida qanchalik bilasiz?",
    notes: "Avval bir savol: ENAEE va EUR-ACE haqida qanchalik bilasiz? Javob anonim. Natijaga qarab qaysi qismga ko'proq to'xtalishni hal qilaman.",
    bg: "#f5f7fb",
    transition: "fade",
    steps: one,
    interaction: "tanishuv",
  },
  {
    Component: Slide2,
    label: "ENAEE va EUR-ACE tizimi",
    notes: "ENAEE 2006-yilda 14 ta Yevropa muhandislik assotsiatsiyasi tomonidan tuzilgan. U universitetlar bilan to'g'ridan-to'g'ri ishlamaydi, faqat agentliklar bilan ishlaydi. EAFSG ikki qavatli: 1-bo'lim dasturga talablar (8 ta natija sohasi: bilim, tahlil, loyihalash, tadqiqot, amaliyot, xulosa chiqarish, kommunikatsiya, umrbod ta'lim; 5 ta boshqaruv yo'nalishi), 2-bo'lim agentlikning o'ziga talablar (mustaqillik, ochiqlik, xolis qarorlar). ESG asosida ishlaganimiz uchun 2-bo'limning katta qismi bizda bor. Belgili dasturlar FEANI ro'yxatiga avtomatik kiradi.",
    bg: "#f5f7fb",
    transition: "fade",
    steps: [{"hidden": ["e4-1m1wqu3", "e5-1m1wqu3", "e6-1m1wqu3", "e7-1m1wqu3"], "events": [], "auto": false}, {"hidden": ["e4-1m1wqu3", "e6-1m1wqu3", "e7-1m1wqu3"], "events": [{"id": "e5-1m1wqu3", "dir": "in", "effect": "left"}], "auto": false}, {"hidden": ["e4-1m1wqu3", "e7-1m1wqu3"], "events": [{"id": "e6-1m1wqu3", "dir": "in", "effect": "drop"}], "auto": false}, {"hidden": ["e4-1m1wqu3"], "events": [{"id": "e7-1m1wqu3", "dir": "in", "effect": "right"}], "auto": false}, {"hidden": [], "events": [{"id": "e4-1m1wqu3", "dir": "in", "effect": "rise"}], "auto": false}],
  },
  {
    Component: Slide3,
    label: "Kimlar yig'iladi va MÜDEK tajribasi",
    notes: "Bosh Assambleya ENAEE'ning oliy organi, yiliga kamida bir marta yig'iladi. Har bir a'zo tashkilotdan bittadan vakil qatnashadi: 29 ta to'liq a'zo ovoz beradi, 9 ta assotsiativ a'zo ovozsiz qatnashadi. Bizning arizamizga aynan shu 29 delegat ovoz beradi. Slayddagi delegatlar ro'yxati ENAEE saytidagi 2026-yil 18-may holatiga ko'ra; Istanbulga aynan kim kelishi alohida e'lon qilinmagan. Qo'shnilar: CAAAE (Qozog'iston) delegati Abdumutalip Abzhapparov, AAEPO (Qirg'iziston) delegati Baktybek Ismailov, AEER (Rossiya) delegati Yuri Pokholkov. Yavuz Erçil MÜDEK delegati va ENAEE g'aznachisi, MÜDEK'ning sobiq bosh kotibi. Belgi qo'mitasi raisi Anne-Marie Jolly (CTI, Fransiya), qo'mitada CAAAE'dan Yerulan Sagidolda ham bor. MÜDEK ENAEE'ga 2006–2007-yillarda a'zo bo'lgan (manbalarda yil turlicha), EUR-ACE vakolatini 2009-yil yanvarda olgan. Uni 2007-yilda Turkiya Oliy ta'lim kengashi (YÖK) tan olgan, 2023-yilda YÖKAK bu maqomni yana 5 yilga uzaytirgan.",
    bg: "#f5f7fb",
    transition: "fade",
    steps: [{"hidden": ["e4-168dfkz", "e5-168dfkz"], "events": [], "auto": false}, {"hidden": ["e4-168dfkz"], "events": [{"id": "e5-168dfkz", "dir": "in", "effect": "left"}], "auto": false}, {"hidden": [], "events": [{"id": "e4-168dfkz", "dir": "in", "effect": "right"}], "auto": false}],
  },
  {
    Component: Slide4,
    label: "Mintaqa va O'zbekiston",
    notes: "2026-yil fevralida ENAEE prezidenti José Carlos Quadrado CAAAE'ning \"Yevropa – Markaziy Osiyo\" xalqaro konferensiyasida qatnashgan. Tarmoq Markaziy Osiyoga qiziqmoqda, biz esa hozircha tashqarida turibmiz. Universitetlarimizda allaqachon 29 ta EUR-ACE belgili dastur bor, lekin ularning barchasi Germaniya (ASIIN, 15 ta) va Qozog'iston (CAAAE, 14 ta) agentliklari orqali olingan. ENAEE bazasida jami 31 yozuv bor, shundan Toshkent DTUning 2 tasi muddati tugagan. Grant ulushlari: bakalavriat 10 092 / 35 500, magistratura 3 229 / 9 922. Muhandislik bizda chekka yo'nalish emas: grantlarning to'rtdan biridan ko'prog'i shu sohaga ketadi.",
    bg: "#f5f7fb",
    transition: "fade",
    steps: [{"hidden": ["e4-1526bgm", "e5-1526bgm", "e6-1526bgm"], "events": [], "auto": false}, {"hidden": ["e4-1526bgm", "e6-1526bgm"], "events": [{"id": "e5-1526bgm", "dir": "in", "effect": "left"}], "auto": true}, {"hidden": ["e4-1526bgm"], "events": [{"id": "e6-1526bgm", "dir": "in", "effect": "scale"}], "auto": true}, {"hidden": [], "events": [{"id": "e4-1526bgm", "dir": "in", "effect": "right"}], "auto": true}],
  },
  {
    Component: Slide5,
    label: "Safar maqsadi: arizamiz ovozga qo'yiladi",
    notes: "ENAEE qoidasiga ko'ra yangi a'zoni Ma'muriy kengash tavsiyasidan keyin Bosh Assambleya tasdiqlaydi; to'liq a'zo ovoz beradi. Istanbulda ingliz tilidagi \"NQAAE at a glance\" taqdimotini ko'rsatamiz. MÜDEK 2009-yilda bakalavr, 2024-yilda magistr darajasi uchun EUR-ACE vakolatini olgan, ularning yo'li biz uchun yaxshi namuna. A'zolik o'zi belgi berish huquqini bermaydi, bu alohida bosqich, unga akkreditatsiya va ekspertlar bilan ishlaydigan hamkasblar yordami kerak. Safar natijalari bo'yicha alohida ma'lumot beraman.",
    bg: "#f5f7fb",
    transition: "fade",
    steps: [{"hidden": ["e4-bsek9k", "e5-bsek9k", "e6-bsek9k"], "events": [], "auto": false}, {"hidden": ["e5-bsek9k", "e6-bsek9k"], "events": [{"id": "e4-bsek9k", "dir": "in", "effect": "drop"}], "auto": true}, {"hidden": ["e6-bsek9k"], "events": [{"id": "e5-bsek9k", "dir": "in", "effect": "left"}], "auto": true}, {"hidden": [], "events": [{"id": "e6-bsek9k", "dir": "in", "effect": "right"}], "auto": true}],
  },
  {
    Component: SlideReview,
    label: "Keyingi qism: takliflar",
    notes: "Shu yerdan boshlab slaydlar inglizcha — ular Istanbulda agentlik nomidan ko'rsatiladi. Hamkasblardan iltimos: telefonda slaydlarni o'zingiz varaqlab ko'ring va har biriga taklif yozing. Takliflar soni o'ngda yangilanib turadi; hammasini keyin CSV qilib yuklab olaman.",
    bg: "#f5f7fb",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
  },
  {
    Component: Gg1,
    label: "NQAAE at a glance",
    notes: "Inglizcha taqdimot muqovasi: ENAEE Bosh Assambleyasi 2026, Istanbul.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "gg1",
  },
  {
    Component: Gg2,
    label: "The Scale We Work With",
    notes: "O'zbekiston ta'lim tizimi miqyosi: universitetlar, filiallar, talabalar.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "gg2",
  },
  {
    Component: Gg3,
    label: "One national agency across the whole education system",
    notes: "Agentlikning tizimdagi o'rni va hamkor tuzilmalar.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "gg3",
  },
  {
    Component: Gg4,
    label: "Unified Digital Platform for Quality Assurance",
    notes: "Yagona raqamli platforma va u bilan bog'langan tizimlar.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "gg4",
  },
  {
    Component: Gg5,
    label: "International Accreditation Organisations Recognised in Uzbekistan",
    notes: "O'zbekistonda tan olingan xalqaro akkreditatsiya tashkilotlari.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "gg5",
  },
  {
    Component: Gg6,
    label: "Engineering Education in Uzbekistan",
    notes: "O'zbekistonda muhandislik ta'limi: OTMlar, texnikumlar, grantlar, EUR-ACE belgili dasturlar.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "gg6",
  },
  {
    Component: Gg7,
    label: "Institutional & Programme Accreditation Flow",
    notes: "Institutsional va dastur akkreditatsiyasi jarayoni bosqichlari.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "gg7",
  },
  {
    Component: SlideExperts,
    label: "Qualified Experts Pool",
    notes: "Agentligimizning ekspertlar bazasi: 1143 ekspert — 793 mahalliy, 260 xorijiy, 70 ish beruvchi va 20 talaba. 122 nafari xorijiy akkreditatsiya agentliklaridan, 90 nafari THE reytingidagi top-1000 universitetlardan.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "experts",
  },
  {
    Component: Gg9,
    label: "International Advisory Board",
    notes: "Xalqaro ekspertlar va maslahatchilar.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "gg9",
  },
  {
    Component: Gg10,
    label: "Thank you",
    notes: "Yakuniy slayd.",
    bg: "#ffffff",
    transition: "fade",
    steps: one,
    interaction: "takliflar",
    review: "gg10",
  },
];
