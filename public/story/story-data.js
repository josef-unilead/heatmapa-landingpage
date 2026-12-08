(() => {
  const TAB_X = {
    now: { search: 142, feed: 206, social: 269, profile: 333 },
    search: { now: 22, feed: 215, social: 274, profile: 333 },
    feed: { now: 22, search: 84, social: 270, profile: 333 },
    social: { now: 22, search: 82, feed: 143, profile: 333 },
    profile: { now: 22, search: 81, feed: 140, social: 200 },
  };
  const TAB_LABEL = { now: 'Now', search: 'Search', feed: 'Feed', social: 'Social', profile: 'Profile' };
  const tabs = (active) => Object.entries(TAB_X[active]).map(([tab, x]) => ({ rect: [x - 4, 783, 56, 62], hl: [56, 58, 20], to: tab, label: TAB_LABEL[tab] }));
  const sheet = (rect, key, label, extra = {}) => ({ rect, sheet: key, label, ...extra });
  const push = (rect, screen, label, extra = {}) => ({ rect, push: screen, label, ...extra });
  const to = (rect, screen, label) => ({ rect, to: screen, label });
  const square = (x, y, key, label) => sheet([x, y, 40, 40], key, label);
  const chip = (x, y, key, label) => sheet([x, y, 44, 44], key, label, { hl: [32, 32, 10] });
  const glyph = (x, y, extra) => ({ rect: [x, y, 44, 44], hl: [34, 34, 17], ...extra });
  const move = (tap, clip, target, extra = {}) => ({ tap, clip: `${clip}.mp4`, to: target, end: `${clip}-end.webp`, ...extra });
  const bell = square(346, 67, 'bell', 'Oznámení');
  const camera = square(298, 67, 'camera', 'Přidat fotku');
  const leftToggle = (screen, label) => to([20, 125, 181, 37], screen, label);
  const rightToggle = (screen, label) => to([201, 125, 181, 37], screen, label);
  const profileTabs = [
    to([20, 334, 90, 36], 'profile', 'Nadcházející'),
    to([110, 334, 91, 36], 'profile-history', 'Proběhlé'),
    to([201, 334, 90, 36], 'profile-photos', 'Fotky'),
    to([291, 334, 91, 36], 'profile-saved', 'Uložené'),
  ];
  const profileHead = [
    sheet([204, 67, 134, 40], 'plus', 'Přejít na Plus'),
    square(346, 67, 'settings', 'Nastavení'),
    sheet([16, 276, 181, 40], 'edit', 'Upravit profil'),
    sheet([205, 276, 181, 40], 'myvenues', 'Moje podniky'),
    sheet([214, 138, 86, 53], 'friends', 'Přátelé', { r: 14 }),
    sheet([300, 138, 86, 53], 'follow', 'Podniky', { r: 14 }),
  ];
  const generated = window.STORY_SCREENS;

  window.STORY = {
    assets: new URL('assets/v2/', document.currentScript.src).href,
    version: new URL(document.currentScript.src).search,
    screens: {
      now: { live: true, still: 'Z1.webp' },
      search: { still: 'now-search-rest.webp', ambient: { clip: 'now-search.mp4', from: 0.4 } },
      venues: { still: 'search-venues-rest.webp', ambient: { clip: 'search-venues.mp4', from: 0.4 } },
      feed: { still: 'venues-feed-end.webp' },
      feedEvents: { still: 'feed-events-end.webp' },
      social: { still: 'events-social-end.webp' },
      profile: { still: 'social-profile-end.webp' },
      moment: { still: 'feed-moment-rest.webp', ambient: { clip: 'feed-moment.mp4', from: 0.65 } },
      photo: { still: 'events-photo-rest.webp', ambient: { clip: 'events-photo.mp4', from: 0.65 } },
      ...generated.screens,
    },
    stops: [
      { id: 'mapa', screen: 'now', label: '01 / 07 — Mapa', title: 'Celé město na jedné mapě', text: 'Otevřeš appku a vidíš, kde se dnes večer něco děje.' },
      { id: 'udalosti', screen: 'search', label: '02 / 07 — Události', title: 'Dnes, zítra, o víkendu', text: 'Akce seřazené podle času. U každé vidíš, kdo z kámošů jde.' },
      { id: 'podniky', screen: 'venues', label: '03 / 07 — Podniky', title: 'Tvoje oblíbené podniky', text: 'Začni je sledovat a o žádné jejich akci nepřijdeš.' },
      { id: 'momentky', screen: 'feed', label: '04 / 07 — Momentky', title: 'Momentky od kámošů', text: 'Jedna fotka z dnešního večera. Jejich uvidíš, až přidáš svou.' },
      { id: 'fotky', screen: 'feedEvents', label: '05 / 07 — Fotky z akcí', title: 'Jak to tam právě vypadá', text: 'Fotky přímo z akce od lidí, kteří tam jsou.' },
      { id: 'social', screen: 'social', label: '06 / 07 — Social', title: 'Kam jdou kámoši', text: 'Jejich plány na jednom místě. Stačí se přidat.' },
      { id: 'profil', screen: 'profile', label: '07 / 07 — Profil', title: 'Tvoje večery', text: 'Akce, na které jdeš, tvoji přátelé a podniky.' },
    ],
    paths: {
      'now>search': [move([166, 814], 'now-search', 'search')],
      'search>now': [move([46, 814], 'search-now', 'now')],
      'search>venues': [move([296, 143], 'search-venues', 'venues')],
      'venues>feed': [move([239, 814], 'venues-feed', 'feed')],
      'feed>feedEvents': [move([291, 143], 'feed-events', 'feedEvents')],
      'feedEvents>social': [move([294, 814], 'events-social', 'social')],
      'social>profile': [move([357, 814], 'social-profile', 'profile')],
      'feed>moment': [move([120, 400], 'feed-moment', 'moment')],
      'moment>feed': [move([376, 94], 'moment-feed', 'feed', { until: 5.3 })],
      'feedEvents>photo': [move([110, 420], 'events-photo', 'photo')],
      'photo>feedEvents': [move([376, 94], 'photo-events', 'feedEvents', { until: 5.3 })],
    },
    hotspots: {
      now: [
        ...tabs('now'),
        square(16, 69, 'filters', 'Filtry'),
        square(64, 69, 'create', 'Vytvořit akci'),
        square(345, 69, 'bell', 'Oznámení'),
        { rect: [345, 675, 40, 40], act: 'home', free: true, label: 'Vrátit mapu' },
        { rect: [345, 722, 40, 40], act: 'home', free: true, label: 'Moje poloha' },
      ],
      search: [
        ...tabs('search'),
        rightToggle('venues', 'Podniky'),
        sheet([16, 69, 160, 36], 'date', 'Kdykoliv', { r: 12 }),
        bell,
        sheet([16, 182, 322, 40], 'search', 'Hledat událost'),
        square(346, 182, 'filters', 'Filtry'),
        sheet([128, 275, 68, 44], 'save', 'Uložit', { hl: [58, 32, 16] }),
        chip(339, 275, 'save', 'Uložit'),
        chip(339, 507, 'save', 'Uložit'),
        push([16, 272, 183, 461], 'event-afterwork', 'Afterwork na střeše', { hint: true }),
        push([203, 272, 183, 228], 'event-lampiony', 'Lampionová noc'),
        push([203, 504, 183, 229], 'event-vinyl', 'Vinyl session'),
      ],
      venues: [
        ...tabs('search'),
        leftToggle('search', 'Události'),
        bell,
        sheet([16, 182, 322, 40], 'search', 'Hledat podnik'),
        square(346, 182, 'filters', 'Filtry'),
        chip(152, 241, 'follow', 'Sleduješ'),
        chip(339, 241, 'follow', 'Sleduješ'),
        chip(339, 473, 'follow', 'Sleduješ'),
        push([16, 238, 183, 461], 'venue-kotelna', 'Kotelna', { hint: true }),
        push([203, 238, 183, 228], 'venue-strecha', 'Střecha Staromák'),
        push([203, 470, 183, 229], 'venue-lampiony', 'Zahrada Lampionů'),
        push([16, 703, 183, 76], 'venue-vyhled', 'Lounge Výhled', { r: 0, hl: [0, 0, 0] }),
        push([203, 703, 183, 76], 'venue-sedm', 'Bar Sedm', { r: 0, hl: [0, 0, 0] }),
      ],
      feed: [...tabs('feed'), rightToggle('feedEvents', 'Akce'), camera, bell, push([36, 246, 350, 436], 'moment', 'Momentka', { hint: true })],
      feedEvents: [...tabs('feed'), leftToggle('feed', 'Lidé'), camera, bell, push([36, 246, 350, 436], 'photo', 'Fotky z akce', { hint: true })],
      moment: [glyph(354, 72, { back: true, label: 'Zavřít' }), glyph(310, 72, { sheet: 'more', label: 'Možnosti' }), glyph(348, 784, { sheet: 'fire', label: 'Reakce' })],
      photo: [
        glyph(354, 72, { back: true, label: 'Zavřít' }),
        glyph(310, 72, { sheet: 'more', label: 'Možnosti' }),
        glyph(296, 784, { sheet: 'fire', label: 'Reakce' }),
        { rect: [342, 784, 44, 44], hl: [40, 40, 20], sheet: 'camera', label: 'Přidat fotku' },
        push([14, 786, 192, 40], 'event-afterwork', 'Afterwork na střeše'),
      ],
      social: [
        ...tabs('social'),
        sheet([197, 67, 141, 40], 'friend', 'Přidat přátele'),
        bell,
        sheet([250, 179, 104, 44], 'friend', 'Přidat', { hl: [102, 34, 17] }),
        sheet([250, 239, 104, 44], 'friend', 'Přidat', { hl: [102, 34, 17] }),
        sheet([250, 299, 104, 44], 'friend', 'Přidat', { hl: [102, 34, 17] }),
        push([16, 171, 226, 60], 'user-ondra', 'Ondřej Kučera', { r: 14 }),
        push([16, 231, 226, 60], 'user-barca', 'Barbora Procházková', { r: 14 }),
        push([16, 291, 226, 60], 'user-fifa', 'Filip Horák', { r: 14 }),
        chip(152, 412, 'save', 'Uložit'),
        chip(339, 412, 'save', 'Uložit'),
        chip(152, 644, 'save', 'Uložit'),
        chip(339, 644, 'save', 'Uložit'),
        push([16, 409, 183, 228], 'event-afterwork', 'Afterwork na střeše', { hint: true }),
        push([203, 409, 183, 228], 'event-lampiony', 'Lampionová noc'),
        push([16, 641, 183, 138], 'event-vinyl', 'Vinyl session', { r: 0, hl: [0, 0, 0] }),
        push([203, 641, 183, 138], 'event-studenti', 'Studentský večer', { r: 0, hl: [0, 0, 0] }),
      ],
      profile: [
        ...tabs('profile'),
        ...profileHead,
        ...profileTabs,
        push([16, 388, 183, 228], 'event-techno', 'Techno noc', { hint: true }),
        push([203, 388, 183, 228], 'event-launch', 'Heatmapa launch party'),
        push([16, 620, 183, 160], 'event-kviz', 'Hospodský kvíz', { r: 0, hl: [0, 0, 0] }),
      ],
      'profile-history': [...tabs('profile'), ...profileHead, ...profileTabs],
      'profile-photos': [...tabs('profile'), ...profileHead, ...profileTabs],
      'profile-saved': [...tabs('profile'), ...profileHead, ...profileTabs],
      ...generated.hotspots,
    },
    sheets: {
      create: 'Akce vytvoříš v appce',
      filters: 'Filtry najdeš v appce',
      bell: 'Oznámení najdeš v appce',
      date: 'Výběr data najdeš v appce',
      search: 'Hledání najdeš v appce',
      save: 'Akce si uložíš v appce',
      join: 'Na akci se přidáš v appce',
      going: 'Kdo jde, uvidíš v appce',
      invite: 'Přátele pozveš v appce',
      route: 'Trasu ti ukáže appka',
      follow: 'Sledování podniků najdeš v appce',
      friend: 'Přátele si přidáš v appce',
      friends: 'Seznam přátel najdeš v appce',
      camera: 'Momentky vyfotíš v appce',
      share: 'Sdílení najdeš v appce',
      fire: 'Reakce pošleš v appce',
      more: 'Další možnosti najdeš v appce',
      plus: 'Heatmapa Plus najdeš v appce',
      settings: 'Nastavení najdeš v appce',
      edit: 'Profil si upravíš v appce',
      myvenues: 'Svoje podniky spravuješ v appce',
    },
    mapEvents: ['afterwork', 'studenti', 'vinyl', 'koncert', 'techno', 'lampiony'],
    cards: {
      keys: ['strecha', 'sedm', 'vyhled', 'uhelna', 'kotelna', 'lampiony'],
      strip: { top: 458, height: 308 },
      left: 14,
      width: 374,
      pitch: 378,
    },
  };
})();
