# ENAEE Bosh Assambleyasi: nima uchun boramiz — interaktiv veb-taqdimot

18 slaydli taqdimot: o'zbekcha qism (5 ta mazmun slaydi va Mentimeter uslubidagi 2 ta interaktiv slayd: qo'shilish va so'rovnoma) hamda inglizcha «NQAAE at a glance» qismi (10 slayd, PPTX dan import qilingan). Tomoshabinlar telefonidan QR kod orqali qo'shiladi, javoblari ekranda darhol ko'rinadi. Hammasi Docker ichida ishlaydi, internet shart emas: shrift va rasmlar loyiha ichida.

- Ma'ruzachi (shu kompyuterda): `http://localhost:8091/?key=<PRESENTER_KEY>` — bir marta ochilsa, kalit brauzerda saqlanadi va manzildan o'chadi
- Tomoshabin (telefon): `http://<kompyuter IP manzili>:8091/j` — QR kod shu manzilga olib boradi
- Kalitsiz ochilgan taqdimot (boshqa kompyuter, proyektor) **ma'ruzachi ekraniga ergashadi**: ma'ruzachi qaysi slayd va qadamda bo'lsa, u ham o'sha yerda; o'zi varaqlay olmaydi. Bunday oyna ham ishtirokchi hisoblanadi: savol chiqqanda o'ng pastda **Javob berish** paneli ochiladi va shu yerning o'zida ovoz berish yoki taklif yozish mumkin (telefon shart emas). Panelda "● Ma'ruzachi bilan birga" yoziladi
- Telefon sahifasi `/j` tepasida ham asosiy ekrandagi slayd ko'rinadi, ostida — faol savol

## Rejimlar: Taqdimot va Tahrirlash

Pastki paneldagi **Taqdimot | Tahrirlash** tugmasi:
- **Taqdimot** — oddiy ko'rsatish.
- **Tahrirlash** — slayddagi har bir matn bloki shtrix ramka bilan belgilanadi; ustiga bosib to'g'ridan-to'g'ri yozing. Blokdan chiqqanda (boshqa joyni bosish yoki Esc) o'zgarish bazaga saqlanadi va barcha ekranlarda, telefonlarda ham darhol yangilanadi. Bu rejimda barcha qadamlar (yashirin bloklar) ochiq ko'rinadi.
- Kalitsiz oynada Tahrirlash bosilsa, ma'ruzachi kaliti so'raladi (`.env` dagi `PRESENTER_KEY`); to'g'ri bo'lsa, shu oyna ma'ruzachi oynasiga aylanadi.
- **Suratlar:** 5-slayddagi rahbariyat doirachalari (JQ, MB, VC, AE) tahrirlash rejimida bosiladi — kompyuterdan surat tanlang (JPEG, PNG yoki WebP). Surat kvadrat qilib kesiladi, bazaga (`Photos` jadvali) saqlanadi va barcha ekranlarda ko'rinadi. Qizil × — suratni olib tashlash. Boshqa slaydga portret qo'shish: `<Avatar slot="nom" initials="AB" name="..." />` (`components/Avatar.tsx`).
- **Asl holiga qaytarish** — barcha tahrirlarni o'chiradi. Bitta blokni qaytarish uchun uning matnini asl holiga qaytarib yozing.
- Tahrirlar `SlideEdits` jadvalida saqlanadi (blok kaliti `slayd:tartib`). Slayd fayllari (`slides/*.tsx`) o'zgarmaydi; agar slaydga yangi matn bloki qo'shilsa, keyingi bloklarning tartibi siljiydi — shunda tahrirlarni qaytadan qiling. Jonli savollar matni tahrirlanmaydi — u `interactions.json` da.

## Takliflar (8–18-slaydlar)

8-slayd — izoh: undan keyingi slaydlar Istanbulda agentlik nomidan ko'rsatiladi. Ma'ruzachi 8–18-slaydlarda turganda telefon sahifasi `/j` da **takliflar** oynasi ochiladi:
- xodim slayd raqamini bosib (yoki ← →) istalgan slaydni o'zi ko'radi — tepada o'sha slayd chiqadi, ma'ruzachini kutish shart emas; «Ma'ruzachi ekraniga qaytish» — yana ergashadi;
- shu slayd bo'yicha taklif yozadi (600 belgigacha, bir kishi 100 tagacha); boshqalarning taklifiga ▲ bosib qo'shiladi;
- 8-slaydda har bir slayd bo'yicha takliflar soni va so'nggi takliflar ko'rinadi; ma'ruzachi taklifni «Yashirish» mumkin.

Takliflar savol-javob jadvalida (`Questions`, savol `takliflar`) saqlanadi; matn boshida slayd kaliti turadi: `[gg6] ...`, `[experts] ...`. Hammasini paneldagi **CSV** bilan yuklab olasiz. Kalitlar `slides/index.ts` dagi `review` maydonida — slaydlar tartibi o'zgarsa ham taklif o'z slaydida qoladi. Kod: `slides/review.ts`, `components/live/ReviewSlide.tsx`, `Audience.tsx` dagi `Suggest`.

## Tuzilishi (4 konteyner)

```
telefon / brauzer ──► proxy (nginx, :8091)
                        ├── /hubs/*  ──► api  (ASP.NET Core .NET 10, SignalR — real vaqt, WebSocket)
                        ├── /api/*   ──► api  (QR kod, sozlamalar, CSV eksport)
                        └── qolgani  ──► web  (Next.js 15 — slaydlar va /j sahifasi)
                                         api ──► db (PostgreSQL 17, `pgdata` tomi)
```

Real vaqt uchun SignalR tanlangan: ASP.NET Core ichiga qurilgan, WebSocket ishlamasa o'zi SSE yoki long polling'ga o'tadi, uzilsa qayta ulanadi. Natijalar 250 ms dan bir marta jamlanib yuboriladi, shuning uchun yuzlab ovoz bir vaqtda kelsa ham ekran qotmaydi. Bitta server yetarli (bir necha yuz tomoshabin). Bir nechta server kerak bo'lsa, Redis backplane qo'shiladi.

## Ishga tushirish

1. `.env.example` dan `.env` nusxa oling va to'ldiring:
   - `PRESENTER_KEY` — ma'ruzachi kaliti, kamida 8 belgi
   - `DB_PASSWORD` — baza paroli
   - `PUBLIC_URL` — telefonlar ochadigan manzil, masalan `http://172.16.16.162:8091` (QR kod shundan yasaladi)
2. Ishga tushiring:

```bash
docker compose up -d --build
```

To'xtatish: `docker compose down` (javoblar `pgdata` tomida saqlanib qoladi). Bazani ham o'chirish: `docker compose down -v`.

**Telefonlar ulanishi uchun:** telefonlar kompyuter bilan bitta Wi-Fi tarmog'ida bo'lsin va Windows brandmauerida 8091-port ochiq bo'lsin (administrator PowerShell):

```powershell
New-NetFirewallRule -DisplayName "ENAEE deck 8091" -Direction Inbound -Protocol TCP -LocalPort 8091 -Action Allow
```

Tadbir joyida mehmonlar Wi-Fi'i alohida bo'lsa (ko'pincha shunday), lokal manzil ishlamaydi. U holda loyihani domen va HTTPS bilan VPS'ga joylang yoki tunnel (Cloudflare Tunnel) ishlating va `PUBLIC_URL` ni o'sha manzilga o'zgartiring.

## VPS dagi nusxa

Taqdimot Contabo VPS da ham ishlaydi: **https://presentation.nqaaeranking.uz** (asosiy manzil, 22.12.2026 dan; eski `https://enaee.194-5-152-235.sslip.io` ham ishlaydi; telefonlar: `/j`; zaxira manzil `http://194.5.152.235:8091`). Caddy fayli konteynerga bitta fayl bo'lib ulangan: uni `sed -i` bilan o'zgartirgach `docker cp Caddyfile <konteyner>:/tmp/Caddyfile.new` va `caddy reload --config /tmp/Caddyfile.new --adapter caddyfile` qilinadi (aks holda konteyner eski faylni ko'radi). HTTPS serverdagi umumiy Caddy orqali (`/root/maktab-reyting/Caddyfile` oxiridagi blok → `172.18.0.1:8091`; sertifikatni Caddy o'zi oladi va yangilaydi). Kod GitHub'da: `https://github.com/johnoutsider/mentimenteruz` (main). Server shu ombordan yangilanadi: `/etc/cron.d/enaee-update` har 2 daqiqada `deploy/update.sh` ni ishga tushiradi — yangi commit bo'lsa, kodni olib qayta yig'adi (jurnal: `/var/log/enaee-update.log`). Yangilash: `git push` yoki kutmasdan `powershell -File deploy\push-vps.ps1 -Message "..."`. `.env`, natijalar va shaxsiy fayllar omborga kirmaydi (`.gitignore`). Joyi: `/opt/enaee-deck`, alohida `.env` (`PUBLIC_URL` server manzili) va alohida baza — lokal kompyuterdagi tahrirlar va takliflar serverga o'zi o'tmaydi. Yangilash: loyiha arxivini (`node_modules`, `.next`, `.env` siz) serverga ko'chirib, `docker compose up -d --build`. Manzilni bilgan har kim ko'ra oladi; boshqarish faqat ma'ruzachi kaliti bilan.

## Boshqa taqdimotlar (o'z slaydlaringiz)

ENAEE taqdimotidan tashqari istalgancha alohida taqdimot yig'ish mumkin — ular bir-biriga va ENAEE taqdimotiga ta'sir qilmaydi.

| Manzil | Nima |
|---|---|
| `/admin` | Taqdimotlar ro'yxati: yaratish, o'chirish (ma'ruzachi kaliti bilan kiriladi) |
| `/admin/<id>` | Muharrir: slayd qo'shish, tartiblash, mazmunini yozish; o'zgarishlar o'zi saqlanadi |
| `/p/<id>` | Katta ekran. Kalit bilan ochilsa boshqaradi (→ ← Space, sichqoncha, F — to'liq ekran), kalitsiz ochilsa ma'ruzachiga ergashadi |
| `/j/<kod>` | Telefon sahifasi (6 xonali kod; QR interaktiv slaydlarda chiqadi). Kodni qo'lda kiritish: `/join` |

Slayd turlari: rasm, matn, so'rovnoma, viktorina (to'g'ri javobni ma'ruzachi ochadi), baho (1–5), so'zlar buluti, savol-javob (ovoz berish bilan), ochiq javob. Tayyor taqdimotni **PDF, PPTX yoki rasm** qilib yuklash mumkin: har bir sahifa alohida rasm-slayd bo'ladi (PPTX serverda LibreOffice bilan PDF ga o'giriladi, animatsiyalar saqlanmaydi; PPTX 80 MB gacha). Natijalar muharrirdagi «Natijalar (Excel)» tugmasi bilan yuklab olinadi.

Kod: `backend/Enaee.Live/Rooms/` (`RoomHub` — `/hubs/room`, `DeckApi` — `/api/decks`), `components/room/`, `lib/room.ts`, `lib/roomUpload.ts`, `app/room.css`. Jadvallar: `Decks`, `DeckSlides`, `DeckImages`; javoblar umumiy `Responses`/`Questions` jadvallarida `InteractionId = s<slayd raqami>` bilan turadi.

## Interaktiv slaydlar

| Slayd | Turi | Nima qiladi |
|---|---|---|
| 2 | Qo'shiling | katta QR kod va qo'shilganlar soni |
| 3 | So'rovnoma | variantlardan birini tanlash, foiz ustunlari |

Har qaysi slaydda tomoshabin 👍 ❤️ 👏 😂 🤔 🎉 reaksiyalarini yuborishi mumkin, ular ekranda suzib chiqadi.

Ma'ruzachi slaydni almashtirsa, telefonlarda o'sha savol o'zi ochiladi. Pastki panelda (ma'ruzachi rejimida):
- `● N` — ulangan tomoshabinlar soni
- **Yopish / Ochish** — shu savolga javob qabul qilishni to'xtatish yoki qayta ochish
- **Tozalash** — shu savolning barcha javoblarini o'chirish (tasdiq so'raladi)
- **CSV** — barcha javoblarni Excel uchun yuklab olish

**Savollarni o'zgartirish:** `backend/Enaee.Live/interactions.json` faylida (savol matni, variantlar, shkala yozuvlari, so'z va savollar chegarasi), so'ng `docker compose up -d --build api`. Yangi savol qo'shilsa, unga slayd ham kerak: `slides/LiveSlides.tsx` va `slides/index.ts`.

## Boshqaruv

| Tugma | Vazifasi |
|---|---|
| → ↓ Bo'sh joy, sichqonchaning chap tugmasi (ekranning istalgan joyida) | keyingi qadam yoki slayd |
| ← ↑, sichqonchaning o'ng tugmasi | orqaga |
| 1–9, Home, End | slaydga o'tish |
| F | to'liq ekran |
| M | slaydlar ro'yxati |
| N | ma'ruzachi matni |
| Esc | oynalarni yopish |

Manzil oxiridagi `#3` kabi raqam slaydni bildiradi.

## Fayllar

| Yo'l | Nima |
|---|---|
| `app/` | sahifalar: `/` taqdimot, `/j` tomoshabin; `globals.css`, shriftlar |
| `components/Deck.tsx` | sahna: masshtab, klaviatura, qadamlar; faol savolni serverga aytadi |
| `components/live/` | `LiveSlide.tsx` (interaktiv slaydlar), `Audience.tsx` (telefon sahifasi), `Reactions.tsx` |
| `lib/live.ts` | SignalR mijozi: ulanish, qayta ulanish, holat |
| `slides/` | slaydlar; `index.ts` endi qo'lda tahrirlanadi (tartib, ma'ruzachi matni). `Slide3.tsx` qo'lda qayta tuzilgan (MÜDEK chapda, xarita o'ngda) |
| `components/AssemblyMap.tsx`, `slides/mapData.ts` | 5-slayddagi xarita: delegat agentliklari nuqtalari (`PINS` ro'yxati — joy, yozuv siljishi). Chizma Natural Earth 1:110m (jamoat mulki) dan yaratilgan |
| `slides/SlideExperts.tsx`, `slides/globeData.ts`, `public/media/pool/` | 11-slayd «Qualified Experts Pool»: sonlar, sohalar, logotiplar va bayroqlar alohida elementlar (ro'yxatlar fayl boshida). Bayroqlar flag-icons (MIT), globus Natural Earth |
| `slides/GoingGlobal.tsx`, `slides/ggData.ts`, `public/media/gg/`, `public/fonts/` | «NQAAE at a glance» (`NQAAE_Going_Global_2026 1903.pptx`) slaydlari: fon — matnsiz rasm (PowerPoint'dan eksport), har bir matn bloki — alohida element, Tahrirlash rejimida o'zgaradi. Shriftlar Geologica va Onest (OFL, @fontsource). PPTX dagi 8-slayd o'rnida loyihadagi `SlideExperts` turadi |
| `backend/Enaee.Live/` | C# server: `Hubs/LiveHub.cs`, `Services/` (natijalar, efir), `Data/` (EF Core), `Program.cs` |
| `deploy/nginx.conf` | proxy sozlamasi (WebSocket ham) |
| `tools/html2next.py`, `manba/` | asl eksportdan konverter — qayta ishga tushirmang, qo'lda qilingan o'zgarishlarni o'chiradi |

Docker'siz ishlab chiqish: `npm install && npm run dev` (frontend) va `dotnet run --project backend/Enaee.Live` (PostgreSQL alohida kerak).

## Muqova fotosurati

1-slayd fonidagi fotosurat: «Istanbul panorama (16293921746).jpg» — Galata minorasidan Oltin Shox. Muallif Juraj Patekar, Wikimedia Commons, CC BY 2.0. Oltin shom rangi CSS bilan beriladi (`.cover-photo`, `.cover-autumn`). Litsenziya muallifni ko'rsatishni talab qiladi — yozuv «?» oynasining pastida; uni olib tashlamang.

## Cheklovlar

- Tomoshabin brauzerdagi tasodifiy ID bilan aniqlanadi (login yo'q). Boshqa brauzerdan qayta kirgan odam ikkinchi marta ovoz bera oladi.
- Ma'ruzachi matni sayt kodida turadi — saytni ochgan har kim N tugmasi bilan ko'ra oladi.
- `.env` faylini hech kimga yubormang va internetga joylamang.
