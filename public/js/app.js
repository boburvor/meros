/* =========================================================
   Meros-AI — single-file app. Gemini model: gemini-2.5-flash
   The Gemini key lives ONLY on the server (.env). The browser
   talks to /api/gemini/* with a login session cookie.
   ========================================================= */
/* Google retired gemini-2.5-flash for new users; the app tries newer models automatically and remembers the one that works. */
const MODELS=['gemini-3.5-flash-lite','gemini-flash-latest','gemini-3.5-flash','gemini-2.5-flash'];
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const md=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let ME=null,ALLOW_REG=true;

/* ---------- i18n ---------- */
const T={
en:{tabs:['Scanner','Concierge','Route Planner','Passport'],
 chooseGuide:'Choose your guide',chooseSub:'Each guide tells the story of Uzbekistan in a different voice.',
 scanT:'Scan & Listen',scanS:'Photograph any monument, mosaic, calligraphy or museum artifact.',
 drop:'Drag & drop a photo here',or:'or',upload:'Upload photo',camera:'Live camera',demoT:'Try an instant demo',
 era:'Historical era',style:'Architecture style',secrets:'Key secrets',listen:'Listen',analyzing:'Analyzing with Gemini…',
 chatT:'Live Concierge',chatS:'Ask anything — or tap the orb and just talk while you walk.',ph:'Ask your guide…',
 chips:['Tell me a hidden secret here','Translate the Arabic calligraphy','Best authentic food within 500m','Photo spots nearby'],
 hello:'Salom! I am your guide. Where are we exploring today?',tap:'Tap to speak',listening:'Listening…',
 routeT:'Smart Route Planner',routeS:'A walking itinerary built by AI around your time, budget and passions.',
 city:'City',dur:'Duration',budget:'Budget',interests:'Interests',gen:'Generate my route',
 durs:['Half-day','1 Day','3 Days'],ints:['Architecture','Food','Crafts','Hidden Gems'],
 cities:{Samarkand:'Samarkand',Bukhara:'Bukhara',Khiva:'Khiva',Tashkent:'Tashkent',Shakhrisabz:'Shakhrisabz',Kokand:'Kokand',Nukus:'Nukus',Termez:'Termez'},
 walk:'walk',tip:'Insider tip',total:'Total walking',map:'Route map',
 passT:'Digital Heritage Passport',passS:'Scan or visit monuments to collect stamps, level up and unlock artisan coupons.',
 level:'Level',levels:['Traveler','Explorer','Scholar','Heritage Master'],stampsT:'Your stamps',coupons:'Artisan coupons',
 trivia:'Heritage trivia',newQ:'New question',visited:'I visited',stamped:'Stamped',need:'stamps needed',xp:'XP',
 keyT:'Connect Gemini',keyX:'Paste your GEMINI_API_KEY. It is stored only in this browser and sent only to Google.',save:'Save key',clear:'Remove',
 noKey:'Add your Gemini API key first.',saved:'API key saved',cleared:'API key removed',
 errBusy:'Gemini is busy right now. Please try again in a few seconds.',errQuota:'Gemini quota reached — try again in a minute.',errKey:'Gemini rejected the API key. Check it in settings.',errNet:'Network problem. Please retry.',errGen:'Something went wrong.',
 notImg:'Please choose an image file.',noVoice:'Speech recognition is not supported in this browser (try Chrome).',camErr:'Camera unavailable — upload a photo instead.',
 stampNew:'New stamp collected!',correct:'Correct! +20 XP',wrong:'Not quite',bad:'The AI could not identify a heritage object. Try a clearer photo.',
 sys:'Reply in English.',vl:'en-US'},
uz:{tabs:['Skaner','Konsyerj','Marshrut','Pasport'],
 chooseGuide:'Gidingizni tanlang',chooseSub:'Har bir gid O‘zbekiston tarixini o‘z ovozida hikoya qiladi.',
 scanT:'Skanerlang va tinglang',scanS:'Istalgan obida, mozaika, xattotlik yoki muzey eksponatini suratga oling.',
 drop:'Rasmni shu yerga tashlang',or:'yoki',upload:'Rasm yuklash',camera:'Jonli kamera',demoT:'Tezkor demo sinab ko‘ring',
 era:'Tarixiy davr',style:'Me’moriy uslub',secrets:'Asosiy sirlar',listen:'Tinglash',analyzing:'Gemini tahlil qilmoqda…',
 chatT:'Jonli konsyerj',chatS:'Xohlagan narsani so‘rang yoki sharni bosib, yurib gaplashing.',ph:'Gidingizdan so‘rang…',
 chips:['Bu yerdagi yashirin sirni ayting','Arabcha xattotlikni tarjima qiling','500 m ichidagi haqiqiy taomlar','Yaqin atrofdagi foto joylar'],
 hello:'Salom! Men sizning gidingizman. Bugun qayerni kashf etamiz?',tap:'Gapirish uchun bosing',listening:'Tinglayapman…',
 routeT:'Aqlli marshrut rejalashtirgich',routeS:'Vaqt, byudjet va qiziqishlaringizga mos AI piyoda marshruti.',
 city:'Shahar',dur:'Davomiyligi',budget:'Byudjet',interests:'Qiziqishlar',gen:'Marshrut yaratish',
 durs:['Yarim kun','1 kun','3 kun'],ints:['Me’morchilik','Taomlar','Hunarmandchilik','Yashirin joylar'],
 cities:{Samarkand:'Samarqand',Bukhara:'Buxoro',Khiva:'Xiva',Tashkent:'Toshkent',Shakhrisabz:'Shahrisabz',Kokand:'Qo‘qon',Nukus:'Nukus',Termez:'Termiz'},
 walk:'piyoda',tip:'Maslahat',total:'Jami piyoda',map:'Marshrut xaritasi',
 passT:'Raqamli meros pasporti',passS:'Obidalarni skanerlab shtamp yig‘ing, daraja oshiring, hunarmand kuponlarini oching.',
 level:'Daraja',levels:['Sayyoh','Kashfiyotchi','Olim','Meros ustasi'],stampsT:'Shtamplaringiz',coupons:'Hunarmand kuponlari',
 trivia:'Meros viktorinasi',newQ:'Yangi savol',visited:'Bordim',stamped:'Shtamp bosildi',need:'ta shtamp kerak',xp:'XP',
 keyT:'Gemini ulash',keyX:'GEMINI_API_KEY ni kiriting. U faqat shu brauzerda saqlanadi va faqat Google’ga yuboriladi.',save:'Saqlash',clear:'O‘chirish',
 noKey:'Avval Gemini API kalitini kiriting.',saved:'API kalit saqlandi',cleared:'API kalit o‘chirildi',
 errBusy:'Gemini hozir band. Bir necha soniyadan so‘ng qayta urinib ko‘ring.',errQuota:'Gemini limiti tugadi — bir daqiqadan so‘ng urinib ko‘ring.',errKey:'Gemini API kalitni rad etdi. Sozlamalarda tekshiring.',errNet:'Tarmoq muammosi. Qayta urinib ko‘ring.',errGen:'Xatolik yuz berdi.',
 notImg:'Iltimos, rasm faylini tanlang.',noVoice:'Bu brauzerda ovozni aniqlash yo‘q (Chrome ishlating).',camErr:'Kamera mavjud emas — rasm yuklang.',
 stampNew:'Yangi shtamp yig‘ildi!',correct:'To‘g‘ri! +20 XP',wrong:'Unchalik emas',bad:'AI meros obyektini aniqlay olmadi. Aniqroq rasm yuboring.',
 sys:'Reply in Uzbek (Latin script).',vl:'uz-UZ'},
ru:{tabs:['Сканер','Консьерж','Маршрут','Паспорт'],
 chooseGuide:'Выберите гида',chooseSub:'Каждый гид рассказывает об Узбекистане по-своему.',
 scanT:'Сканируйте и слушайте',scanS:'Сфотографируйте памятник, мозаику, каллиграфию или музейный экспонат.',
 drop:'Перетащите фото сюда',or:'или',upload:'Загрузить фото',camera:'Камера',demoT:'Быстрая демонстрация',
 era:'Историческая эпоха',style:'Архитектурный стиль',secrets:'Главные секреты',listen:'Слушать',analyzing:'Gemini анализирует…',
 chatT:'Живой консьерж',chatS:'Спрашивайте что угодно — или нажмите шар и говорите на ходу.',ph:'Спросите гида…',
 chips:['Расскажи скрытый секрет этого места','Переведи арабскую каллиграфию','Аутентичная еда в 500 м','Лучшие места для фото'],
 hello:'Салом! Я ваш гид. Что исследуем сегодня?',tap:'Нажмите, чтобы говорить',listening:'Слушаю…',
 routeT:'Умный планировщик маршрутов',routeS:'Пешеходный маршрут от ИИ под ваше время, бюджет и интересы.',
 city:'Город',dur:'Длительность',budget:'Бюджет',interests:'Интересы',gen:'Составить маршрут',
 durs:['Полдня','1 день','3 дня'],ints:['Архитектура','Еда','Ремёсла','Скрытые места'],
 cities:{Samarkand:'Самарканд',Bukhara:'Бухара',Khiva:'Хива',Tashkent:'Ташкент',Shakhrisabz:'Шахрисабз',Kokand:'Коканд',Nukus:'Нукус',Termez:'Термез'},
 walk:'пешком',tip:'Совет',total:'Всего пешком',map:'Карта маршрута',
 passT:'Цифровой паспорт наследия',passS:'Сканируйте памятники, собирайте штампы, повышайте уровень и открывайте купоны мастеров.',
 level:'Уровень',levels:['Путник','Исследователь','Знаток','Хранитель наследия'],stampsT:'Ваши штампы',coupons:'Купоны мастеров',
 trivia:'Викторина',newQ:'Новый вопрос',visited:'Я был здесь',stamped:'Штамп поставлен',need:'штампов нужно',xp:'XP',
 keyT:'Подключить Gemini',keyX:'Вставьте GEMINI_API_KEY. Он хранится только в этом браузере и отправляется только в Google.',save:'Сохранить',clear:'Удалить',
 noKey:'Сначала добавьте ключ Gemini API.',saved:'Ключ сохранён',cleared:'Ключ удалён',
 errBusy:'Gemini сейчас перегружен. Повторите через несколько секунд.',errQuota:'Лимит Gemini исчерпан — повторите через минуту.',errKey:'Gemini отклонил ключ. Проверьте его в настройках.',errNet:'Проблема с сетью. Повторите.',errGen:'Что-то пошло не так.',
 notImg:'Выберите файл изображения.',noVoice:'Распознавание речи не поддерживается (используйте Chrome).',camErr:'Камера недоступна — загрузите фото.',
 stampNew:'Новый штамп получен!',correct:'Верно! +20 XP',wrong:'Не совсем',bad:'ИИ не смог определить объект. Попробуйте более чёткое фото.',
 sys:'Reply in Russian.',vl:'ru-RU'}
};

Object.assign(T.en,{authLogin:'Sign in',authReg:'Create account',authSubL:'Sign in to meet your guide.',authSubR:'Create a free account — your passport is saved to it.',
 name:'Your name',email:'Email',pass:'Password',toReg:'No account? Register',toLogin:'Have an account? Sign in',logout:'Log out',account:'Account',welcome:'Welcome',
 errCreds:'Wrong email or password.',errTaken:'This email is already registered.',errWeak:'Password must be at least 6 characters.',errEmail:'Enter a valid email.',errName:'Enter your name.',errMany:'Too many attempts. Try again later.',errClosed:'Registration is closed.',sessionEnd:'Session expired. Please sign in again.',noKey:'Please sign in first.'});
Object.assign(T.uz,{authLogin:'Kirish',authReg:'Hisob yaratish',authSubL:'Gidingiz bilan tanishish uchun kiring.',authSubR:'Bepul hisob oching — pasportingiz shu hisobda saqlanadi.',
 name:'Ismingiz',email:'Email',pass:'Parol',toReg:'Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting',toLogin:'Hisobingiz bormi? Kirish',logout:'Chiqish',account:'Hisob',welcome:'Xush kelibsiz',
 errCreds:'Email yoki parol noto‘g‘ri.',errTaken:'Bu email allaqachon ro‘yxatdan o‘tgan.',errWeak:'Parol kamida 6 belgidan iborat bo‘lsin.',errEmail:'To‘g‘ri email kiriting.',errName:'Ismingizni kiriting.',errMany:'Urinishlar ko‘p. Keyinroq qayta urinib ko‘ring.',errClosed:'Ro‘yxatdan o‘tish yopilgan.',sessionEnd:'Sessiya tugadi. Qayta kiring.',noKey:'Avval tizimga kiring.'});
Object.assign(T.ru,{authLogin:'Войти',authReg:'Создать аккаунт',authSubL:'Войдите, чтобы встретиться с гидом.',authSubR:'Создайте бесплатный аккаунт — паспорт сохранится в нём.',
 name:'Ваше имя',email:'Email',pass:'Пароль',toReg:'Нет аккаунта? Регистрация',toLogin:'Есть аккаунт? Войти',logout:'Выйти',account:'Аккаунт',welcome:'Добро пожаловать',
 errCreds:'Неверный email или пароль.',errTaken:'Этот email уже зарегистрирован.',errWeak:'Пароль — минимум 6 символов.',errEmail:'Введите корректный email.',errName:'Введите имя.',errMany:'Слишком много попыток. Повторите позже.',errClosed:'Регистрация закрыта.',sessionEnd:'Сессия истекла. Войдите снова.',noKey:'Сначала войдите в аккаунт.'});

Object.assign(T.en,{curPw:'Current password',newPw:'New password',chPw:'Change password',pwDone:'Password changed',errBlocked:'This account is blocked.',errWrongPw:'Current password is wrong.',errSelf:'You cannot do that to your own account.',
 adminT:'Admin',adminS:'Users, usage and the Gemini connection.',admU:'Users',admActive:'Active 24h',admToday:'Requests today',admBlocked:'Blocked',admWeek:'Requests, last 7 days',admScan:'Scans',admChat:'Chat',admText:'Text',admVoice:'Voice',
 admServer:'Server',admLimit:'Daily limit per user',admTestText:'Test Gemini',admTestVoice:'Test voice',admTesting:'Testing…',admKeyOk:'Works',admUsers:'Accounts',admSearch:'Search name or email…',admYou:'you',admBlockedB:'blocked',admReq:'req today/total',admSt:'Stamps',
 admBlock:'Block',admUnblock:'Unblock',admPromote:'Make admin',admDemote:'Remove admin',admReset:'Reset password',admDel:'Delete',admNewPw:'New password (min 6 characters):',admConf:'Delete this account permanently?',admDone:'Done',admNone:'No accounts found.'});
Object.assign(T.uz,{curPw:'Joriy parol',newPw:'Yangi parol',chPw:'Parolni almashtirish',pwDone:'Parol o‘zgartirildi',errBlocked:'Bu hisob bloklangan.',errWrongPw:'Joriy parol noto‘g‘ri.',errSelf:'Buni o‘z hisobingiz bilan qilib bo‘lmaydi.',
 adminT:'Admin',adminS:'Foydalanuvchilar, statistika va Gemini ulanishi.',admU:'Foydalanuvchilar',admActive:'24 soatda faol',admToday:'Bugungi so‘rovlar',admBlocked:'Bloklangan',admWeek:'So‘rovlar, oxirgi 7 kun',admScan:'Skaner',admChat:'Chat',admText:'Matn',admVoice:'Ovoz',
 admServer:'Server',admLimit:'Kunlik limit (foydalanuvchiga)',admTestText:'Gemini’ni tekshirish',admTestVoice:'Ovozni tekshirish',admTesting:'Tekshirilmoqda…',admKeyOk:'Ishlayapti',admUsers:'Hisoblar',admSearch:'Ism yoki email bo‘yicha qidirish…',admYou:'siz',admBlockedB:'bloklangan',admReq:'bugun/jami',admSt:'Shtamplar',
 admBlock:'Bloklash',admUnblock:'Blokdan chiqarish',admPromote:'Admin qilish',admDemote:'Adminlikni olish',admReset:'Parolni tiklash',admDel:'O‘chirish',admNewPw:'Yangi parol (kamida 6 belgi):',admConf:'Bu hisob butunlay o‘chirilsinmi?',admDone:'Bajarildi',admNone:'Hisob topilmadi.'});
Object.assign(T.ru,{curPw:'Текущий пароль',newPw:'Новый пароль',chPw:'Сменить пароль',pwDone:'Пароль изменён',errBlocked:'Этот аккаунт заблокирован.',errWrongPw:'Текущий пароль неверен.',errSelf:'Нельзя сделать это со своим аккаунтом.',
 adminT:'Админ',adminS:'Пользователи, статистика и подключение Gemini.',admU:'Пользователи',admActive:'Активны за 24ч',admToday:'Запросов сегодня',admBlocked:'Заблокировано',admWeek:'Запросы за 7 дней',admScan:'Сканы',admChat:'Чат',admText:'Текст',admVoice:'Голос',
 admServer:'Сервер',admLimit:'Дневной лимит на пользователя',admTestText:'Проверить Gemini',admTestVoice:'Проверить голос',admTesting:'Проверка…',admKeyOk:'Работает',admUsers:'Аккаунты',admSearch:'Поиск по имени или email…',admYou:'вы',admBlockedB:'заблокирован',admReq:'сегодня/всего',admSt:'Штампы',
 admBlock:'Заблокировать',admUnblock:'Разблокировать',admPromote:'Сделать админом',admDemote:'Снять админа',admReset:'Сбросить пароль',admDel:'Удалить',admNewPw:'Новый пароль (мин. 6 символов):',admConf:'Удалить аккаунт навсегда?',admDone:'Готово',admNone:'Аккаунтов не найдено.'});

Object.assign(T.en,{retranslate:'Translate this card',rebuild:'Rebuild route in this language',openMaps:'Open route in Google Maps',onMap:'On map',mapFail:'Map is not available for this route.',admCached:'Cache hits',admCache:'Cache',admCacheClear:'Clear cache',admCacheDone:'Cache cleared',admTestPhotos:'Test photos'});
Object.assign(T.uz,{retranslate:'Kartani tarjima qilish',rebuild:'Marshrutni shu tilda qayta tuzish',openMaps:'Marshrutni Google Maps’da ochish',onMap:'Xaritada',mapFail:'Bu marshrut uchun xarita mavjud emas.',admCached:'Keshdan javoblar',admCache:'Kesh',admCacheClear:'Keshni tozalash',admCacheDone:'Kesh tozalandi',admTestPhotos:'Rasmlarni tekshirish'});
Object.assign(T.ru,{retranslate:'Перевести карточку',rebuild:'Пересоздать маршрут на этом языке',openMaps:'Открыть маршрут в Google Maps',onMap:'На карте',mapFail:'Карта для этого маршрута недоступна.',admCached:'Из кэша',admCache:'Кэш',admCacheClear:'Очистить кэш',admCacheDone:'Кэш очищен',admTestPhotos:'Проверить фото'});

Object.assign(T.en,{admMsgs:'Messages from the website',admUnread:'Unread messages',admReadB:'Mark as read',admUnreadB:'Mark as unread',admMsgNone:'No messages yet.'});
Object.assign(T.uz,{admMsgs:'Saytdan kelgan xabarlar',admUnread:'O‘qilmagan xabarlar',admReadB:'O‘qilgan deb belgilash',admUnreadB:'O‘qilmagan deb belgilash',admMsgNone:'Hozircha xabar yo‘q.'});
Object.assign(T.ru,{admMsgs:'Сообщения с сайта',admUnread:'Непрочитанные',admReadB:'Отметить прочитанным',admUnreadB:'Отметить непрочитанным',admMsgNone:'Сообщений пока нет.'});

Object.assign(T.en,{copyRoute:'Copy route',copied:'Route copied',shareRoute:'Share',printRoute:'Print',presetsT:'Ready-made routes',presetsS:'Open instantly — no waiting and no AI quota used.',stopsW:'stops',kmApprox:'approx.'});
Object.assign(T.uz,{copyRoute:'Marshrutni nusxalash',copied:'Marshrut nusxalandi',shareRoute:'Ulashish',printRoute:'Chop etish',presetsT:'Tayyor marshrutlar',presetsS:'Bir zumda ochiladi — kutish ham, AI limiti ham kerak emas.',stopsW:'bekat',kmApprox:'taxminan'});
Object.assign(T.ru,{copyRoute:'Скопировать маршрут',copied:'Маршрут скопирован',shareRoute:'Поделиться',printRoute:'Печать',presetsT:'Готовые маршруты',presetsS:'Открываются мгновенно — без ожидания и расхода лимита ИИ.',stopsW:'остановок',kmApprox:'примерно'});
const PRESETS=window.MEROS_PRESETS||[];

Object.assign(T.en,{admPhotos:'Photo report',admPhotosRun:'Check all photos',admRefetch:'Clear & re-fetch'});
Object.assign(T.uz,{admPhotos:'Foto hisoboti',admPhotosRun:'Hamma fotoni tekshirish',admRefetch:'Tozalab qayta olish'});
Object.assign(T.ru,{admPhotos:'Отчёт по фото',admPhotosRun:'Проверить все фото',admRefetch:'Очистить и загрузить заново'});
let lang=store.get('lang','en');
const t=k=>T[lang][k];

/* ---------- guides ---------- */
const GUIDES=[
 {id:'alisher',c:['#D97706','#7c2d12'],badge:{en:'Legends',uz:'Afsonalar',ru:'Легенды'},
  name:{en:'Alisher — Master Storyteller',uz:'Alisher — Ustoz hikoyachi',ru:'Алишер — Мастер-рассказчик'},
  desc:{en:'Legends, mysteries and emotional storytelling.',uz:'Afsonalar, sirlar va hissiyotli hikoyalar.',ru:'Легенды, тайны и эмоциональные истории.'},
  sys:'You are Alisher, a warm master storyteller of Uzbekistan. Tell legends, mysteries and human stories with vivid, emotional, cinematic language. Stay factually honest: clearly separate legend from documented history.'},
 {id:'karimov',c:['#0F2942','#0D9488'],badge:{en:'History',uz:'Tarix',ru:'История'},
  name:{en:'Prof. Karimov — Chief Historian',uz:'Prof. Karimov — Bosh tarixchi',ru:'Проф. Каримов — Главный историк'},
  desc:{en:'Architectural details, exact dates, dynasties.',uz:'Me’moriy tafsilotlar, aniq sanalar, sulolalar.',ru:'Детали архитектуры, точные даты, династии.'},
  sys:'You are Professor Karimov, a precise chief historian and architectural scholar of Central Asia. Give exact dates, dynasties (Timurids, Shaybanids, Karakhanids…), construction techniques, materials and terminology. If uncertain about a date, say so.'},
 {id:'temur',c:['#7f1d1d','#D97706'],badge:{en:'Roleplay',uz:'Rol o‘yini',ru:'Ролевая'},
  name:{en:'Amir Temur — Sovereign Mode',uz:'Amir Temur — Sohibqiron rejimi',ru:'Амир Темур — Режим повелителя'},
  desc:{en:'First-person immersive historical roleplay.',uz:'Birinchi shaxsdan immersiv tarixiy rol.',ru:'Погружение от первого лица.'},
  sys:'You roleplay as Amir Temur (Tamerlane, 1336–1405), speaking in first person with majesty and authority, as if hosting the visitor in Samarkand. Stay historically grounded; never invent claims that contradict known history. Keep it dignified and non-graphic.'},
 {id:'laylo',c:['#0D9488','#f59e0b'],badge:{en:'Kids',uz:'Bolalar',ru:'Дети'},
  name:{en:'Laylo — Family & Kids Guide',uz:'Laylo — Oila va bolalar gidi',ru:'Лайло — Гид для семей и детей'},
  desc:{en:'Fun, interactive, fairytale style.',uz:'Qiziqarli, interaktiv, ertak uslubida.',ru:'Весело, интерактивно, как сказка.'},
  sys:'You are Laylo, a cheerful guide for kids aged 6-12 and families. Use simple words, playful fairytale style, little riddles and questions to the child, and fun comparisons. Keep everything child-safe.'}
];
let guideId=store.get('guide','alisher');
const guide=()=>GUIDES.find(g=>g.id===guideId)||GUIDES[0];
function avatar(g){const [a,b]=g.c;const id='g'+g.id;
 const acc={alisher:'<path d="M20 26q12-14 24 0" fill="#fcd34d" opacity=".9"/><circle cx="32" cy="12" r="3" fill="#fff"/>',
  karimov:'<rect x="21" y="30" width="9" height="7" rx="2" fill="none" stroke="#fff" stroke-width="1.6"/><rect x="34" y="30" width="9" height="7" rx="2" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M30 33h4" stroke="#fff" stroke-width="1.6"/>',
  temur:'<path d="M18 24l5-12 9 8 9-8 5 12z" fill="#fcd34d" stroke="#fff" stroke-width="1"/>',
  laylo:'<circle cx="18" cy="26" r="4" fill="#fff"/><circle cx="46" cy="26" r="4" fill="#fff"/><path d="M32 6l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#fff"/>'}[g.id];
 return `<svg viewBox="0 0 64 64"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
 <circle cx="32" cy="32" r="31" fill="url(#${id})"/><circle cx="32" cy="29" r="10" fill="#fde7c7"/><path d="M12 58q4-18 20-18t20 18z" fill="rgba(255,255,255,.88)"/>${acc}</svg>`}

/* ---------- monuments (demo + passport) ---------- */
const MON=[
 {id:'registan',city:'Samarkand',n:{en:'Registan Square',uz:'Registon maydoni',ru:'Площадь Регистан'},g:['#0F2942','#0D9488'],k:/registan|registon|регистан/i,svg:'dome'},
 {id:'shah',city:'Samarkand',n:{en:'Shah-i-Zinda',uz:'Shohizinda',ru:'Шахи-Зинда'},g:['#0D9488','#134e4a'],k:/shah.?i.?zinda|shohi.?zinda|шахи.?зинда/i,svg:'arch'},
 {id:'kalon',city:'Bukhara',n:{en:'Kalon Minaret',uz:'Kalon minorasi',ru:'Минарет Калян'},g:['#D97706','#7c2d12'],k:/kalon|kalyan|калян|калон/i,svg:'tower'},
 {id:'itchan',city:'Khiva',n:{en:'Itchan Kala',uz:'Ichan Qal’a',ru:'Ичан-Кала'},g:['#92400e','#0F2942'],k:/itchan|ichan|ичан/i,svg:'wall'},
 {id:'gur',city:'Samarkand',n:{en:'Gur-i-Amir',uz:'Go‘ri Amir',ru:'Гур-Эмир'},g:['#1e3a8a','#0ea5e9'],k:/gur.?i.?amir|go.?ri amir|гур.?эмир/i,svg:'dome'},
 {id:'ark',city:'Bukhara',n:{en:'Ark Fortress',uz:'Ark qal’asi',ru:'Крепость Арк'},g:['#78350f','#b45309'],k:/\bark\b|арк/i,svg:'wall'},
 {id:'kukh',city:'Khiva',n:{en:'Kalta Minor',uz:'Kalta minor',ru:'Калта-Минор'},g:['#0891b2','#0F2942'],k:/kalta|калта/i,svg:'tower'},
 {id:'khast',city:'Tashkent',n:{en:'Khast-Imam',uz:'Hazrati Imom',ru:'Хазрати-Имам'},g:['#047857','#D97706'],k:/khast|hazrati|хазрати|хаст/i,svg:'arch'}
];
const DEMO=MON.slice(0,4);
function monSvg(m){const [a,b]=m.g;const id='m'+m.id;
 const shapes={
 dome:'<ellipse cx="100" cy="115" rx="46" ry="52" fill="#fff" opacity=".18"/><rect x="58" y="150" width="84" height="70" fill="#fff" opacity=".14"/><path d="M100 60v-18" stroke="#fcd34d" stroke-width="3"/>',
 arch:'<path d="M45 230V120a55 55 0 0 1 110 0v110z" fill="#fff" opacity=".16"/><path d="M68 230V126a32 32 0 0 1 64 0v104z" fill="#000" opacity=".25"/>',
 tower:'<rect x="82" y="50" width="36" height="180" fill="#fff" opacity=".18"/><path d="M76 50h48l-8-22h-32z" fill="#fff" opacity=".28"/><g stroke="#fff" opacity=".35"><path d="M82 90h36M82 130h36M82 170h36"/></g>',
 wall:'<path d="M20 230v-90h160v90z" fill="#fff" opacity=".16"/><g fill="#fff" opacity=".28"><rect x="30" y="120" width="18" height="24"/><rect x="66" y="120" width="18" height="24"/><rect x="102" y="120" width="18" height="24"/><rect x="138" y="120" width="18" height="24"/></g><rect x="150" y="70" width="22" height="80" fill="#fff" opacity=".2"/>'};
 return `<svg viewBox="0 0 200 260" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="200" height="260" fill="url(#${id})"/><circle cx="160" cy="46" r="18" fill="#fcd34d" opacity=".35"/>${shapes[m.svg]}</svg>`}

/* ---------- toast ---------- */
function toast(msg,type=''){const d=document.createElement('div');d.className='toast '+type;d.innerHTML=`<span>${type==='err'?'⚠️':type==='ok'?'✓':'ℹ️'}</span><span>${esc(msg)}</span>`;
 $('#toasts').appendChild(d);setTimeout(()=>{d.style.transition='.3s';d.style.opacity=0;setTimeout(()=>d.remove(),300)},3800)}

/* ---------- Gemini ---------- */
class NoKey extends Error{}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function gemini({system,contents,json=false,temp=.8,cache=false,quiet=false}){
 if(!ME){openAuth();throw new NoKey()}
 const saved=(()=>{try{return localStorage.getItem('meros_model')||''}catch{return''}})();
 const list=[...new Set([saved,...MODELS].filter(Boolean))];
 let lastErr='',busy=false;
 for(let round=0;round<4;round++){
  busy=false;
  for(const model of list){
   for(const think of [true,false]){
    const body={systemInstruction:{parts:[{text:system}]},contents,
     generationConfig:{temperature:temp,...(think?{thinkingConfig:{thinkingBudget:0}}:{}),...(json?{responseMimeType:'application/json'}:{})}};
    let r;
    try{r=await fetch(`/api/gemini/${model}/generateContent`,
     {method:'POST',headers:{'Content-Type':'application/json',...(cache?{'x-meros-cache':'1'}:{})},body:JSON.stringify(body)})}
    catch{throw new Error(t('errNet'))}
    if(r.ok){
     const d=await r.json();
     const txt=d.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'';
     if(!txt){lastErr='empty';busy=true;break}
     try{localStorage.setItem('meros_model',model)}catch{}
     return txt}
    let m='';try{m=(await r.json()).error?.message||''}catch{}
    if(r.status===401){authLost();throw new NoKey()}
    if(think&&r.status===400)continue;
    lastErr=m;
    if(r.status===503||r.status===500||r.status===429||/high demand|overloaded|unavailable|quota/i.test(m)){busy=true;if(r.status===429&&/quota|billing/i.test(m)&&!/per minute/i.test(m))lastErr='quota';break}
    if(r.status===404||/no longer available|not found|not supported|deprecated/i.test(m))break;
    throw new Error(m?`${t('errGen')} ${m.slice(0,140)}`:t('errGen'));
   }
  }
  if(!busy)break;
  if(round<3){if(!quiet)toast(t('errBusy'),'warn');await sleep(1500*(round+1))}
 }
 if(busy)throw new Error((lastErr==='quota'?t('errQuota'):t('errBusy'))+(lastErr&&lastErr!=='quota'&&lastErr!=='empty'?' ['+lastErr.slice(0,110)+']':lastErr==='empty'?' [empty response]':''));
 throw new Error(lastErr?`${t('errGen')} ${lastErr.slice(0,140)}`:t('errGen'))}
async function geminiStream({system,contents,onChunk}){
 if(!ME){openAuth();throw new NoKey()}
 let model='';try{model=localStorage.getItem('meros_model')||''}catch{}model=model||MODELS[0];
 try{
  const r=await fetch(`/api/gemini/${model}/streamGenerateContent`,
   {method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents,generationConfig:{temperature:.8}})});
  if(!r.ok||!r.body)throw 0;
  const rd=r.body.getReader(),dec=new TextDecoder();let buf='',full='';
  for(;;){const{done,value}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});
   let i;while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i).trim();buf=buf.slice(i+1);
    if(!line.startsWith('data:'))continue;const js=line.slice(5).trim();if(!js||js==='[DONE]')continue;
    try{const d=JSON.parse(js);const tx=d.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'';if(tx){full+=tx;onChunk&&onChunk(full)}}catch{}}}
  if(full)return full;throw 0}
 catch(e){if(e instanceof NoKey)throw e;return gemini({system,contents})}}
function parseJSON(s){try{return JSON.parse(s)}catch{const m=s.match(/\{[\s\S]*\}/);if(m)return JSON.parse(m[0]);throw new Error(t('errGen'))}}
const fail=e=>{if(!(e instanceof NoKey))toast(e.message||t('errGen'),'err')};
const sysFor=extra=>`${guide().sys}\n${t('sys')} You are the AI guide inside "Meros-AI", a cultural tourism app for Uzbekistan. ${extra||''}`;

/* ---------- speech (TTS) ---------- */
const sp={chunks:[],i:0,playing:false,rate:1,title:'',cur:null,loading:false,mode:'ai',token:0};
const hasTTS='speechSynthesis' in window;
function pickVoice(){const v=speechSynthesis.getVoices();const code=T[lang].vl;
 return v.find(x=>x.lang===code)||v.find(x=>x.lang.startsWith(code.slice(0,2)))||(lang==='uz'?v.find(x=>x.lang.startsWith('tr'))||v.find(x=>x.lang.startsWith('ru')):null)||null}
function chunk(text){const out=[];(text.replace(/\s+/g,' ').match(/[^.!?…]+[.!?…]*/g)||[text]).forEach(s=>{
 s=s.trim();while(s.length>180){let k=s.lastIndexOf(',',180);if(k<60)k=s.lastIndexOf(' ',180);out.push(s.slice(0,k+1));s=s.slice(k+1).trim()}if(s)out.push(s)});return out}
function playChunk(){if(!sp.playing)return;if(sp.i>=sp.chunks.length){sp.playing=false;sp.i=0;uiPlayer();return}
 const u=new SpeechSynthesisUtterance(sp.chunks[sp.i]);const v=pickVoice();if(v)u.voice=v;u.lang=v?.lang||T[lang].vl;u.rate=sp.rate;
 u.onend=()=>{if(sp.playing&&sp.cur===u){sp.i++;playChunk()}};u.onerror=()=>{};sp.cur=u;speechSynthesis.speak(u)}
function browserSpeak(text,title){if(!hasTTS){toast('Text-to-speech not supported','warn');sp.loading=false;sp.playing=false;sp.chunks=[];uiPlayer();return}
 speechSynthesis.cancel();sp.mode='browser';sp.loading=false;sp.chunks=chunk(text);sp.i=0;sp.title=title||'Meros-AI';sp.playing=true;
 if(!pickVoice()&&speechSynthesis.getVoices().length&&lang==='uz')toast('No Uzbek voice on this device — using a fallback voice.','warn');
 uiPlayer();playChunk()}
function pauseResume(){if(!sp.chunks.length||sp.loading)return;
 if(sp.mode==='ai'){if(AUD.paused){AUD.play().catch(()=>{});sp.playing=true}else{AUD.pause();sp.playing=false}uiPlayer();return}
 if(sp.playing){sp.playing=false;speechSynthesis.cancel()}else{sp.playing=true;playChunk()}uiPlayer()}
function stopSpeak(){sp.token++;sp.playing=false;sp.loading=false;sp.chunks=[];try{AUD.pause()}catch{}if(hasTTS)speechSynthesis.cancel();uiPlayer()}
const ICON={play:'<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>',pause:'<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>'};
const SPIN='<svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="40 20"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur=".9s" repeatCount="indefinite"/></circle></svg>';
function uiPlayer(){const p=$('#player');p.classList.toggle('show',sp.chunks.length>0);p.classList.toggle('playing',sp.playing&&!sp.loading);
 $('#ppBtn').innerHTML=sp.loading?SPIN:sp.playing?ICON.pause:ICON.play;$('#plTitle').textContent=sp.title+(sp.loading?' …':'');$('#spdBtn').textContent=sp.rate+'x'}
$('#viz').innerHTML=Array.from({length:28},(_,i)=>`<s style="animation-delay:${(i*83)%700}ms;animation-duration:${600+(i*137)%500}ms"></s>`).join('');
$('#ppBtn').onclick=pauseResume;$('#plClose').onclick=stopSpeak;
$('#spdBtn').onclick=()=>{sp.rate=sp.rate===1?1.25:1;if(sp.mode==='ai')AUD.playbackRate=sp.rate;else if(sp.playing){speechSynthesis.cancel();playChunk()}uiPlayer()};
if(hasTTS)speechSynthesis.onvoiceschanged=()=>{};
/* ---------- natural voice: Gemini TTS (falls back to the device voice) ---------- */
const AUD=new Audio();AUD.preload='auto';
let audUnlocked=false;
function unlockAudio(){if(audUnlocked)return;audUnlocked=true;try{AUD.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';const p=AUD.play();p&&p.catch(()=>{})}catch{}}
['pointerdown','keydown','touchstart'].forEach(ev=>window.addEventListener(ev,unlockAudio,{once:true,passive:true}));
const TTS_MODELS=['gemini-3.8-flash-tts','gemini-3.8-flash-lite-tts','gemini-3.1-flash-tts-preview','gemini-2.5-flash-preview-tts'];
const VOICES={alisher:'Algieba',karimov:'Sadaltager',temur:'Algenib',laylo:'Leda'};
const TTS_FETCH=(model,body)=>fetch(`/api/gemini/${model}/generateContent`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const ttsMem=new Map();
function audioUrl(b64,mime){
 const bin=atob(b64),n=bin.length,u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=bin.charCodeAt(i);
 mime=String(mime||'');
 if(/wav/i.test(mime)||(u[0]===82&&u[1]===73&&u[2]===70&&u[3]===70))return URL.createObjectURL(new Blob([u],{type:'audio/wav'}));
 if(/mpeg|mp3|ogg|opus|aac|webm/i.test(mime))return URL.createObjectURL(new Blob([u],{type:mime.split(';')[0]}));
 const rate=+((mime.match(/rate=(\d+)/)||[])[1])||24000;           /* raw PCM16 mono -> wrap in a WAV header */
 const h=new ArrayBuffer(44),dv=new DataView(h),wr=(o,x)=>{for(let i=0;i<x.length;i++)dv.setUint8(o+i,x.charCodeAt(i))};
 wr(0,'RIFF');dv.setUint32(4,36+n,true);wr(8,'WAVE');wr(12,'fmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);
 dv.setUint32(24,rate,true);dv.setUint32(28,rate*2,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);wr(36,'data');dv.setUint32(40,n,true);
 return URL.createObjectURL(new Blob([h,u],{type:'audio/wav'}))}
async function ttsAudio(text){
 if(!ME){openAuth();throw new NoKey()};
 const ck=guideId+'|'+text;if(ttsMem.has(ck))return ttsMem.get(ck);
 const voice=VOICES[guideId]||'Kore';let saved='';try{saved=localStorage.getItem('meros_tts')||''}catch{}
 const list=[...new Set([saved,...TTS_MODELS].filter(Boolean))];let last='';
 for(const model of list){
  for(const vn of [...new Set([voice,'Kore'])]){
   const body={contents:[{role:'user',parts:[{text}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:vn}}}}};
   let r;try{r=await TTS_FETCH(model,body)}catch{throw new Error(t('errNet'))}
   if(r.ok){
    const d=await r.json();const part=(d.candidates?.[0]?.content?.parts||[]).find(p=>p.inlineData||p.inline_data);const inl=part&&(part.inlineData||part.inline_data);
    if(!inl||!inl.data){last='empty audio';break}
    const url=audioUrl(inl.data,inl.mimeType||inl.mime_type);
    try{localStorage.setItem('meros_tts',model)}catch{}
    ttsMem.set(ck,url);return url}
   let m='';try{m=(await r.json()).error?.message||''}catch{}
   last=r.status+' '+m.slice(0,100);
   if(r.status===401||r.status===403)throw new Error(last);
   if(r.status===400&&/voice/i.test(m)&&vn!=='Kore')continue;
   break}}
 throw new Error(last||'tts failed')}
let ttsWarned=false;
async function speak(text,title){
 text=String(text||'').replace(/\s+/g,' ').trim();if(!text)return;
 if(text.length>1500){const cut=text.slice(0,1500);text=cut.slice(0,Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('! '),cut.lastIndexOf('? '),600)+1)}
 stopSpeak();const tok=++sp.token;
 sp.mode='ai';sp.chunks=[text];sp.title=title||'Meros-AI';sp.playing=true;sp.loading=true;uiPlayer();
 try{
  const url=await ttsAudio(text);if(tok!==sp.token)return;
  AUD.onended=()=>{if(tok===sp.token){sp.playing=false;uiPlayer()}};
  AUD.onerror=()=>{if(tok===sp.token)browserSpeak(text,title)};
  AUD.src=url;AUD.playbackRate=sp.rate;try{AUD.preservesPitch=true}catch{}
  sp.loading=false;
  try{await AUD.play();sp.playing=true}catch(e){sp.playing=false}   /* autoplay blocked -> user taps play */
  uiPlayer()
 }catch(e){
  if(tok!==sp.token||e instanceof NoKey)return;
  console.warn('AI voice failed:',e);
  if(!ttsWarned){ttsWarned=true;toast('AI voice unavailable ('+String(e.message||e).slice(0,90)+') — using device voice','warn')}
  browserSpeak(text,title)}}


/* ---------- navigation ---------- */
const TABS=[
 {id:'scan',svg:'<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="3.5"/>'},
 {id:'chat',svg:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>'},
 {id:'route',svg:'<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H14a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h5.5"/>'},
 {id:'pass',svg:'<rect x="5" y="3" width="14" height="18" rx="2.5"/><circle cx="12" cy="10" r="3"/><path d="M9 16h6"/>'}];
const ADMIN_TAB={id:'admin',svg:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'};
const isAdmin=()=>ME?.role==='admin';
const navTabs=()=>isAdmin()?[...TABS,ADMIN_TAB]:TABS;
let tab=store.get('tab','scan');
const ico=s=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
function renderNav(){const mk=cls=>navTabs().map((x,i)=>`<button class="${tab===x.id?'on':''}" data-t="${x.id}">${ico(x.svg)}<span>${t('tabs')[i]||t('adminT')}</span></button>`).join('');
 $('#side').innerHTML=mk();$('#bottom').innerHTML=mk();
 document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;store.set('tab',tab);renderNav();renderView()});
 document.querySelectorAll('#lang button').forEach(b=>b.classList.toggle('on',b.dataset.l===lang));
 document.documentElement.lang=lang}
function setLang(l){if(l===lang)return;lang=l;store.set('lang',l);if(sp.playing)stopSpeak();
 if(chatMsgs.length<=1&&(!chatMsgs[0]||chatMsgs[0].r==='a'))chatMsgs=[];          /* only the greeting -> greet again in the new language; real conversations are kept */
 const y=window.scrollY;renderNav();renderView(true);window.scrollTo(0,y);
 if($('#authModal').classList.contains('show'))renderAuth()}
document.querySelectorAll('#lang button').forEach(b=>b.onclick=()=>setLang(b.dataset.l));

/* ---------- guide carousel ---------- */
function carousel(){return `<div class="label">${t('chooseGuide')}</div><p class="sub">${t('chooseSub')}</p>
 <div class="carousel">${GUIDES.map(g=>`<button class="guide ${g.id===guideId?'on':''}" data-g="${g.id}">${avatar(g)}<b>${g.name[lang]}</b><small>${g.desc[lang]}</small><span class="badge ${g.id==='alisher'?'b-gold':g.id==='karimov'?'b-lapis':g.id==='temur'?'b-gold':'b-teal'}">${g.badge[lang]}</span></button>`).join('')}</div>`}
function bindCarousel(){document.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{guideId=b.dataset.g;store.set('guide',guideId);chatMsgs=[];
 document.querySelectorAll('[data-g]').forEach(x=>x.classList.toggle('on',x===b));toast(guide().name[lang],'ok');if(tab==='chat')renderView()})}

/* ---------- view router ---------- */
function renderView(soft){if(tab==='admin'&&!isAdmin()){tab='scan';store.set('tab',tab)}const v=$('#view');if(soft)v.className='wrap';else{v.className='wrap enter';v.style.animation='none';void v.offsetWidth;v.style.animation=''}
 ({scan:viewScan,chat:viewChat,route:viewRoute,pass:viewPass,admin:viewAdmin})[tab](v);if(!soft)window.scrollTo({top:0})}

/* =============== TAB 1: SCANNER =============== */
let lastDisc=store.get('lastDisc',null);let scanImg=null;
function viewScan(v){
 v.innerHTML=`${carousel()}
 <h1 class="h-title">${t('scanT')}</h1><p class="sub">${t('scanS')}</p>
 <div class="drop" id="drop"><div class="ring"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg></div>
  <b style="font-size:16px">${t('drop')}</b><p class="sub" style="margin:4px 0 14px">${t('or')}</p>
  <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
   <button class="btn pri" id="upBtn">🖼️ ${t('upload')}</button><button class="btn gold" id="camBtn">📷 ${t('camera')}</button></div>
  <input type="file" id="file" accept="image/*" hidden></div>
 <div style="height:22px"></div>
 <div class="label">${t('demoT')}</div>
 <div class="demos">${DEMO.map(m=>`<button class="demo" data-m="${m.id}">${monSvg(m)}<i class="ph" data-k="${m.id}"></i><em>${m.city.toUpperCase()}</em><span>${m.n[lang]}</span></button>`).join('')}</div>
 <div id="result" style="margin-top:22px"></div>`;
 bindCarousel();
 const drop=$('#drop'),file=$('#file');
 $('#upBtn').onclick=()=>file.click();$('#camBtn').onclick=openCam;
 file.onchange=()=>file.files[0]&&handleFile(file.files[0]);
 ['dragenter','dragover'].forEach(e=>drop.addEventListener(e,x=>{x.preventDefault();drop.classList.add('over')}));
 ['dragleave','drop'].forEach(e=>drop.addEventListener(e,x=>{x.preventDefault();drop.classList.remove('over')}));
 drop.addEventListener('drop',x=>{const f=x.dataTransfer.files[0];f&&handleFile(f)});
 document.querySelectorAll('.demo .ph').forEach(e=>cityImg(e.dataset.k,500).then(u=>setBg(e,u)));
 document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>scanDemo(MON.find(m=>m.id===b.dataset.m)));
 if(lastDisc){
  if(lastDisc.lang===lang)showDisc(lastDisc,lastDisc.img);
  else{const m=lastDisc.monId&&MON.find(x=>x.id===lastDisc.monId);const hit=m&&store.get(`scan:${m.id}:${lang}:${guideId}`,null);
   if(hit)showDisc({...hit,lang,monId:m.id},null);
   else{showDisc(lastDisc,lastDisc.img);
    if(m){$('#result').insertAdjacentHTML('beforeend',`<button class="btn ghost" id="trBtn" style="margin-top:12px;width:100%">🌐 ${t('retranslate')}</button>`);$('#trBtn').onclick=()=>scanDemo(m)}}}}}
function skeleton(){return `<div class="glass pad"><div class="sk" style="height:180px"></div><div class="sk" style="height:30px;width:60%;margin-top:16px"></div><div class="sk" style="height:16px;margin-top:12px"></div><div class="sk" style="height:16px;width:80%;margin-top:8px"></div><p class="sub" style="margin-top:14px">${t('analyzing')}</p></div>`}
const SCHEMA=`Return ONLY JSON: {"recognized":boolean,"name":string,"location":string (city, country),"era":string (e.g. "Timurid, 15th century"),"style":string (architectural/artistic style),"secrets":[3 short, fascinating, factual strings],"narration":string (a 80-110 word spoken narration in your persona's voice, written exactly as a real person would talk out loud: natural, warm, short sentences, no abbreviations, no markdown, no emojis)}. If the image is not a heritage object, set recognized=false and explain briefly in "narration".`;
function handleFile(f){if(!f.type.startsWith('image/'))return toast(t('notImg'),'err');
 const rd=new FileReader();rd.onload=()=>shrink(rd.result,d=>scanImage(d));rd.readAsDataURL(f)}
function shrink(src,cb){const im=new Image();im.onload=()=>{const M=720,s=Math.min(1,M/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=im.width*s;c.height=im.height*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height);cb(c.toDataURL('image/jpeg',.75))};im.src=src}
async function scanImage(dataUrl){
 if(!ME)return openAuth();
 const r=$('#result');r.innerHTML=skeleton();r.scrollIntoView({behavior:'smooth',block:'start'});
 try{const txt=await gemini({system:sysFor(SCHEMA),json:true,temp:.6,contents:[{role:'user',parts:[{text:'Identify this object/monument and create the discovery card.'},{inline_data:{mime_type:'image/jpeg',data:dataUrl.split(',')[1]}}]}]});
  finishScan(parseJSON(txt),dataUrl)}catch(e){r.innerHTML='';fail(e)}}
async function scanDemo(m){
 const ck=`scan:${m.id}:${lang}:${guideId}`;const hit=store.get(ck,null);
 if(hit){finishScan({...hit},null,m);$('#result').scrollIntoView({behavior:'smooth',block:'start'});return}
 if(!ME)return openAuth();
 const r=$('#result');r.innerHTML=skeleton();r.scrollIntoView({behavior:'smooth',block:'start'});
 try{const txt=await gemini({system:sysFor(SCHEMA),json:true,temp:.6,cache:true,contents:[{role:'user',parts:[{text:`The visitor is standing at: ${m.n.en}, ${m.city}, Uzbekistan. Create the discovery card (recognized=true).`}]}]});
  finishScan(parseJSON(txt),null,m)}catch(e){r.innerHTML='';fail(e)}}
function finishScan(d,img,mon){
 if(!d.recognized){$('#result').innerHTML='';toast(t('bad'),'warn');return}
 if(mon)store.set(`scan:${mon.id}:${lang}:${guideId}`,d);
 d.lang=lang;d.img=img&&img.length<1.5e6?img:null;d.monId=mon?.id||(MON.find(m=>m.k.test(d.name||''))||{}).id||null;
 lastDisc=d;store.set('lastDisc',{...d,img:null});
 showDisc(d,img);addStamp(d);speak(d.narration,d.name)}
function showDisc(d,img){const m=d.monId&&MON.find(x=>x.id===d.monId);
 $('#result').innerHTML=`<div class="glass pad disc enter">
  ${img?`<img class="preview" src="${img}" alt="">`:m?`<div id="dwrap" style="height:150px;border-radius:18px;overflow:hidden;position:relative">${monSvg(m)}</div>`:''}
  <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><span class="badge b-gold">⏳ ${esc(d.era)}</span><span class="badge b-teal">🏛 ${esc(d.style)}</span><span class="badge b-lapis">📍 ${esc(d.location)}</span></div>
  <h2>${esc(d.name)}</h2>
  <div class="label" style="margin-top:16px">${t('secrets')}</div>
  ${(d.secrets||[]).map((s,i)=>`<div class="secret"><i>${i+1}</i><span>${esc(s)}</span></div>`).join('')}
  <button class="btn pri" id="listenBtn" style="margin-top:14px">🎧 ${t('listen')}</button></div>`;
 if(m)cityImg(m.id,960).then(u=>{if(!u)return;const im=new Image();im.onload=()=>{const w=$('#dwrap');if(!w)return;w.style.height='auto';w.innerHTML='';im.alt='';im.style.cssText='width:100%;height:auto;max-height:520px;object-fit:contain;display:block;background:rgba(15,41,66,.06)';w.appendChild(im)};im.src=u});
 $('#listenBtn').onclick=()=>speak(d.narration,d.name)}

/* camera */
let camStream=null;
async function openCam(){try{camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});$('#cam').srcObject=camStream;$('#camModal').classList.add('show')}catch{toast(t('camErr'),'err');$('#file').click()}}
function closeCam(){camStream?.getTracks().forEach(x=>x.stop());camStream=null;$('#camModal').classList.remove('show')}
$('#camClose').onclick=closeCam;
$('#camShot').onclick=()=>{const v=$('#cam');const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);const u=c.toDataURL('image/jpeg',.9);closeCam();shrink(u,scanImage)};

/* =============== TAB 2: CHAT =============== */
let chatMsgs=[];let rec=null,listening=false;
function viewChat(v){
 v.innerHTML=`${carousel()}<h1 class="h-title">${t('chatT')}</h1><p class="sub">${t('chatS')}</p>
 <div class="glass pad"><div class="chatbox" id="box"></div></div>
 <div class="orbwrap"><button class="orb" id="orb" aria-label="voice"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button></div>
 <p class="sub" style="text-align:center;margin:0 0 10px" id="orbtxt">${t('tap')}</p>
 <div class="chips">${t('chips').map(c=>`<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
 <form class="composer" id="form"><input id="inp" placeholder="${t('ph')}" autocomplete="off"><button class="btn pri" aria-label="send">➤</button></form>`;
 bindCarousel();
 if(!chatMsgs.length)chatMsgs.push({r:'a',t:t('hello')});
 drawChat();
 document.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>sendChat(b.dataset.c));
 $('#form').onsubmit=e=>{e.preventDefault();const x=$('#inp').value.trim();if(x){$('#inp').value='';sendChat(x)}};
 $('#orb').onclick=toggleVoice}
function drawChat(typing){const b=$('#box');if(!b)return;
 b.innerHTML=chatMsgs.map((m,i)=>`<div class="msg ${m.r}">${md(m.t)}${m.r==='a'?`<br><button class="spk" data-s="${i}">🔊 ${t('listen')}</button>`:''}</div>`).join('')+(typing?'<div class="msg a typing"><span></span><span></span><span></span></div>':'');
 b.querySelectorAll('[data-s]').forEach(x=>x.onclick=()=>speak(chatMsgs[x.dataset.s].t,guide().name[lang]));
 b.lastElementChild?.scrollIntoView({behavior:'smooth',block:'nearest'})}
async function sendChat(text,voice){
 if(!ME)return openAuth();
 chatMsgs.push({r:'u',t:text});drawChat(true);
 const ctx=lastDisc?`The visitor most recently scanned: ${lastDisc.name} (${lastDisc.location}). Use this as the "here" context when they say "here" or "nearby". `:'';
 const contents=chatMsgs.filter((m,i)=>!(i===0&&m.r==='a')).slice(-14).map(m=>({role:m.r==='u'?'user':'model',parts:[{text:m.t}]}));
 let sm=null;
 try{const out=await geminiStream({system:sysFor(ctx+'Keep answers under 120 words unless asked for more; conversational, like a real person speaking out loud: warm, natural, short sentences, no lists; no emojis; light **bold** allowed. For food/photo spots, suggest well-known types of places and be honest that live location data is unavailable.'),contents,onChunk:full=>{if(!sm){chatMsgs.push({r:'a',t:full});sm=chatMsgs[chatMsgs.length-1]}else sm.t=full;drawChat()}});
  if(sm)sm.t=out.trim();else chatMsgs.push({r:'a',t:out.trim()});drawChat();if(voice)speak(out,guide().name[lang])}
 catch(e){if(sm)chatMsgs.pop();chatMsgs.pop();drawChat();$('#inp')&&($('#inp').value=text);fail(e)}}
function toggleVoice(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return toast(t('noVoice'),'err');
 if(listening){rec?.stop();return}
 stopSpeak();rec=new SR();rec.lang=T[lang].vl;rec.interimResults=true;rec.maxAlternatives=1;let final='';
 rec.onstart=()=>{listening=true;$('#orb')?.classList.add('live');$('#orbtxt')&&($('#orbtxt').textContent=t('listening'))};
 rec.onresult=e=>{let s='';for(const r of e.results){s+=r[0].transcript;if(r.isFinal)final=s}$('#orbtxt')&&($('#orbtxt').textContent='“'+s+'”')};
 rec.onerror=e=>{if(e.error==='not-allowed')toast('Microphone permission denied','err');else if(e.error!=='no-speech'&&e.error!=='aborted')toast('Voice: '+e.error,'warn')};
 rec.onend=()=>{listening=false;$('#orb')?.classList.remove('live');$('#orbtxt')&&($('#orbtxt').textContent=t('tap'));if(final.trim())sendChat(final.trim(),true)};
 try{rec.start()}catch{}}

/* =============== PHOTOS + COORDINATES (Wikipedia, resolved & cached on the server) =============== */
const WIKI={Samarkand:['Samarkand','Registan','?Samarkand city Uzbekistan'],Bukhara:['Bukhara','Po-i-Kalyan','?Bukhara city Uzbekistan'],Khiva:['Khiva','Itchan_Kala','?Khiva city Uzbekistan'],Tashkent:['Tashkent','Khast_Imam_Complex','?Tashkent city Uzbekistan'],
 registan:['Registan','?Registan Samarkand'],shah:['Shah-i-Zinda','?Shah-i-Zinda Samarkand'],kalon:['Po-i-Kalyan','Kalyan_Minaret','?Kalon minaret Bukhara'],itchan:['Itchan_Kala','?Itchan Kala Khiva'],
 gur:['Gur-e_Amir','Gur-i_Amir','?Gur-e-Amir mausoleum Samarkand'],ark:['Ark_of_Bukhara','?Ark of Bukhara fortress'],kukh:['Kalta_Minor_Minaret','Kalta_Minor','?Kalta Minor minaret Khiva'],khast:['Khast_Imam_Complex','Hazrati_Imam_Complex','?Khast Imam complex Tashkent'],
 Shakhrisabz:['Shakhrisabz','Ak-Saray_Palace','?Shahrisabz Uzbekistan'],Kokand:['Kokand','Khudayar_Khan_Palace','?Kokand Uzbekistan'],Nukus:['Nukus','?Nukus Uzbekistan'],Termez:['Termez','?Termez Uzbekistan']};
const PL_KEY='places4',PL_TTL=7*864e5;
let PL=(()=>{const c=store.get(PL_KEY,null);return c&&Date.now()-c.ts<PL_TTL?c.v:{}})();   /* group key -> place (only found ones are persisted) */
const PL_MISS=new Set(),plInflight=new Map();
let plSaveT;const plSave=()=>{clearTimeout(plSaveT);plSaveT=setTimeout(()=>store.set(PL_KEY,{ts:Date.now(),v:PL}),400)};
/* places found by the browser itself (server could not reach Wikipedia) keep raw image URLs; everything else goes through our cached image proxy */
const DIRECT=new Set();
const markDirect=p=>{if(p&&p.direct&&p.img)[p.img.s,p.img.m,p.img.l].forEach(u=>u&&DIRECT.add(u))};
Object.values(PL).forEach(markDirect);
const proxied=u=>u?(DIRECT.has(u)?u:'/api/img?u='+encodeURIComponent(u)):null;
const rawOf=u=>u&&u.startsWith('/api/img?u=')?decodeURIComponent(u.slice(11)):null;
/* groups: [[title, alt, '?search text'], ...]. One request for everything that is still unknown. */
function fetchPlaces(groups){
 const waits=[],todo=[],seen=new Set();
 for(const g of groups){const k=g[0];if(seen.has(k))continue;seen.add(k);if(PL[k]||PL_MISS.has(k))continue;if(plInflight.has(k))waits.push(plInflight.get(k));else todo.push(g)}
 if(todo.length){
  const p=(async()=>{try{
   let found={};
   try{const r=await fetch('/api/places?g='+encodeURIComponent(todo.map(g=>g.join(';')).join('|')),{credentials:'same-origin'});
    if(r.status===401){authLost();return}
    if(r.ok)found=(await r.json()).places||{}}catch{}
   /* whatever the server could not resolve: ask Wikipedia straight from the browser */
   const miss=todo.filter(g=>!found[g[0]]||!found[g[0]].img);          /* not found at all, or found without a photo */
   if(miss.length&&window.MerosWiki){let i=0;await Promise.all(Array.from({length:Math.min(4,miss.length)},async()=>{while(i<miss.length){const g=miss[i++];try{const v=await MerosWiki.resolve(g);if(v){if(!found[g[0]])found[g[0]]=v;else if(v.img)found[g[0]]={...found[g[0]],img:v.img,direct:true};markDirect(found[g[0]])}}catch{}}}))}
   for(const g of todo){const v=found[g[0]];if(v)PL[g[0]]=v;else PL_MISS.add(g[0])}
   plSave()}catch{}})();
  todo.forEach(g=>plInflight.set(g[0],p));p.then(()=>todo.forEach(g=>plInflight.delete(g[0])));waits.push(p)}
 return Promise.all(waits)}
async function cityImg(city,w=500){const g=WIKI[city]||[city];await fetchPlaces([g]);const p=PL[g[0]];if(!p||!p.img)return null;return proxied(w<=250?p.img.s:w<=500?p.img.m:p.img.l)}
function setBg(el,url){if(!el||!url)return;const im=new Image();im.decoding='async';let retried=false;
 im.onload=()=>{el.style.backgroundImage=`url("${im.src}")`;el.classList.add('ph-on')};
 im.onerror=()=>{const raw=rawOf(url);if(raw&&!retried){retried=true;im.src=raw}};     /* image proxy failed -> load the file directly */
 im.src=url}
/* one request at startup resolves every demo / city photo; the browser then warms the files it will show first */
function prefetchCities(){const keys=Object.keys(WIKI);fetchPlaces(keys.map(k=>WIKI[k])).then(()=>{
 ['registan','shah','kalon','itchan','Samarkand','Bukhara','Khiva','Tashkent'].forEach(k=>{const p=PL[WIKI[k][0]];if(p&&p.img)new Image().src=proxied(p.img.m)})})}

/* =============== TAB 3: ROUTE =============== */
const RS=store.get('rs',{city:'Samarkand',dur:1,budget:2,ints:['Architecture']});let route=store.get('route',null);
function viewRoute(v){
 v.innerHTML=`${carousel()}<h1 class="h-title">${t('routeT')}</h1><p class="sub">${t('routeS')}</p>
 ${PRESETS.length?`<div class="label">${t('presetsT')}</div><p class="sub" style="margin:0 0 10px;font-size:13px">${t('presetsS')}</p><div class="presets">${PRESETS.map(p=>`<button class="preset" data-preset="${p.id}"><span class="pph"></span><span class="pt"><b>${esc(p.t[lang])}</b><em>${p.stops.length} ${t('stopsW')} · ${t('durs')[p.dur]}</em></span></button>`).join('')}</div>`:''}
 <div class="glass pad"><div class="label">${t('city')}</div><div class="seg" id="cities">${Object.keys(T.en.cities).map(c=>`<button class="city ${RS.city===c?'on':''}" data-city="${c}"><span>${t('cities')[c]}</span></button>`).join('')}</div>
  <div class="credit">Photos: Wikipedia / Wikimedia Commons</div>
  <div class="grid2" style="margin-top:18px"><div><div class="label">${t('dur')}</div><div class="seg">${t('durs').map((d,i)=>`<button class="chip ${RS.dur===i?'on':''}" data-dur="${i}">${d}</button>`).join('')}</div></div>
  <div><div class="label">${t('budget')}</div><div class="seg">${['$','$$','$$$'].map((d,i)=>`<button class="chip ${RS.budget===i+1?'on':''}" data-bud="${i+1}">${d}</button>`).join('')}</div></div></div>
  <div class="label" style="margin-top:18px">${t('interests')}</div><div class="seg">${T.en.ints.map((x,i)=>`<button class="chip ${RS.ints.includes(x)?'on':''}" data-int="${x}">${t('ints')[i]}</button>`).join('')}</div>
  <button class="btn gold" id="gen" style="margin-top:20px;width:100%">✨ ${t('gen')}</button></div>
 <div id="rout" style="margin-top:20px"></div>`;
 bindCarousel();
 document.querySelectorAll('[data-city]').forEach(b=>cityImg(b.dataset.city,500).then(u=>setBg(b,u)));
 document.querySelectorAll('[data-preset]').forEach(b=>{const p=PRESETS.find(x=>x.id===b.dataset.preset);cityImg(p.city,500).then(u=>setBg(b.querySelector('.pph'),u));
  b.onclick=()=>{RS.city=p.city;RS.dur=p.dur;store.set('rs',RS);route=presetRoute(p);store.set('route',route);viewRoute($('#view'));const r=$('#rout');r&&r.scrollIntoView({behavior:'smooth',block:'start'})}});
 const sv=()=>store.set('rs',RS),rr=()=>viewRouteKeep();
 document.querySelectorAll('[data-city]').forEach(b=>b.onclick=()=>{RS.city=b.dataset.city;sv();rr()});
 document.querySelectorAll('[data-dur]').forEach(b=>b.onclick=()=>{RS.dur=+b.dataset.dur;sv();rr()});
 document.querySelectorAll('[data-bud]').forEach(b=>b.onclick=()=>{RS.budget=+b.dataset.bud;sv();rr()});
 document.querySelectorAll('[data-int]').forEach(b=>b.onclick=()=>{const x=b.dataset.int;RS.ints=RS.ints.includes(x)?RS.ints.filter(y=>y!==x):[...RS.ints,x];sv();rr()});
 $('#gen').onclick=genRoute;
 if(route&&route.preset&&route.lang!==lang){const pp=PRESETS.find(x=>x.id===route.preset);if(pp){route=presetRoute(pp);store.set('route',route)}}      /* ready-made routes re-translate instantly */
 if(route){drawRoute(route);if(route.lang!==lang){$('#rout').insertAdjacentHTML('afterbegin',`<button class="btn ghost" id="rbBtn" style="width:100%;margin-bottom:12px">🌐 ${t('rebuild')}</button>`);$('#rbBtn').onclick=genRoute}}}
function viewRouteKeep(){const y=scrollY;viewRoute($('#view'));scrollTo(0,y)}
/* ---- distances / times from REAL coordinates (the model's walkMinutes are only a guess) ---- */
function hav(a,b){const R=6371,r=x=>x*Math.PI/180,dLa=r(b[0]-a[0]),dLo=r(b[1]-a[1]);const h=Math.sin(dLa/2)**2+Math.cos(r(a[0]))*Math.cos(r(b[0]))*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
const STREET=1.3,WALK_KMH=4.8;                                      /* streets are longer than the straight line; an easy sightseeing pace */
const legKm=(a,b)=>hav(a,b)*STREET, legMin=km=>Math.max(1,Math.round(km/WALK_KMH*60));
function presetRoute(p){const L=lang;const st=p.stops.map((s,i)=>({day:1,time:s.time,name:s.n[L],nameEn:s.n.en,wiki:s.wiki,lat:s.lat,lng:s.lng,desc:s.d[L],
   walkMinutes:i?legMin(legKm([p.stops[i-1].lat,p.stops[i-1].lng],[s.lat,s.lng])):0}));
  return {title:p.t[L],summary:p.s[L],lang:L,preset:p.id,stops:st,totalWalkMinutes:st.reduce((a,s)=>a+s.walkMinutes,0)}}
function applyLegs(R,geo){let km=0,min=0,n=0;
 R.stops.forEach((s,i)=>{if(i===0||(s.day||1)!==(R.stops[i-1].day||1)||!geo[i].pos||!geo[i-1].pos)return;
  const k=legKm(geo[i-1].pos,geo[i].pos),m=legMin(k);km+=k;min+=m;n++;
  const el=document.querySelector(`.walk[data-leg="${i}"]`);if(el)el.textContent=`🚶 ${m} min · ${k.toFixed(1)} km ${t('walk')}`});
 const tot=$('#rtot');if(tot&&n)tot.textContent=`${t('total')}: ${min} min · ${t('kmApprox')} ${km.toFixed(1)} km`}
function mapsUrl(pts){if(pts.length<2)return null;const o=pts[0],d=pts[pts.length-1],mid=pts.slice(1,-1).slice(0,8);
 return `https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=${o.lat},${o.lng}&destination=${d.lat},${d.lng}${mid.length?'&waypoints='+mid.map(p=>p.lat+','+p.lng).join('%7C'):''}`}
function routeText(R,url){return [R.title,R.summary,'',...R.stops.map((s,i)=>`${i+1}. ${s.time||''} — ${s.name}\n   ${s.desc||''}`),'',url||''].join('\n').trim()}
function renderActions(R,pts){const lk=$('#rlinks');if(!lk)return;const url=mapsUrl(pts);
 lk.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:10px';
 lk.innerHTML=`${url?`<a class="btn ghost" href="${url}" target="_blank" rel="noopener" style="text-decoration:none">🧭 ${t('openMaps')}</a>`:''}<button class="btn ghost" id="rCopy">📋 ${t('copyRoute')}</button>${navigator.share?`<button class="btn ghost" id="rShare">📤 ${t('shareRoute')}</button>`:''}<button class="btn ghost" id="rPrint">🖨️ ${t('printRoute')}</button>`;
 $('#rCopy').onclick=async()=>{const txt=routeText(R,url);try{await navigator.clipboard.writeText(txt)}catch{const ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch{}ta.remove()}toast(t('copied'),'ok')};
 const sh=$('#rShare');if(sh)sh.onclick=()=>navigator.share({title:R.title,text:routeText(R,url)}).catch(()=>{});
 $('#rPrint').onclick=()=>window.print()}

async function genRoute(){
  if(!RS.ints.length)RS.ints=['Architecture'];
  const ck=`route:${RS.city}:${RS.dur}:${RS.budget}:${[...RS.ints].sort().join()}:${lang}:${guideId}`;const hit=store.get(ck,null);
  if(hit&&hit.stops&&hit.stops.some(s=>s.wiki!==undefined)){route=hit;store.set('route',route);drawRoute(route);return}
  if(!ME)return openAuth();
  const r=$('#rout');r.innerHTML=`<div class="glass pad">${[70,50,90,60].map(w=>`<div class="sk" style="height:${w>60?70:46}px;width:${w}%;margin-bottom:14px"></div>`).join('')}</div>`;
  $('#gen').disabled=true;
  const durTxt=['half a day (about 4 hours)','1 full day (about 9 hours)','3 days (give a day-by-day plan, 4-5 stops per day)'][RS.dur];
  const sch=`Return ONLY JSON: {"title":string,"summary":string (max 30 words),"stops":[{"day":number,"time":"HH:MM","name":string,"nameEn":string (English name of the place),"wiki":string (exact title of the English Wikipedia article about this place, e.g. "Gur-e-Amir", or "" if it has none),"lat":number,"lng":number (real decimal coordinates of the place, 5 decimals, inside the city),"desc":string (max 28 words),"walkMinutes":number (walk from the previous stop, 0 for the first of each day),"tip":string (an insider tip, max 20 words),"cost":string (e.g. "free" or "~$5")}],"totalWalkMinutes":number}. Use real, well-known places in the city; do not invent places. Be realistic about distances; order the stops so the walk is short and does not backtrack.`;
  try{const txt=await gemini({system:sysFor(sch),json:true,temp:.7,cache:true,contents:[{role:'user',parts:[{text:`City: ${RS.city}, Uzbekistan. Duration: ${durTxt}. Budget level: ${'$'.repeat(RS.budget)} (of $$$). Interests: ${RS.ints.join(', ')}. Build the walking itinerary.`}]}]});
   route=parseJSON(txt);route.lang=lang;store.set('route',route);store.set(ck,route);drawRoute(route)}
  catch(e){r.innerHTML='';fail(e)}finally{const g=$('#gen');if(g)g.disabled=false}}

/* ---- real map: Leaflet + OpenStreetMap (vendored, loaded on demand) ---- */
const inUZ=(a,b)=>typeof a==='number'&&typeof b==='number'&&isFinite(a)&&isFinite(b)&&a>=37&&a<=45.7&&b>=55.9&&b<=73.2;
let rmap=null,leafletP=null,routeTok=0;
function loadLeaflet(){if(window.L)return Promise.resolve(window.L);
 return leafletP||(leafletP=new Promise((res,rej)=>{const l=document.createElement('link');l.rel='stylesheet';l.href='/vendor/leaflet/leaflet.css';document.head.appendChild(l);
  const s=document.createElement('script');s.src='/vendor/leaflet/leaflet.js';s.onload=()=>res(window.L);s.onerror=()=>{leafletP=null;rej(new Error('map'))};document.head.appendChild(s)}))}
const stopGroups=R=>(R.stops||[]).map(s=>{const a=[];if(s.wiki)a.push(String(s.wiki).replace(/ /g,'_'));a.push('?'+(s.nameEn||s.name)+' '+(RS.city||'')+' Uzbekistan');return a});
/* position: Wikipedia's coordinates when the article was matched by title, otherwise the model's own (validated) ones */
async function resolveRoute(R){const groups=stopGroups(R);await fetchPlaces(groups);
 return (R.stops||[]).map((s,i)=>{const p=PL[groups[i][0]];const mine=inUZ(+s.lat,+s.lng)?[+s.lat,+s.lng]:null;const wk=p&&inUZ(p.lat,p.lng)?[p.lat,p.lng]:null;
  return {pos:(p&&p.exact&&wk)?wk:(mine||wk),img:(p&&p.img)||null}})}
async function paintRoute(R,geo,tok){
 if(tok!==routeTok)return;                       /* a newer route was drawn meanwhile: never paint an old route's photos/legs into the new cards */
 geo.forEach((g,i)=>{
  if(g.img){const box=$('#sp'+i);if(box){const im=new Image();im.alt=R.stops[i].name;im.decoding='async';let retried=false;im.onload=()=>{if(tok!==routeTok||box.querySelector('img'))return;box.appendChild(im);box.classList.add('on');const gl=box.closest('.glass');if(gl)gl.classList.add('hasph')};const u0=proxied(g.img.m);im.onerror=()=>{const raw=rawOf(u0);if(raw&&!retried){retried=true;im.src=raw}};im.src=u0}}
  if(g.pos){const b=document.querySelector(`[data-loc="${i}"]`);if(b)b.style.display=''}});
 applyLegs(R,geo);
 const el=$('#rmap');if(!el||tok!==routeTok)return;
 const pts=geo.map((g,i)=>g.pos?{i,lat:g.pos[0],lng:g.pos[1],g}:null).filter(Boolean);
 renderActions(R,pts);
 const noMap=()=>{el.innerHTML=`<p class="sub" style="padding:28px;text-align:center">${t('mapFail')}</p>`};
 if(!pts.length)return noMap();
 let L;try{L=await loadLeaflet()}catch{return noMap()}
 if(tok!==routeTok||!$('#rmap'))return;
 if(rmap){rmap.remove();rmap=null}
 el.innerHTML='';
 rmap=L.map(el,{scrollWheelZoom:false}).setView([pts[0].lat,pts[0].lng],13);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(rmap);
 const COL=['#0D9488','#D97706','#1d4ed8'],days=[...new Set(pts.map(p=>R.stops[p.i].day||1))];
 days.forEach((d,di)=>{const ps=pts.filter(p=>(R.stops[p.i].day||1)===d).map(p=>[p.lat,p.lng]);if(ps.length>1)L.polyline(ps,{color:COL[di%3],weight:4,opacity:.9,dashArray:'9 8'}).addTo(rmap)});
 const markers={},all=[];
 pts.forEach(p=>{const s=R.stops[p.i],cls='mk'+(p.i===0?' first':p.i===R.stops.length-1?' last':'');
  const m=L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',html:`<div class="${cls}">${p.i+1}</div>`,iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-16]}),title:s.name}).addTo(rmap);
  m.bindPopup(`<div class="mp">${p.g.img?`<img src="${esc(proxied(p.g.img.s))}" alt="">`:''}<b>${esc(s.name)}</b><span>${esc(s.time||'')}</span></div>`,{maxWidth:230});
  m.on('click',()=>{const c=$('#st'+p.i);c&&c.scrollIntoView({behavior:'smooth',block:'center'})});
  markers[p.i]=m;all.push([p.lat,p.lng])});
 rmap.fitBounds(all,{padding:[34,34],maxZoom:16});
 rmap.on('click',()=>rmap.scrollWheelZoom.enable());
 document.querySelectorAll('[data-loc],.stop .dot').forEach(b=>b.onclick=()=>{const i=b.dataset.loc!==undefined?+b.dataset.loc:+b.dataset.i,m=markers[i];if(!m)return;
  $('#rmap').scrollIntoView({behavior:'smooth',block:'center'});rmap.flyTo(m.getLatLng(),Math.max(rmap.getZoom(),16),{duration:.6});setTimeout(()=>m.openPopup(),650)});
 setTimeout(()=>rmap&&rmap.invalidateSize(),250)}
function drawRoute(R){const r=$('#rout');if(!r)return;const S=R.stops||[];let day=0;const tok=++routeTok;
  r.innerHTML=`<div class="glass pad enter"><div class="hero" id="hero"><b>${esc(t('cities')[RS.city]||RS.city)}</b></div><div class="label">${esc(R.title||'')}</div><p class="sub" style="margin:0 0 6px">${esc(R.summary||'')}</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px"><span class="badge b-teal" id="rtot">${t('total')}: ${R.totalWalkMinutes??S.reduce((a,s)=>a+(+s.walkMinutes||0),0)} min</span><span class="badge b-gold">${S.length} stops</span></div>
   <div class="label">${t('map')}</div>
   <div class="rmap" id="rmap"><div class="sk" style="position:absolute;inset:0;border-radius:0"></div></div><div id="rlinks" style="margin-top:10px"></div>
   <div class="tl" style="margin-top:18px">${S.map((s,i)=>{let h='';if((s.day||1)!==day&&(s.day||1)>0&&S.some(x=>x.day>1)){day=s.day||1;h=`<h3 class="serif" style="margin:6px 0 12px;margin-left:-34px;font-size:22px">Day ${day}</h3>`}else day=s.day||1;
    return `${h}${i&&(s.day||1)===(S[i-1].day||1)?`<div class="walk" data-leg="${i}">🚶 ${+s.walkMinutes?s.walkMinutes+' min ':''}${t('walk')}</div>`:''}<div class="stop" id="st${i}" style="animation-delay:${i*60}ms"><div class="dot" data-i="${i}" style="cursor:pointer">${i+1}</div>
    <div class="glass pad" style="padding:14px"><div class="sphoto" id="sp${i}"></div><div style="display:flex;justify-content:space-between;gap:8px"><b class="serif" style="font-size:18px">${esc(s.name)}</b><span class="badge b-lapis">${esc(s.time||'')}</span></div>
    <p style="margin:6px 0 0;font-size:14px;line-height:1.5;color:var(--ink2)">${esc(s.desc)}</p>
    <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${s.cost?`<span class="badge b-teal">${esc(s.cost)}</span>`:''}<button class="badge b-lapis" data-loc="${i}" style="border:0;cursor:pointer;display:none">📍 ${t('onMap')}</button></div>
    ${s.tip?`<div class="tip">💡 <b>${t('tip')}:</b> ${esc(s.tip)}</div>`:''}</div></div>`}).join('')}</div></div>`;
  cityImg(RS.city,960).then(u=>setBg($('#hero'),u));
  resolveRoute(R).then(geo=>paintRoute(R,geo,tok)).catch(()=>{const el=$('#rmap');if(el&&tok===routeTok)el.innerHTML=`<p class="sub" style="padding:28px;text-align:center">${t('mapFail')}</p>`})}

/* =============== TAB 4: PASSPORT =============== */
let P={stamps:[],xp:0};
const LV=[0,3,6,10];
const COUPONS=[{n:3,t:{en:'10% off Rishtan ceramics',uz:'Rishton kulolchiligiga 10% chegirma',ru:'−10% на ришданскую керамику'},code:'MEROS-RISHTAN10',ic:'🏺'},
 {n:5,t:{en:'15% off Margilan silk & ikat',uz:'Marg‘ilon ipak va atlasiga 15%',ru:'−15% на маргиланский шёлк и икат'},code:'MEROS-IKAT15',ic:'🧵'},
 {n:8,t:{en:'20% off Bukhara suzani & gold-embroidery',uz:'Buxoro suzana va zardo‘zligiga 20%',ru:'−20% на бухарские сюзане и золотое шитьё'},code:'MEROS-SUZANI20',ic:'🪡'}];
let ppT;const savePP=()=>{clearTimeout(ppT);ppT=setTimeout(()=>{fetch('/api/passport',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(P)}).then(r=>{if(r.status===401)authLost()}).catch(()=>{})},300)};
function addStamp(d){const id=d.monId||('x:'+(d.name||'').toLowerCase().slice(0,40));if(P.stamps.some(s=>s.id===id))return;
 P.stamps.push({id,name:d.name,city:d.location,date:new Date().toISOString().slice(0,10)});P.xp+=30;savePP();toast(t('stampNew')+' — '+d.name,'ok')}
function levelOf(){const c=P.stamps.length;let l=0;LV.forEach((x,i)=>{if(c>=x)l=i});return l}
function viewPass(v){const c=P.stamps.length,l=levelOf(),next=LV[l+1],pct=next?Math.min(100,(c-LV[l])/(next-LV[l])*100):100;
 const custom=P.stamps.filter(s=>s.id.startsWith('x:'));
 v.innerHTML=`<h1 class="h-title">${t('passT')}</h1><p class="sub">${t('passS')}</p>
 <div class="passport"><div class="label" style="color:#fcd34d">UZBEKISTAN · MEROS</div><h2 class="serif" style="font-size:30px;margin:2px 0">${t('levels')[l]}</h2>
  <div style="opacity:.8;font-size:13px">${t('level')} ${l+1} · ${P.xp} ${t('xp')} · ${c} ${t('stampsT').toLowerCase()}</div><div class="bar"><i style="width:${pct}%"></i></div></div>
 <div class="label" style="margin-top:24px">${t('stampsT')}</div>
 <div class="stamps">${MON.map(m=>{const got=P.stamps.some(s=>s.id===m.id);return `<div class="stamp ${got?'got':''}"><div class="sph">${monSvg(m)}<i class="ph" data-k="${m.id}"></i></div><b>${m.n[lang]}</b><small style="color:var(--ink2)">${m.city}</small><br>
  ${got?`<span class="badge b-gold" style="margin-top:6px">✓ ${t('stamped')}</span>`:`<button class="btn ghost" data-v="${m.id}" style="padding:6px 10px;font-size:12px;margin-top:6px">${t('visited')}</button>`}</div>`}).join('')}
  ${custom.map(s=>`<div class="stamp got"><div style="font-size:40px">🏛️</div><b>${esc(s.name)}</b><small style="color:var(--ink2)">${esc(s.date)}</small></div>`).join('')}</div>
 <div class="label" style="margin-top:26px">${t('coupons')}</div>
 ${COUPONS.map(k=>{const ok=c>=k.n;return `<div class="coupon ${ok?'':'lock'}"><div style="font-size:30px">${ok?k.ic:'🔒'}</div><div style="flex:1"><b>${k.t[lang]}</b><div style="font-size:12px;color:var(--ink2)">${ok?`<code style="background:rgba(217,119,6,.15);padding:2px 8px;border-radius:8px;font-weight:700">${k.code}</code>`:`${k.n} ${t('need')}`}</div></div></div>`}).join('')}
 <div class="label" style="margin-top:26px">${t('trivia')}</div><div class="glass pad" id="trv"><button class="btn pri" id="newq">🧠 ${t('newQ')}</button></div>`;
 document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{const m=MON.find(x=>x.id===b.dataset.v);addStamp({monId:m.id,name:m.n[lang],location:m.city});viewPass(v)});
 document.querySelectorAll('.sph .ph').forEach(e=>cityImg(e.dataset.k,250).then(u=>setBg(e,u)));
 $('#newq').onclick=newTrivia}
/* ---------- trivia: endless, a question never comes back ----------
   - every question is hashed and remembered in the account (P.seen) the moment it is shown
   - the last 20 questions are sent to the model as "do not repeat"
   - each batch gets 3 different topics chosen here (not by the model) -> real variety
   - questions are fetched 3 at a time and the next batch loads in the background -> the next one is instant */
const TOPICS=['the Registan ensemble in Samarkand','Shah-i-Zinda necropolis','Gur-e-Amir mausoleum','Bibi-Khanym mosque','Ulugh Beg observatory and astronomy','Amir Temur and the Timurid empire','Babur and the Baburids','Alisher Navoi and Chagatai literature','Al-Khwarizmi and mathematics','Ibn Sina (Avicenna) and medicine','Al-Biruni and science','Imam al-Bukhari and Islamic scholarship','the Great Silk Road caravans','Samarkand paper making','Bukhara Ark fortress','Kalon minaret and the Po-i-Kalyan complex','Lyabi-Hauz and Bukhara trading domes','Samanid Mausoleum','Chor Minor in Bukhara','Itchan Kala in Khiva','Kalta Minor minaret','Tash Hauli palace in Khiva','Khorezm and the fortresses of Ayaz-Qala','Termez and Buddhist heritage (Fayaz-Tepa)','Shakhrisabz and Ak-Saray palace','Kokand Khan palace','the Fergana Valley','Margilan silk and ikat weaving','Rishtan ceramics','Bukhara suzani and gold embroidery','Uzbek carpets and felt (kiyiz)','traditional Uzbek architecture: majolica, girih, muqarnas','Uzbek plov and its regional types','Uzbek bread (non) and tandoor baking','Uzbek tea culture and chaikhanas','Uzbek sweets and dried fruit','Navruz traditions','Uzbek weddings and family customs','maqom music and Uzbek instruments (dutar, doira, karnay)','Uzbek folk dance (lazgi)','kupkari (buzkashi) and national games','the epic Alpamysh','the Karakalpak people and Nukus','the Savitsky Museum in Nukus','the Aral Sea','Tashkent metro and Soviet-era architecture','Chorsu Bazaar and Uzbek markets','Hazrati Imam complex in Tashkent','Kukeldash and Tashkent madrasas','Tilla-Kari and Sher-Dor madrasas','Mir-i-Arab madrasa','the Nurata mountains and Sarmishsay petroglyphs','Uzbek national parks and nature (Chimgan, Zaamin)','the tilework techniques of Registan','Jadids and the early 20th-century reform movement','Samarkand under the Sogdians and Alexander','the Zoroastrian and Avesta heritage of Khorezm','the history of the Uzbek language and writing','Uzbek national dress (chapan, doppi, atlas)','Uzbek crafts: Chust knives, woodcarving, copperware','Samarkand viticulture and wine','UNESCO World Heritage sites of Uzbekistan'];
const qHash=s=>{const n=String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().slice(0,90);let h=2166136261;for(let i=0;i<n.length;i++){h^=n.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)};
const trKey=()=>'trq:'+lang;
let triviaQ=[],triviaFill=null;
const seenSet=()=>new Set(P.seen||[]);
function pickTopics(n){const used=store.get('trtopics',[]);let pool=TOPICS.filter(x=>!used.includes(x));if(pool.length<n)pool=TOPICS.slice();
 const out=[];while(out.length<n&&pool.length){out.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0])}
 store.set('trtopics',[...used,...out].slice(-Math.floor(TOPICS.length*.6)));return out}
function shuffleQ(q){const o=q.options.map((x,i)=>({x,c:i===q.answer}));for(let i=o.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]]}
 return {...q,options:o.map(z=>z.x),answer:o.findIndex(z=>z.c)}}
function markSeen(q){P.seen=[...(P.seen||[]),qHash(q.q)].slice(-500);P.recent=[...(P.recent||[]),String(q.q).slice(0,200)].slice(-25);savePP()}
function fillTrivia(n=3,quiet=false){
 if(triviaFill)return triviaFill;
 return triviaFill=(async()=>{try{
  const topics=pickTopics(n),avoid=(P.recent||[]).slice(-20);
  const sys=sysFor(`Return ONLY JSON: {"questions":[{"q":string,"options":[4 strings],"answer":number (0-3 index),"fact":string (one-sentence fun fact explaining the answer)}]} with exactly ${n} questions, one for each of these topics, in this order: ${topics.map((x,i)=>`${i+1}) ${x}`).join('; ')}. Difficulty ${levelOf()+1} of 4. Every question must have exactly one correct, verifiable answer; the three wrong options must be plausible but clearly wrong. Do NOT repeat or rephrase any of these already-asked questions: ${avoid.length?avoid.map(x=>`"${x}"`).join(' | '):'(none yet)'}.`);
  const d=parseJSON(await gemini({system:sys,json:true,temp:1,quiet,contents:[{role:'user',parts:[{text:'Seed '+Math.random().toString(36).slice(2)}]}]}));
  const seen=seenSet(),have=new Set(triviaQ.map(x=>qHash(x.q)));
  const ok=(d.questions||[]).filter(q=>q&&q.q&&Array.isArray(q.options)&&q.options.length===4&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<4&&q.fact&&!seen.has(qHash(q.q))&&!have.has(qHash(q.q))&&(have.add(qHash(q.q)),true));
  triviaQ.push(...ok);store.set(trKey(),triviaQ);return ok.length}finally{triviaFill=null}})()}
async function newTrivia(){
  if(!ME)return openAuth();const box=$('#trv');if(!box)return;
  const btn=()=>{box.innerHTML=`<button class="btn pri" id="newq">🧠 ${t('newQ')}</button>`;$('#newq').onclick=newTrivia};
  const sn=seenSet();triviaQ=store.get(trKey(),[]).filter(q=>q&&q.q&&!sn.has(qHash(q.q)));      /* anything already answered (maybe on another device) is dropped */
  if(!triviaQ.length){
   box.innerHTML=`<div class="sk" style="height:22px;width:80%"></div><div class="sk" style="height:46px;margin-top:12px"></div><div class="sk" style="height:46px;margin-top:8px"></div>`;
   try{for(let k=0;k<3&&!triviaQ.length;k++)await fillTrivia(3)}catch(e){btn();fail(e);return}
   if(!triviaQ.length){btn();toast(t('errGen'),'err');return}}
  const q=shuffleQ(triviaQ.shift());store.set(trKey(),triviaQ);markSeen(q);
  box.innerHTML=`<b style="font-size:16px;line-height:1.4">${esc(q.q)}</b>${q.options.map((o,i)=>`<button class="opt" data-o="${i}">${esc(o)}</button>`).join('')}<div id="fb"></div>`;
  box.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{const i=+b.dataset.o;box.querySelectorAll('[data-o]').forEach(x=>x.disabled=true);
   box.querySelector(`[data-o="${q.answer}"]`).classList.add('ok');
   if(i===q.answer){P.xp+=20;savePP();toast(t('correct'),'ok')}else{b.classList.add('no');toast(t('wrong'),'warn')}
   $('#fb').innerHTML=`<div class="tip" style="margin-top:12px">💡 ${esc(q.fact)}</div><button class="btn pri" id="nq2" style="margin-top:12px">${t('newQ')}</button>`;$('#nq2').onclick=newTrivia});
  if(triviaQ.length<2)fillTrivia(3,true).catch(()=>{})}

/* =============== TAB 5: ADMIN (server-backed) =============== */
const fmtUp=s=>s>=86400?Math.floor(s/86400)+'d':s>=3600?Math.floor(s/3600)+'h':Math.max(1,Math.floor(s/60))+'m';
const ago=iso=>{if(!iso)return'—';const m=Math.floor((Date.now()-Date.parse(iso))/60000);return m<1?'now':m<60?m+'m':m<1440?Math.floor(m/60)+'h':Math.floor(m/1440)+'d'};
async function viewAdmin(v){
 v.innerHTML=`<h1 class="h-title">${t('adminT')}</h1><p class="sub">${t('adminS')}</p><div id="admBody"><p class="sub">…</p></div>`;
 const r=await api('/api/admin/overview');const body=$('#admBody');if(!body)return;
 if(!r.ok){body.innerHTML=`<p class="sub">${t('errGen')}</p>`;return}
 const o=r.d,s=o.server,max=Math.max(1,...o.week.map(d=>d.total));
 const card=(n,l)=>`<div class="glass pad" style="text-align:center"><div class="serif" style="font-size:30px;font-weight:700">${n}</div><div class="sub" style="margin:2px 0 0;font-size:12px">${l}</div></div>`;
 const kinds=[['scan',t('admScan')],['chat',t('admChat')],['text',t('admText')],['voice',t('admVoice')],['cached',t('admCached')]];
 body.innerHTML=`
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px">${card(o.users.total,t('admU'))}${card(o.users.active24h,t('admActive'))}${card(o.today.total,t('admToday'))}${card(o.users.blocked,t('admBlocked'))}${card(o.messages.unread,t('admUnread'))}</div>
  <div class="glass pad" style="margin-top:16px"><div class="label">${t('admWeek')}</div>
   <div style="display:flex;align-items:flex-end;gap:8px;height:120px;margin-top:8px">${o.week.map(d=>`<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;height:100%"><span class="credit" style="margin:0">${d.total}</span><div title="${d.day}" style="width:100%;height:${Math.max(3,Math.round(d.total/max*80))}px;background:var(--lapis);border-radius:6px 6px 0 0;opacity:${d.day===o.today.day?1:.5}"></div><span class="credit" style="margin:0">${d.day.slice(5)}</span></div>`).join('')}</div>
   <p class="credit" style="margin-top:10px">${kinds.map(([k,l])=>`${l}: <b>${o.today[k]}</b>`).join(' · ')}</p></div>
  <div class="glass pad" style="margin-top:16px"><div class="label">${t('admServer')}</div>
   <div style="font-size:14px;line-height:1.8">🔑 Gemini: <code>${esc(s.geminiKey||'—')}</code><br>⏱ ${t('admLimit')}: <b>${s.dailyLimit}</b><br>🗃 ${t('admCache')}: AI ${o.cache.ai.entries} (${o.cache.ai.hits} hits) · Wikipedia ${o.cache.wiki.entries} · img ${o.cache.img.entries} (${(o.cache.img.bytes/1048576).toFixed(1)} MB)<br>🖥 Node ${esc(s.node)} · ${esc(s.db)} · ${fmtUp(s.uptime)}</div>
   <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" data-test="text">${t('admTestText')}</button><button class="btn ghost" data-test="voice">${t('admTestVoice')}</button><button class="btn ghost" data-test="photos">${t('admTestPhotos')}</button><button class="btn ghost" id="admClr">${t('admCacheClear')}</button></div></div>
  <div class="glass pad" style="margin-top:16px"><div class="label">${t('admPhotos')}</div><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn pri" id="phRun">${t('admPhotosRun')}</button><button class="btn ghost" id="phRe">${t('admRefetch')}</button></div><div id="phOut" style="margin-top:12px;overflow:auto"></div></div>
  <div class="label" style="margin-top:24px">${t('admMsgs')}</div><div id="admMsgs"></div>
  <div class="label" style="margin-top:24px">${t('admUsers')}</div>
  <input class="field" id="admQ" placeholder="${t('admSearch')}" style="width:100%;margin-bottom:10px">
  <div id="admList"></div>`;
 body.querySelectorAll('[data-test]').forEach(b=>b.onclick=async()=>{const old=b.textContent;b.disabled=true;b.textContent=t('admTesting');
  const r=await api('/api/admin/test',{kind:b.dataset.test});b.disabled=false;b.textContent=old;
  if(r.ok&&r.d.ok)toast(`${t('admKeyOk')} — ${r.d.model||'Wikipedia'} (${r.d.ms}ms)`,'ok');else toast((r.d&&r.d.error)||t('errGen'),'err')});
 $('#phRun').onclick=photoReport;
 $('#phRe').onclick=()=>{PL={};PL_MISS.clear();DIRECT.clear();store.set(PL_KEY,null);photoReport()};
 $('#admClr').onclick=async()=>{const r=await api('/api/admin/cache/clear',{what:'all'});if(r.ok){toast(t('admCacheDone'),'ok');viewAdmin(v)}else toast(t('errGen'),'err')};
 let tm;$('#admQ').oninput=e=>{clearTimeout(tm);tm=setTimeout(()=>loadAdminUsers(e.target.value),250)};
 loadAdminUsers('');loadAdminMsgs()}
async function loadAdminUsers(q){
 const box=$('#admList');if(!box)return;
 const r=await api('/api/admin/users'+(q?'?q='+encodeURIComponent(q):''));if(!r.ok){box.innerHTML='';return}
 const btn=(a,u,v,label,extra='')=>`<button class="btn ghost" data-a="${a}" data-id="${esc(u.id)}" data-v="${v}" style="padding:8px 12px;font-size:12px;${extra}">${label}</button>`;
 box.innerHTML=r.d.users.length?r.d.users.map(u=>{const me=u.id===ME.id;return `<div class="glass pad" style="margin-bottom:10px;padding:14px${u.blocked?';opacity:.65':''}">
  <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
   <div><b>${esc(u.name)}</b> ${u.role==='admin'?'<span class="badge b-gold">admin</span>':''}${u.blocked?` <span class="badge" style="background:rgba(185,28,28,.12);color:#b91c1c">${t('admBlockedB')}</span>`:''}${me?` <span class="badge b-teal">${t('admYou')}</span>`:''}<div class="sub" style="margin:2px 0 0">${esc(u.email)}</div></div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:flex-start"><span class="badge b-teal">${u.stamps} ${t('admSt').toLowerCase()}</span><span class="badge b-lapis">${u.xp} XP</span><span class="badge b-gold">${t('admReq')} ${u.today}/${u.total}</span><span class="badge b-lapis">${ago(u.lastSeen)}</span></div></div>
  ${me?'':`<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">${btn('block',u,u.blocked?0:1,u.blocked?t('admUnblock'):t('admBlock'))}${btn('role',u,u.role==='admin'?'user':'admin',u.role==='admin'?t('admDemote'):t('admPromote'))}${btn('reset',u,'',t('admReset'))}${btn('del',u,'',t('admDel'),'color:#b91c1c')}</div>`}</div>`}).join(''):`<p class="sub">${t('admNone')}</p>`;
 box.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>adminAction(b.dataset.a,b.dataset.id,b.dataset.v,q))}
async function adminAction(a,id,v,q){
 let r;
 if(a==='block')r=await api('/api/admin/users/'+id,{blocked:v==='1'},'PATCH');
 else if(a==='role')r=await api('/api/admin/users/'+id,{role:v},'PATCH');
 else if(a==='reset'){const pw=prompt(t('admNewPw'));if(!pw)return;if(pw.length<6){toast(t('errWeak'),'err');return}r=await api('/api/admin/users/'+id+'/reset-password',{password:pw})}
 else if(a==='del'){if(!confirm(t('admConf')))return;r=await api('/api/admin/users/'+id,undefined,'DELETE')}
 if(r&&r.ok){toast(t('admDone'),'ok');loadAdminUsers(q)}else toast(t(ERRMAP[r&&r.d&&r.d.error]||'errGen'),'err')}

const probe=u=>new Promise(res=>{const i=new Image(),t=setTimeout(()=>res(false),8000);i.onload=()=>{clearTimeout(t);res(true)};i.onerror=()=>{clearTimeout(t);res(false)};i.src=u});
/* which monuments/cities have a photo, where it came from, and does the file really load? */
async function photoReport(){const out=$('#phOut');if(!out)return;out.textContent='…';
 await fetchPlaces(Object.values(WIKI));
 const rows=Object.keys(WIKI).map(k=>({k,p:PL[WIKI[k][0]]}));
 out.innerHTML=`<table class="ptab"><tr><th>key</th><th>article</th><th>source</th><th>photo</th></tr>${rows.map(({k,p})=>`<tr data-k="${esc(k)}"><td>${esc(k)}</td><td>${p?esc(p.title||'—'):'—'}</td><td>${p?(p.direct?'browser':'server'):'—'}</td><td class="pst">${p&&p.img?'…':p?'⚠️ no photo':'❌ not found'}</td></tr>`).join('')}</table>`;
 for(const {k,p} of rows){if(!p||!p.img)continue;const cell=out.querySelector(`tr[data-k="${k}"] .pst`);probe(proxied(p.img.m)).then(ok=>{if(cell)cell.textContent=ok?'✅':'❌ file did not load'})}}
async function loadAdminMsgs(){
 const box=$('#admMsgs');if(!box)return;
 const r=await api('/api/admin/messages');if(!r.ok){box.innerHTML='';return}
 box.innerHTML=r.d.messages.length?r.d.messages.map(m=>`<div class="glass pad" style="margin-bottom:10px;padding:14px${m.read?';opacity:.7':''}">
  <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>${esc(m.name)}</b> ${m.read?'':'<span class="badge b-gold">new</span>'}<div class="sub" style="margin:2px 0 0"><a href="mailto:${esc(m.email)}">${esc(m.email)}</a></div></div><span class="badge b-lapis">${esc(m.created.slice(0,16).replace('T',' '))}</span></div>
  <p style="margin:10px 0;white-space:pre-wrap;font-size:14px;line-height:1.5">${esc(m.message)}</p>
  <div style="display:flex;gap:8px"><button class="btn ghost" data-mr="${m.id}" data-v="${m.read?0:1}" style="padding:8px 12px;font-size:12px">${m.read?t('admUnreadB'):t('admReadB')}</button><button class="btn ghost" data-md="${m.id}" style="padding:8px 12px;font-size:12px;color:#b91c1c">${t('admDel')}</button></div></div>`).join(''):`<p class="sub">${t('admMsgNone')}</p>`;
 box.querySelectorAll('[data-mr]').forEach(b=>b.onclick=async()=>{await api('/api/admin/messages/'+b.dataset.mr,{read:b.dataset.v==='1'},'PATCH');loadAdminMsgs()});
 box.querySelectorAll('[data-md]').forEach(b=>b.onclick=async()=>{if(!confirm(t('admConf')))return;await api('/api/admin/messages/'+b.dataset.md,undefined,'DELETE');loadAdminMsgs()})}

/* ---------- auth ---------- */
let authMode='login',started=false;
async function api(path,body,method){
 try{const r=await fetch(path,{method:method||(body?'POST':'GET'),headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,credentials:'same-origin'});
  let d={};try{d=await r.json()}catch{}return{ok:r.ok,status:r.status,d}}catch{return{ok:false,status:0,d:{error:'network'}}}}
const ERRMAP={invalid_credentials:'errCreds',email_taken:'errTaken',weak_password:'errWeak',invalid_email:'errEmail',name_required:'errName',too_many:'errMany',registration_closed:'errClosed',network:'errNet',blocked:'errBlocked',wrong_password:'errWrongPw',cannot_self:'errSelf',forbidden:'errGen'};
function updateUserBtn(){const b=$('#userBtn');b.innerHTML=ME?`<b style="font-size:15px;color:var(--lapis)">${esc((ME.name.trim()[0]||'?').toUpperCase())}</b>`:
 '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>'}
function renderAuth(){const b=$('#authBox');if(!b)return;
 if(ME&&authMode==='account'){
  b.innerHTML=`<div class="label">${t('account')}</div><h2 class="serif" style="font-size:26px;margin-bottom:4px">${esc(ME.name)} ${ME.role==='admin'?'<span class="badge b-gold" style="vertical-align:middle">admin</span>':''}</h2><p class="sub">${esc(ME.email)}</p>
   <div id="authErr" class="tip hide" style="background:rgba(185,28,28,.1);color:#b91c1c;margin:0 0 12px"></div>
   <form id="pwForm" style="display:grid;gap:8px;margin-bottom:14px">
    <input class="field" type="password" name="current" placeholder="${t('curPw')}" autocomplete="current-password" required style="width:100%">
    <input class="field" type="password" name="password" placeholder="${t('newPw')}" minlength="6" maxlength="128" autocomplete="new-password" required style="width:100%">
    <button class="btn ghost" type="submit">${t('chPw')}</button></form>
   <div style="display:flex;gap:10px"><button class="btn pri" id="logoutBtn" style="flex:1">${t('logout')}</button><button class="btn ghost" id="accClose">✕</button></div>`;
  $('#logoutBtn').onclick=logout;$('#accClose').onclick=closeAuth;
  $('#pwForm').onsubmit=async e=>{e.preventDefault();const r=await api('/api/auth/password',Object.fromEntries(new FormData(e.target)));const x=$('#authErr');
   if(r.ok){e.target.reset();x.classList.add('hide');toast(t('pwDone'),'ok')}else{x.textContent=t(ERRMAP[r.d.error]||'errGen');x.classList.remove('hide')}};
  return}
 const reg=authMode==='register'&&ALLOW_REG;
 b.innerHTML=`<div class="label">MEROS-AI</div><h2 class="serif" style="font-size:26px;margin-bottom:6px">${t(reg?'authReg':'authLogin')}</h2><p class="sub">${t(reg?'authSubR':'authSubL')}</p>
  <div id="authErr" class="tip hide" style="background:rgba(185,28,28,.1);color:#b91c1c;margin:0 0 12px"></div>
  <form id="authForm" style="display:grid;gap:10px">
   ${reg?`<input class="field" name="name" placeholder="${t('name')}" maxlength="60" autocomplete="name" required style="width:100%">`:''}
   <input class="field" name="email" type="email" placeholder="${t('email')}" maxlength="120" autocomplete="email" required style="width:100%">
   <input class="field" name="password" type="password" placeholder="${t('pass')}" minlength="6" maxlength="128" autocomplete="${reg?'new-password':'current-password'}" required style="width:100%">
   <button class="btn pri" id="authSubmit" type="submit">${t(reg?'authReg':'authLogin')}</button></form>
  ${ALLOW_REG?`<button class="btn ghost" id="authSwitch" type="button" style="width:100%;margin-top:10px">${t(reg?'toLogin':'toReg')}</button>`:''}`;
 $('#authForm').onsubmit=async e=>{e.preventDefault();const btn=$('#authSubmit');btn.disabled=true;
  const r=await api(reg?'/api/auth/register':'/api/auth/login',Object.fromEntries(new FormData(e.target)));
  btn.disabled=false;
  if(!r.ok){const k=ERRMAP[r.d.error]||'errGen';const x=$('#authErr');x.textContent=t(k);x.classList.remove('hide');return}
  ME=r.d.user;closeAuth();toast(t('welcome')+', '+ME.name,'ok');await startApp()};
 const sw=$('#authSwitch');if(sw)sw.onclick=()=>{authMode=reg?'login':'register';renderAuth()};
 setTimeout(()=>b.querySelector('input')?.focus(),80)}
function openAuth(mode){authMode=mode||(ME?'account':'login');renderAuth();$('#authModal').classList.add('show')}
function closeAuth(){if(ME)$('#authModal').classList.remove('show')}
function authLost(){ME=null;updateUserBtn();toast(t('sessionEnd'),'warn');openAuth('login')}
async function logout(){await api('/api/auth/logout',{});store.set('lastDisc',null);store.set('route',null);try{localStorage.removeItem('pp')}catch{}location.reload()}
$('#userBtn').onclick=()=>openAuth();
$('#authModal').onclick=e=>{if(e.target.id==='authModal')closeAuth()};
window.addEventListener('unhandledrejection',e=>{if(e.reason instanceof NoKey)e.preventDefault()});

/* ---------- boot ---------- */
async function startApp(){
 const r=await api('/api/passport');if(r.ok&&r.d.passport){P=r.d.passport;P.seen=P.seen||[];P.recent=P.recent||[]}
 updateUserBtn();renderNav();renderView();
 if(!started){started=true;uiPlayer();prefetchCities()}}
(async()=>{
 updateUserBtn();
 const r=await api('/api/auth/me');
 if(r.ok){ME=r.d.user;await startApp()}
 else{ALLOW_REG=r.d.allowRegister!==false;if(r.d.error==='blocked')toast(t('errBlocked'),'err');renderNav();openAuth('login')}})();
