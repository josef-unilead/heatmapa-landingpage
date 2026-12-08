(() => {
  const ROOT = new URL('.', document.currentScript.src).href;
  const data = window.STORY;
  const APP_W = 402;
  const CANVAS_W = 804;
  const CANVAS_H = 1748;
  const POINTS = { mode: [366, 158], close: [356, 486], prev: [304, 743], next: [363, 743] };
  const SLIDE = 'cubic-bezier(0.32, 0.72, 0, 1)';
  const $ = (id) => document.getElementById(id);
  const nav = $('nav');
  const stage = $('stage');
  const stopsEl = $('stops');
  const dotsEl = $('dots');
  const navEl = $('nav');
  const captionsEl = $('captions');
  const screenEl = $('screen');
  const phone = $('phone');
  const rig = $('rig');
  const ring = $('ring');
  const reflection = $('reflection');
  const live = $('live');
  const mapFrame = $('map');
  const heroStores = [...document.querySelectorAll('#stores .store')];
  $('sheetStores').innerHTML = heroStores.map((store, index) => {
    const code = ['qr-app-store', 'qr-google-play'][index];
    const name = ['App Store', 'Google Play'][index];
    return `<div class="sheet-col"><img class="sheet-qr" loading="lazy" src="${ROOT}assets/brand/${code}.svg${data.version || ''}" width="148" height="148" alt="QR kód: Heatmapa v ${name}">${store.outerHTML}</div>`;
  }).join('');
  $('year').textContent = new Date().getFullYear();
  const chrome = { '3d': $('chrome3d'), '2d': $('chrome2d') };
  const cardWrap = $('cardWrap');
  const cardSlide = $('cardSlide');
  const track = $('track');
  const canvases = [$('stillA'), $('stillB')];
  const contexts = canvases.map((canvas) => canvas.getContext('2d'));
  let clip = $('clipA');
  let spare = $('clipB');
  const hot = $('hot');
  const cardHint = $('cardHint');
  const sheetEl = $('sheet');
  const sheetTitle = $('sheetTitle');
  const easeOut = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const easeIn = 'cubic-bezier(0.55, 0, 0.8, 0.3)';
  const easeInOut = 'cubic-bezier(0.65, 0, 0.35, 1)';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const compact = matchMedia('(max-width: 1023px)');
  const fine = matchMedia('(pointer: fine)').matches;
  const scrollMode = ['glide', 'plain'].includes(new URLSearchParams(location.search).get('scroll')) ? new URLSearchParams(location.search).get('scroll') : 'smooth';
  document.documentElement.dataset.scroll = scrollMode;
  const cardsCfg = data.cards;
  const anchors = new Set(data.stops.map((s) => s.screen));
  const px = (pt) => (pt * screenEl.clientWidth) / APP_W;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const frames = (count) => new Promise((resolve) => { const step = () => (count-- > 0 ? requestAnimationFrame(step) : resolve()); step(); });
  const post = (message) => mapFrame.contentWindow && mapFrame.contentWindow.postMessage(message, '*');
  const isLive = (screen) => !!(data.screens[screen] && data.screens[screen].live);
  const stopOf = (screen) => data.stops.find((s) => s.screen === screen);
  const trace = (event) => { (window.__trace = window.__trace || []).push([Date.now(), event]); };
  const at = (label) => { window.__step = [Date.now(), label]; };

  const state = { screen: 'none', anchor: 'none', wanted: 'none', stop: null, stack: [], mode: '3d', card: 0, running: false, entered: false, mapReady: false, byUser: false, touched: {} };
  const vis = { face: -1, clipOn: false, ambient: null, soft: null, revealing: false };
  const frozen = new Map();

  data.stops.forEach((stop, index) => {
    const article = document.createElement('article');
    article.className = 'stop';
    article.id = stop.id;
    article.dataset.stop = stop.id;
    article.setAttribute('aria-hidden', 'true');
    stopsEl.appendChild(article);
    const caption = document.createElement('div');
    caption.className = 'caption';
    caption.dataset.caption = stop.id;
    caption.innerHTML = `<h2>${stop.title}</h2><p>${stop.text}</p>`;
    captionsEl.appendChild(caption);
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.dataset.dot = stop.id;
    dot.setAttribute('aria-label', `${index + 1}. ${stop.title}`);
    dotsEl.appendChild(dot);
  });
  const stopEls = [...document.querySelectorAll('.stop')];
  const captionEls = [...captionsEl.children];
  captionEls[0].classList.add('active');
  const cardImages = cardsCfg.keys.map(() => track.appendChild(Object.assign(document.createElement('img'), { alt: '', draggable: false })));
  const trackX = (index) => -px((index - 1) * cardsCfg.pitch);

  function settle(el, styles) {
    el.getAnimations().forEach((a) => a.cancel());
    Object.assign(el.style, styles);
  }

  function animate(el, from, to, duration, easing = easeOut) {
    el.getAnimations().forEach((a) => a.cancel());
    Object.assign(el.style, to);
    if (reduced || !duration) return Promise.resolve();
    return el.animate([from, to], { duration, easing }).finished.catch(() => {});
  }

  const fade = (el, on, duration = 0) => animate(el, { opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }, duration, easeInOut);

  function once(target, event, ms) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), ms);
      target.addEventListener(event, () => { clearTimeout(timer); resolve(true); }, { once: true });
    });
  }

  const VERSION = data.version || '';
  const link = navigator.connection || {};
  const lean = !!link.saveData || /(^|-)2g$/.test(link.effectiveType || '');
  const thrifty = lean || compact.matches || matchMedia('(pointer: coarse)').matches;
  let stillOnly = reduced || lean;
  const jobs = [];
  const flying = { all: 0, clips: 0 };
  const mapLoad = { asked: false, since: 0, none: false };
  const clipsOpen = () => mapLoad.none || (mapLoad.asked && (state.mapReady || (state.wanted !== 'none' && !isLive(state.wanted)) || performance.now() - mapLoad.since > 7000));

  function drain() {
    jobs.sort((a, b) => a.rank - b.rank);
    for (let i = 0; i < jobs.length;) {
      const job = jobs[i];
      const free = job.clip ? flying.clips < 1 && flying.all < 3 && clipsOpen() : job.rank === 0 || flying.all < 3;
      if (!free) { i += 1; continue; }
      jobs.splice(i, 1);
      job.started = true;
      flying.all += 1;
      if (job.clip) flying.clips += 1;
      job.run().finally(() => {
        flying.all -= 1;
        if (job.clip) flying.clips -= 1;
        drain();
      });
    }
  }

  function enqueue(rank, isClip, run) {
    const job = { rank, clip: isClip, run, started: false };
    jobs.push(job);
    drain();
    return job;
  }

  function hurry(job, rank) {
    if (!job || job.started || rank >= job.rank) return;
    job.rank = rank;
    drain();
  }

  let refineTimer = 0;
  function arrived() {
    clearTimeout(refineTimer);
    refineTimer = setTimeout(refine, 30);
  }

  const ready = (img) => (img.decode ? Promise.race([img.decode().catch(() => {}), wait(400)]) : Promise.resolve());

  const images = new Map();
  function image(file, rank = 0) {
    let entry = images.get(file);
    if (entry) {
      hurry(entry.job, rank);
      return entry.promise;
    }
    entry = { image: null, job: null, promise: null };
    images.set(file, entry);
    entry.promise = new Promise((resolve, reject) => {
      entry.job = enqueue(rank, false, () => new Promise((finish) => {
        const img = new Image();
        img.decoding = 'async';
        img.fetchPriority = rank < 2 ? 'high' : 'low';
        img.onload = () => {
          const done = () => {
            entry.image = img;
            resolve(img);
            finish();
            arrived();
          };
          if (rank < 2) ready(img).then(done);
          else done();
        };
        img.onerror = () => {
          images.delete(file);
          reject(new Error(`image ${file} failed`));
          finish();
        };
        img.src = data.assets + file + VERSION;
      }));
    });
    entry.promise.catch(() => {});
    return entry.promise;
  }
  const sharp = (file) => (images.get(file) || {}).image || null;

  const clips = new Map();
  function preload(file, rank = 2) {
    let entry = clips.get(file);
    if (entry) {
      hurry(entry.job, rank);
      return entry.promise;
    }
    entry = { url: null, job: null, promise: null };
    clips.set(file, entry);
    entry.promise = new Promise((resolve) => {
      entry.job = enqueue(rank, true, () => fetch(data.assets + file + VERSION, { priority: 'low' })
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));
          return response.blob();
        })
        .then((blob) => {
          entry.url = URL.createObjectURL(blob);
          resolve(entry.url);
          arrived();
        })
        .catch(() => {
          clips.delete(file);
          resolve(null);
        }));
    });
    return entry.promise;
  }
  const clipReady = (file) => !!(clips.get(file) || {}).url;
  const worth = (move) => !thrifty || !!(data.screens[move.to].ambient && data.screens[move.to].ambient.clip === move.clip);

  const previews = new Map();
  const previewsReady = Promise.race([
    Promise.all(Object.entries(window.STORY_PREVIEWS || {}).map(([screen, uri]) => {
      const img = new Image();
      img.src = uri;
      return (img.decode ? img.decode() : new Promise((resolve) => { img.onload = resolve; })).then(() => previews.set(screen, img), () => {});
    })),
    wait(400),
  ]);

  async function pick(screen) {
    const kept = frozen.get(screen);
    if (kept) return { source: kept.canvas, soft: false };
    const file = data.screens[screen].still;
    const full = sharp(file);
    if (full) {
      await ready(full);
      return { source: full, soft: false };
    }
    const loading = image(file, 0);
    await previewsReady;
    const preview = previews.get(screen);
    if (preview) return { source: preview, soft: true };
    const loaded = await Promise.race([loading.catch(() => null), wait(4000).then(() => null)]);
    if (!loaded) throw new Error(`still ${file} is not available`);
    return { source: loaded, soft: false };
  }

  function plan(screen) {
    const info = data.screens[screen];
    if (!info) return;
    jobs.forEach((job) => { job.rank = Math.max(job.rank, 7); });
    const index = data.stops.findIndex((stop) => stop.screen === screen);
    const stillOf = (name) => data.screens[name].still;
    if (info.still) image(info.still, 0);
    if (index >= 0) [index + 1, index - 1].forEach((i) => { if (data.stops[i]) image(stillOf(data.stops[i].screen), 1); });
    if (!stillOnly) {
      if (info.ambient) preload(info.ambient.clip, 2);
      const next = index >= 0 && data.stops[index + 1];
      const forward = next && data.paths[`${screen}>${next.screen}`];
      if (forward) forward.forEach((move) => {
        if (!worth(move)) return;
        preload(move.clip, 2);
        const to = data.screens[move.to];
        const end = to.live ? null : to.ambient && to.ambient.clip === move.clip ? to.still : move.end;
        if (end) image(end, 2);
      });
    }
    if (index >= 0) {
      data.stops
        .map((stop, i) => [Math.abs(i - index), stop.screen])
        .filter(([distance]) => distance > 1)
        .sort((a, b) => a[0] - b[0])
        .forEach(([, name]) => image(stillOf(name), 3));
    }
    if (!stillOnly && !thrifty) {
      Object.entries(data.paths).forEach(([key, moves]) => {
        if (!key.startsWith(`${screen}>`)) return;
        moves.forEach((move) => {
          preload(move.clip, 4);
          const target = data.screens[move.to];
          if (!target.live) image(target.ambient && target.ambient.clip === move.clip ? target.still : move.end, 4);
        });
      });
    }
    if (!thrifty) (data.hotspots[screen] || []).forEach((spot) => { if (spot.push && data.screens[spot.push]) image(data.screens[spot.push].still, 5); });
    drain();
  }

  function radiusOf([, , w, h]) {
    if (h <= 46 && w > 120) return h / 2;
    if (h >= 56 && h <= 64 && w <= 60) return 31;
    if (w <= 60 && h <= 60) return 13;
    if (h >= 56 && h <= 62 && w > 250) return 29;
    return 20;
  }

  function place() {
    hot.querySelectorAll('[data-rect]').forEach((el) => {
      const [x, y, w, h] = el.dataset.rect.split(',').map(Number);
      const radius = el.dataset.r !== undefined ? Number(el.dataset.r) : radiusOf([x, y, w, h]);
      Object.assign(el.style, { left: `${px(x)}px`, top: `${px(y)}px`, width: `${px(w)}px`, height: `${px(h)}px`, borderRadius: `${px(radius)}px` });
      el.classList.toggle('big', h > 120);
      if (el.dataset.hl) {
        const [hw, hh, hr] = el.dataset.hl.split(',').map(Number);
        el.style.setProperty('--hw', `${px(hw)}px`);
        el.style.setProperty('--hh', `${px(hh)}px`);
        el.style.setProperty('--hr', `${px(hr)}px`);
      }
    });
    cardWrap.style.top = `${px(cardsCfg.strip.top)}px`;
    cardWrap.style.height = `${px(cardsCfg.strip.height)}px`;
    cardImages.forEach((img, i) => {
      img.style.left = `${px(cardsCfg.left + i * cardsCfg.pitch)}px`;
      img.style.width = `${px(cardsCfg.width)}px`;
    });
    if (state.card) settle(track, { transform: `translateX(${trackX(state.card)}px)` });
    mapFrame.style.setProperty('--map-scale', String(screenEl.clientWidth / APP_W));
    hints();
  }

  function setView(screen) {
    screenEl.dataset.view = screen;
    hot.querySelectorAll('button[data-spot]').forEach((b) => b.remove());
    [...(data.hotspots[screen] || [])].reverse().forEach((spot) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'on';
      button.dataset.spot = '1';
      button.dataset.rect = spot.rect.join(',');
      ['to', 'push', 'sheet', 'act'].forEach((key) => { if (spot[key]) button.dataset[key] = spot[key]; });
      if (spot.back) button.dataset.back = '1';
      if (spot.free) button.dataset.free = '1';
      if (spot.hl) button.dataset.hl = spot.hl.join(',');
      if (spot.hint) button.dataset.hint = '1';
      if (spot.r !== undefined) button.dataset.r = String(spot.r);
      button.setAttribute('aria-label', spot.label);
      hot.appendChild(button);
    });
    place();
  }

  const hintTimers = new Map();
  function hint(el, name, on) {
    clearTimeout(hintTimers.get(el));
    if (on) {
      el.classList.remove('hint-out');
      el.classList.add(name);
      return;
    }
    if (!el.classList.contains(name)) return;
    el.classList.add('hint-out');
    el.classList.remove(name);
    hintTimers.set(el, setTimeout(() => el.classList.remove('hint-out'), 200));
  }

  const cued = { screen: null, until: 0, timer: 0 };
  function chooseTaps() {
    const shown = [...hot.querySelectorAll('button')].filter((button) => button.offsetParent !== null);
    shown.forEach((button) => button.classList.remove('cue'));
    const main = shown.filter((button) => button.dataset.hint);
    const rest = shown.filter((button) => !button.dataset.hint);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    const reading = (button) => {
      const [x, y, , h] = button.dataset.rect.split(',').map(Number);
      return (y + h / 2) * 1000 + x;
    };
    [...main, ...rest.slice(0, Math.max(0, 6 - main.length))]
      .sort((first, second) => reading(first) - reading(second))
      .forEach((button, index) => {
        button.style.setProperty('--k', String(index));
        button.classList.add('cue');
      });
  }

  function hints() {
    const idle = state.entered && !state.running;
    screenEl.classList.toggle('busy', state.running);
    screenEl.toggleAttribute('data-live', idle && isLive(state.screen) && vis.face < 0 && !vis.clipOn);
    post({ type: 'hint', on: idle && state.screen === 'now' && !state.card && !state.touched.now });
    if (idle && cued.screen !== state.screen) {
      cued.screen = state.screen;
      cued.until = performance.now() + 3400;
      chooseTaps();
      clearTimeout(cued.timer);
      cued.timer = setTimeout(hints, 3450);
    }
    hint(screenEl, 'hinting', idle && cued.screen === state.screen && performance.now() < cued.until);
    hint(cardHint, 'on', idle && state.screen === 'now' && state.card > 0 && !state.touched.card);
  }

  function ripple(point) {
    if (reduced) return;
    ring.style.left = `${px(point[0])}px`;
    ring.style.top = `${px(point[1])}px`;
    ring.animate([{ opacity: 0.9, transform: 'scale(0.7)' }, { opacity: 0, transform: 'scale(1.25)' }], { duration: 420, easing: easeOut });
  }

  async function tap(point) {
    if (reduced) return;
    ring.style.left = `${px(point[0])}px`;
    ring.style.top = `${px(point[1])}px`;
    ring.animate(
      [{ opacity: 0, transform: 'scale(1.35)' }, { opacity: 1, transform: 'scale(1)', offset: 0.28 }, { opacity: 1, transform: 'scale(0.86)', offset: 0.5 }, { opacity: 0, transform: 'scale(1.15)' }],
      { duration: 480, easing: easeOut }
    );
    await wait(110);
  }

  function setMode(next, animated = true) {
    state.mode = next;
    settle(chrome['3d'], { opacity: next === '3d' ? 1 : 0 });
    settle(chrome['2d'], { opacity: next === '2d' ? 1 : 0 });
    post({ type: 'mode', mode: next, animate: animated });
  }

  function toggleMode() {
    if (state.screen !== 'now' || state.running) return;
    ripple(POINTS.mode);
    setMode(state.mode === '3d' ? '2d' : '3d');
  }

  async function openCard(index, from) {
    if (state.screen !== 'now' || state.running || index < 1 || index > cardsCfg.keys.length || index === state.card) return;
    const previous = state.card;
    state.card = index;
    state.touched.now = true;
    screenEl.dataset.card = String(index);
    post({ type: 'select', key: cardsCfg.keys[index - 1] });
    hints();
    if (!cardImages[0].getAttribute('src')) cardImages.forEach((img, i) => { img.src = `${data.assets}card-single-${i + 1}.webp${VERSION}`; });
    const target = { transform: `translateX(${trackX(index)}px)` };
    if (!previous) {
      await cardImages[index - 1].decode().catch(() => {});
      if (state.card !== index) return;
      settle(track, target);
      animate(cardSlide, { opacity: 1, transform: 'translateY(104%)' }, { opacity: 1, transform: 'none' }, 340);
    } else {
      const start = from === undefined ? trackX(previous) : from;
      animate(track, { transform: `translateX(${start}px)` }, target, 340);
    }
  }

  function closeCard(animated = true) {
    if (!state.card) return;
    state.card = 0;
    delete screenEl.dataset.card;
    post({ type: 'deselect', animate: animated });
    if (animated) animate(cardSlide, { opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(104%)' }, 260, easeIn);
    else settle(cardSlide, { opacity: 0, transform: 'none' });
    hints();
  }

  function step(delta) {
    if (!state.card) return;
    const next = state.card + delta;
    if (next < 1 || next > cardsCfg.keys.length) return;
    ripple(delta > 0 ? POINTS.next : POINTS.prev);
    openCard(next);
  }

  const paint = (index, source) => contexts[index].drawImage(source, 0, 0, CANVAS_W, CANVAS_H);
  const backIndex = () => (vis.face === 0 ? 1 : 0);

  function raise(index) {
    canvases[index].style.zIndex = 2;
    canvases[1 - index].style.zIndex = 1;
  }

  function swapTo(index) {
    if (vis.face >= 0 && vis.face !== index) settle(canvases[vis.face], { opacity: 0, transform: 'none' });
    vis.face = index;
  }

  let ambientJob = Promise.resolve();
  let ambientToken = 0;
  let ambientFor = null;

  async function freeze() {
    ambientToken += 1;
    const shown = vis.clipOn ? Number(getComputedStyle(clip).opacity) : 0;
    if (vis.clipOn && shown < 0.98) settle(clip, { opacity: String(shown) });
    await ambientJob;
    if (!vis.clipOn) return;
    at('freeze');
    if (shown < 0.98) {
      clip.pause();
      vis.ambient = null;
      await animate(clip, { opacity: shown }, { opacity: 0 }, 90, easeInOut);
      vis.clipOn = false;
      return;
    }
    const index = backIndex();
    paint(index, clip);
    if (vis.ambient) {
      const kept = frozen.get(vis.ambient.screen) || { canvas: Object.assign(document.createElement('canvas'), { width: CANVAS_W, height: CANVAS_H }) };
      kept.canvas.getContext('2d').drawImage(clip, 0, 0, CANVAS_W, CANVAS_H);
      kept.time = clip.currentTime;
      frozen.set(vis.ambient.screen, kept);
      vis.ambient = null;
    }
    raise(index);
    settle(canvases[index], { opacity: 1, transform: 'none' });
    swapTo(index);
    clip.pause();
    trace('freeze');
    await fade(clip, false, 90);
    vis.clipOn = false;
  }

  async function toStill(source, duration = 0) {
    at('toStill');
    await freeze();
    if (!source) {
      if (vis.face >= 0) await fade(canvases[vis.face], false, duration);
      canvases.forEach((canvas) => settle(canvas, { opacity: 0, transform: 'none' }));
      vis.face = -1;
      return;
    }
    const index = backIndex();
    paint(index, source);
    raise(index);
    settle(canvases[index], { transform: 'none' });
    await fade(canvases[index], true, duration);
    swapTo(index);
  }

  async function slideIn(source) {
    at('slideIn');
    await freeze();
    const under = vis.face < 0 ? live : canvases[vis.face];
    const index = backIndex();
    const over = canvases[index];
    paint(index, source);
    raise(index);
    settle(over, { opacity: 1, transform: 'translateX(100%)' });
    await frames(2);
    trace('slide');
    await Promise.all([
      animate(over, { transform: 'translateX(100%)' }, { transform: 'none' }, 460, SLIDE),
      animate(under, { transform: 'none' }, { transform: 'translateX(-28%)' }, 460, SLIDE),
    ]);
    settle(under, under === live ? { transform: 'none' } : { opacity: 0, transform: 'none' });
    vis.face = index;
  }

  async function slideOut(source) {
    at('slideOut');
    await freeze();
    const over = canvases[vis.face];
    let under = live;
    let index = -1;
    if (source) {
      index = 1 - vis.face;
      under = canvases[index];
      paint(index, source);
      under.style.zIndex = 1;
      over.style.zIndex = 2;
      settle(under, { opacity: 1, transform: 'translateX(-28%)' });
    } else {
      settle(live, { transform: 'translateX(-28%)' });
    }
    await frames(2);
    trace('slide');
    await Promise.all([
      animate(over, { transform: 'none' }, { transform: 'translateX(100%)' }, 420, SLIDE),
      animate(under, { transform: 'translateX(-28%)' }, { transform: 'none' }, 420, SLIDE),
    ]);
    settle(over, { opacity: 0, transform: 'none' });
    vis.face = index;
  }

  async function dismiss(source) {
    await freeze();
    const over = canvases[vis.face];
    const index = 1 - vis.face;
    paint(index, source);
    canvases[index].style.zIndex = 1;
    over.style.zIndex = 2;
    settle(canvases[index], { opacity: 1, transform: 'none' });
    await animate(over, { opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.94)' }, 260, easeIn);
    settle(over, { opacity: 0, transform: 'none' });
    vis.face = index;
  }

  async function precue(file) {
    if (spare.dataset.file === file || clip.dataset.file === file) return;
    const url = await preload(file);
    if (spare.dataset.file === file || clip.dataset.file === file) return;
    spare.dataset.file = file;
    spare.src = url;
    spare.load();
  }

  function standby(screen) {
    if (stillOnly) return;
    const open = (data.hotspots[screen] || []).find((spot) => spot.push && data.paths[`${screen}>${spot.push}`]);
    const index = data.stops.findIndex((stop) => stop.screen === state.anchor);
    const next = data.stops[index + 1];
    const parent = state.stack[state.stack.length - 1];
    const path = (parent && data.paths[`${screen}>${parent}`]) || (open ? data.paths[`${screen}>${open.push}`] : next && data.paths[`${screen}>${next.screen}`]);
    if (path && clipReady(path[0].clip)) precue(path[0].clip);
  }

  async function cue(file, time = 0) {
    at(`cue ${file}`);
    if (clip.dataset.file !== file && spare.dataset.file === file && spare.readyState >= 2) {
      clip.pause();
      [clip, spare] = [spare, clip];
    }
    const url = await preload(file);
    if (!url) throw new Error(`clip ${file} is not available`);
    at(`cue-load ${file}`);
    if (clip.dataset.file !== file) {
      clip.dataset.file = file;
      const loaded = once(clip, 'loadeddata', 2500);
      clip.src = url;
      clip.load();
      if (!(await loaded)) throw new Error(`clip ${file} did not load`);
    }
    clip.pause();
    if (Math.abs(clip.currentTime - time) > 0.001) {
      const seeked = once(clip, 'seeked', 1200);
      clip.currentTime = time;
      await seeked;
    }
  }

  async function startClip() {
    at('startClip');
    let refused = false;
    const shown = new Promise((resolve) => {
      const timer = setTimeout(resolve, 320);
      if (clip.requestVideoFrameCallback) clip.requestVideoFrameCallback(() => { clearTimeout(timer); resolve(); });
    });
    await Promise.race([clip.play().catch(() => { refused = true; }), wait(700)]);
    await shown;
    if (refused || clip.paused) {
      stillOnly = true;
      return false;
    }
    return true;
  }

  function startAmbient(screen) {
    const ambient = data.screens[screen].ambient;
    if (!ambient || stillOnly) return;
    if (!clipReady(ambient.clip)) {
      preload(ambient.clip, 2);
      return;
    }
    if (ambientFor === screen) return;
    const kept = frozen.get(screen);
    frozen.delete(screen);
    const token = (ambientToken += 1);
    ambientFor = screen;
    ambientJob = (async () => {
      try {
        await cue(ambient.clip, kept ? kept.time : ambient.from);
        if (token !== ambientToken) return;
        if (!(await startClip())) throw new Error('playback refused');
        if (token !== ambientToken) { clip.pause(); return; }
        trace('ambient');
        vis.clipOn = true;
        vis.ambient = { screen, ...ambient };
        await fade(clip, true, kept ? 120 : 240);
      } catch (error) {
        if (token === ambientToken) settle(clip, { opacity: 0 });
      } finally {
        if (ambientFor === screen) ambientFor = null;
      }
    })();
  }

  const onEnded = (event) => {
    const ambient = vis.ambient;
    if (event.target !== clip || !ambient || !vis.clipOn || state.running || clip.dataset.file !== ambient.clip) return;
    const token = (ambientToken += 1);
    ambientJob = (async () => {
      const index = backIndex();
      paint(index, clip);
      raise(index);
      settle(canvases[index], { opacity: 1, transform: 'none' });
      swapTo(index);
      settle(clip, { opacity: 0 });
      vis.clipOn = false;
      vis.ambient = null;
      try {
        await cue(ambient.clip, ambient.from);
        if (token !== ambientToken) return;
        if (!(await startClip())) throw new Error('playback refused');
        if (token !== ambientToken) { clip.pause(); return; }
        vis.clipOn = true;
        vis.ambient = ambient;
        await fade(clip, true, 700);
      } catch (error) {
        if (token === ambientToken) settle(clip, { opacity: 0 });
      }
    })();
  };
  clip.addEventListener('ended', onEnded);
  spare.addEventListener('ended', onEnded);

  let liveDirty = false;
  let liveTimer = 0;
  function cleanLive() {
    clearTimeout(liveTimer);
    if (!liveDirty) return;
    liveDirty = false;
    post({ type: 'home' });
    setMode('3d', false);
  }
  function resetLive() {
    closeCard(false);
    liveDirty = true;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => { if (!isLive(state.screen) && !state.running) cleanLive(); else if (liveDirty) resetLive(); }, 1600);
  }

  async function playStep(move) {
    const target = data.screens[move.to];
    const toLive = isLive(move.to);
    const ambient = target.ambient && target.ambient.clip === move.clip ? target.ambient : null;
    const fromLive = isLive(state.screen);
    await freeze();
    await cue(move.clip, 0);
    at(`step-image ${move.clip}`);
    const source = toLive ? null : await image(ambient ? target.still : move.end);
    if (toLive) cleanLive();
    at(`step-tap ${move.clip}`);
    if (move.tap && !state.byUser) await tap(move.tap);
    if (fromLive && !toLive) closeCard(false);
    const ended = once(clip, 'ended', (clip.duration || 1) * 1000 + 900);
    if (!(await startClip())) throw new Error('playback refused');
    settle(clip, { opacity: 1 });
    vis.clipOn = true;
    trace('clip-show');
    setView(move.to);
    if (source) {
      const index = backIndex();
      paint(index, source);
      raise(index);
      settle(canvases[index], { opacity: 1, transform: 'none' });
      swapTo(index);
    } else {
      canvases.forEach((canvas) => settle(canvas, { opacity: 0, transform: 'none' }));
      vis.face = -1;
    }
    at(`step-play ${move.clip}`);
    if (ambient) {
      await wait(ambient.from * 1000);
      vis.ambient = { screen: move.to, ...ambient };
    } else {
      await ended;
      trace('clip-hide');
      await fade(clip, false, toLive ? 260 : 140);
      vis.clipOn = false;
      clip.pause();
    }
    if (fromLive && !toLive) resetLive();
    state.screen = move.to;
  }

  async function travel(target, fallback) {
    const from = state.screen;
    const path = !stillOnly && data.paths[`${from}>${target}`];
    const stale = path && path[0].until && vis.ambient && clip.currentTime > path[0].until;
    const usable = (move) => {
      if (!worth(move)) return false;
      const to = data.screens[move.to];
      const end = isLive(move.to) ? null : to.ambient && to.ambient.clip === move.clip ? to.still : move.end;
      if (end && !sharp(end)) image(end, 1);
      if (!clipReady(move.clip)) preload(move.clip, 2);
      return clipReady(move.clip) && (end ? !!sharp(end) : state.mapReady);
    };
    if (path && !stale && path.map(usable).every(Boolean)) {
      try {
        for (const move of path) await playStep(move);
        return;
      } catch (error) {
        clip.pause();
        settle(clip, { opacity: 0 });
        vis.clipOn = false;
      }
    }
    await fallback(from, !!stale);
    state.screen = target;
    startAmbient(target);
  }

  async function toAnchor(target) {
    state.stack = [];
    frozen.clear();
    await travel(target, async (from) => {
      if (isLive(from) && !isLive(target)) closeCard(false);
      if (isLive(target)) cleanLive();
      const { source, soft } = isLive(target) && state.mapReady ? { source: null, soft: false } : await pick(target);
      setView(target);
      await toStill(source, 320);
      vis.soft = soft ? target : null;
      if (isLive(from) && !isLive(target)) resetLive();
    });
    state.anchor = target;
    plan(target);
  }

  async function enter() {
    at('enter');
    const first = state.wanted;
    const { source, soft } = await pick(first);
    await toStill(source);
    vis.soft = soft ? first : null;
    setView('none');
    if (reduced || compact.matches) await animate(phone, { opacity: 0 }, { opacity: 1 }, 500);
    else await animate(phone, { opacity: 0, transform: 'translateY(70px) rotateX(16deg) rotateY(-18deg) rotateZ(2deg) scale(0.92)' }, { opacity: 1, transform: 'none' }, 1400);
    state.entered = true;
    setView(first);
    state.screen = first;
    if (isLive(first)) {
      if (state.mapReady) {
        await wait(120);
        await toStill(null, 420);
        vis.soft = null;
      }
    } else {
      startAmbient(first);
    }
    state.anchor = first;
    plan(first);
  }

  function refine() {
    if (!state.entered || state.running) return;
    const screen = state.screen;
    const info = data.screens[screen];
    if (!info) return;
    const full = vis.soft === screen && sharp(info.still);
    if (full) {
      vis.soft = null;
      manual(async () => {
        await ready(full);
        if (vis.clipOn && vis.face >= 0) paint(vis.face, full);
        else await toStill(full, 220);
      });
      return;
    }
    if (isLive(screen) && state.mapReady && vis.face >= 0 && !vis.clipOn && !vis.revealing) {
      vis.revealing = true;
      manual(async () => {
        try {
          await wait(120);
          await toStill(null, 420);
          vis.soft = null;
        } finally {
          vis.revealing = false;
        }
      });
      return;
    }
    if (info.ambient && !vis.clipOn && !vis.ambient) startAmbient(screen);
    standby(screen);
  }

  async function pump() {
    if (state.running || state.wanted === 'none') return;
    if (state.entered && state.wanted === state.anchor) return;
    at('pump');
    state.running = true;
    hints();
    try {
      if (!state.entered) await enter();
      while (state.wanted !== state.anchor) await toAnchor(state.wanted);
    } catch (error) {
      console.error(error);
    } finally {
      state.running = false;
      state.byUser = false;
      standby(state.screen);
      hints();
      flush();
      arrived();
    }
  }

  async function manual(run) {
    if (state.running || !state.entered) return;
    at('manual');
    state.running = true;
    hints();
    try {
      await run();
    } catch (error) {
      console.error(error);
    } finally {
      state.running = false;
      state.byUser = false;
      plan(state.screen);
      standby(state.screen);
      hints();
      pump();
      flush();
      arrived();
    }
  }

  const pushTo = (screen) => manual(async () => {
    if (!data.screens[screen]) return;
    state.stack.push(state.screen);
    await travel(screen, async () => {
      const { source, soft } = await pick(screen);
      setView(screen);
      await slideIn(source);
      vis.soft = soft ? screen : null;
    });
  });

  const goBack = () => manual(async () => {
    const target = state.stack.pop() || state.anchor;
    await travel(target, async (from, stale) => {
      const { source, soft } = isLive(target) && state.mapReady ? { source: null, soft: false } : await pick(target);
      setView(target);
      if (stale) await dismiss(source);
      else await slideOut(source);
      vis.soft = soft ? target : null;
    });
  });

  const switchTo = (screen) => manual(async () => {
    const { source, soft } = await pick(screen);
    setView(screen);
    await toStill(source, 140);
    vis.soft = soft ? screen : null;
    state.screen = screen;
  });

  function mark(stopId) {
    stopEls.forEach((s) => s.classList.toggle('active', s.dataset.stop === stopId));
    captionEls.forEach((c) => c.classList.toggle('active', c.dataset.caption === stopId));
    dotsEl.querySelectorAll('button').forEach((d) => d.classList.toggle('active', d.dataset.dot === stopId));
  }

  function go(stopId) {
    if (state.stop === stopId) return;
    const stop = data.stops.find((s) => s.id === stopId);
    state.stop = stopId;
    mark(stopId);
    state.wanted = stop.screen;
    loadMapWhenCalm();
    plan(stop.screen);
    pump();
  }

  const lock = { stop: null, timer: 0 };

  function unlock() {
    clearTimeout(lock.timer);
    lock.stop = null;
  }

  function reveal(stopId) {
    smoothStop();
    unlock();
    lock.stop = stopId;
    lock.timer = setTimeout(unlock, 2600);
    clearTimeout(settleTimer);
    go(stopId);
    scrollTo({ top: restOf(stopId), behavior: reduced ? 'auto' : 'smooth' });
  }

  function restOf(stopId) {
    const el = $(stopId);
    const top = el.getBoundingClientRect().top + scrollY;
    if (compact.matches) return top + stopEls[0].offsetHeight * 0.35 - navEl.offsetHeight - stage.offsetHeight;
    return top + el.offsetHeight * 0.5 - stage.offsetHeight;
  }

  let rests = [];
  function measureRests() {
    rests = stopEls.map((el) => restOf(el.dataset.stop));
  }

  function flow() {
    if (compact.matches || rests.length < 2) return;
    const reach = captionsEl.clientHeight / 2;
    const step = rests[1] - rests[0];
    captionEls.forEach((el, index) => {
      let turn = (scrollY - rests[index]) / step;
      if (index === 0 && turn < 0) turn = 0;
      if (index === captionEls.length - 1 && turn > 0) turn = 0;
      const far = Math.abs(turn);
      if (far > 0.66) {
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        return;
      }
      const travel = far <= 0.5 ? 0.58 * Math.pow(far * 2, 1.5) : 0.58 + (far - 0.5) * 2;
      const fade = Math.min(1, Math.max(0, (far - (turn < 0 ? 0.42 : 0.3)) / 0.2));
      el.style.visibility = 'visible';
      el.style.opacity = (1 - fade * fade * (3 - 2 * fade)).toFixed(3);
      el.style.transform = `translateY(calc(-50% + ${(-Math.sign(turn) * travel * reach).toFixed(1)}px))`;
    });
  }

  function page(direction) {
    const behavior = reduced ? 'auto' : 'smooth';
    const limit = document.documentElement.scrollHeight - innerHeight;
    const last = rests.length - 1;
    if (!lock.stop && scrollY < rests[0] - 24) {
      if (direction > 0) reveal(stopEls[0].dataset.stop);
      else scrollTo({ top: 0, behavior });
      return;
    }
    const pinned = Math.abs(stage.getBoundingClientRect().top - navEl.offsetHeight) < 3;
    if (!lock.stop && scrollY > rests[last] + 24 && !pinned) {
      if (direction < 0) reveal(stopEls[last].dataset.stop);
      else scrollTo({ top: limit, behavior });
      return;
    }
    let index = lock.stop ? stopEls.findIndex((el) => el.dataset.stop === lock.stop) : 0;
    if (!lock.stop) rests.forEach((rest, i) => { if (Math.abs(rest - scrollY) < Math.abs(rests[index] - scrollY)) index = i; });
    const next = index + direction;
    if (next < 0) { unlock(); scrollTo({ top: 0, behavior }); }
    else if (next > last) { unlock(); scrollTo({ top: limit, behavior }); }
    else reveal(stopEls[next].dataset.stop);
  }

  function jump(screen) {
    const stop = stopOf(screen);
    if (stop) reveal(stop.id);
  }

  function locate(lead = 0) {
    const box = stage.getBoundingClientRect();
    const gap = box.top - (compact.matches ? navEl.offsetHeight : 0);
    if (gap - lead > innerHeight * 0.4) return null;
    const line = box.bottom + 1 + (lead > 0 ? Math.max(0, lead - Math.max(0, gap)) : lead);
    const first = stopEls[0].getBoundingClientRect();
    if (first.top > line) return null;
    for (const el of stopEls) {
      const box = el.getBoundingClientRect();
      if (box.top > line || box.bottom <= line) continue;
      const id = el.dataset.stop;
      const depth = Math.min(line - box.top, box.bottom - line);
      if (state.stop && id !== state.stop && depth < Math.min(56, box.height * 0.14)) return state.stop;
      return id;
    }
    return stopEls[stopEls.length - 1].dataset.stop;
  }

  let ticking = false;
  let settleTimer = 0;
  let candidate = null;
  const pace = { y: scrollY, stamp: performance.now(), speed: 0, timer: 0 };
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const now = performance.now();
      const elapsed = now - pace.stamp;
      if (elapsed > 120) pace.speed = 0;
      else if (elapsed > 0) pace.speed = pace.speed * 0.5 + (Math.abs(scrollY - pace.y) / elapsed) * 0.5;
      pace.y = scrollY;
      pace.stamp = now;
      if (lock.stop) return;
      clearTimeout(pace.timer);
      if (pace.speed > stopEls[0].offsetHeight / 500) {
        candidate = null;
        clearTimeout(settleTimer);
        pace.timer = setTimeout(() => {
          pace.speed = 0;
          if (lock.stop) return;
          const id = locate() || (state.stop ? stopEls[0].dataset.stop : null);
          candidate = id;
          if (id) go(id);
        }, 140);
        return;
      }
      const id = locate(smooth.raf ? smooth.target - scrollY : 0) || (state.stop ? stopEls[0].dataset.stop : null);
      if (!id || id === candidate) return;
      candidate = id;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => { if (!lock.stop && candidate) go(candidate); }, 130);
    });
  }
  const assist = { on: scrollMode === 'glide' && fine && !reduced, gliding: false, raf: 0, timer: 0, rest: scrollY, last: scrollY, stamp: 0 };
  const smooth = { on: scrollMode === 'smooth' && !reduced && !compact.matches, target: scrollY, current: scrollY, set: scrollY, raf: 0, stamp: 0 };

  function smoothStop() {
    cancelAnimationFrame(smooth.raf);
    smooth.raf = 0;
  }

  function smoothFrame(now) {
    if (Math.abs(scrollY - smooth.set) > 2) { smooth.raf = 0; return; }
    const elapsed = Math.min(50, now - smooth.stamp || 16.7);
    smooth.stamp = now;
    const remaining = smooth.target - smooth.current;
    if (Math.abs(remaining) < 0.4) {
      smooth.current = smooth.target;
      smooth.raf = 0;
    } else {
      smooth.current += remaining * (1 - Math.pow(0.9, elapsed / 16.7));
      smooth.raf = requestAnimationFrame(smoothFrame);
    }
    scrollTo({ top: smooth.current, behavior: 'instant' });
    smooth.set = scrollY;
    flow();
  }

  function smoothWheel(deltaY, deltaMode) {
    const unit = deltaMode === 1 ? 32 : deltaMode === 2 ? innerHeight : 1;
    const limit = document.documentElement.scrollHeight - innerHeight;
    if (!smooth.raf) {
      smooth.current = scrollY;
      smooth.set = scrollY;
      smooth.target = scrollY;
      smooth.stamp = performance.now();
    }
    smooth.target = Math.max(0, Math.min(limit, smooth.target + deltaY * unit));
    if (lock.stop) unlock();
    if (!smooth.raf) smooth.raf = requestAnimationFrame(smoothFrame);
  }

  addEventListener('wheel', (event) => {
    if (!sheetEl.hidden) { event.preventDefault(); return; }
    if (!smooth.on || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    smoothWheel(event.deltaY, event.deltaMode);
  }, { passive: false });
  addEventListener('click', (event) => { if (event.target.closest && event.target.closest('a[href^="#"]')) smoothStop(); }, true);

  function stopGlide() {
    if (!assist.gliding) return;
    cancelAnimationFrame(assist.raf);
    assist.gliding = false;
    assist.rest = scrollY;
    unlock();
  }

  function glide(to, stopId) {
    const from = scrollY;
    const distance = to - from;
    if (Math.abs(distance) < 2) { assist.rest = scrollY; return; }
    const duration = Math.min(700, Math.max(340, Math.abs(distance) * 1.1));
    const start = performance.now();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    unlock();
    lock.stop = stopId;
    lock.timer = setTimeout(unlock, duration + 600);
    clearTimeout(settleTimer);
    go(stopId);
    assist.gliding = true;
    const frame = (now) => {
      const t = Math.min(1, (now - start) / duration);
      scrollTo({ top: from + distance * ease(t), behavior: 'instant' });
      if (t < 1) { assist.raf = requestAnimationFrame(frame); return; }
      assist.gliding = false;
      assist.rest = scrollY;
      assist.last = scrollY;
      unlock();
    };
    assist.raf = requestAnimationFrame(frame);
  }

  function settleScroll() {
    if (!assist.on || compact.matches || assist.gliding || lock.stop) return;
    const anchorsY = stopEls.map((el) => restOf(el.dataset.stop));
    const y = scrollY;
    const direction = Math.abs(y - assist.rest) > 4 ? Math.sign(y - assist.rest) : 0;
    const first = anchorsY[0];
    const last = anchorsY[anchorsY.length - 1];
    const stride = anchorsY.length > 1 ? anchorsY[1] - anchorsY[0] : innerHeight * 0.6;
    let index = -1;
    if (y < first) {
      if (direction >= 0 && first - y < stride * 0.8) index = 0;
    } else if (y > last) {
      if (direction <= 0 && y - last < stride * 0.8) index = anchorsY.length - 1;
    } else {
      let lower = 0;
      while (lower < anchorsY.length - 2 && y >= anchorsY[lower + 1]) lower += 1;
      const span = anchorsY[lower + 1] - anchorsY[lower];
      const progress = (y - anchorsY[lower]) / span;
      const threshold = Math.min(0.14, 80 / span);
      if (direction > 0) index = progress > threshold ? lower + 1 : lower;
      else if (direction < 0) index = progress < 1 - threshold ? lower : lower + 1;
      else index = progress < 0.5 ? lower : lower + 1;
    }
    assist.rest = y;
    if (index >= 0) glide(anchorsY[index], stopEls[index].dataset.stop);
  }

  addEventListener('scroll', () => {
    if (assist.gliding) return;
    const now = performance.now();
    if (now - assist.stamp > 180) assist.rest = assist.last;
    assist.stamp = now;
    assist.last = scrollY;
    clearTimeout(assist.timer);
    assist.timer = setTimeout(settleScroll, 120);
  }, { passive: true });
  addEventListener('scrollend', () => { if (lock.stop && !assist.gliding) { unlock(); candidate = null; onScroll(); } });
  ['wheel', 'touchstart', 'pointerdown'].forEach((type) => addEventListener(type, (event) => {
    if (type === 'pointerdown' && event.target !== document.documentElement) return;
    if (type !== 'wheel') smoothStop();
    stopGlide();
    if (lock.stop) unlock();
  }, { passive: true }));
  addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) return;
    smoothStop();
    stopGlide();
    if (lock.stop) unlock();
  });

  let sheetOpen = false;
  let sheetReturn = null;
  function openSheet(key) {
    sheetTitle.textContent = data.sheets[key] || 'Tohle najdeš v appce';
    if (!sheetOpen) sheetReturn = document.activeElement;
    sheetOpen = true;
    sheetEl.hidden = false;
    requestAnimationFrame(() => { if (sheetOpen) sheetEl.classList.add('open'); });
    $('sheetClose').focus({ preventScroll: true });
  }

  function closeSheet() {
    if (!sheetOpen) return;
    sheetOpen = false;
    sheetEl.classList.remove('open');
    setTimeout(() => { if (!sheetOpen) sheetEl.hidden = true; }, reduced ? 0 : 320);
    if (sheetReturn && sheetReturn.focus && document.contains(sheetReturn)) sheetReturn.focus({ preventScroll: true });
    sheetReturn = null;
  }

  sheetEl.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const items = [...sheetEl.querySelectorAll('button, a[href]')].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  sheetEl.addEventListener('click', (event) => { if (event.target === sheetEl || event.target.closest('#sheetClose')) closeSheet(); });
  addEventListener('keydown', (event) => { if (event.key === 'Escape') closeSheet(); });

  let queued = null;

  function runSpot(d) {
    if (d.spot) {
      const [x, y, w, h] = d.rect.split(',').map(Number);
      ripple([x + w / 2, y + h / 2]);
      state.touched[state.screen] = true;
    }
    if (d.to || d.push || d.back) state.byUser = true;
    if (d.to) {
      if (anchors.has(d.to) && d.to !== state.anchor) jump(d.to);
      else if (d.to !== state.screen) switchTo(d.to);
    } else if (d.push) pushTo(d.push);
    else if (d.back) goBack();
    else if (d.sheet) openSheet(d.sheet);
    else if (d.act === 'home') { post({ type: 'home', animate: true }); setMode('3d', false); }
    else if (d.act === 'mode') toggleMode();
    else if (d.act === 'close') { ripple(POINTS.close); closeCard(); }
    else if (d.act === 'prev') step(-1);
    else if (d.act === 'next') step(1);
    hints();
  }

  function flush() {
    const waiting = queued;
    queued = null;
    if (waiting && !state.running && waiting.view === state.screen) runSpot(waiting.d);
  }

  hot.addEventListener('pointerdown', (event) => {
    const button = event.target.closest('button');
    const wanted = button && (button.dataset.push || button.dataset.to);
    if (wanted && data.screens[wanted] && data.screens[wanted].still) image(data.screens[wanted].still, 0);
  }, { passive: true });

  hot.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const d = { ...button.dataset };
    if (state.running) {
      queued = { view: screenEl.dataset.view, d };
      return;
    }
    runSpot(d);
  });

  const drag = { active: false, x: 0, dx: 0, base: 0 };
  cardWrap.addEventListener('pointerdown', (event) => {
    if (!state.card || event.button > 0 || state.running) return;
    drag.active = true;
    drag.x = event.clientX;
    drag.dx = 0;
    drag.base = trackX(state.card);
    cardWrap.setPointerCapture(event.pointerId);
    cardWrap.classList.add('dragging');
  });
  cardWrap.addEventListener('pointermove', (event) => {
    if (!drag.active) return;
    let dx = event.clientX - drag.x;
    const atEdge = (dx > 0 && state.card === 1) || (dx < 0 && state.card === cardsCfg.keys.length);
    if (atEdge) dx *= 0.3;
    drag.dx = dx;
    settle(track, { transform: `translateX(${drag.base + dx}px)` });
  });
  const release = (event) => {
    if (!drag.active) return;
    drag.active = false;
    cardWrap.classList.remove('dragging');
    const next = state.card + (drag.dx < 0 ? 1 : -1);
    const from = drag.base + drag.dx;
    if (Math.abs(drag.dx) > px(56) && next >= 1 && next <= cardsCfg.keys.length) {
      openCard(next, from);
    } else if (Math.abs(drag.dx) > 6) {
      animate(track, { transform: `translateX(${from}px)` }, { transform: `translateX(${drag.base}px)` }, 280);
    } else if (event.type === 'pointerup') {
      settle(track, { transform: `translateX(${drag.base}px)` });
      state.touched.card = true;
      state.byUser = true;
      pushTo(`event-${data.mapEvents[state.card - 1]}`);
    }
  };
  cardWrap.addEventListener('pointerup', release);
  cardWrap.addEventListener('pointercancel', release);
  const wheel = { sum: 0, until: 0 };
  cardWrap.addEventListener('wheel', (event) => {
    if (!state.card || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    const now = performance.now();
    if (now < wheel.until) return;
    wheel.sum += event.deltaX;
    if (Math.abs(wheel.sum) < 40) return;
    const direction = wheel.sum > 0 ? 1 : -1;
    wheel.sum = 0;
    wheel.until = now + 520;
    step(direction);
  }, { passive: false });

  dotsEl.addEventListener('click', (event) => { if (event.target.dataset.dot) reveal(event.target.dataset.dot); });
  $('heroArrow').addEventListener('click', () => reveal(data.stops[0].id));

  addEventListener('message', (event) => {
    const message = event.data || {};
    if (message.type === 'map-idle') {
      const first = !state.mapReady;
      state.mapReady = true;
      post({ type: 'config', smoothWheel: smooth.on });
      hints();
      if (first) {
        if (!chrome['2d'].getAttribute('src')) chrome['2d'].src = `${data.assets}chrome-2d.webp${VERSION}`;
        drain();
        arrived();
      }
      return;
    }
    if (message.type === 'wheel') { if (smooth.on && sheetEl.hidden) smoothWheel(message.deltaY, message.deltaMode); return; }
    if (message.type === 'swipe') {
      if (compact.matches && sheetEl.hidden && Math.abs(message.dy) >= 26 && Math.abs(message.dy) > Math.abs(message.dx) * 1.2) page(message.dy < 0 ? 1 : -1);
      return;
    }
    if (state.screen !== 'now' || state.running) return;
    if (message.type === 'pin') openCard(Number(message.card));
    else if (message.type === 'empty') closeCard();
  });

  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!reduced && fine) {
    addEventListener('pointermove', (event) => {
      if (compact.matches || screenEl.contains(event.target)) { tilt.tx = 0; tilt.ty = 0; return; }
      const box = phone.getBoundingClientRect();
      const dx = (event.clientX - (box.left + box.width / 2)) / innerWidth;
      const dy = (event.clientY - (box.top + box.height / 2)) / innerHeight;
      tilt.tx = Math.max(-1, Math.min(1, dx * 2.2)) * 6;
      tilt.ty = Math.max(-1, Math.min(1, dy * 2.2)) * -3.5;
    });
    const frame = () => {
      const nx = tilt.x + (tilt.tx - tilt.x) * 0.07;
      const ny = tilt.y + (tilt.ty - tilt.y) * 0.07;
      if (Math.abs(nx - tilt.x) > 0.002 || Math.abs(ny - tilt.y) > 0.002) {
        tilt.x = nx;
        tilt.y = ny;
        rig.style.transform = `rotateY(${nx.toFixed(3)}deg) rotateX(${ny.toFixed(3)}deg)`;
        reflection.style.transform = `translateX(${(nx * 5).toFixed(2)}px)`;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  new IntersectionObserver(([entry]) => nav.classList.toggle('solid', !entry.isIntersecting), { rootMargin: '-35% 0px 0px 0px' }).observe(document.querySelector('.hero-logo'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (window.__step) window.__step[0] = Date.now();
    if (vis.ambient && vis.clipOn && clip.paused && !clip.ended) clip.play().catch(() => {});
  });

  setInterval(() => {
    const step = window.__step;
    if (state.running && step && !document.hidden && Date.now() - step[0] > 10000) {
      console.warn('recovering from a stalled step', step[1]);
      location.reload();
    }
  }, 2000);

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { place(); measureRests(); flow(); onScroll(); });
  addEventListener('load', () => { measureRests(); flow(); });
  addEventListener('scroll', flow, { passive: true });
  if (compact.matches) {
    const swipe = { id: null, x: 0, y: 0 };
    document.documentElement.dataset.paged = '';
    [stage, $('top')].forEach((area) => {
      area.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse') return;
        swipe.id = event.pointerId;
        swipe.x = event.clientX;
        swipe.y = event.clientY;
      });
      area.addEventListener('pointerup', (event) => {
        if (event.pointerId !== swipe.id) return;
        swipe.id = null;
        const dx = event.clientX - swipe.x;
        const dy = event.clientY - swipe.y;
        if (Math.abs(dy) < 36 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
        page(dy < 0 ? 1 : -1);
      });
      area.addEventListener('pointercancel', () => { swipe.id = null; });
    });
    const roll = { sum: 0, at: 0, idle: 0 };
    addEventListener('wheel', (event) => {
      if (!sheetEl.hidden || event.ctrlKey) return;
      const box = stage.getBoundingClientRect();
      if (box.top > innerHeight * 0.5 || box.bottom < innerHeight * 0.5) return;
      event.preventDefault();
      const now = performance.now();
      if (now - roll.at < 900) return;
      clearTimeout(roll.idle);
      roll.idle = setTimeout(() => { roll.sum = 0; }, 180);
      roll.sum += event.deltaY * (event.deltaMode === 1 ? 32 : 1);
      if (Math.abs(roll.sum) < 60) return;
      roll.at = now;
      const direction = Math.sign(roll.sum);
      roll.sum = 0;
      page(direction);
    }, { passive: false });
  }
  measureRests();
  flow();
  compact.addEventListener('change', () => location.reload());

  if ($('heat')) {
    window.heatField({
      canvas: $('heat'),
      hero: $('top'),
      logo: document.querySelector('.hero-logo'),
      motto: document.querySelector('.hero-sub'),
      footer: document.querySelector('.footer'),
      quiet: () => {
        const element = compact.matches ? captionsEl : captionsEl.querySelector('.caption.active');
        return element ? [[element, compact.matches ? 0.18 : 0.26, 34]] : [];
      },
    });
  }

  const footerLogo = $('footerLogo');
  if (footerLogo) {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const context = footerLogo.getContext('2d');
    footerLogo.width = 50 * ratio;
    footerLogo.height = 64 * ratio;
    const pitch = Math.round(3 * ratio);
    const square = Math.round(1.5 * ratio);
    const columns = Math.ceil(footerLogo.width / pitch);
    const rows = Math.ceil(footerLogo.height / pitch);
    const level = () => 0.22 + Math.random() * 0.58;
    const cells = Float32Array.from({ length: columns * rows }, level);
    const draw = () => {
      context.clearRect(0, 0, footerLogo.width, footerLogo.height);
      cells.forEach((alpha, i) => {
        context.fillStyle = `rgba(255, 122, 24, ${alpha.toFixed(2)})`;
        context.fillRect((i % columns) * pitch, Math.floor(i / columns) * pitch, square, square);
      });
    };
    let shown = false;
    let stamp = 0;
    const tick = (now) => {
      if (!shown) return;
      if (now - stamp > 90) {
        const chance = 0.18 * Math.min(0.5, (now - stamp) / 1000) * 6;
        stamp = now;
        for (let i = 0; i < cells.length; i++) if (Math.random() < chance) cells[i] = level();
        draw();
      }
      requestAnimationFrame(tick);
    };
    draw();
    if (!reduced) new IntersectionObserver(([entry]) => { shown = entry.isIntersecting; if (shown) requestAnimationFrame(tick); }).observe(footerLogo);
  }

  const calm = { touching: false, moved: 0, timer: 0 };
  addEventListener('touchstart', () => { calm.touching = true; }, { passive: true });
  ['touchend', 'touchcancel'].forEach((type) => addEventListener(type, () => { calm.touching = false; calm.moved = performance.now(); }, { passive: true }));
  addEventListener('scroll', () => { calm.moved = performance.now(); }, { passive: true });

  function loadMapWhenCalm() {
    if (mapLoad.asked) return;
    clearTimeout(calm.timer);
    if (!calm.touching && !state.running && performance.now() - calm.moved > 450) loadMap();
    else calm.timer = setTimeout(loadMapWhenCalm, 150);
  }

  function loadMap() {
    if (mapLoad.asked) return;
    mapLoad.asked = true;
    mapLoad.since = performance.now();
    const given = window.MAPBOX_TOKEN || document.documentElement.dataset.mapboxToken || '';
    const token = given.startsWith('pk.') ? given : '';
    if (!token) {
      mapLoad.none = true;
      drain();
      return;
    }
    const dense = devicePixelRatio || 1;
    const ratio = Math.min(dense, fine ? 3 : 2, Math.max(1, Math.ceil(dense * (screenEl.clientWidth / APP_W) * 4) / 4));
    chrome['3d'].src = `${data.assets}chrome-3d.webp${VERSION}`;
    mapFrame.src = `${ROOT}mapa.html${VERSION ? `${VERSION}&` : '?'}r=${ratio}#${encodeURIComponent(token)}`;
    setTimeout(drain, 7100);
  }

  place();
  onScroll();
  plan('now');
  Promise.race([Promise.all([image(data.screens.now.still, 0), image(data.screens[data.stops[1].screen].still, 1)]).catch(() => {}), wait(1800)]).then(loadMapWhenCalm);
  window.__story = { state, vis, openCard, closeCard, toggleMode, jump, step, go, pushTo, goBack, openSheet, restOf, clip: () => clip };
})();
