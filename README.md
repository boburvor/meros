# Meros-AI — Uzbekistan Heritage Guide

Yodgorlikni skanerlang, AI gid bilan suhbatlashing, marshrut tuzing va "Pasport"da shtamplar yig'ing.
Til: **UZ / EN / RU**. Backend: **Node.js + Express + SQLite**. AI: **Gemini** (matn, rasm, tabiiy ovoz).

## Nimalar bor
| | |
|---|---|
| **Ochiq sayt** | `/` Home, `/about` About, `/contact` Contact — login talab qilmaydi, UZ/EN/RU, SEO (title/description/OG, `sitemap.xml`, `robots.txt`). Home'da **Mashhur joylar**: 8 ta joy, shahar filtri, bosilganda katta foto + tavsif |
| **Aloqa formasi** | Xabarlar bazaga yoziladi va **Admin → Saytdan kelgan xabarlar** da o'qiladi (spamga qarshi: yashirin maydon + soatiga 5 ta limit) |
| **Skaner** | Foto/demo → yodgorlik, davri, sirlari, audio hikoya; demo kartalarda **haqiqiy foto** |
| **Konsyerj** | 4 xil gid bilan chat (oqimli javob), ovozli rejim |
| **Marshrut** | **3 ta tayyor marshrut** (Samarqand, Buxoro, Xiva — bir zumda, AI'siz), yoki 8 shahar bo'yicha AI marshrut; **haqiqiy xarita** (OpenStreetMap + Leaflet), har bekatda **foto**, masofa va yurish vaqti **haqiqiy koordinatalardan** hisoblanadi, nusxalash/ulashish/chop etish, "Google Maps'da ochish" |
| **Test (Pasport)** | Cheksiz savollar, **bir savol ikki marta tushmaydi** (hisobda saqlanadi), keyingisi oldindan tayyor |
| **Pasport** | Shtamplar va XP — hisobga bog'langan, qurilmalar o'rtasida sinxron |
| **Tabiiy ovoz** | Gemini TTS (gid uchun alohida ovoz); ishlamasa qurilma ovoziga o'tadi |
| **Login** | Email + parol, parol almashtirish, 30 kunlik httpOnly sessiya |
| **Admin panel** | Statistika, foydalanuvchilar (qidirish, bloklash, admin qilish, parolni tiklash, o'chirish), Gemini va ovozni tekshirish tugmalari |
| **Tezlik** | Vikipediya rasmlari/koordinatalari serverda keshlanadi (1 so'rov), rasmlar diskdan, umumiy AI keshi, gzip |
| **Himoya** | Kalit serverda, kunlik limit, rate limit, CSP, scrypt, same-origin tekshiruvi |

## Tez ishga tushirish
Kerak: **Node.js 22.13+** (SQLite o'rnatilgan, qo'shimcha o'rnatish yo'q).
```bash
npm install
cp .env.example .env       # GEMINI_API_KEY ni yozing
npm start                  # http://localhost:3030
```
**Birinchi ro'yxatdan o'tgan hisob avtomatik admin bo'ladi** — avval o'zingiz ro'yxatdan o'ting.

## Tuzilma
```
server/
  index.js          Express ilova, xavfsizlik sarlavhalari (CSP), marshrutlar
  config.js         .env sozlamalari
  db.js             SQLite (users, usage)
  security.js       scrypt, rate limiter, same-origin guard
  middleware.js     sessiya (JWT cookie), requireAuth / requireAdmin
  gemini.js         Gemini chaqiruvi, so'rov turini aniqlash
  wiki.js           Vikipediya (rasm + koordinata) — serverda, SQLite keshi, holat (health)
  imgcache.js       rasm proxy (faqat upload.wikimedia.org), diskka keshlaydi
  routes/           auth · passport · ai (proxy + kesh) · media (places/img) · public (sayt, foto, aloqa) · admin
public/
  index.html about.html contact.html   ochiq sayt  (css/site.css, js/site.js)
  app.html                             ilova (/app)  (css/app.css, js/app.js)
  js/wikidirect.js  brauzer tomonidan Vikipediya (server yeta olmasa zaxira)  ·  js/routes-data.js  tayyor marshrutlar
  vendor/leaflet (xarita, CDN'siz)  ·  favicon, manifest
test/               30 unit test (API) + test/e2e (brauzer muhitida 134 tekshiruv)
```

## Sozlamalar (`.env`)
| Kalit | Standart | Izoh |
|---|---|---|
| `GEMINI_API_KEY` | — | **Majburiy**. Faqat serverda |
| `CONTACT_EMAIL` | — | Contact sahifasida ko'rsatiladigan email (ixtiyoriy) |
| `ADMIN_EMAIL` | — | Shu email bilan ro'yxatdan o'tgan hisob ham admin bo'ladi |
| `ALLOW_REGISTER` | `true` | `false` — yangi ro'yxat yopiladi |
| `DAILY_LIMIT` | `200` | Oddiy foydalanuvchiga kuniga AI so'rovlari (admin cheksiz) |
| `AI_PER_MINUTE` | `150` | Foydalanuvchi uchun daqiqalik limit |
| `DATA_DIR` | `./data` | Baza va maxfiy kalit papkasi |
| `TRUST_PROXY` | `1` | HTTPS proksi orqasida 1, to'g'ridan-to'g'ri 0 |

## Deploy
**Docker**
```bash
docker build -t meros-ai .
docker run -d -p 3000:3000 -e GEMINI_API_KEY=... -v meros-data:/data meros-ai
```
**Render** — `render.yaml` tayyor (New → Blueprint). Hisoblar saqlanishi uchun **Persistent Disk** kerak
(`DATA_DIR=/var/data`). Disksiz har redeploydan keyin baza o'chadi.

Productionda: HTTPS yoqing, `ADMIN_EMAIL` yozing va Google Cloud'da kalitga faqat *Generative Language API* ruxsatini bering.

## Admin
Menyuda **Admin** tabi (faqat adminlarga):
- bugungi/haftalik so'rovlar (skaner, chat, matn, ovoz), faol foydalanuvchilar;
- **Gemini'ni tekshirish** va **Ovozni tekshirish** — sabab aniq matn bilan ko'rsatiladi;
- **Rasmlarni tekshirish** — server Vikipediya va rasm serveriga yetib bora oladimi (rasmlar chiqmasa, birinchi shuni bosing);
- **Keshni tozalash** va kesh statistikasi (AI javoblari, Vikipediya, rasmlar);
- foydalanuvchilar: qidirish, bloklash (darhol tizimdan chiqaradi), admin qilish, parolni tiklash, o'chirish.
O'zingizni bloklash/o'chirish/adminlikdan olish mumkin emas.

## API (qisqacha)
`POST /api/auth/register|login|logout|password` · `GET /api/auth/me` · `GET|PUT /api/passport`
`GET /api/public/site|photo/:slug/:size` · `POST /api/public/contact` (ochiq)
`POST /api/gemini/:model/:method` (proxy) · `GET /api/admin/overview|users` · `PATCH|DELETE /api/admin/users/:id`
· `POST /api/admin/users/:id/reset-password` · `POST /api/admin/test` · `GET /healthz`

## Testlar
```bash
npm test          # 30 ta: auth, ruxsatlar, bloklash, kvota, proxy, kesh, rasm proxy, ochiq sayt, aloqa formasi, xavfsizlik
npm run test:e2e  # 134 ta: haqiqiy server + brauzer muhiti (jsdom): sayt, login, admin, ovoz, xarita, test, til almashtirish
```

## Ovoz haqida
Ovoz `gemini-3.8-flash-tts` (zaxirada `…-lite-tts`, `3.1`, `2.5`) bilan yaratiladi; tilni o'zi aniqlaydi.
Gid ovozlarini `public/js/app.js` ichidagi `VOICES` da o'zgartiring. Xato bo'lsa, ilova sababni ko'rsatadi va qurilma ovoziga o'tadi.

## Rasm va xarita
Brauzer Vikipediyaga **o'zi bormaydi**: server nom bo'yicha maqolani topadi (rasm + koordinata), natijani 30 kun SQLite'da,
rasm fayllarini diskda (`DATA_DIR/imgcache`) saqlaydi. Shuning uchun sahifa tez ochiladi va tarmoq sekin/bloklangan bo'lsa ham
bir marta yuklangan rasmlar ishlayveradi. Xarita plitkalari OpenStreetMap'dan (attribution ko'rsatilgan); katta yuklama bo'lsa,
`public/js/app.js` dagi `tileLayer` manzilini o'zingizning plitka provayderingizga almashtiring.
Marshrut bekatlari koordinatasi: maqola nomi aniq mos kelsa — Vikipediya koordinatasi, aks holda modelning koordinatasi
(Oʻzbekiston chegarasidan tashqaridagilar rad etiladi).

## AI keshi
Demo skan va marshrutlar kabi aniq takrorlanadigan so'rovlar barcha foydalanuvchilar uchun bir marta hisoblanadi
(`X-Meros-Cache`). Keshdan kelgan javob Gemini kvotasini va foydalanuvchi limitini sarflamaydi. Chat, ovoz, test savollari va
foydalanuvchi yuklagan fotolar keshlanmaydi. Faqat to'liq va (JSON bo'lsa) to'g'ri parse bo'ladigan javoblar saqlanadi.

## Ochiq sayt (Home / About / Contact)
- `/` — Home: hero (haqiqiy foto), imkoniyatlar, 3 qadam, 4 ta joy fotosi, 4 ta gid, chaqiriq bloki.
- `/about` — loyiha maqsadi, qanday ishlashi, **AI xato qilishi mumkinligi**, maxfiylik (nimalar saqlanadi/saqlanmaydi).
- `/contact` — forma + ko'p so'raladigan savollar. `CONTACT_EMAIL` yozsangiz email ham ko'rinadi.
- `/app` — ilova. Login faqat shu yerda so'raladi; ilova `noindex`, Google faqat ochiq sahifalarni indekslaydi.
- Til tanlovi sayt va ilova o'rtasida umumiy; birinchi kirishda brauzer tiliga qarab (uz/ru/en) tanlanadi.
- Fotolar `/api/public/photo/<slug>/<size>` dan: faqat 7 ta qat'iy ro'yxatdagi joy, login shart emas, ochiq proxy emas.
- Matnlarni o'zgartirish: `public/*.html` (inglizcha asos) va `public/js/site.js` ichidagi `I18N` (uz/ru tarjimalari).

## Rasmlar chiqmasa
Rasmlar ikki bosqichda olinadi: **1)** server Vikipediyadan oladi va keshlaydi (tez, hamma uchun); **2)** server yeta olmasa
(tarmoq/IPv6/proksi/VPN), **brauzerning o'zi** Vikipediyadan to'g'ridan-to'g'ri oladi. Server ishga tushganda terminalda holat chiqadi:
`📷 Wikipedia/Wikimedia reachable…` yoki `⚠️ … unreachable from the server`. Admin → **"Rasmlarni tekshirish"** ham shuni ko'rsatadi.
- Server yeta olmasa ham sayt ishlaydi (brauzer zaxirasi), lekin rasmlar serverda keshlanmaydi.
- Server orqali ishlatish uchun: kompyuteringiz Vikipediyaga ulanishi kerak. Proksi/VPN bo'lsa: `NODE_USE_ENV_PROXY=1 npm start` (Node 24+) yoki VPN'ni butun tizim uchun yoqing.
- Vikimedia har bir dasturdan o'zini **aloqa ma'lumoti bilan** tanishtirishni talab qiladi: `.env` da `CONTACT_EMAIL` yozing (User-Agent ichiga qo'shiladi) yoki `HTTP_USER_AGENT` ni o'zingiz belgilang.
- Hech qaysi usul ishlamasa, kartalar gradient fon bilan ko'rinadi (xato chiqmaydi).
- **Qisman chiqmasa** (ba'zi joylar bor, ba'zilari yo'q): Admin → **Foto hisoboti** → "Hamma fotoni tekshirish". Jadvalda har joy uchun maqola nomi,
  manba (server/browser) va holat ko'rinadi: ✅ yuklandi, ⚠️ maqolada rasm yo'q, ❌ maqola topilmadi, ❌ fayl yuklanmadi. "Tozalab qayta olish" kesh'ni tozalaydi.
- Vikipediya rasmlarni endi `thumb.wikimedia.org` (oldin `upload.wikimedia.org`) manzilidan beradi va oxiriga `?utm_…` qo'shadi. Dastur ikkala manzilni qabul qiladi,
  `?utm_…` ni olib tashlaydi (bitta rasm — bitta kesh yozuvi) va faqat shu ikki Vikimedia manzili orasidagi yo'naltirishlarga ergashadi.
  Konsolda `…/summary/Kalta_Minor_Minaret 404` kabi qizil satrlar normal: bu "bunday nomli maqola yo'q" degani, keyin qidiruv zaxirasi to'g'ri maqolani topadi.
- **Noto'g'ri rasm** (masalan, choyxona o'rniga aviakompaniya logotipi): noto'g'ri rasm rasm yo'qligidan yomonroq, shuning uchun qidiruv natijasi faqat
  (1) so'ralgan nom bilan umumiy aniq so'zga ega bo'lsa va (2) O'zbekiston ichidagi koordinatali joy bo'lsa qabul qilinadi; nom bo'yicha Commons qidiruvida faqat JPEG va
  fayl nomida joy nomi bo'lgan rasmlar olinadi (logotip, xarita, gerb, juda uzun panoramalar o'tkazib yuboriladi).
- Marshrut kartalarida rasm: telefonda yuqorida 16:9, keng ekranda kartaning chap tomonida; karta rasmni hech qachon chetga chiqarib yubormaydi.
- Foto topish zanjiri: maqolaning bosh rasmi → (yo'q bo'lsa) **Wikimedia Commons qidiruvi** → (maqola umuman yo'q bo'lsa) Commons'da nom bo'yicha qidiruv.
  Xarita, logotip, gerb, sxema kabi fayllar o'tkazib yuboriladi; TIFF/PDF originallar o'rniga JPEG ko'rinishi ishlatiladi.

## Tayyor marshrutlar
`public/js/routes-data.js` ichida 3 ta marshrut (uch tilda). Yangisini qo'shish uchun shu faylga bir obyekt qo'shing:
`id`, `city`, `dur` (0 = yarim kun, 1 = bir kun), sarlavha/izoh va bekatlar (`wiki` — inglizcha Vikipediya maqolasi nomi, `lat/lng` — zaxira koordinata).
Maqola nomi aniq mos kelsa, Vikipediyaning aniq koordinatasi ishlatiladi. Masofa = to'g'ri chiziq × 1.3 (ko'chalar egri), tezlik 4.8 km/soat.
