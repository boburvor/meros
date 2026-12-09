/* Ready-made walking routes: open instantly, cost no AI quota, work even when Gemini is busy.
   lat/lng are only a fallback — when the Wikipedia article matches by title its exact coordinates are used. */
window.MEROS_PRESETS = [
  {
    id: 'samarkand-classics', city: 'Samarkand', dur: 1,
    t: { en: 'Samarkand classics', uz: 'Samarqand durdonalari', ru: 'Классика Самарканда' },
    s: { en: 'A relaxed one-day walk through Samarkand’s greatest monuments.', uz: 'Samarqandning eng buyuk yodgorliklari bo‘ylab bir kunlik sokin sayr.', ru: 'Спокойная однодневная прогулка по главным памятникам Самарканда.' },
    stops: [
      { time: '09:00', wiki: 'Gur-e_Amir', lat: 39.6483, lng: 66.9686,
        n: { en: 'Gur-e-Amir', uz: 'Go‘ri Amir', ru: 'Гур-Эмир' },
        d: { en: 'Start at the mausoleum of Amir Temur, whose turquoise ribbed dome and gilded interior set the tone for the day.', uz: 'Kunni Amir Temur maqbarasidan boshlang: firuza qirrali gumbaz va zarhal ichki bezaklar butun kunga ruh beradi.', ru: 'Начните день с мавзолея Амира Темура: бирюзовый рёбристый купол и позолоченное убранство задают тон всему дню.' } },
      { time: '10:45', wiki: 'Registan', lat: 39.6547, lng: 66.9755,
        n: { en: 'Registan', uz: 'Registon', ru: 'Регистан' },
        d: { en: 'Step into the great square framed by three madrasas and take time to study the glazed tilework up close.', uz: 'Uch madrasa bilan o‘ralgan buyuk maydonga kiring va sirlangan koshinlarni yaqindan ko‘rib chiqing.', ru: 'Войдите на великую площадь, окружённую тремя медресе, и рассмотрите глазурованную плитку вблизи.' } },
      { time: '13:00', wiki: 'Bibi-Khanym_Mosque', lat: 39.6603, lng: 66.9790,
        n: { en: 'Bibi-Khanym Mosque', uz: 'Bibixonim masjidi', ru: 'Мечеть Биби-Ханым' },
        d: { en: 'Visit the vast ruins and restored portals of Temur’s grand mosque, then browse the bazaar next door for lunch.', uz: 'Temurning buyuk masjidi xarobalari va tiklangan peshtoqlarini ko‘ring, so‘ng yonidagi bozorda tushlik qiling.', ru: 'Осмотрите величественные руины и восстановленные порталы главной мечети Темура, затем пообедайте на соседнем базаре.' } },
      { time: '15:00', wiki: 'Shah-i-Zinda', lat: 39.6627, lng: 66.9898,
        n: { en: 'Shah-i-Zinda', uz: 'Shohizinda', ru: 'Шахи-Зинда' },
        d: { en: 'Walk up the stairway between mausoleums, each façade covered in a different blue tile pattern.', uz: 'Maqbaralar oralig‘idagi zinadan ko‘tarilib, har bir peshtoqdagi turli moviy koshin naqshlarini tomosha qiling.', ru: 'Поднимитесь по лестнице между мавзолеями: у каждого фасада свой узор синей глазурованной плитки.' } },
      { time: '16:45', wiki: 'Ulugh_Beg_Observatory', lat: 39.6755, lng: 66.9890,
        n: { en: 'Ulugh Beg Observatory', uz: 'Ulug‘bek rasadxonasi', ru: 'Обсерватория Улугбека' },
        d: { en: 'End where the 15th-century astronomer-ruler Ulugh Beg charted the stars; the museum shows what remains of his giant sextant.', uz: 'XV asrda hukmdor-astronom Ulug‘bek yulduzlarni kuzatgan joyda yakunlang; muzeyda uning ulkan sekstanti qoldiqlari ko‘rsatilgan.', ru: 'Завершите день там, где правитель-астроном Улугбек в XV веке составлял карту звёзд: в музее показаны остатки его гигантского секстанта.' } }
    ]
  },
  {
    id: 'bukhara-old-town', city: 'Bukhara', dur: 0,
    t: { en: 'Old Bukhara in half a day', uz: 'Buxoro: yarim kunlik sayr', ru: 'Старая Бухара за полдня' },
    s: { en: 'From a hidden gem to a thousand-year-old fortress, all on foot.', uz: 'Yashirin durdonadan ming yillik qal’agacha — hammasi piyoda.', ru: 'От скрытой жемчужины до тысячелетней крепости — всё пешком.' },
    stops: [
      { time: '09:00', wiki: 'Chor_Minor', lat: 39.7786, lng: 64.4290,
        n: { en: 'Chor Minor', uz: 'Chor Minor', ru: 'Чор-Минор' },
        d: { en: 'Begin at the whimsical four-towered Chor Minor, a hidden gem tucked among the old town’s lanes.', uz: 'Eski shahar ko‘chalari orasida yashiringan to‘rt minorali ajoyib Chor Minor bilan boshlang.', ru: 'Начните с причудливого Чор-Минора с четырьмя башенками — жемчужины, спрятанной в переулках старого города.' } },
      { time: '10:15', wiki: 'Lyab-i_Hauz', lat: 39.7746, lng: 64.4222,
        n: { en: 'Lyab-i Hauz', uz: 'Labi Hovuz', ru: 'Ляби-Хауз' },
        d: { en: 'Rest by the old pool shaded by mulberry trees, surrounded by madrasas and the Nadir Divan-Beghi complex.', uz: 'Tut daraxtlari soyasidagi qadimiy hovuz bo‘yida dam oling, atrofda madrasalar va Nodir Devonbegi majmuasi joylashgan.', ru: 'Отдохните у старинного пруда в тени тутовых деревьев; вокруг — медресе и комплекс Надир Диванбеги.' } },
      { time: '11:45', wiki: 'Po-i-Kalyan', lat: 39.7756, lng: 64.4143,
        n: { en: 'Kalon Minaret', uz: 'Kalon minorasi', ru: 'Минарет Калян' },
        d: { en: 'Stand beneath the 12th-century Kalon minaret and step into the courtyard of the Kalon Mosque.', uz: 'XII asrga oid Kalon minorasi ostida turing va Kalon masjidi hovlisiga kiring.', ru: 'Постойте у подножия минарета Калян XII века и зайдите во двор мечети Калян.' } },
      { time: '13:15', wiki: 'Ark_of_Bukhara', lat: 39.7761, lng: 64.4106,
        n: { en: 'Ark of Bukhara', uz: 'Buxoro Arki', ru: 'Арк Бухары' },
        d: { en: 'Explore the royal fortress where the emirs ruled, with museums inside its ancient walls.', uz: 'Amirlar hukmronlik qilgan shoh qal’asini ko‘ring, qadimiy devorlar ichida muzeylar joylashgan.', ru: 'Осмотрите крепость, где правили эмиры; внутри древних стен расположены музеи.' } },
      { time: '14:30', wiki: 'Samanid_Mausoleum', lat: 39.7767, lng: 64.4087,
        n: { en: 'Samanid Mausoleum', uz: 'Somoniylar maqbarasi', ru: 'Мавзолей Саманидов' },
        d: { en: 'Finish at the 10th-century Samanid Mausoleum, a masterpiece of brickwork that looks woven.', uz: 'X asrga oid Somoniylar maqbarasida yakunlang — to‘qilgandek ko‘rinadigan g‘isht ishlovi durdonasi.', ru: 'Завершите маршрут у мавзолея Саманидов X века — шедевра кирпичной кладки, похожей на ткань.' } }
    ]
  },
  {
    id: 'khiva-itchan-kala', city: 'Khiva', dur: 0,
    t: { en: 'Inside Itchan Kala', uz: 'Ichan Qal’a ichida', ru: 'Внутри Ичан-Калы' },
    s: { en: 'Half a day inside Khiva’s walls: fortress, minarets, a palace and a forest of wooden columns.', uz: 'Xiva devorlari ichida yarim kun: qal’a, minoralar, saroy va yog‘och ustunlar o‘rmoni.', ru: 'Полдня внутри стен Хивы: крепость, минареты, дворец и лес деревянных колонн.' },
    stops: [
      { time: '09:00', wiki: 'Kunya-Ark', lat: 41.3786, lng: 60.3579,
        n: { en: 'Kunya-Ark', uz: 'Kunya-Ark', ru: 'Куня-Арк' },
        d: { en: 'Begin at the ruler’s old fortress by the west gate and climb its tower for a view over the walled city.', uz: 'G‘arbiy darvoza yonidagi hukmdorning eski qal’asidan boshlang va minoradan devor bilan o‘ralgan shaharni tomosha qiling.', ru: 'Начните со старой крепости правителя у западных ворот и поднимитесь на башню — оттуда открывается вид на город за стенами.' } },
      { time: '10:15', wiki: 'Kalta_Minor_Minaret', lat: 41.3782, lng: 60.3594,
        n: { en: 'Kalta Minor Minaret', uz: 'Kalta Minor minorasi', ru: 'Минарет Кальта-Минор' },
        d: { en: 'Admire the short, wide minaret covered in turquoise tiles, left unfinished in the 19th century.', uz: 'Firuza koshinlar bilan qoplangan, XIX asrda tugallanmay qolgan past va keng minorani tomosha qiling.', ru: 'Полюбуйтесь коротким широким минаретом в бирюзовой плитке, оставшимся незавершённым в XIX веке.' } },
      { time: '11:30', wiki: 'Juma_Mosque,_Khiva', lat: 41.3787, lng: 60.3615,
        n: { en: 'Juma Mosque', uz: 'Juma masjidi', ru: 'Мечеть Джума' },
        d: { en: 'Walk among more than two hundred carved wooden columns in the atmospheric Juma Mosque.', uz: 'Juma masjidida ikki yuzdan ortiq o‘ymakor yog‘och ustunlar orasida sayr qiling.', ru: 'Прогуляйтесь среди более чем двухсот резных деревянных колонн в атмосферной мечети Джума.' } },
      { time: '12:45', wiki: 'Tash_Hauli_Palace', lat: 41.3770, lng: 60.3629,
        n: { en: 'Tash Hauli Palace', uz: 'Tosh Hovli saroyi', ru: 'Дворец Таш-Хаули' },
        d: { en: 'Tour the khan’s palace with its richly tiled courtyards and painted ceilings.', uz: 'Xonning saroyini ko‘ring: koshinli hovlilar va naqshinkor shiftlar.', ru: 'Осмотрите дворец хана с богато украшенными плиткой дворами и расписными потолками.' } },
      { time: '14:00', wiki: 'Islam_Khodja_Minaret', lat: 41.3778, lng: 60.3646,
        n: { en: 'Islam Khoja Minaret', uz: 'Islom Xo‘ja minorasi', ru: 'Минарет Ислам-Ходжа' },
        d: { en: 'Finish at the tallest minaret in Khiva, banded with stripes of patterned tile.', uz: 'Xivadagi eng baland minorada yakunlang: chiziq-chiziq koshin kamarlar bilan bezatilgan.', ru: 'Завершите маршрут у самого высокого минарета Хивы с полосами узорной плитки.' } }
    ]
  }
];
