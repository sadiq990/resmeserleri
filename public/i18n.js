const STRINGS = {
  en: {
    navGallery: 'Gallery', heroTitle: 'See it on your wall before you print it', heroText: 'Pick a painting, set its size in centimetres, choose a frame and hang it in a living room.', heroRoom: 'See this one in a room', heroBrowse: 'Browse the gallery', more: 'Show more ({n} left)', previous: 'Previous picture', next: 'Next picture', credits: 'Pictures belong to their artists, photographers and museums. Each one links to its source, where you can check how it may be used.',
    linkLabel: 'Pinterest link', linkHint: 'Paste a Pinterest pin, board or profile link', add: 'Add', adding: 'Adding…',
    mine: 'My wall', mineEmpty: 'Nothing here yet. Paste a Pinterest link, or open a picture in the gallery and keep it.',
    found: 'Gallery', foundNote: 'Photos from open libraries. Open one to see it large.',
    loading: 'Looking for pictures… The first time can take up to a minute.', searchPinterest: 'Search “{q}” on Pinterest',
    paintIt: 'Paint it on canvas', openPinterest: 'Open on Pinterest', openMuseum: 'Open at the museum', openCommons: 'Open the photo page', openUnsplash: 'Open on Unsplash', searchUnsplash: 'Search “{q}” on Unsplash',
    keep: 'Keep on my wall', remove: 'Remove', close: 'Close', stopFollowing: 'Stop following {name}', untitled: 'Untitled picture',
    studio: 'Your canvas', size: 'Size in cm', width: 'Width', height: 'Height', keepShape: 'Keep the picture’s proportions',
    edges: 'Edges', edgeWrap: 'Picture wraps', edgeWhite: 'White', edgeBlack: 'Black', edgeWood: 'Wood frame', edgeGold: 'Gold frame', edgeSilver: 'Silver frame', lightOn: 'Turn on the lights', lightOff: 'Turn off the lights',
    main: 'Main', style_all: 'All', style_medieval: 'Medieval', style_epic: 'Epic fantasy', style_knights: 'Knights', style_classical: 'Classical', style_romantic: 'Romanticism', style_city: 'Old Europe', style_pastoral: 'Pastoral', mainNote: 'Medieval worlds, classical landscapes and calm country life, all painted and without battles. Every original is at least 4K, ready for print.', openArt: 'Open the artwork page', home: 'Designer’s picks', empire: 'Empires and palaces', war: 'Old battles', warNote: 'Waterloo, Trafalgar, sword fights and cannon. Every original is at least 4K, ready for print.', printFile: 'Original file for print', printNote: 'Original: {w} × {h} px. Prints sharply up to {cm} cm wide.', homeNote: 'Amalfi and Lake Como, chosen to make coming home feel good. Each opens with a matching size, frame and wall colour.', empireNote: 'Caesar, gladiators, shahs, sultans and their palaces. Each opens with a matching size, frame and wall colour.', advice: '{note} Suggested width: {width} cm.',
    strength: 'Paint thickness', wallColor: 'Wall colour', sconces: 'Wall lights on both sides', showWall: 'Show on the wall', showCanvas: 'Back to the canvas',
    stageLabel: 'Canvas preview. Drag to look around. On the wall, drag the canvas or use the arrow keys to move it. Press the lamp to switch it.',
    painting: 'Painting…', noImage: 'Could not load this picture.', no3d: 'This browser cannot show 3D. Turn on hardware acceleration and try again.',
    addedOne: 'Added 1 picture.', addedMany: 'Added {n} pictures.', addedNone: 'Already on your wall.', kept: 'Kept on your wall.',
    offlineNote: 'Some sources did not answer. Showing what was saved.',
    badLink: 'That is not a Pinterest pin, board or profile link. Copy it from Pinterest’s share button.',
    notFound: 'Pinterest does not show this publicly. Check that the pin or board is not private or deleted.',
    offline: 'The source did not answer. Check the internet connection and try again in a minute.',
    unknown: 'Something failed. Reload the page and try again.',
    masters: 'Old masters', 'cinematic-landscape': 'Cinematic landscape', 'european-village': 'Vintage European village', 'italian-countryside': 'Italian countryside',
    'mediterranean-coast': 'Mediterranean coast', 'mountain-landscape': 'Majestic mountains', 'old-streets': 'Old European streets',
    'dramatic-sunset': 'Dramatic sunset', 'classical-architecture': 'Classical architecture', 'fine-art': 'Fine art photography', 'moody-nature': 'Moody nature',
  },
  az: {
    navGallery: 'Qalereya', heroTitle: 'Çap etməzdən əvvəl divarında gör', heroText: 'Tablo seç, ölçüsünü santimetrlə yaz, çərçivəsini seç və qonaq otağında as.', heroRoom: 'Bunu otaqda göstər', heroBrowse: 'Qalereyaya bax', more: 'Daha çox göstər (qalıb: {n})', previous: 'Əvvəlki şəkil', next: 'Növbəti şəkil', credits: 'Şəkillər öz rəssamlarına, fotoqraflarına və muzeylərinə məxsusdur. Hər biri mənbəsinə aparır, istifadə şərtlərinə orada baxa bilərsən.',
    linkLabel: 'Pinterest linki', linkHint: 'Pinterest pin, board və ya profil linkini yapışdır', add: 'Əlavə et', adding: 'Əlavə olunur…',
    mine: 'Mənim divarım', mineEmpty: 'Hələ boşdur. Pinterest linki yapışdır və ya qalereyadan şəkil açıb saxla.',
    found: 'Qalereya', foundNote: 'Açıq kitabxanalardan fotolar. Böyük görmək üçün şəklə vur.',
    loading: 'Şəkillər axtarılır… İlk dəfə bir dəqiqəyə qədər çəkə bilər.', searchPinterest: 'Pinterest-də axtar: “{q}”',
    paintIt: 'Kətanda boya', openPinterest: 'Pinterest-də aç', openMuseum: 'Muzeyin saytında aç', openCommons: 'Fotonun səhifəsini aç', openUnsplash: 'Unsplash-da aç', searchUnsplash: 'Unsplash-da axtar: “{q}”',
    keep: 'Divarımda saxla', remove: 'Sil', close: 'Bağla', stopFollowing: 'İzləmə: {name}', untitled: 'Adsız şəkil',
    studio: 'Sənin tablon', size: 'Ölçü, sm', width: 'En', height: 'Hündürlük', keepShape: 'Şəklin nisbətini saxla',
    edges: 'Kənarlar', edgeWrap: 'Şəkil davam edir', edgeWhite: 'Ağ', edgeBlack: 'Qara', edgeWood: 'Taxta çərçivə', edgeGold: 'Qızıl çərçivə', edgeSilver: 'Gümüş çərçivə', lightOn: 'İşıqları yandır', lightOff: 'İşıqları söndür',
    main: 'Main', style_all: 'Hamısı', style_medieval: 'Orta əsr', style_epic: 'Epik fantaziya', style_knights: 'Cəngavərlər', style_classical: 'Klassik', style_romantic: 'Romantizm', style_city: 'Köhnə Avropa', style_pastoral: 'Pastoral', mainNote: 'Orta əsr dünyası, klassik mənzərələr və sakit kənd həyatı: hamısı rəsm, döyüşsüz. Hər orijinal ən azı 4K-dır, çapa yararlıdır.', openArt: 'Rəsmin səhifəsini aç', home: 'Dizayner seçimi', empire: 'Səltənət və saraylar', war: 'Qədim müharibələr', warNote: 'Vaterloo, Trafalqar, qılınc döyüşləri və toplar. Hər orijinal ən azı 4K-dır, çapa yararlıdır.', printFile: 'Çap üçün orijinal fayl', printNote: 'Orijinal: {w} × {h} px. Eni {cm} sm-ə qədər aydın çap olunur.', homeNote: 'Amalfi və Komo gölü: evə gələndə sevindirən şəkillər. Hər biri uyğun ölçü, çərçivə və divar rəngi ilə açılır.', empireNote: 'Sezar, qladiatorlar, şahlar, sultanlar və sarayları. Hər biri uyğun ölçü, çərçivə və divar rəngi ilə açılır.', advice: '{note} Məsləhət: eni {width} sm.',
    strength: 'Boya qalınlığı', wallColor: 'Divarın rəngi', sconces: 'İki yanda bra lüstrləri', showWall: 'Divarda göstər', showCanvas: 'Tabloya qayıt',
    stageLabel: 'Tablonun görünüşü. Baxmaq üçün sürüşdür. Divarda tablonu sürüşdür və ya ox düymələri ilə yerini dəyiş. Lampaya vuranda yanır və sönür.',
    painting: 'Boyanır…', noImage: 'Şəkil yüklənmədi.', no3d: 'Bu brauzer 3D göstərə bilmir. Aparat sürətləndirməsini yandırıb yenidən yoxla.',
    addedOne: '1 şəkil əlavə olundu.', addedMany: '{n} şəkil əlavə olundu.', addedNone: 'Artıq divarındadır.', kept: 'Divarında saxlandı.',
    offlineNote: 'Bəzi mənbələr cavab vermədi. Yadda saxlanılanlar göstərilir.',
    badLink: 'Bu, Pinterest pin, board və ya profil linki deyil. Linki Pinterest-in paylaş düyməsindən götür.',
    notFound: 'Pinterest bunu açıq göstərmir. Pin və ya board gizli, ya da silinmiş ola bilər.',
    offline: 'Mənbə cavab vermədi. İnterneti yoxla və bir dəqiqədən sonra təkrar et.',
    unknown: 'Alınmadı. Səhifəni yenilə və təkrar yoxla.',
    masters: 'Köhnə ustalar', 'cinematic-landscape': 'Kinematik mənzərə', 'european-village': 'Köhnə Avropa kəndi', 'italian-countryside': 'İtaliya kəndləri',
    'mediterranean-coast': 'Aralıq dənizi sahili', 'mountain-landscape': 'Əzəmətli dağlar', 'old-streets': 'Köhnə Avropa küçələri',
    'dramatic-sunset': 'Dramatik gün batımı', 'classical-architecture': 'Klassik memarlıq', 'fine-art': 'Bədii fotoqrafiya', 'moody-nature': 'Tutqun təbiət',
  },
};

export let lang = localStorage.getItem('tablo-language') === 'az' ? 'az' : 'en';
export const t = (key, values = {}) => (STRINGS[lang][key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');

export function setLang(next) {
  lang = next;
  localStorage.setItem('tablo-language', next);
  translatePage();
}

export function translatePage() {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
  for (const el of document.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
}

/** Curated pictures carry both languages; everything else is a plain string. */
export const words = (value) => (typeof value === 'object' && value ? value[lang] : value) || '';
