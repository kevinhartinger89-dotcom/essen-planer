// Bilder und Videos für den Topfgucker: Bearbeiten (Zuschnitt, Filter, Licht, Text, Sticker) und scharf, aber sparsam speichern.
// Bilder: längste Seite 1440 px, WebP (Safari: JPEG), ca. 200–400 KB. Videos: höchstens 30 s, 720p, ca. 2 Mbit/s.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MAX_SIDE = 1440;
export const MAX_VIDEO_S = 30;

export function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Das Bild konnte nicht geöffnet werden.'));
    img.src = url;
  });
}

const toBlob = (canvas, type, q) => new Promise((r) => canvas.toBlob(r, type, q));
/** Canvas als WebP speichern, wo der Browser das kann, sonst als gutes JPEG. */
export async function encode(canvas) {
  let b = await toBlob(canvas, 'image/webp', 0.86);
  if (!b || b.type !== 'image/webp') b = await toBlob(canvas, 'image/jpeg', 0.88);
  return b;
}

/** Profilbild: quadratisch, 512 px. */
export async function squareThumb(file, size = 512) {
  const img = await loadImage(file);
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
  return encode(c);
}

// ---------- Filter (pixelgenau, läuft auch in Safari ohne ctx.filter) ----------
export const FILTERS = [
  { id: 'none', label: 'Original', p: {} },
  { id: 'fresh', label: 'Frisch', p: { b: 1.06, c: 1.08, s: 1.18 } },
  { id: 'warm', label: 'Warm', p: { w: 18, s: 1.08, b: 1.03 } },
  { id: 'kuehl', label: 'Kühl', p: { w: -16, c: 1.04 } },
  { id: 'lecker', label: 'Lecker', p: { s: 1.32, c: 1.12, w: 8 } },
  { id: 'matt', label: 'Matt', p: { c: 0.86, fade: 22, s: 0.92 } },
  { id: 'sw', label: 'S/W', p: { s: 0, c: 1.12 } },
];
function applyPixels(ctx, w, h, p) {
  const b = (p.b || 1) * (p.light ?? 1), c = (p.c || 1) * (p.contrast ?? 1), s = (p.s ?? 1) * (p.sat ?? 1), wm = (p.w || 0) + (p.warm || 0), fade = p.fade || 0;
  if (b === 1 && c === 1 && s === 1 && !wm && !fade) return;
  const d = ctx.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    let r = a[i] * b, g = a[i + 1] * b, bl = a[i + 2] * b;
    r = (r - 128) * c + 128; g = (g - 128) * c + 128; bl = (bl - 128) * c + 128;
    const l = 0.299 * r + 0.587 * g + 0.114 * bl;
    r = l + (r - l) * s; g = l + (g - l) * s; bl = l + (bl - l) * s;
    r += wm; bl -= wm;
    if (fade) { r = r + (fade / 100) * (200 - r) * 0.6; g = g + (fade / 100) * (200 - g) * 0.6; bl = bl + (fade / 100) * (200 - bl) * 0.6; }
    a[i] = r < 0 ? 0 : r > 255 ? 255 : r; a[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; a[i + 2] = bl < 0 ? 0 : bl > 255 ? 255 : bl;
  }
  ctx.putImageData(d, 0, 0);
}

const ASPECTS = [['orig', 'Original', 0], ['1', '1:1', 1], ['45', '4:5', 4 / 5], ['169', '16:9', 16 / 9]];
const COLORS = ['#ffffff', '#111111', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#1f8a52', '#007aff', '#af52de'];
const STICKERS = ['😋', '🤤', '🔥', '❤️', '👨‍🍳', '🍝', '🍕', '🥗', '🍲', '🥘', '🌶️', '🧄', '🍋', '⭐', '💯', '👌', '🥳', '😍', '🙌', '✨'];

/**
 * Bild-Editor wie bei Instagram. Liefert ein Blob (fertiges Bild) oder null bei Abbrechen.
 */
export async function editImage(file) {
  const img = await loadImage(file);
  const st = { aspect: 'orig', zoom: 1, px: 0.5, py: 0.5, filter: 'none', light: 1, contrast: 1, sat: 1, warm: 0, items: [], sel: -1, tab: 'filter' };
  return new Promise((resolve) => {
    const el = document.createElement('div'); el.className = 'ed';
    document.body.append(el);
    const done = (v) => { el.classList.add('out'); setTimeout(() => el.remove(), 220); resolve(v); };
    let cv, ctx, stage;
    // Ausschnitt der Quelle für das gewählte Seitenverhältnis
    const crop = () => {
      const W = img.naturalWidth, H = img.naturalHeight;
      const ar = ASPECTS.find((a) => a[0] === st.aspect)[2] || W / H;
      let cw = W, ch = W / ar; if (ch > H) { ch = H; cw = H * ar; }
      cw /= st.zoom; ch /= st.zoom;
      return { sx: (W - cw) * st.px, sy: (H - ch) * st.py, cw, ch };
    };
    const draw = (canvas, maxSide, final) => {
      const k = crop();
      const sc = Math.min(1, maxSide / Math.max(k.cw, k.ch));
      canvas.width = Math.round(k.cw * sc); canvas.height = Math.round(k.ch * sc);
      const c = canvas.getContext('2d', { willReadFrequently: true });
      c.imageSmoothingQuality = 'high';
      c.drawImage(img, k.sx, k.sy, k.cw, k.ch, 0, 0, canvas.width, canvas.height);
      const f = FILTERS.find((x) => x.id === st.filter).p;
      applyPixels(c, canvas.width, canvas.height, { ...f, light: st.light, contrast: st.contrast, sat: st.sat, warm: st.warm });
      if (final) drawItems(c, canvas.width, canvas.height);
      return c;
    };
    const drawItems = (c, w, h) => {
      for (const it of st.items) {
        const fs = it.size * w;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `${it.emoji ? '' : '700 '}${fs}px -apple-system, "SF Pro Rounded", system-ui, sans-serif`;
        const x = it.x * w, y = it.y * h;
        if (!it.emoji && it.bg) {
          const m = c.measureText(it.text); const pw = m.width + fs * 0.7, ph = fs * 1.35;
          c.fillStyle = it.color === '#ffffff' ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.92)';
          c.beginPath(); c.roundRect ? c.roundRect(x - pw / 2, y - ph / 2, pw, ph, ph * 0.3) : c.rect(x - pw / 2, y - ph / 2, pw, ph); c.fill();
        } else if (!it.emoji) { c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = fs * 0.15; }
        c.fillStyle = it.color || '#fff';
        c.fillText(it.text, x, y);
        c.shadowBlur = 0;
      }
    };
    const paint = () => { draw(cv, 900, false); renderItems(); };
    const renderItems = () => {
      const box = stage.querySelector('.ed-items'); const w = cv.clientWidth;
      box.innerHTML = st.items.map((it, i) => `<span class="ed-item ${i === st.sel ? 'sel' : ''} ${it.bg && !it.emoji ? 'bg' : ''}" data-i="${i}" style="left:${it.x * 100}%;top:${it.y * 100}%;font-size:${it.size * w}px;color:${it.color};${it.bg && !it.emoji ? `background:${it.color === '#ffffff' ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.92)'}` : ''}">${esc(it.text)}</span>`).join('');
      box.querySelectorAll('.ed-item').forEach((n) => {
        n.onpointerdown = (e) => {
          e.preventDefault(); e.stopPropagation();
          const i = Number(n.dataset.i); st.sel = i; tools();
          box.querySelectorAll('.ed-item').forEach((m) => m.classList.toggle('sel', m === n));
          const r = cv.getBoundingClientRect(); n.setPointerCapture(e.pointerId);
          n.onpointermove = (ev) => { st.items[i].x = Math.min(0.98, Math.max(0.02, (ev.clientX - r.left) / r.width)); st.items[i].y = Math.min(0.98, Math.max(0.02, (ev.clientY - r.top) / r.height)); n.style.left = `${st.items[i].x * 100}%`; n.style.top = `${st.items[i].y * 100}%`; };
          n.onpointerup = () => { n.onpointermove = null; };
        };
      });
    };
    const tools = () => {
      const t = el.querySelector('.ed-tools');
      const sel = st.items[st.sel];
      const tabBtn = (id, l) => `<button class="${st.tab === id ? 'on' : ''}" data-tab="${id}">${l}</button>`;
      let body = '';
      if (sel) body = `<div class="ed-row"><span class="ed-lab">${sel.emoji ? 'Sticker' : 'Text'}</span><button class="ed-chip" data-size="-1">A−</button><button class="ed-chip" data-size="1">A+</button>${sel.emoji ? '' : `<button class="ed-chip ${sel.bg ? 'on' : ''}" data-bg>Hintergrund</button>`}<button class="ed-chip red" data-del>Löschen</button><button class="ed-chip" data-unsel>Fertig</button></div>${sel.emoji ? '' : `<div class="ed-row">${COLORS.map((c) => `<button class="ed-col ${sel.color === c ? 'on' : ''}" data-col="${c}" style="background:${c}" aria-label="Farbe"></button>`).join('')}</div>`}`;
      else if (st.tab === 'crop') body = `<div class="ed-row">${ASPECTS.map(([id, l]) => `<button class="ed-chip ${st.aspect === id ? 'on' : ''}" data-aspect="${id}">${l}</button>`).join('')}</div>
        <label class="ed-sl">Zoom<input type="range" min="1" max="3" step="0.01" value="${st.zoom}" data-k="zoom"></label>
        <label class="ed-sl">↔<input type="range" min="0" max="1" step="0.01" value="${st.px}" data-k="px"></label>
        <label class="ed-sl">↕<input type="range" min="0" max="1" step="0.01" value="${st.py}" data-k="py"></label>`;
      else if (st.tab === 'filter') body = `<div class="ed-filters">${FILTERS.map((f) => `<button class="ed-f ${st.filter === f.id ? 'on' : ''}" data-filter="${f.id}"><canvas data-fprev="${f.id}" width="72" height="72"></canvas><span>${f.label}</span></button>`).join('')}</div>`;
      else if (st.tab === 'licht') body = `<label class="ed-sl">☀️ Helligkeit<input type="range" min="0.6" max="1.5" step="0.01" value="${st.light}" data-k="light"></label>
        <label class="ed-sl">◐ Kontrast<input type="range" min="0.6" max="1.5" step="0.01" value="${st.contrast}" data-k="contrast"></label>
        <label class="ed-sl">🎨 Farbe<input type="range" min="0" max="1.8" step="0.01" value="${st.sat}" data-k="sat"></label>
        <label class="ed-sl">🌡️ Wärme<input type="range" min="-40" max="40" step="1" value="${st.warm}" data-k="warm"></label>`;
      else if (st.tab === 'text') body = `<div class="ed-row"><input class="ed-in" placeholder="Text eingeben …" maxlength="80" enterkeyhint="done"><button class="ed-chip on" data-addtext>Hinzufügen</button></div><p class="ed-hint">Danach mit dem Finger an die richtige Stelle ziehen.</p>`;
      else if (st.tab === 'sticker') body = `<div class="ed-stickers">${STICKERS.map((s) => `<button data-sticker="${s}">${s}</button>`).join('')}</div>`;
      t.innerHTML = `<div class="ed-body">${body}</div><div class="ed-tabs">${tabBtn('filter', 'Filter')}${tabBtn('licht', 'Licht')}${tabBtn('crop', 'Zuschnitt')}${tabBtn('text', 'Aa Text')}${tabBtn('sticker', '😀 Sticker')}</div>`;
      t.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab; st.sel = -1; tools(); renderItems(); }));
      t.querySelectorAll('[data-aspect]').forEach((b) => (b.onclick = () => { st.aspect = b.dataset.aspect; paint(); tools(); }));
      t.querySelectorAll('[data-filter]').forEach((b) => (b.onclick = () => { st.filter = b.dataset.filter; paint(); tools(); }));
      t.querySelectorAll('input[type=range]').forEach((r) => (r.oninput = () => { st[r.dataset.k] = Number(r.value); paint(); }));
      t.querySelectorAll('[data-fprev]').forEach((c) => { const x = c.getContext('2d', { willReadFrequently: true }); const s = Math.min(img.naturalWidth, img.naturalHeight); x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 72, 72); applyPixels(x, 72, 72, FILTERS.find((f) => f.id === c.dataset.fprev).p); });
      const add = (o) => { st.items.push(o); st.sel = st.items.length - 1; tools(); renderItems(); };
      const ti = t.querySelector('.ed-in');
      if (ti) { const go = () => { const v = ti.value.trim(); if (v) add({ text: v, x: 0.5, y: 0.5, size: 0.075, color: '#ffffff', bg: false }); }; t.querySelector('[data-addtext]').onclick = go; ti.onkeydown = (e) => { if (e.key === 'Enter') go(); }; setTimeout(() => ti.focus(), 50); }
      t.querySelectorAll('[data-sticker]').forEach((b) => (b.onclick = () => add({ text: b.dataset.sticker, emoji: true, x: 0.5, y: 0.4, size: 0.16, color: '#000' })));
      if (sel) {
        t.querySelectorAll('[data-size]').forEach((b) => (b.onclick = () => { sel.size = Math.min(0.4, Math.max(0.03, sel.size * (b.dataset.size > 0 ? 1.18 : 0.85))); renderItems(); }));
        t.querySelector('[data-bg]')?.addEventListener('click', () => { sel.bg = !sel.bg; tools(); renderItems(); });
        t.querySelector('[data-del]').onclick = () => { st.items.splice(st.sel, 1); st.sel = -1; tools(); renderItems(); };
        t.querySelector('[data-unsel]').onclick = () => { st.sel = -1; tools(); renderItems(); };
        t.querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { sel.color = b.dataset.col; tools(); renderItems(); }));
      }
    };
    el.innerHTML = `<div class="ed-top"><button data-cancel>Abbrechen</button><b>Bearbeiten</b><button class="ed-ok" data-ok>Fertig</button></div>
      <div class="ed-stage"><div class="ed-wrap"><canvas class="ed-cv"></canvas><div class="ed-items"></div></div></div><div class="ed-tools"></div>`;
    cv = el.querySelector('.ed-cv'); ctx = cv.getContext('2d'); stage = el.querySelector('.ed-wrap');
    stage.onpointerdown = (e) => { if (e.target === cv && st.sel >= 0) { st.sel = -1; tools(); renderItems(); } };
    el.querySelector('[data-cancel]').onclick = () => done(null);
    el.querySelector('[data-ok]').onclick = async (e) => {
      e.target.disabled = true; e.target.textContent = '…';
      const out = document.createElement('canvas');
      draw(out, MAX_SIDE, true);
      done(await encode(out));
    };
    paint(); tools();
    void ctx;
  });
}

/** Video prüfen und bei Bedarf verkleinern (720p, ~2 Mbit/s, höchstens 30 s). onProgress(0..1). */
export async function prepareVideo(file, onProgress = () => {}) {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.src = url; v.playsInline = true; v.muted = true; v.preload = 'auto';
  await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('Das Video konnte nicht geöffnet werden.')); });
  const dur = v.duration || 0;
  const okType = /^video\/(mp4|webm)$/.test(file.type);
  if (okType && dur <= MAX_VIDEO_S + 0.5 && file.size <= 8 * 1024 * 1024) return { blob: file, ext: file.type === 'video/webm' ? 'webm' : 'mp4', duration: dur, cut: false };
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error(`Das Video ist zu groß. Bitte höchstens ${MAX_VIDEO_S} Sekunden filmen.`);
  }
  const mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('Dieses Gerät kann das Video nicht verkleinern. Bitte kürzer filmen.');
  const sc = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
  const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * sc / 2) * 2; c.height = Math.round(v.videoHeight * sc / 2) * 2;
  const x = c.getContext('2d');
  const stream = c.captureStream(30);
  // Ton mitnehmen
  let ac = null;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const src = ac.createMediaElementSource(v); const dest = ac.createMediaStreamDestination();
    src.connect(dest); dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    v.muted = false;
  } catch { /* ohne Ton */ }
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_000_000, audioBitsPerSecond: 96_000 });
  const parts = []; rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const end = Math.min(dur, MAX_VIDEO_S);
  await new Promise((res) => {
    rec.onstop = res;
    const frame = () => {
      x.drawImage(v, 0, 0, c.width, c.height);
      onProgress(Math.min(1, v.currentTime / end));
      if (v.currentTime >= end || v.ended) { v.pause(); if (rec.state !== 'inactive') rec.stop(); return; }
      v.requestVideoFrameCallback ? v.requestVideoFrameCallback(frame) : requestAnimationFrame(frame);
    };
    rec.start(500);
    v.play().then(() => frame()).catch(() => { v.muted = true; v.play().then(() => frame()); });
  });
  ac?.close();
  URL.revokeObjectURL(url);
  const type = mime.split(';')[0];
  const blob = new Blob(parts, { type });
  if (blob.size > 12 * 1024 * 1024) throw new Error('Das Video ist auch verkleinert noch zu groß. Bitte kürzer filmen.');
  return { blob, ext: type === 'video/webm' ? 'webm' : 'mp4', duration: end, cut: dur > MAX_VIDEO_S + 0.5 };
}
