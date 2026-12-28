import { CATALOG, RECIPES, STORES, COACH_TIPS, KID_TIPS, SEASON_LIST, CUISINES, DRINK_STORES } from './data.js';
import * as CH from './charts.js';
import { I as IC } from './icons.js';

// Muss zu VERSION in sw.js passen (Test prüft das). Ist online eine neuere Version, lädt die App von selbst neu.
export const APP_VERSION = 'v62';
import * as L from './logic.js';
import { load, save, exportState, importState, photos, shrink, recipeImage } from './store.js';
import { useProxy, proxyActive, readImageJson, DRINKS_PROMPT } from './ai.js';
import { askClaude, customRecipePrompt, chatSystem, chatClaude, readReceipt, outsideMealPrompt } from './ai.js';
import { PROVIDERS, inventoryPrompt, recipePrompt, analyzePhotos, testConnection, resolveModel, webResearch, extractJson, offersPrompt, watchPrompt } from './ai.js';
import * as C from './cloud.js';
import { editImage, prepareVideo, squareThumb, MAX_VIDEO_S } from './media.js';
const { cloud, cloudEnabled } = C;

// ---------------- Zustand ----------------
let S = load();
const ui = { tab: 'start', stack: [], pushed: false, selected: new Set(), shopView: 'laden', recipeFilter: 'alle', weekOffset: 0, pantryQuery: '', scroll: {} };
let photoList = [];
const photoURL = new Map();

const persist = () => { save(S); schedulePush(); };
const commit = (fn) => { fn(S); persist(); render(); };
const member = () => S.family.members.find((m) => m.id === S.activeMember) || S.family.members[0];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = (x) => (x ?? 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const favKey = () => cloud.user?.id || S.activeMember || 'p1';
const myFavs = () => S.favBy?.[favKey()]?.ids || [];
const favsAll = () => [...new Set([...(S.favorites || []), ...Object.values(S.favBy || {}).flatMap((x) => x.ids || [])])];
const priceMode = () => S.family.priceMode || 'auto';
const pricesOff = () => priceMode() === 'off';
const priceOpts = () => ({ overrides: S.settings.priceOverrides || {}, enabled: S.settings.stores?.length ? S.settings.stores : undefined, mode: priceMode(), own: S.settings.ownPrices || {} });
const today = () => L.isoDate();
const dayName = (iso, long = false) => new Date(iso + 'T12:00').toLocaleDateString('de-DE', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'numeric' });
const GRADS = [['#ffecd2', '#fcb69f'], ['#a1ffce', '#faffd1'], ['#fbc2eb', '#a6c1ee'], ['#fddb92', '#d1fdff'], ['#c2e9fb', '#a1c4fd'], ['#fdfbfb', '#ebedee'], ['#ffd1a9', '#ff9a8b']];
const grad = (id) => GRADS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % GRADS.length];
const recentIds = () => S.history.slice(-6).map((h) => h.recipeId);

// ---------------- Icons ----------------
const I = {
  start: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.2 2.8 11a1 1 0 0 0 1.3 1.5l.9-.8V20a1.5 1.5 0 0 0 1.5 1.5h3.8v-6h3.4v6h3.8A1.5 1.5 0 0 0 19 20v-8.3l.9.8a1 1 0 0 0 1.3-1.5Z"/></svg>',
  plan: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h1V3a1 1 0 0 1 1-1Zm13 8H4v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1Zm-12 3a1.2 1.2 0 1 1 0 2.4A1.2 1.2 0 0 1 8 13Zm4 0a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Zm4 0a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z"/></svg>',
  fotos: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9.4 3h5.2a2 2 0 0 1 1.7 1l1 1.6H20a2.5 2.5 0 0 1 2.5 2.5v10A2.5 2.5 0 0 1 20 20.6H4a2.5 2.5 0 0 1-2.5-2.5v-10A2.5 2.5 0 0 1 4 5.6h2.7l1-1.6a2 2 0 0 1 1.7-1ZM12 8.4a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 0 0 0-9.2Zm0 2a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2Z"/></svg>',
  vorrat: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3h16a2 2 0 0 1 2 2v2a2 2 0 0 1-1 1.7V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.7A2 2 0 0 1 2 7V5a2 2 0 0 1 2-2Zm1 6v10h14V9Zm4.5 2.5h5a1 1 0 1 1 0 2h-5a1 1 0 1 1 0-2Z"/></svg>',
  einkauf: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M1.5 3.2a1 1 0 0 1 1-1h1.6a1.8 1.8 0 0 1 1.8 1.4l.3 1.4h14.3a1.5 1.5 0 0 1 1.4 1.9l-1.8 6.6a2 2 0 0 1-1.9 1.5H8.4l.4 1.8h10.4a1 1 0 1 1 0 2H8.6a1.8 1.8 0 0 1-1.8-1.4L4 4.2H2.5a1 1 0 0 1-1-1ZM9 19.6a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4Zm9 0a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4Z"/></svg>',
  topf: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 2.5a1 1 0 0 1 1 1v.6c0 .5.2.8.6 1.1.6.5 1 1.2 1 2V8h-2v-.8c0-.3-.1-.5-.4-.7C8.5 6 8 5.2 8 4.1v-.6a1 1 0 0 1 1-1Zm5 0a1 1 0 0 1 1 1v.6c0 .5.2.8.6 1.1.6.5 1 1.2 1 2V8h-2v-.8c0-.3-.1-.5-.4-.7-.7-.5-1.2-1.3-1.2-2.4v-.6a1 1 0 0 1 1-1ZM2 10a1 1 0 0 1 1-1h18a1 1 0 1 1 0 2h-.3l-.6 6.6A4 4 0 0 1 16.1 21H7.9a4 4 0 0 1-4-3.4L3.3 11H3a1 1 0 0 1-1-1Zm10 2.6c-.9-1-2.9-.6-2.9 1.1 0 1.5 1.9 2.6 2.9 3.4 1-.8 2.9-1.9 2.9-3.4 0-1.7-2-2.1-2.9-1.1Z"/></svg>',
  gear: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M10.3 2h3.4l.5 2.6c.6.2 1.2.5 1.7.9l2.5-.9 1.7 2.9-2 1.8a7 7 0 0 1 0 1.9l2 1.8-1.7 2.9-2.5-.9c-.5.4-1.1.7-1.7.9l-.5 2.6h-3.4l-.5-2.6a7 7 0 0 1-1.7-.9l-2.5.9-1.7-2.9 2-1.8a7 7 0 0 1 0-1.9l-2-1.8 1.7-2.9 2.5.9c.5-.4 1.1-.7 1.7-.9ZM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" transform="translate(0 1.5)"/></svg>',
};
const TABS = [['start', 'Start'], ['plan', 'Wochenplan'], ['topf', 'Wir'], ['vorrat', 'Vorrat'], ['einkauf', 'Einkauf']];

// ---------------- Render ----------------
function render() {
  const app = document.getElementById('app');
  app.querySelectorAll('.screen[data-key]').forEach((el) => { ui.scroll[el.dataset.key] = el.scrollTop; });
  const hs = {}; app.querySelectorAll('.screen[data-key]').forEach((el) => el.querySelectorAll('.hscroll').forEach((h, i) => { hs[`${el.dataset.key}-${i}`] = h.scrollLeft; }));
  if (cloudEnabled && ui.auth) { app.innerHTML = authScreen(); bindAuth(app); return; }
  L.setCuisineLikes(S.family.cuisines || []);
  L.setDislikes(S.family.dislikes || '');
  checkUnlocks();
  if (!tabOn(ui.tab)) ui.tab = 'start';
  L.setSwipes(S.swipes || []);
  if (!S.onboarded) { app.innerHTML = onboarding(); bind(app); return; }
  maybeAskTaste();
  clearTimeout(ui.hintT); ui.hintT = setTimeout(maybeHint, 1400);
  const base = `<section class="screen ${ui.tabChanged ? 'enter' : ''}" data-key="tab-${ui.tab}">${VIEWS[ui.tab]()}</section>`;
  const pushed = ui.stack.map((p, i) => `<section class="screen push ${i === ui.stack.length - 1 && ui.pushed ? '' : 'noanim'}" style="${i === ui.stack.length - 1 && ui.pushed ? '' : 'animation:none'}" data-key="push-${p.type}-${p.id || ''}">${PAGES[p.type](p)}</section>`).join('');
  const openShop = S.shopping.filter((i) => !i.checked).length;
  const fab = '<button class="chat-fab" data-act="chat" aria-label="Frag Tomou">💬</button>';
  const tabs = TABS.filter(([k]) => tabOn(k));
  const tabbar = `<nav class="tabbar" style="grid-template-columns:repeat(${tabs.length},1fr)"><div class="brand">🥗 Essensplaner</div>${tabs.map(([k, label]) => `<button data-tab="${k}" class="${ui.tab === k ? 'on' : ''}">${I[k]}<span class="${k === 'topf' ? 'wir-tab' : ''}">${label}</span>${k === 'einkauf' && openShop ? `<i class="dot">${openShop}</i>` : ''}</button>`).join('')}</nav>`;
  app.innerHTML = base + pushed + fab + tabbar;
  app.querySelectorAll('.screen[data-key]').forEach((el) => { if (ui.scroll[el.dataset.key] && !(ui.pushed && el.classList.contains('push'))) el.scrollTop = ui.scroll[el.dataset.key]; });
  app.querySelectorAll('.screen[data-key]').forEach((el) => el.querySelectorAll('.hscroll').forEach((h, i) => { const x = hs[`${el.dataset.key}-${i}`]; if (x) h.scrollLeft = x; }));
  enhanceCarousels(app);
  ui.tabChanged = false; ui.pushed = false;
  bind(app);
  wireNav(app);
  hydrateImages(app);
  requestAnimationFrame(() => app.querySelectorAll('.ring .fg[data-p]').forEach((c) => { c.style.strokeDashoffset = c.dataset.len * (1 - c.dataset.p); }));
}

/** iOS-Verhalten: Ist der große Titel weggescrollt, erscheint er klein in der gläsernen Kopfzeile. */
function wireNav(root) {
  root.querySelectorAll('.screen').forEach((sc) => {
    const nav = sc.querySelector(':scope > .navbar:first-child');
    const t = sc.querySelector(':scope > .largetitle, :scope .hello-t');
    if (!nav) return;
    if (t && !nav.querySelector('.navtitle')) {
      const n = document.createElement('span'); n.className = `navtitle no-ic${t.classList.contains('wir-mark') ? ' wir-nav' : ''}`; n.textContent = t.dataset.title || t.textContent.trim(); nav.append(n);
      // Nur zeigen, wenn links und rechts genug Platz ist (sonst überdeckt er Knöpfe wie „Automatisch füllen“)
      requestAnimationFrame(() => { const r = n.getBoundingClientRect(); const hit = [...nav.children].filter((c) => c !== n).some((c) => { const q = c.getBoundingClientRect(); return q.width && q.right > r.left - 8 && q.left < r.right + 8; }); n.classList.toggle('hidden', hit); });
    }
    const limit = () => (t ? t.offsetTop + t.offsetHeight - nav.offsetHeight : 8);
    const on = () => sc.classList.toggle('scrolled', sc.scrollTop > Math.max(4, limit()));
    sc.addEventListener('scroll', on, { passive: true });
    on();
  });
}

function go(tab) { if (!tabOn(tab)) unlockTab(tab); if (tab !== ui.tab) { ui.tab = tab; ui.stack = []; ui.tabChanged = true; render(); } else if (ui.stack.length) { ui.stack = []; render(); } }
function push(type, id) { ui.stack.push({ type, id }); ui.pushed = true; delete ui.scroll[`push-${type}-${id || ''}`]; render(); }
function pop() {
  const el = [...document.querySelectorAll('.screen.push')].pop();
  if (!el) return;
  if (el.classList.contains('leaving')) return;
  el.style.animation = '';
  el.classList.add('leaving');
  let done = false;
  const finish = () => { if (done) return; done = true; ui.stack.pop(); render(); };
  el.addEventListener('animationend', finish, { once: true });
  setTimeout(finish, 400); // Fallback, falls Animationen reduziert/aus sind
}

// ---------------- Bausteine ----------------
const imgBox = (r, cls = 'rimg', extra = '') => {
  const [c1, c2] = grad(r.id);
  return `<div class="${cls}" style="--c1:${c1};--c2:${c2}"><span>${r.emoji}</span><img data-rimg="${r.id}" alt="" loading="lazy">${extra}</div>`;
};

function recipeCard(x, servings = S.family.servings) {
  const r = x.recipe || x;
  const m = x.score != null ? x : L.recipeMatch(r, S.pantry, servings);
  const pct = Math.round(m.score * 100);
  return `<button class="rcard" data-open-recipe="${r.id}">
    ${imgBox(r, 'rimg', `${r.kid && hasKids() ? '<span class="badge kid">⭐ Kind isst mit</span>' : ''}<span class="match">${pct >= 100 ? '✓ Alles da' : `${pct}% da`}</span>`)}
    <div class="rbody"><div class="t">${esc(r.name)}</div><div class="meta"><span>🔥 ${r.kcal} kcal</span><span>⏱ ${r.time} Min</span>${(() => { const c = perPortion(r, servings); return c ? `<span class="cost">≈ ${eur(c)}</span>` : ''; })()}${r.custom ? '<span>✨ Tomou</span>' : ''}${x.fresh?.length ? `<span>🆕 ${esc(x.fresh[0])}</span>` : x.season ? '<span>🍂 Saison</span>' : ''}${m.missing.length && pct < 100 ? `<span>🛒 ${m.missing.length} fehlt</span>` : ''}</div></div>
  </button>`;
}

function ring(p, size = 84, label = '') {
  const r = 36, len = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 84 84" style="width:${size}px;height:${size}px"><circle class="bg" cx="42" cy="42" r="${r}"/><circle class="fg" cx="42" cy="42" r="${r}" stroke-dasharray="${len}" stroke-dashoffset="${len}" data-len="${len}" data-p="${p}"/><text x="42" y="47" text-anchor="middle" fill="#fff" font-size="17" font-weight="700">${label}</text></svg>`;
}

function memberStats(m) {
  const t = L.calorieTarget(m);
  const last = m.log.length ? m.log[m.log.length - 1].kg : m.weight;
  const start = m.start || m.log[0]?.kg || m.weight;
  const p = L.goalProgress(start, last, m.goal);
  return { t, last, start, p, lost: start && last ? Math.round((start - last) * 10) / 10 : 0 };
}

/** Kalorien eines Tages: geplante Gerichte der Familie + was diese Person auswärts gegessen hat. */
const outsideOf = (m = member(), d = today()) => (m.meals || []).filter((x) => x.date === d);
function dayKcal(d = today(), m = member()) {
  return S.plan.filter((e) => e.date === d).reduce((s, e) => s + (L.withSwap(L.recipeById(e.recipeId), e.swap)?.kcal || 0), 0) + outsideOf(m, d).reduce((s, x) => s + (Number(x.kcal) || 0), 0);
}
const todayKcal = () => dayKcal();

// ---------------- Startseite ----------------
const VIEWS = {};
VIEWS.start = () => {
  if (!isPro()) return simpleStart();
  const m = member();
  const h = new Date().getHours();
  const greet = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
  const st = memberStats(m);
  const ranked = L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', recent: recentIds(), favs: favsAll() }).filter((x) => !(S.avoid || []).includes(x.recipe.id));
  const month = new Date().toLocaleDateString('de-DE', { month: 'long' });
  const seasonal = L.rankRecipes(S.pantry, S.family.servings, { recent: recentIds(), favs: favsAll() })
    .filter((x) => x.season && x.recipe.meal !== 'Frühstück' && !(S.avoid || []).includes(x.recipe.id)).slice(0, 8);
  const kids = L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', kidOnly: true, recent: recentIds() }).slice(0, 6);
  const todays = S.plan.filter((e) => e.date === today());
  const plan = L.cheapestPlan(S.shopping, { favorite: S.settings.favorite, overrides: S.settings.priceOverrides, enabled: S.settings.stores });
  const tip = COACH_TIPS[Math.floor(Date.now() / 864e5) % COACH_TIPS.length];
  const lastPhoto = photoList.find((p) => p.kind === 'vorrat');
  return `
  <div class="navbar"><span style="display:flex;gap:18px;align-items:center"><button class="action" data-push="settings" aria-label="Einstellungen">${I.gear}</button>${SEARCH_BTN}<button class="action fav-nav" data-push="favoriten" aria-label="Meine Favoriten">♥</button></span><button class="avatar" data-act="switch-member" aria-label="Konto">${avatarInner(m)}</button></div>
  <header class="hello"><p class="hello-date">${dayName(today(), true)}</p><h1 class="hello-t" data-title="Heute">${greet}${m.name && m.name !== 'Ich' ? `, ${esc(m.name)}` : ''}</h1><p class="hello-sub">${helloLine()}</p></header>
  ${storiesRow()}
  ${wishCards()}
  ${(S.family.kids || []).length ? `<button class="kids-pill" data-act="kids-mode"><span class="kp-av">${S.family.kids.slice(0, 3).map((k) => `<i>${esc(k.emoji || '🧒')}</i>`).join('')}</span><span><b>Kinder-Modus</b><small>${esc(S.family.kids.map((k) => k.name).join(' & '))} ${S.family.kids.length > 1 ? 'dürfen' : 'darf'} sich etwas wünschen</small></span><span class="kp-go">›</span></button>` : ''}
  ${nextMealCard()}
  ${fruitCard()}
  <div class="quick">
    <button data-tab="fotos"><span class="qi">📸</span>Vorrat-Foto</button>
    <button data-act="voice"><span class="qi">🎙️</span>Ansagen</button>
    <button data-act="autofill-week"><span class="qi">🪄</span>Woche füllen</button>
    <button data-act="chat"><span class="qi">💬</span>Frag Tomou</button>
  </div>
  <div class="stagger">
  ${weekStrip()}
  <div class="statbar">
    <button data-push="coach">${ring(st.p, 30, '')}<b>${m.goal && st.last ? (st.lost > 0 ? `−${String(st.lost).replace('.', ',')} kg` : `${String(st.last).replace('.', ',')} kg`) : 'Coach'}</b><small>${m.goal && st.last ? `Ziel ${m.goal} kg` : 'starten'}</small></button>
    ${L.isCheatDay(today(), S.settings.cheatDay) ? '<button data-act="cheat-today"><span class="sb-ic" style="--c:#ff9500">🍕</span><b>Cheat Day</b><small>zählt nicht</small></button>' : `<button data-push="coach"><span class="sb-ic" style="--c:#ff9500">🔥</span><b>${todayKcal()}</b><small>${st.t ? `/ ${st.t.target} kcal` : 'kcal heute'}</small></button>`}
    <button data-tab="vorrat"><span class="sb-ic" style="--c:#34c759">🧺</span><b>${S.pantry.length}</b><small>im Vorrat</small></button>
    <button data-tab="einkauf"><span class="sb-ic" style="--c:#007aff">🛒</span><b>${S.shopping.filter((i) => !i.checked).length}</b><small>${plan.total ? `≈ ${eur(plan.total)}` : 'einkaufen'}</small></button>
  </div>
  ${saveCard()}
  </div>

  ${cheatCard()}
  ${guideCard()}
  ${aheadCard()}
  ${merkCard()}
  ${!S.pantry.length ? `<div class="card mt center"><div style="font-size:44px">📸</div><b>Was habt ihr gerade im Haus?</b><p class="s" style="color:var(--label2);margin:6px 0 12px">Fotografiere Kühlschrank und Vorratsschrank. Danach bekommst du hier passende Rezepte.</p><button class="btn" data-tab="fotos">Fotos hochladen</button><button class="btn secondary" data-act="voice" style="margin-top:8px">🎙️ Lieber ansagen</button></div>` : ''}

  ${(() => { const d = (S.watch || []).filter(watchDeal); return d.length ? `<button class="card mt" data-push="merkliste" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left"><div style="font-size:30px">⭐</div><div style="flex:1"><b>Merkliste: ${d.length === 1 ? 'ein Angebot' : `${d.length} Angebote`}</b><div class="footnote" style="margin:2px 0 0">${d.slice(0, 2).map((w) => `${esc(w.name)}: ${eur(w.result.price)} bei ${esc(w.result.store)}${w.result.until ? ` bis ${fmtDay(w.result.until)}` : ''}`).join('<br>')}</div></div></button>` : ''; })()}


  <div class="section-h"><h2>${S.pantry.length ? 'Passt zu eurem Vorrat' : 'Rezeptideen'}</h2><button class="link" data-push="rezepte">Alle</button></div>
  ${lastPhoto && S.pantry.length ? `<p class="footnote" style="margin:-4px 4px 8px">Basis: Vorrat vom ${new Date(lastPhoto.created).toLocaleDateString('de-DE')}${S.pantry.length ? ` · ${S.pantry.length} Artikel` : ''}</p>` : ''}
  <div class="hscroll">${ranked.slice(0, 6).map((x) => recipeCard(x)).join('')}</div>

  ${seasonal.length ? `<div class="section-h"><h2>🍂 Saisonal im ${month}</h2></div>
  <p class="footnote" style="margin:-4px 4px 8px">Alle frischen Zutaten haben gerade regional Saison.</p>
  <div class="hscroll">${seasonal.map((x) => recipeCard(x)).join('')}</div>` : ''}

  ${L.cuisineLikes().length ? `<div class="section-h"><h2>Euer Geschmack</h2><button class="link" data-push="rezepte" data-filter="geschmack">Alle</button></div>
  <p class="footnote" style="margin:-4px 4px 8px">${esc(L.cuisineLikes().map(L.cuisineLabel).join(', '))} · <button class="link" data-act="taste" style="font-size:inherit;color:var(--blue)">ändern</button></p>
  <div class="hscroll">${L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', recent: recentIds(), favs: favsAll() }).filter((x) => L.cuisineBoost(x.recipe) > 0 && !(S.avoid || []).includes(x.recipe.id)).slice(0, 10).map((x) => recipeCard(x)).join('')}</div>` : `<div class="section-h"><h2>Schwäbische Küche</h2><button class="link" data-push="rezepte" data-filter="schwaebisch">Alle</button></div>
  <p class="footnote" style="margin:-4px 4px 8px">Maultaschen, Spätzle und Bratensoße, leichter gekocht.</p>
  <div class="hscroll">${L.rankRecipes(S.pantry, S.family.servings, { recent: recentIds(), favs: favsAll() }).filter((x) => x.recipe.swabian && !(S.avoid || []).includes(x.recipe.id)).map((x) => recipeCard(x)).join('')}</div>`}

  <div class="section-h"><h2>Jetzt Saison im ${month}</h2></div>
  <div class="season">${SEASON_LIST.filter(([, , ms]) => ms.includes(new Date().getMonth() + 1) && ms.length < 12).map(([n, e]) => `<span>${e} ${esc(n)}</span>`).join('')}</div>
  <p class="footnote" style="margin:4px 4px 0">Regional aus Deutschland, frisch oder vom Lager. Rezepte mit 🍂 passen zur Saison.</p>

  ${S.pantry.length ? `<div class="section-h"><h2>Neue Ideen zum Einkaufen</h2><button class="link" data-push="rezepte">Alle</button></div>
  <p class="footnote" style="margin:-4px 4px 8px">Unabhängig vom Vorrat. Beim Einplanen sage ich dir, was ihr weglassen oder ersetzen könnt.</p>
  <div class="hscroll">${ideas(ranked.slice(0, 6)).map((x) => recipeCard(x)).join('')}</div>` : ''}

  ${hasKids() ? `<div class="section-h"><h2>Für ${esc(S.family.kidName)}</h2><button class="link" data-push="rezepte" data-filter="kind">Alle</button></div>
  <div class="hscroll">${kids.map((x) => recipeCard(x)).join('')}</div>
  <div class="kidbox" style="margin-top:0">🌱 <b>Langsam ranführen:</b> ${esc(KID_TIPS[Math.floor(Date.now() / 864e5) % KID_TIPS.length])}</div>` : ''}

  <div class="section-h"><h2>Eure Woche in Zahlen</h2><button class="link" data-tab="plan">Plan</button></div>
  <div class="charts">${dashCharts(m, st, plan)}</div>

  <div class="section-h"><h2>Coach-Tipp</h2></div>
  <div class="tipcard"><div class="e">💡</div><div>${esc(tip)}</div></div>
  <p class="footnote center mt">Bilder dienen als Inspiration. Nachweise unter Einstellungen. · Version ${APP_VERSION}</p>`;
};

// ---------------- Globale Suche ----------------
const SEARCH_BTN = '<button class="action" data-act="search" aria-label="Suchen"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></button>';
const nrm = (t) => String(t || '').toLowerCase().normalize('NFC').replace(/ß/g, 'ss');
/** Sucht in Rezepten (Name, Zutaten, Art, Filter), Vorrat, Einkaufsliste und Merkliste. */
function searchAll(q) {
  const words = nrm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  // Tippfehler-tolerant: "humus" findet Hummus, "maultasche" Maultaschen (ab 4 Buchstaben ein Fehler erlaubt)
  const close = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
  const hit = (text) => { const toks = text.split(/[^a-zäöü0-9]+/); return words.every((w) => text.includes(w) || (w.length >= 4 && toks.some((t) => close(t.slice(0, w.length + 1), w) || close(t, w)))); };
  const recipes = RECIPES.filter((r) => {
    const t = L.recipeTags(r);
    const text = nrm([r.name, r.meal, r.ing.map(([n]) => n).join(' '), t.vegan ? 'vegan' : '', t.veggie ? 'vegetarisch veggie' : 'fleisch', t.salad ? 'salat' : '', t.onepot ? 'one-pot eintopf' : '', t.quick ? 'schnell' : '',
      r.fastfood ? 'fast food burger' : '', r.swabian ? 'schwäbisch schwaebisch' : '', r.kid ? 'kind kinder' : '', r.reheat ? 'vorkochen aufwärmen' : '', r.meal === 'Suppe' ? 'suppe suppen eintopf' : '', r.custom ? 'claude eigenes' : ''].join(' '));
    return hit(text);
  }).filter((r) => !(S.avoid || []).includes(r.id));
  return {
    recipes,
    pantry: S.pantry.filter((i) => hit(nrm(i.name + ' ' + L.kindOf(i.name)))),
    shopping: S.shopping.filter((i) => !i.checked && hit(nrm(i.name + ' ' + L.kindOf(i.name)))),
    watch: (S.watch || []).filter((w) => hit(nrm(w.name))),
  };
}
function searchSheet() {
  const draw = (sh) => {
    const q = sh.querySelector('[data-q]').value;
    const r = searchAll(q);
    const box = sh.querySelector('[data-res]');
    if (!r) { box.innerHTML = `<p class="footnote center" style="margin-top:16px">Zum Beispiel: Suppe, Nudeln, vegan, schnell, Maultaschen, Feldsalat …</p>`; return; }
    const sec = (title, rows) => (rows.length ? `<div class="caption">${title}</div><div class="group">${rows.join('')}</div>` : '');
    const html = sec(`Rezepte (${r.recipes.length})`, r.recipes.slice(0, 30).map((x) => `<button class="row" data-s-recipe="${x.id}" style="width:100%;text-align:left"><div class="em" style="position:relative;overflow:hidden;width:44px;height:44px;border-radius:10px;display:grid;place-items:center;font-size:22px;flex:none;background:linear-gradient(135deg,${grad(x.id).join(',')})">${x.emoji}<img data-rimg="${x.id}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0"></div><div class="main"><div class="t">${esc(x.name)}</div><div class="s">${x.meal} · ${x.kcal} kcal · ${x.time} Min${x.kid ? ' · ⭐' : ''}</div></div></button>`))
      + sec('Im Vorrat', r.pantry.map((i) => `<button class="row" data-s-tab="vorrat" style="width:100%;text-align:left"><div class="main"><div class="t">${prodIcon(i.name)}${esc(i.name)}</div></div><span class="val">${L.fmtQty(i.qty, i.unit)}</span></button>`))
      + sec('Auf der Einkaufsliste', r.shopping.map((i) => `<button class="row" data-s-tab="einkauf" style="width:100%;text-align:left"><div class="main"><div class="t">🛒 ${esc(i.name)}</div></div><span class="val">${L.fmtQty(i.qty, i.unit)}</span></button>`))
      + sec('Merkliste', r.watch.map((w) => `<button class="row" data-s-push="merkliste" style="width:100%;text-align:left"><div class="main"><div class="t">⭐ ${esc(w.name)}</div></div></button>`));
    box.innerHTML = html || `<p class="footnote center" style="margin-top:16px">Nichts gefunden für „${esc(q)}“.</p>`;
    hydrateImages(box);
    box.querySelectorAll('[data-s-recipe]').forEach((b) => (b.onclick = () => { closeSheet(true); push('rezept', b.dataset.sRecipe); }));
    box.querySelectorAll('[data-s-tab]').forEach((b) => (b.onclick = () => { closeSheet(true); go(b.dataset.sTab); }));
    box.querySelectorAll('[data-s-push]').forEach((b) => (b.onclick = () => { closeSheet(true); push(b.dataset.sPush); }));
  };
  sheet(`<div class="hdr"><span style="width:70px"></span><h3>Suchen</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    <div class="group"><div class="row"><input data-q type="search" enterkeyhint="search" placeholder="Rezepte, Vorrat, Einkauf …" style="text-align:left;font-size:17px" autocomplete="off"></div></div>
    <div data-res></div>`, (sh) => {
    const inp = sh.querySelector('[data-q]');
    inp.value = ui.lastSearch || '';
    inp.oninput = () => { ui.lastSearch = inp.value; draw(sh); };
    inp.onkeydown = (e) => { if (e.key === 'Enter') inp.blur(); };
    draw(sh); setTimeout(() => inp.focus(), 50);
  });
}


// ---------------- Icons im Apple-Stil (statt Emojis) ----------------
// Umriss-Icons mit gleicher Strichstärke, in der Textfarbe; Produkte als farbige Kacheln wie in den iOS-Einstellungen.
const UI_ICONS = { '⭐': 'star', '✨': 'sparkles', '🛒': 'shopping-cart', '🏷️': 'tag', '🏷': 'tag', '🎙️': 'mic', '🎙': 'mic', '💬': 'message-circle-more', '📆': 'calendar-check', '🧾': 'receipt-text',
  '🔁': 'repeat', '🔥': 'flame', '💡': 'lightbulb', '⚡': 'zap', '💪': 'dumbbell', '🔑': 'key-round', '🍂': 'leaf', '🎯': 'target', '📅': 'calendar', '📸': 'camera', '📷': 'camera', '🌱': 'sprout',
  '🔍': 'search', '🔎': 'search', '👨': 'user', '👩': 'user', '👧': 'baby', '♥': 'heart', '♡': 'heart', '🧺': 'shopping-basket', '⚠️': 'triangle-alert', '⚠': 'triangle-alert', '✅': 'circle-check',
  '🥦': 'carrot', '🍔': 'sandwich', '🍲': 'cooking-pot', '🍳': 'chef-hat', '🛠': 'wrench', '🛠️': 'wrench', '💌': 'mail', '💾': 'save', '✏️': 'pencil', '✏': 'pencil', '🧭': 'compass', '🧠': 'brain',
  '🖼': 'image', '🖼️': 'image', '🧊': 'refrigerator', '📋': 'clipboard-list', '✍️': 'pencil', '🔓': 'lock-open', '🤖': 'bot', '🔌': 'plug', '🍽': 'utensils', '🍽️': 'utensils', '🔧': 'wrench',
  '🚫': 'ban', '👎': 'thumbs-down', '🎉': 'party-popper', '👋': 'hand', '🏡': 'house', '🆕': 'sparkles', '📦': 'package' };
const UI_RE = new RegExp(`(${Object.keys(UI_ICONS).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\uFE0F?(\u200D[\u{1F300}-\u{1FAFF}])*`, 'gu');
function iconize(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (UI_RE.test(n.data) && !n.parentElement?.closest('option,select,textarea,title,script,style,.no-ic') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
  const hits = []; while (w.nextNode()) hits.push(w.currentNode);
  for (const n of hits) {
    UI_RE.lastIndex = 0;
    const span = document.createElement('span'); span.className = 'icw';
    span.innerHTML = esc(n.data).replace(UI_RE, (m, k) => IC(UI_ICONS[k], `ic-${UI_ICONS[k]}`));
    n.replaceWith(...span.childNodes);
  }
}
new MutationObserver((recs) => { for (const r of recs) for (const n of r.addedNodes) { if (n.nodeType === 1) iconize(n); else if (n.nodeType === 3 && n.parentElement) iconize(n.parentElement); } })
  .observe(document.documentElement, { childList: true, subtree: true });

const CAT_STYLE = { 'Obst & Gemüse': ['#34c759', 'carrot'], 'Fleisch & Fisch': ['#ff3b30', 'drumstick'], 'Kühlregal': ['#007aff', 'milk'], 'Tiefkühl': ['#32ade6', 'snowflake'],
  'Trocken': ['#ff9500', 'wheat'], 'Konserven': ['#a2845e', 'amphora'], 'Brot': ['#c08a4b', 'croissant'], 'Getränke': ['#5856d6', 'cup-soda'], 'Snacks': ['#ff2d55', 'cookie'], 'Haushalt': ['#8e8e93', 'spray-can'], 'Sonstiges': ['#8e8e93', 'shopping-basket'] };
const GLYPH_WORDS = [[/apfel|äpfel|apfelmark/i, 'apple'], [/banane/i, 'banana'], [/zitrone|limette|orange|mandarine/i, 'citrus'], [/traube/i, 'grape'], [/kirsch|beere/i, 'cherry'], [/salat|spinat|rucola|kohl|lauch|kräuter/i, 'leaf'],
  [/rind|steak|hack/i, 'beef'], [/lachs|fisch|thunfisch|garnele/i, 'fish'], [/wiener|wurst|schinken|salami/i, 'ham'], [/\bei(er)?\b/i, 'egg'], [/linsen|bohnen|kichererbsen|erbsen/i, 'bean'],
  [/pizza|flammkuchen/i, 'pizza'], [/brot|brötchen|toast|wrap|baguette/i, 'sandwich'], [/bier|desperados|radler/i, 'beer'], [/wein|glühwein|sekt/i, 'wine'], [/kaffee/i, 'coffee'],
  [/chips|locken|flips|popcorn|brezel/i, 'popcorn'], [/schoko|bonbon|gummi|süß/i, 'candy'], [/eis\b|eiscreme/i, 'ice-cream-cone'], [/keks|kuchen|pudding/i, 'cookie'], [/suppe|brühe|soße|sauce/i, 'soup']];
const EMO_CAT = { '🥛': 'Kühlregal', '🍕': 'Tiefkühl', '🍎': 'Obst & Gemüse', '🥨': 'Snacks', '🍫': 'Snacks', '🍨': 'Snacks', '🍺': 'Getränke', '🍷': 'Getränke', '🧃': 'Getränke', '☕': 'Getränke', '🍵': 'Getränke',
  '🍞': 'Brot', '🧀': 'Kühlregal', '🥓': 'Fleisch & Fisch', '🍗': 'Fleisch & Fisch', '🐟': 'Fleisch & Fisch', '🥚': 'Kühlregal', '🍝': 'Trocken', '🍚': 'Trocken', '🥔': 'Obst & Gemüse', '🍅': 'Obst & Gemüse', '🍌': 'Obst & Gemüse', '🥬': 'Obst & Gemüse', '🧴': 'Haushalt' };
/** Produkt als farbige Kachel mit Linien-Icon (Abteilung bestimmt die Farbe). */
function prodIcon(name, big = false) {
  const p = L.productOf(name); const cat = p?.cat || EMO_CAT[L.emojiFor(name)] || 'Sonstiges';
  const [c, g0] = CAT_STYLE[cat] || CAT_STYLE.Sonstiges; const g = (GLYPH_WORDS.find(([re]) => re.test(name)) || [])[1] || g0;
  return `<span class="ptile${big ? ' big' : ''}" style="--c:${c}">${IC(g)}</span>`;
}

// ---------------- Chat „Frag Claude“ ----------------
const chatReady = () => (S.settings.ai.provider === 'claude' && !!S.settings.ai.key) || proxyActive();
/** Kompakter Stand der Familie für Claude (ohne Gewicht oder andere private Angaben). */
function chatContext() {
  const d = today();
  const plan = S.plan.filter((e) => e.date >= d).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 20)
    .map((e) => `${e.date} ${e.slot}: ${L.recipeById(e.recipeId)?.name || '?'}${e.cooked ? ' (gekocht)' : ''}${e.leftover ? ' (Reste)' : ''}`);
  const sp = shopPlan(S.shopping);
  const recipes = RECIPES.filter((r) => !(S.avoid || []).includes(r.id)).map((r) => { const t = L.recipeTags(r);
    return `${r.id} | ${r.name} | ${r.meal} | ${r.kcal} kcal | ${r.time} Min | ${[t.vegan ? 'vegan' : t.veggie ? 'vegetarisch' : 'Fleisch', r.kid ? 'Kind' : '', ...L.cuisinesOf(r).filter((c) => !GENERIC_CUISINES.includes(c)).map(L.cuisineLabel), r.reheat ? 'vorkochen' : '', favsAll().includes(r.id) ? 'Lieblingsgericht' : ''].filter(Boolean).join(', ')} | ${r.ing.map(([n]) => n).join(', ')}`; });
  return `Heute: ${dayName(d, true)} (${d}), ${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr.
VORRAT (${S.pantry.length}): ${S.pantry.map((i) => `${i.name} ${L.fmtQty(i.qty, i.unit)}`).join('; ') || 'leer'}
EINKAUFSLISTE offen: ${S.shopping.filter((i) => !i.checked).map((i) => `${i.name} ${L.fmtQty(i.qty, i.unit)}${usesOf(i).length ? ` (für ${usesOf(i).map((id) => L.recipeById(id).name).join(', ')})` : ''}`).join('; ') || 'leer'}. Geschätzt ${eur(sp.total)}, günstigste Läden: ${sp.order.map((k) => STORES[k].name).join(', ')}.
MERKLISTE: ${(S.watch || []).map((w) => w.name + (w.result?.price ? ` (${eur(w.result.price)} bei ${w.result.store})` : '')).join('; ') || 'leer'}
WOCHENPLAN ab heute: ${plan.join('; ') || 'nichts geplant'}
MÖGEN WIR NICHT: ${S.family.dislikes || '-'}
CHEAT DAY: ${cheatOn() ? `${WEEKDAYS[S.settings.cheatDay]} (Fertigpizza, Pommes & Co. erlaubt, zählt nicht)` : 'keiner'}
LIEBLINGSKÜCHEN: ${tasteText() || 'noch nicht angegeben'}
REZEPTE (id | Name | Art | kcal | Zeit | Merkmale | Zutaten):
${recipes.join('\n')}`;
}

function chatActions(text) {
  const m = /AKTIONEN:\s*(\[[\s\S]*\])\s*$/.exec(text);
  let acts = [];
  if (m) { try { acts = JSON.parse(m[1]); } catch { acts = []; } }
  const clean = (m ? text.slice(0, m.index) : text).trim();
  acts = (Array.isArray(acts) ? acts : []).map((a) => { if (a?.typ !== 'neues_rezept') return a; const r = L.parseCustomRecipes({ rezepte: [a.rezept] })[0]; return r ? { typ: 'neues_rezept', r } : null; })
    .filter((a) => a && ((a.typ === 'rezept' || a.typ === 'einplanen') ? L.recipeById(a.id) : a.typ === 'einkauf' ? !!L.findProduct(a.name) || !!a.name : a.typ === 'neues_rezept')).slice(0, 3);
  return { text: clean, acts };
}
const mdLite = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');

/** Tagauswahl im Chat: zeigt, was schon geplant ist, und ersetzt es beim Tippen. */
function chatDayPick(i, k) {
  const h = new Date().getHours(); let d = today(); const rows = [];
  for (let n = 0; n < 7; n++, d = nextDay(d)) for (const slot of ['Mittag', 'Abend']) {
    if (n === 0 && ((slot === 'Mittag' && h >= 14) || h >= 21)) continue;
    const e = S.plan.find((x) => x.date === d && x.slot === slot && !x.cooked); const cur = e && L.recipeById(e.recipeId);
    rows.push(`<button class="cdp ${cur ? 'busy' : ''}" data-rc="${i}|${k}|day:${d}:${slot}"><b>${n === 0 ? 'Heute' : dayName(d)} ${slot}</b><small>${cur ? `ersetzt ${esc(cur.name)}` : 'frei'}</small></button>`);
  }
  return `<div class="chat-days">${rows.join('')}</div>`;
}

function chatSheet() {
  ui.chat ||= [];
  const draw = (sh) => {
    const box = sh.querySelector('[data-msgs]');
    box.innerHTML = (ui.chat.length ? '' : `<div class="bubble ai">Hallo! Frag mich alles zu Vorrat, Einkauf, Wochenplan und Rezepten. Zum Beispiel:</div>
      <div class="chat-sug">${['Wo ist Hummus?', 'Was koche ich heute?', 'Was muss diese Woche weg?', 'Wie viel kostet der Einkauf?'].map((q) => `<button class="chip" data-ask="${esc(q)}">${esc(q)}</button>`).join('')}</div>`)
      + ui.chat.map((m, i) => m.role === 'user' ? `<div class="bubble me">${esc(m.shown || m.content)}</div>`
        : `<div class="bubble ai">${mdLite(m.shown)}${m.acts?.length ? `<div class="chat-acts">${m.acts.map((a, k) => { const r = L.recipeById(a.id);
          if (a.typ === 'neues_rezept' || a.typ === 'rezept') { const r = a.typ === 'rezept' ? L.recipeById(a.id) : a.r; const m = L.recipeMatch(r, S.pantry, S.family.servings);
            return `<div class="chat-new">${r.photo && a.typ === 'neues_rezept' ? `<img class="chat-thumb" src="${esc(r.photo)}" alt="">` : ''}<b>${esc(r.emoji)} ${esc(r.name)}</b><small>${r.kcal} kcal · ${r.time} Min · ${m.missing.length ? `${m.items.length - m.missing.length} von ${m.items.length} Zutaten im Vorrat` : 'alles im Vorrat ✓'}${a.typ === 'neues_rezept' ? ' · ✨ neu' : ''}</small>
              ${a.pick && !a.planned ? chatDayPick(i, k) : ''}
              <div class="rc-btns"><button class="btn small secondary" data-rc="${i}|${k}|view">Ansehen</button><button class="btn small secondary" data-rc="${i}|${k}|plan" ${a.planned ? 'disabled' : ''}>${a.planned ? `✓ ${esc(a.planned)}` : a.pick ? 'Tag wählen ▾' : '📅 Einplanen'}</button>${m.missing.length ? `<button class="btn small" data-rc="${i}|${k}|shop" ${a.shopped ? 'disabled' : ''}>${a.shopped ? '✓ im Korb' : `🛒 ${m.missing.length} fehlen → Korb`}</button>` : ''}</div></div>`; }
          const label = a.typ === 'rezept' ? `${r.emoji} ${r.name}` : a.typ === 'einplanen' ? `📅 ${r.name} ${a.datum ? `am ${dayName(a.datum)}` : ''} ${a.slot || ''}` : `🛒 ${a.name} auf die Liste`;
          return `<button class="btn small secondary" data-act-i="${i}|${k}" ${a.done ? 'disabled' : ''}>${esc(a.done || label)}</button>`; }).join('')}</div>` : ''}</div>`).join('')
      + (ui.chatBusy ? `<div class="bubble ai"><span class="spinner"></span>${ui.chatNote ? ` ${esc(ui.chatNote)}` : ''}</div>` : '');
    sh.scrollTop = sh.scrollHeight;
    box.querySelectorAll('[data-ask]').forEach((b) => (b.onclick = () => send(sh, b.dataset.ask)));
    box.querySelectorAll('[data-rc]').forEach((b) => (b.onclick = () => {
      const [i, k, what] = b.dataset.rc.split('|'); const a = ui.chat[+i].acts[+k];
      let id = a.typ === 'rezept' ? a.id : a.savedId;
      if (!id) { // neues Rezept erst in die Sammlung übernehmen
        const r = { ...a.r, id: `eigen-${Date.now().toString(36)}`, created: Date.now() };
        commit((st) => { st.myRecipes = [...(st.myRecipes || []), r].slice(-60); }); L.setCustomRecipes(S.myRecipes); a.savedId = id = r.id;
      }
      const r = L.recipeById(id);
      if (what === 'view') { closeSheet(true); return push('rezept', id); }
      if (what === 'plan') { a.pick = !a.pick; return draw(sh); }
      if (what.startsWith('day:')) {
        const [, d, slot] = what.split(':');
        const old = S.plan.filter((e) => e.date === d && e.slot === slot && !e.cooked);
        commit((st) => { st.plan = st.plan.filter((e) => !(e.date === d && e.slot === slot && !e.cooked)); st.plan.push({ id: L.uid(), date: d, slot, recipeId: id, servings: S.family.servings, cooked: false, ...stamp() }); });
        a.pick = false; a.planned = `${d === today() ? 'heute' : dayName(d)} ${slot}`;
        toast(old.length ? `${r.name} statt ${old.map((e) => L.recipeById(e.recipeId)?.name).filter(Boolean).join(', ')}` : `${r.name}: ${a.planned}`);
        return draw(sh);
      }
      if (what === 'plan-auto') {
        const h = new Date().getHours(); let d = today(); const free = (dd, sl) => !S.plan.some((e) => e.date === dd && e.slot === sl);
        let slot = h < 13 && free(d, 'Mittag') ? 'Mittag' : 'Abend'; if (h >= 20 || !free(d, slot)) { d = nextDay(d); while (!free(d, 'Abend')) d = nextDay(d); slot = 'Abend'; }
        commit((st) => { st.plan.push({ id: L.uid(), date: d, slot, recipeId: id, servings: S.family.servings, cooked: false, ...stamp() }); });
        a.planned = true; toast(`${r.name}: ${d === today() ? 'heute' : dayName(d)} ${slot}`);
      }
      if (what === 'shop') {
        const m = L.recipeMatch(r, S.pantry, S.family.servings);
        commit((st) => { st.shopping = L.mergeShopping(st.shopping, m.missing.map((x) => ({ name: x.name, qty: x.need - x.have, for: [id] }))); });
        a.shopped = true; toast(`${m.missing.length} Zutaten im Einkaufskorb`);
      }
      draw(sh);
    }));
    box.querySelectorAll('[data-act-i]').forEach((b) => (b.onclick = () => {
      const [i, k] = b.dataset.actI.split('|').map(Number); const a = ui.chat[i].acts[k];
      if (a.typ === 'rezept') { closeSheet(true); push('rezept', a.id); }
      if (a.typ === 'neues_rezept') {
        const r = { ...a.r, id: `eigen-${Date.now().toString(36)}`, created: Date.now() };
        commit((st) => { st.myRecipes = [...(st.myRecipes || []), r].slice(-60); });
        L.setCustomRecipes(S.myRecipes);
        a.done = '✓ gespeichert'; a.savedId = r.id; toast(`✨ ${r.name} in eurer Sammlung`);
        closeSheet(true); push('rezept', r.id);
      }
      if (a.typ === 'einplanen') {
        const date = /^\d{4}-\d{2}-\d{2}$/.test(a.datum || '') ? a.datum : today(); const slot = a.slot === 'Mittag' ? 'Mittag' : 'Abend';
        commit((st) => { st.plan = st.plan.filter((e) => !(e.date === date && e.slot === slot)); st.plan.push({ id: L.uid(), date, slot, recipeId: a.id, servings: S.family.servings, cooked: false, ...stamp() }); });
        a.done = '✓ eingeplant'; b.disabled = true; b.textContent = a.done; toast(`${L.recipeById(a.id).name}: ${dayName(date)} ${slot}`);
      }
      if (a.typ === 'einkauf') {
        const p = L.findProduct(a.name); const name = p ? L.canonicalName(a.name) : a.name;
        commit((st) => { st.shopping = L.mergeShopping(st.shopping, [{ name, qty: p ? (Number(a.menge) > 10 ? Number(a.menge) : p.pack * (Number(a.menge) || 1)) : 1, unit: p?.unit }], 'sum'); });
        a.done = '✓ auf der Liste'; b.disabled = true; b.textContent = a.done;
      }
    }));
  };
  const send = async (sh, q) => {
    q = String(q || '').trim(); if (!q || ui.chatBusy) return;
    if (!chatReady()) return errorSheet('Kein KI-Zugang', 'Für den Chat braucht ihr einen Claude-Schlüssel (Einstellungen > KI) oder die Freigabe durch den Admin.');
    const me = { role: 'user', content: q, shown: q }; ui.chat.push(me); ui.chatBusy = true; draw(sh);
    try {
      // Link im Text? Auf dem Server auslesen und Tomou den Inhalt mitgeben
      const url = /https?:\/\/[^\s<>"]+/i.exec(q)?.[0];
      let link = null;
      if (url && cloudEnabled && cloud.user && C.readLink) {
        ui.chatNote = 'Ich schaue mir den Link an …'; draw(sh);
        try { link = await C.readLink(url); } catch (e) { link = { error: e.message }; }
        ui.chatNote = null;
        me.content = link.error ? `${q}\n\n[Link konnte nicht gelesen werden: ${link.error}]`
          : `${q}\n\n[Inhalt des Links (${link.source}${link.author ? `, von ${link.author}` : ''}):\nTitel: ${link.title || '-'}\nBeschreibung: ${link.text || '-'}${link.recipe ? `\nRezept-Daten der Seite: ${JSON.stringify({ name: link.recipe.name, zutaten: link.recipe.ingredients, schritte: link.recipe.steps, portionen: link.recipe.servings })}` : ''}]\n`
            + 'Aufgabe: Prüfe, ob darin ein Rezept steckt. Wenn ja, gib es als neues_rezept zurück (Zutaten auf Katalognamen und Menge pro Erwachsenen-Portion umgerechnet, Schritte auf Deutsch). Stehen keine Zutaten drin (z. B. nur ein Video-Titel), sag das kurz und ehrlich und schlag ein dazu passendes Rezept als neues_rezept vor.';
      }
      const msgs = ui.chat.slice(-12).map((m) => ({ role: m.role, content: m.content }));
      const raw = await chatClaude(S.settings.ai, chatSystem(chatContext(), L.catalogForPrompt()), msgs);
      const { text, acts } = chatActions(raw);
      // Rezept aus dem Link: Vorschaubild und Quelle mitnehmen
      if (link && !link.error) for (const a of acts) if (a.typ === 'neues_rezept') { if (link.image) a.r.photo = link.image; a.r.source = { url: link.url, by: link.author ? `@${link.author.replace(/^@/, '')} auf ${link.source}` : link.source }; }
      ui.chat.push({ role: 'assistant', content: raw, shown: text || '…', acts });
    } catch (e) { ui.chat.push({ role: 'assistant', content: 'Fehler', shown: `⚠️ ${e.message}`, acts: [] }); ui.chat = ui.chat.filter((m, i, a) => !(m.content === 'Fehler' && i < a.length - 1)); }
    ui.chatBusy = false;
    if (document.body.contains(sh)) draw(sh);
  };
  sheet(`<div class="hdr"><button data-new style="color:var(--blue)">Neu</button><h3>💬 Frag Tomou</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    <div data-msgs class="chat"></div>
    <form class="chat-in" data-chatform><input data-q placeholder="Frage stellen …" autocomplete="off" enterkeyhint="send"><button class="btn small" type="submit">Senden</button></form>`, (sh) => {
    sh.classList.add('chat-sheet');
    draw(sh);
    sh.querySelector('[data-new]').onclick = () => { ui.chat = []; draw(sh); };
    sh.querySelector('[data-chatform]').onsubmit = (e) => { e.preventDefault(); const i = sh.querySelector('[data-q]'); const q = i.value; i.value = ''; send(sh, q); };
  });
}

// ---------------- Preisverlauf ----------------
function logPrice(s, name, store, price, date, src, extra = {}) {
  s.priceLog ||= [];
  // gleicher Tag + Laden: nur den neuesten Preis behalten
  s.priceLog = s.priceLog.filter((x) => !(x.name === name && x.store === store && x.date === date));
  s.priceLog.push({ name, store, price, date: date || today(), src, ...(extra.n > 1 ? { n: extra.n } : {}), ...(extra.save > 0 ? { save: extra.save } : {}) });
}
const priceHist = (name) => (S.priceLog || []).filter((x) => x.name === name || L.kindOf(x.name) === L.kindOf(name)).sort((a, b) => a.date.localeCompare(b.date));
function lastPaid(name) { const h = priceHist(name).filter((x) => x.src === 'bon'); return h[h.length - 1] || null; }
function priceHistoryHtml(name) {
  const h = priceHist(name);
  if (!h.length) return '<p class="footnote">Noch kein Preisverlauf. Er entsteht mit jedem Kassenzettel oder wenn ihr einen Preis korrigiert.</p>';
  const fd = (d) => new Date(d + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit' });
  const first = h[0].price, last = h[h.length - 1].price, diff = last - first;
  const chart = h.length >= 2 ? CH.line('Preisverlauf', `${diff > 0.005 ? '▲' : diff < -0.005 ? '▼' : '='} ${eur(Math.abs(diff))} seit ${fd(h[0].date)}`, h.slice(-20).map((x) => ({ label: `${fd(x.date)} ${STORES[x.store]?.name || x.store}`, value: x.price })), { unit: ' €', dec: 2 }) : '';
  return `${chart}<div class="group plain" style="margin-top:8px">${h.slice(-8).reverse().map((x) => `<div class="row"><div class="main">${fd(x.date)} · ${STORES[x.store]?.name || esc(x.store)}<div class="s">${x.src === 'bon' ? '🧾 Kassenzettel' : '✏️ von Hand'}</div></div><span class="val">${eur(x.price)}</span></div>`).join('')}</div>`;
}

// ---------------- Einkauf abschließen / Kassenzettel ----------------
/** Vorschau: jeder Artikel einzeln an/aus, Menge anpassbar. Erst "Buchen" ändert Vorrat, Liste und (beim Bon) die bestätigten Preise. */
function finishSheet(items, { store = null, title = 'Einkauf abschließen', date = null, receipt = false, ask = false, focusIn = [], bought = [] } = {}) {
  // Nachfrage nach dem Bon: Ersatz erkennen (gleiche Abteilung, gekauft, aber nicht auf der Liste), z. B. Hähnchenbrust statt Putenbrust
  const candOf = (n) => { const cat = L.productOf(n)?.cat; return cat ? bought.filter((b) => L.productOf(b)?.cat === cat && L.kindOf(b) !== L.kindOf(n) && !S.shopping.some((i) => L.kindOf(i.name) === L.kindOf(b))) : []; };
  const st = items.map((x) => { const c = ask ? candOf(x.name) : []; return { ...x, on: !ask, sub: c.length === 1 && L.productOf(x.name)?.cat === 'Fleisch & Fisch' ? c[0] : '' }; }); // Vorauswahl nur bei Fleisch/Fisch (Pute → Hähnchen), sonst Auswahl von Hand
  const draw = (sh) => {
    sh.querySelector('[data-list]').innerHTML = st.map((it, i) => `<div class="row"><button class="check ${it.on ? 'on' : ''}" data-tog="${i}"></button>
      <div class="main"><div class="t">${prodIcon(it.name)}${esc(it.name)}</div><div class="s">${it.bon ? `Bon: ${esc(it.bon)}` : ''}${it.price ? `${it.bon ? ' · ' : ''}${eur(it.price)}` : ''}${it.shopId ? (it.bon ? ' · ' : '') + 'von der Liste' : it.bon ? '' : ''}${!it.known && it.known !== undefined ? ' · neu, ohne Preis' : ''}</div>${ask && candOf(it.name).length ? `<select data-sub="${i}" class="subsel"><option value="">nicht ersetzt</option>${candOf(it.name).map((n) => `<option ${it.sub === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${it.sub ? `<div class="s" style="color:var(--green,#34c759)">↪ ersetzt durch ${esc(it.sub)}, Rezepte im Plan werden umgestellt</div>` : ''}` : ''}</div>
      <input inputmode="decimal" data-q="${i}" value="${Math.round(it.qty * 10) / 10}" style="max-width:66px"><span class="val">${it.unit}</span></div>`).join('');
    sh.querySelectorAll('[data-tog]').forEach((b) => (b.onclick = () => { st[b.dataset.tog].on = !st[b.dataset.tog].on; draw(sh); }));
    sh.querySelectorAll('[data-q]').forEach((i) => (i.onchange = () => { st[i.dataset.q].qty = Number(i.value.replace(',', '.')) || 0; }));
    sh.querySelectorAll('[data-sub]').forEach((sel) => (sel.onchange = () => { st[sel.dataset.sub].sub = sel.value; if (sel.value) st[sel.dataset.sub].on = false; draw(sh); }));
    const subs = st.filter((x) => x.sub).length;
    if (ask && subs && !st.some((x) => x.on)) { sh.querySelector('[data-book]').textContent = `Übernehmen (${subs} ersetzt)`; return; }
    const nOn = st.filter((x) => x.on).length; sh.querySelector('[data-book]').textContent = ask && !nOn ? 'Nichts davon gekauft' : `${nOn} Artikel in den Vorrat`;
  };
  const sum = items.reduce((a, x) => a + (x.price || 0), 0);
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${title}</h3><span style="width:70px"></span></div>
    ${store || sum ? `<p class="footnote" style="margin:0 0 8px">${store ? `${STORES[store].name}` : ''}${sum ? `${store ? ' · ' : ''}Summe ${eur(sum)}` : ''}${store ? ' · Preise werden als „von euch bestätigt“ gespeichert' : ''}</p>` : ''}
    <div class="group" data-list></div>
    <p class="footnote">${ask ? 'Diese Artikel hattest du abgehakt, sie stehen aber nicht auf dem Kassenzettel. Tipp an, was du trotzdem gekauft hast (z. B. in einem anderen Laden). Der Rest bleibt auf der Liste.' : 'Antippen nimmt einen Artikel raus. Mengen sind änderbar. Was gebucht wird, verschwindet von der Einkaufsliste.'}</p>
    <div class="btns"><button class="btn" data-book></button></div>`, (sh) => {
    draw(sh);
    sh.querySelector('[data-book]').onclick = () => {
      const chosen = st.filter((x) => x.on && x.qty > 0);
      const swaps = st.filter((x) => x.sub && !x.on);
      if (swaps.length) {
        const changed = new Set();
        commit((s) => {
          const gone = new Set(swaps.map((x) => x.shopId));
          s.shopping = s.shopping.filter((i) => !gone.has(i.id));
          for (const e of s.plan.filter((e) => !e.cooked && !e.leftover)) {
            const r = L.recipeById(e.recipeId); if (!r) continue;
            for (const x of swaps) { const k = L.kindOf(x.name); if (r.ing.some(([n]) => n === k)) { e.swap = { ...(e.swap || {}), [k]: L.kindOf(x.sub) }; changed.add(r.name); } }
          }
        });
        toast(changed.size ? `${[...changed].slice(0, 2).join(', ')}: jetzt mit ${swaps.map((x) => x.sub).join(', ')}` : `Ersetzt: ${swaps.map((x) => x.sub).join(', ')}`);
        if (!chosen.length) { closeSheet(true); const left = new Set(st.filter((x) => !x.on && !x.sub).map((x) => x.shopId)); if (left.size) commit((s) => { s.shopping = s.shopping.map((i) => left.has(i.id) ? { ...i, checked: false } : i); }); if (aiReady() && focusIn.length) setTimeout(() => claudeRecipes(focusIn), 900); return; }
      }
      if (!chosen.length && ask) { const ids = new Set(st.map((x) => x.shopId)); closeSheet(true); commit((s) => { s.shopping = s.shopping.map((i) => ids.has(i.id) ? { ...i, checked: false } : i); }); toast('Bleibt auf der Liste'); if (aiReady() && focusIn.length) setTimeout(() => claudeRecipes(focusIn), 700); return; }
      if (!chosen.length) return toast('Nichts ausgewählt');
      closeSheet(true);
      const kinds = new Set(chosen.map((x) => L.kindOf(x.name)));
      const ids = new Set(chosen.map((x) => x.shopId).filter(Boolean));
      commit((s) => {
        s.pantry = L.addToPantry(s.pantry, chosen.map(({ name, qty, unit }) => ({ name, qty, unit })));
        // Von der Liste: genau diese Einträge; vom Bon: passende Artikel (auch Sorten, z. B. Feldsalat für Blattsalat)
        s.shopping = s.shopping.filter((i) => !(ids.has(i.id) || (!ids.size && kinds.has(L.kindOf(i.name)))));
        if (store) for (const x of chosen) if (x.perPack && L.productOf(x.name)) { s.settings.priceOverrides[x.name] = { ...(s.settings.priceOverrides[x.name] || {}), [store]: x.perPack }; logPrice(s, x.name, store, x.perPack, date, 'bon', { n: x.packs, save: x.save }); }
      });
      toast(`${chosen.length} Artikel im Vorrat ✓`);
      // Neu Gekauftes: Claude schreibt gleich frische Rezeptideen dazu (keine Wiederholungen)
      const FRESH = ['Obst & Gemüse', 'Fleisch & Fisch', 'Kühlregal', 'Tiefkühl'];
      const known = [...new Set(chosen.filter((x) => L.productOf(x.name)).map((x) => L.canonicalName(x.name)))];
      const focus = [...new Set([...focusIn, ...known.filter((n) => FRESH.includes(L.productOf(n).cat)), ...known.filter((n) => !FRESH.includes(L.productOf(n).cat))])].slice(0, 4);
      // Kassenzettel schließt den Einkauf ab: Abgehaktes, das nicht auf dem Bon stand, kurz nachfragen
      const skipped = new Set(st.filter((x) => !x.on).map((x) => L.kindOf(x.name)));
      const rest = receipt ? S.shopping.filter((i) => i.checked && !skipped.has(L.kindOf(i.name))) : []; // abgewählte Bonzeilen: komplett ignorieren
      if (rest.length) return setTimeout(() => finishSheet(rest.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit, shopId: i.id })), { title: 'Auch gekauft?', ask: true, focusIn: focus, bought: chosen.map((x) => x.name) }), 450);
      if (aiReady() && focus.length) setTimeout(() => claudeRecipes(focus), 700);
      else if (chosen.length <= 6) afterAdd(chosen.map((x) => x.name)); // großer Einkauf: keine Extra-Karte, die Startseite zeigt sie
    };
  });
}

async function receiptFlow(file) {
  if (!chatReady()) return errorSheet('Kein KI-Zugang', 'Den Kassenzettel liest Tomou. Dafür braucht ihr einen Claude-Schlüssel (Einstellungen > KI) oder die Freigabe durch den Admin.');
  toast('🧾 Tomou liest den Kassenzettel …');
  try {
    const j = await readReceipt(file, S.settings.ai);
    const r = L.receiptItems(j);
    if (!r.items.length) throw new Error('Auf dem Foto wurden keine Artikel erkannt. Bitte den Bon gerade und ganz aufs Bild nehmen.');
    finishSheet(r.items, { store: r.store, date: /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') && r.date <= today() ? r.date : today(), title: `🧾 ${r.items.length} Artikel erkannt`, receipt: true });
  } catch (e) { errorSheet('Kassenzettel nicht gelesen', e.message); }
}

// ---------------- 4 Schritte voraus ----------------
/** Nach dem Eintragen: passende nächste Mahlzeiten zeigen (nur wenn gerade kein anderes Fenster offen ist). */
function afterAdd(names) {
  const list = [...new Set(names)].filter(Boolean);
  if (!list.length) return;
  setTimeout(() => { if (!document.querySelector('.sheet') && !ui.analyzing) aheadSheet(list); }, 1100);
}

/** Was ist neu oder muss bald weg? */
function freshItems() {
  return S.pantry.map((i) => ({ i, f: L.freshness(i, Date.now(), S.pantry) })).filter(({ f }) => f.isNew || (f.left != null && f.left <= 2))
    .sort((a, b) => (a.f.left ?? 99) - (b.f.left ?? 99));
}

function aheadCard() {
  const fr = freshItems();
  if (!fr.length) return '';
  const { meals } = L.nextMeals({ pantry: S.pantry, plan: S.plan, servings: S.family.servings, focus: fr.slice(0, 4).map(({ i }) => i.name), recent: recentIds(), avoid: S.avoid || [] });
  if (!meals.length) return '';
  const soon = fr.filter(({ f }) => f.left != null && f.left <= 2).map(({ i }) => i.name);
  const neu = fr.filter(({ f }) => f.isNew).map(({ i }) => i.name).filter((n) => !soon.includes(n));
  const list = (a) => a.slice(0, 3).map(esc).join(', ') + (a.length > 3 ? ` +${a.length - 3}` : '');
  const sub = [soon.length ? `Bald verbrauchen: ${list(soon)}` : '', neu.length ? `Neu: ${list(neu)}` : ''].filter(Boolean).join(' · ');
  return `<button class="card mt ahead" data-act="ahead"><span class="ahead-ic">🧭</span><span class="ahead-tx"><b>${meals.length} Mahlzeiten vorbereitet</b><small>${sub}</small></span><span class="ahead-go">›</span></button>`;
}

function aheadSheet(focus = freshItems().map(({ i }) => i.name)) {
  focus = [...new Set(focus)].slice(0, 6);
  const { meals, covered } = L.nextMeals({ pantry: S.pantry, plan: S.plan, servings: S.family.servings, focus, recent: recentIds(), avoid: S.avoid || [] });
  if (!meals.length) return toast('Die nächsten Mahlzeiten sind schon geplant');
  const lost = focus.filter((f) => !covered.includes(L.kindOf(f)));
  const on = meals.map(() => true);
  const when = (m) => `${m.date === today() ? 'Heute' : dayName(m.date)} · ${m.slot}`;
  const draw = (sh) => {
    sh.querySelector('[data-list]').innerHTML = meals.map((m, i) => { const r = m.recipe; return `<button class="row" data-tog="${i}" style="width:100%;text-align:left;${on[i] ? '' : 'opacity:.45'}">
      <span class="check ${on[i] ? 'on' : ''}"></span>
      <div class="em" style="position:relative;overflow:hidden;width:44px;height:44px;border-radius:10px;display:grid;place-items:center;font-size:22px;flex:none;background:linear-gradient(135deg,${grad(r.id).join(',')})">${r.emoji}<img data-rimg="${r.id}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0"></div>
      <div class="main"><div class="s">${when(m)}</div><div class="t">${esc(r.name)}</div><div class="s">${r.kcal} kcal · ${r.time} Min${m.uses.length ? ` · 🆕 ${esc(m.uses.join(', '))}` : ''} · ${m.missing.length ? `🛒 ${m.missing.length} fehlt` : '✓ alles da'}</div></div></button>`; }).join('');
    sh.querySelectorAll('[data-tog]').forEach((b) => (b.onclick = () => { on[b.dataset.tog] = !on[b.dataset.tog]; draw(sh); }));
    sh.querySelector('[data-plan]').textContent = `${on.filter(Boolean).length} Mahlzeiten einplanen`;
    hydrateImages(sh);
  };
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Später</button><h3>4 Schritte voraus</h3><span style="width:60px"></span></div>
    <p class="footnote" style="margin:0 0 10px">${focus.length ? `Mit ${esc(focus.join(', '))}: ` : ''}eure nächsten freien Mahlzeiten. Antippen nimmt ein Gericht raus.</p>
    <div class="group" data-list></div>
    ${lost.length ? `<p class="footnote">Für ${esc(lost.join(', '))} gibt es in der Sammlung noch kein passendes Gericht.</p>` : ''}
    <div class="btns"><button class="btn" data-plan></button>
    ${aiReady() ? `<button class="btn secondary" data-ai>✨ 4 neue Rezepte ${focus.length ? `mit ${esc(focus.slice(0, 2).join(' und '))} ` : ''}von Tomou</button>` : ''}</div>`, (sh) => {
    draw(sh);
    sh.querySelector('[data-plan]').onclick = () => {
      const entries = meals.filter((_, i) => on[i]).map((m) => ({ id: L.uid(), date: m.date, slot: m.slot, recipeId: m.recipe.id, servings: S.family.servings, cooked: false, ...stamp() }));
      if (!entries.length) return toast('Nichts ausgewählt');
      closeSheet(true);
      commit((s) => { s.plan.push(...entries); });
      const delta = L.shoppingDelta(entries, S.pantry, S.shopping);
      toast(`${entries.length} Mahlzeiten geplant`);
      setTimeout(() => shopSuggestSheet(delta, 'Für eure nächsten Mahlzeiten', entries.length, 0, {}, entries), 380);
    };
    sh.querySelector('[data-ai]')?.addEventListener('click', () => { closeSheet(true); claudeRecipes(focus); });
  });
}

/** Claude schreibt 4 Rezepte mit den neuen Sachen; sie kommen in eure Sammlung (✨) und werden gleich vorgeschlagen. */
async function claudeRecipes(focus) {
  if (ui.aiRecipes) return toast('Tomou schreibt schon, einen Moment …');
  ui.aiRecipes = true; toast('✨ Tomou schreibt 4 Rezepte, das dauert etwa 20 Sekunden …');
  try {
    const prompt = customRecipePrompt({ focus, pantry: S.pantry.map((i) => i.name).join(', '), catalog: L.catalogForPrompt(),
      people: `${S.family.members.map((m) => m.name).join(', ')} und ein Kind (4)`, dislikes: S.family.dislikes, taste: tasteText(), exclude: [...new Set([...RECIPES.filter((r) => r.custom).map((r) => r.name).slice(-20), ...S.history.slice(-15).map((h) => L.recipeById(h.recipeId)?.name).filter(Boolean)])] });
    const j = extractJson(await askClaude(S.settings.ai, prompt), 'rezepte');
    const list = L.parseCustomRecipes(j);
    if (!list.length) throw new Error('Tomou hat keine brauchbaren Rezepte geliefert. Bitte noch einmal versuchen.');
    commit((s) => { s.myRecipes = [...(s.myRecipes || []), ...list].slice(-60); });
    L.setCustomRecipes(S.myRecipes);
    toast(`✨ ${list.length} neue Rezepte in eurer Sammlung`);
    setTimeout(() => aheadSheet(focus), 400);
  } catch (e) { errorSheet('Rezepte konnten nicht erstellt werden', e.message); }
  finally { ui.aiRecipes = false; }
}

/** Diagramme fürs Dashboard: Kalorien der Woche, Mischung, Gewicht, Einkauf je Laden. */
function dashCharts(m, st, plan) {
  const days = L.weekDates(0);
  const entries = S.plan.filter((e) => days.includes(e.date));
  const kcal = days.map((d) => dayKcal(d, m));
  const target = st.t?.target || null;
  const planned = kcal.filter((k, i) => k > 0 && !L.isCheatDay(days[i], S.settings.cheatDay));
  const avg = planned.length ? Math.round(planned.reduce((a, b) => a + b, 0) / planned.length) : 0;
  const out = [CH.bars('Kalorien pro Tag', planned.length ? `Ø ${avg.toLocaleString('de-DE')} kcal geplant` : 'noch nichts geplant',
    days.map((d, i) => ({ label: new Date(d + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2), value: kcal[i], hi: d === today(),
      tip: `${dayName(d)}: ${kcal[i].toLocaleString('de-DE')} kcal${L.isCheatDay(d, S.settings.cheatDay) ? ' · 🍕 Cheat Day, zählt nicht' : target ? ` (Ziel ${target})` : ''}` })), { target, unit: ' kcal' })];
  const cooked = entries.filter((e) => !e.leftover).map((e) => L.recipeById(e.recipeId)).filter(Boolean).map(L.recipeTags);
  if (cooked.length) out.push(CH.stack('Mischung der Woche', `${cooked.length} Gerichte`, [
    { label: 'Vegan', value: cooked.filter((t) => t.vegan).length },
    { label: 'Vegetarisch', value: cooked.filter((t) => t.veggie && !t.vegan).length },
    { label: 'Mit Fleisch', value: cooked.filter((t) => !t.veggie).length }]));
  if (m.log.length >= 2) out.push(CH.line(`Gewicht ${m.name && m.name !== 'Ich' ? m.name : ''}`.trim(), `${String(m.log[m.log.length - 1].kg).replace('.', ',')} kg · ` + (st.lost > 0 ? `−${String(st.lost).replace('.', ',')} kg seit Start` : `${m.log.length} Einträge`) + (m.goal ? ` · Ziel ${m.goal} kg` : ''),
    m.log.slice(-12).map((l) => ({ label: new Date(l.date + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }), value: l.kg })), { goal: m.goal, unit: ' kg' }));
  const stores = Object.entries(plan.single || {}).filter(([, v]) => v > 0);
  if (stores.length >= 2 && S.shopping.some((i) => !i.checked)) {
    const min = Math.min(...stores.map(([, v]) => v));
    out.push(CH.hbars('Alles bei einem Laden', plan.total ? `gemischt ≈ ${eur(plan.total)}` : '', stores.sort((a, b) => a[1] - b[1]).map(([k, v]) => ({ label: STORES[k]?.name || k, value: v, hi: v === min, note: v === min ? 'günstigster' : '' })), eur));
  }
  return out.join('');
}

function entryNote(e) {
  if (e.swap && Object.keys(e.swap).length) return ` · mit ${Object.values(e.swap).map(esc).join(', ')}`;
  if (e.leftover) return ' · 🔁 Reste von gestern, aufwärmen';
  if (e.double) return ' · doppelte Menge, Rest für morgen';
  return '';
}

/** Abwechslung unabhängig vom Vorrat: täglich andere Gerichte, die gerade nicht schon oben stehen. */
function ideas(shown) {
  const skip = new Set([...shown.map((x) => x.recipe.id), ...recentIds()]);
  const day = Math.floor(Date.now() / 864e5);
  return L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', favs: favsAll() })
    .filter((x) => !skip.has(x.recipe.id) && !(S.avoid || []).includes(x.recipe.id))
    .map((x) => ({ x, k: ((hash(x.recipe.id) + day * 7919) % 1009) }))
    .sort((a, b) => a.k - b.k).slice(0, 6).map((o) => o.x);
}
function hash(t) { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; }

/** Wer hat das Gericht wann eingetragen? */
const stamp = () => ({ by: member()?.name || '', at: Date.now() });
function agoText(t) {
  if (!t) return 'noch nie';
  const m = Math.round((Date.now() - new Date(t).getTime()) / 60000);
  if (m < 5) return 'gerade aktiv';
  if (m < 60) return `vor ${m} Min.`;
  if (m < 60 * 24) return `vor ${Math.round(m / 60)} Std.`;
  const d = Math.round(m / 1440);
  return d === 1 ? 'gestern' : `vor ${d} Tagen`;
}
const whenText = (t) => new Date(t).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Start-Hilfe für neue Familien: drei Schritte bis zur ersten Woche. */
function guideCard() {
  if (localStorage.getItem('essen-guide-hidden')) return '';
  const week = L.weekDates(0);
  const steps = [
    ['Vorrat erfassen', 'Foto vom Kühlschrank oder ansagen', S.pantry.length > 0, 'fotos'],
    ['Woche planen', 'Im Wochenplan „Automatisch füllen“', S.plan.some((e) => week.includes(e.date)), 'plan'],
    ['Einkaufen', 'Fehlendes auf die Liste, günstigster Laden', S.shopping.length > 0 || S.history.length > 0, 'einkauf'],
  ];
  if (steps.every((x) => x[2])) return '';
  return `<div class="card mt"><div style="display:flex;justify-content:space-between;align-items:center"><b>In drei Schritten startklar</b><button class="link" data-act="guide-hide" style="font-size:14px">Ausblenden</button></div>
    <div class="group plain" style="margin-top:6px">${steps.map(([t, sub, ok, tab], i) => `<button class="row" data-tab="${tab}" style="width:100%;text-align:left"><span class="check ${ok ? 'on' : ''}" style="display:grid;place-items:center;font-size:13px;color:var(--label2)">${ok ? '' : i + 1}</span><div class="main"><div class="t" style="${ok ? 'text-decoration:line-through;opacity:.6' : ''}">${t}</div><div class="s">${sub}</div></div></button>`).join('')}</div></div>`;
}

/** Wochenplan als Kalenderdatei (iPhone: öffnen und „Alle hinzufügen“). */
function exportIcs() {
  const days = planDays(ui.weekOffset);
  const week = S.plan.filter((e) => days.includes(e.date));
  // Schon übertragene Termine (📆) nicht noch einmal exportieren, sonst stehen sie doppelt im Kalender
  const entries = week.filter((e) => !e.cal).sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));
  if (!week.length) return toast('In dieser Woche ist noch nichts geplant');
  if (!entries.length) return toast('Alles schon im Kalender 📆. Zum erneuten Übertragen: Markierung unten zurücksetzen.');
  const t = (d, hm) => `${d.replace(/-/g, '')}T${hm}00`;
  const escI = (x) => String(x).replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const ev = entries.map((e) => {
    const r = L.recipeById(e.recipeId); if (!r) return '';
    const [a, b] = e.slot === 'Mittag' ? ['1200', '1245'] : ['1830', '1915'];
    const desc = e.leftover ? 'Reste vom Vorabend aufwärmen' : `${r.time} Min. · ${r.kcal} kcal\n${r.ing.map(([n, q]) => `${n}: ${L.fmtQty(L.needQty(n, q, e.servings), L.unitOf(n))}`).join('\n')}`;
    return ['BEGIN:VEVENT', `UID:${e.id}@essensplaner`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART:${t(e.date, a)}`, `DTEND:${t(e.date, b)}`,
      `SUMMARY:${escI((e.leftover ? '🔁 ' : '') + r.name)}`, `DESCRIPTION:${escI(desc)}`,
      ...(e.leftover ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escI('Kochen: ' + r.name)}`, `TRIGGER:-PT${Math.max(15, r.time)}M`, 'END:VALARM']), 'END:VEVENT'].join('\r\n');
  }).filter(Boolean);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Essensplaner//DE', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `essensplan-kw${isoWeek(new Date(days[0] + 'T12:00'))}.ics`;
  document.body.append(a); a.click(); a.remove();
  const ids = new Set(entries.map((e) => e.id)), now = Date.now();
  commit((s) => { for (const e of s.plan) if (ids.has(e.id)) e.cal = now; });
  const skipped = week.length - entries.length;
  toast(`${ev.length} neue Termine${skipped ? `, ${skipped} waren schon drin` : ''}`);
}

function planRow(e) {
  const r = L.recipeById(e.recipeId);
  if (!r) return '';
  return `<button class="row slot ${e.cooked ? 'cooked' : ''}" data-plan-entry="${e.id}">
    <div class="em" style="background:linear-gradient(135deg,${grad(r.id).join(',')})">${r.emoji}<img data-rimg="${r.id}" alt="" style="position:absolute;opacity:0"></div>
    <div class="main"><div class="t">${esc(r.name)}</div><div class="s">${e.slot} · ${r.kcal} kcal${entryNote(e)}${e.cooked ? (e.leftover ? ' · gegessen ✓' : ' · gekocht ✓') : ''}</div></div>
  </button>`;
}

// ---------------- Wochenplan ----------------
VIEWS.plan = () => {
  const days = planDays(ui.weekOffset);
  const kw = isoWeek(new Date(days[0] + 'T12:00'));
  const missing = L.missingForPlan(S.plan.filter((e) => days.includes(e.date)), S.pantry);
  const soon = L.missingForPlan(S.plan.filter((e) => nextDays().includes(e.date)), S.pantry);
  const n = S.settings.shopDays;
  return `
  <div class="navbar">${SEARCH_BTN}<button class="action" data-act="autofill">Automatisch füllen</button></div>
  <h1 class="largetitle">Wochenplan</h1>
  <button class="chip ${S.settings.clever === false ? '' : 'on'}" data-act="toggle-clever" style="margin-bottom:10px">🧠 Clever kochen ${S.settings.clever === false ? 'aus' : 'an'}</button>
  <button class="chip ${cheatOn() ? 'on' : ''}" data-act="cheat-day" style="margin:0 0 10px 6px;display:inline-flex">🍕 Cheat Day${cheatOn() ? `: ${WEEKDAYS[S.settings.cheatDay]}` : ' festlegen'}</button>
  ${S.settings.clever === false ? '' : '<p class="footnote" style="margin:-4px 0 10px">Mittags schnell (⚡ bis 20 Min.). Jeden zweiten Abend doppelt kochen, am nächsten Mittag aufwärmen. Jeden Tag ist etwas für das Kind dabei (⭐).</p>'}
  <div class="navbar" style="margin-bottom:10px"><button class="btn small secondary" data-act="week-prev">‹ Vorher</button><button class="link" data-act="week-today" style="color:inherit;text-align:center"><b>${ui.weekOffset === 0 ? 'Ab heute' : ui.weekOffset === 1 ? 'Nächste 7 Tage' : ui.weekOffset > 0 ? `In ${ui.weekOffset} Wochen` : 'Vergangen'}</b><div class="footnote" style="margin:0">${shortDate(days[0])} – ${shortDate(days[6])}${ui.weekOffset ? ' · zu heute' : ''}</div></button><button class="btn small secondary" data-act="week-next">Nächste ›</button></div>
  ${soon.length ? `<button class="btn" data-act="soon-to-shop" style="margin-bottom:10px">🛒 Einkauf ${n === 1 ? 'heute' : `nächste ${n} Tage`}: ${soon.length} Zutaten</button>` : ''}
  ${missing.length > soon.length ? `<button class="btn secondary" data-act="plan-to-shop" style="margin-bottom:12px">Ganze Woche: ${missing.length} Zutaten auf die Liste</button>` : ''}
  ${weekOverview(days)}
  <div class="week">${days.map((d, i) => `
    <div class="day ${d === today() ? 'today' : ''}" style="animation-delay:${i * 0.04}s">
      <div class="dh"><b>${new Date(d + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long' })}${L.isCheatDay(d, S.settings.cheatDay) ? ' <span class="cheat-badge">🍕 Cheat Day</span>' : ''}</b><span>${new Date(d + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}</span></div>
      ${['Mittag', 'Abend'].map((slot) => {
        const e = S.plan.find((x) => x.date === d && x.slot === slot);
        if (!e) return `<button class="slot" data-pick="${d}|${slot}" data-drop="${d}|${slot}" style="width:100%"><div class="em">＋</div><div class="empty">${slot}: ${slot === 'Abend' && L.isCheatDay(d, S.settings.cheatDay) ? 'Cheat Day, etwas Fertiges?' : 'Gericht wählen'}</div></button>`;
        const r = L.recipeById(e.recipeId);
        return `<button class="slot ${e.cooked ? 'cooked' : ''} ${e.wish?.status === 'pending' ? 'wish' : ''}" data-plan-entry="${e.id}" data-drop="${d}|${slot}" style="width:100%;text-align:left"><div class="em" style="background:linear-gradient(135deg,${grad(r.id).join(',')});position:relative">${r.emoji}<img data-rimg="${r.id}" alt="" style="position:absolute;inset:0;opacity:0"></div><div class="main" style="flex:1;min-width:0"><div class="t" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.name)}</div><div class="s" style="color:var(--label2);font-size:13px">${e.wish?.status === 'pending' ? `<b class="wish-tag">Wunsch von ${esc(kidName(e.wish.kid))}</b> · ` : ''}${slot} · ${e.leftover ? '🔁 Reste von gestern' : `${r.kcal} kcal${r.time <= 20 ? ' · ⚡' : ''}${e.double ? ' · 2× für morgen' : ''}`} ${r.kid ? '· ⭐' : ''}${e.cooked ? ' · ✓' : ''}${e.cal ? ' · 📆' : ''}</div></div></button>`;
      }).join('')}
    </div>`).join('')}</div>
  ${(() => { const wk = S.plan.filter((e) => days.includes(e.date)); const inCal = wk.filter((e) => e.cal).length; return `<div class="btns"><button class="btn secondary" data-act="export-ics">📆 ${inCal && inCal === wk.length ? 'Alles im Kalender' : inCal ? `${wk.length - inCal} neue in den Kalender` : 'Woche in den Kalender'}</button></div>
  ${inCal ? `<p class="footnote center">📆 = schon im Kalender (${inCal}). Wird nicht doppelt übertragen. <button class="link" data-act="cal-reset" style="color:var(--blue)">Markierung zurücksetzen</button></p>` : ''}`; })()}
  <p class="footnote mt">Tipp: Ein Gericht gedrückt halten und auf einen anderen Tag ziehen. Auf ein anderes Gericht gezogen, tauschen beide. „Gekocht“ antippen, dann zieht die App die Zutaten vom Vorrat ab und setzt Leeres auf die Einkaufsliste.</p>`;
};

/** Wochenplan: immer 7 Tage ab heute (rollierend), offset blättert um je 7 Tage vor oder zurück. */
function planDays(offset = 0) {
  const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() + offset * 7);
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return L.isoDate(x); });
}
/** In welchem 7-Tage-Block (ab heute) liegt ein Datum? */
const offsetOf = (date) => Math.floor(Math.round((new Date(date + 'T12:00') - new Date(today() + 'T12:00')) / 864e5) / 7);
const shortDate = (iso) => new Date(iso + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });

/** Die Tage bis zum nächsten Einkauf (heute + shopDays - 1). */
function nextDays() {
  return Array.from({ length: S.settings.shopDays }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return L.isoDate(d); });
}

function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7);
}

// ---------------- Fotos ----------------
VIEWS.fotos = () => {
  const list = photoList.filter((p) => p.kind === 'vorrat');
  const sel = ui.selected.size;
  const ai = S.settings.ai;
  const auto = aiReady();
  const todo = analyzeTargets().length;
  return `
  <div class="navbar"><button class="back" data-tab="vorrat">Vorrat</button>${list.length ? `<button class="action" data-act="select-all">${sel === list.length ? 'Keine' : 'Alle'} auswählen</button>` : ''}</div>
  <h1 class="largetitle">Fotos</h1>
  <p class="subtitle">Kühlschrank, Vorratsschrank, Gefrierfach. Daraus wird euer Vorrat.</p>
  <div class="dropzone" id="drop">
    <div class="icon">📷</div><b>Fotos hinzufügen</b>
    <div style="color:var(--label2);font-size:14px;margin:4px 0 12px">Direkt fotografieren oder aus der Galerie wählen</div>
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
      <label class="btn small" style="display:inline-flex">📸 Kamera<input type="file" accept="image/*" capture="environment" hidden data-upload></label>
      <label class="btn small secondary" style="display:inline-flex">🖼 Galerie<input type="file" accept="image/*" multiple hidden data-upload></label>
    </div>
  </div>
  ${list.length ? `
  <div class="section-h"><h2>${list.length} ${list.length === 1 ? 'Foto' : 'Fotos'}</h2><span class="footnote" style="margin:0">${sel ? `${sel} ausgewählt` : 'Antippen wählt einzelne aus'}</span></div>
  <div class="photos">${list.map((p) => `<button class="ph ${ui.selected.has(p.id) ? 'sel' : ''}" data-photo="${p.id}"><img src="${photoURL.get(p.id) || ''}" alt=""><span class="d">${new Date(p.created).toLocaleDateString('de-DE')}${p.analyzed ? ' · ✓' : ''}</span></button>`).join('')}</div>
  <div class="btns">
    <button class="btn" data-act="analyze">${auto ? `✨ ${todo} Foto${todo === 1 ? '' : 's'} mit ${esc(aiLabel(ai))} analysieren` : '✨ Mit KI analysieren'}</button>
    ${sel ? '<button class="btn danger" data-act="delete-photos">Auswahl löschen</button>' : ''}
  </div>` : `<div class="empty-state"><div class="e">🧊</div>Noch keine Fotos.<br>Mach am besten je ein Foto pro Fach.</div>`}
  <div class="caption">Ohne Foto</div>
  <div class="group">
    <button class="row chev" data-act="voice"><div class="ic" style="background:#ff3b30;color:#fff">🎙️</div><div class="main"><div class="t">Ansagen</div><div class="s">Sag einfach, was ihr habt. Ergänzt nur, was noch fehlt.</div></div></button>
    <button class="row chev" data-act="paste-list"><div class="ic" style="background:#5856d6;color:#fff">📋</div><div class="main"><div class="t">Liste einfügen</div><div class="s">z. B. von ChatGPT, Claude oder getippt</div></div></button>
    <button class="row chev" data-tab="vorrat"><div class="ic" style="background:#34c759;color:#fff">✍️</div><div class="main"><div class="t">Von Hand eintragen</div></div></button>
  </div>
  <p class="footnote">${auto ? `Automatische Analyse mit ${esc(aiLabel(ai))} ist aktiv: Sie startet direkt nach dem Hochladen. Fotos gehen dafür an den Anbieter.` : 'Kostenlos: „Mit KI analysieren“ zeigt dir einen Text zum Kopieren für ChatGPT, Gemini oder Claude. Automatisch geht es mit eigenem API-Schlüssel in den Einstellungen.'} Fotos bleiben sonst nur auf diesem Gerät.</p>`;
};

// ---------------- Vorrat ----------------
VIEWS.vorrat = () => {
  const q = ui.pantryQuery.toLowerCase();
  const items = S.pantry.filter((i) => !q || i.name.toLowerCase().includes(q));
  const groups = {};
  for (const it of items) { const c = L.productOf(it.name)?.cat || 'Sonstiges'; (groups[c] ||= []).push(it); }
  const worth = S.pantry.reduce((t, it) => t + L.valueOf(it.name, it.qty, priceOpts()), 0);
  return `
  <div class="navbar">${SEARCH_BTN}<span style="display:flex;gap:14px;align-items:center"><button class="action" data-tab="fotos" aria-label="Fotos vom Vorrat" style="font-size:22px;line-height:1">📷</button><button class="action" data-act="voice" aria-label="Ansagen" style="font-size:22px;line-height:1">🎙️</button><button class="action" data-act="add-pantry" aria-label="Hinzufügen" style="font-size:28px;line-height:1">＋</button></span></div>
  <h1 class="largetitle">Vorrat</h1>
  ${pricesOff() ? '' : worth > 0 ? `<p class="pantry-worth">Wert im Vorrat <b>≈ ${eur(worth)}</b> <span>${priceMode() === 'manual' ? 'nur eure eigenen Preise' : 'eure Preise vom Kassenzettel, sonst Referenzpreis'}</span></p>` : ''}
  <input class="row" style="background:var(--fill);border-radius:10px;min-height:38px;border:0;outline:none" placeholder="Suchen" value="${esc(ui.pantryQuery)}" data-search>
  ${!S.pantry.length ? `<div class="empty-state"><div class="e">🧺</div>Der Vorrat ist leer.<br>Füge Fotos hinzu oder trage Lebensmittel ein.<div class="btns"><button class="btn" data-tab="fotos">Fotos analysieren</button><button class="btn secondary" data-act="voice">🎙️ Ansagen</button><button class="btn secondary" data-act="add-pantry">Lebensmittel hinzufügen</button></div></div>` : ''}
  ${Object.entries(groups).sort().map(([cat, list]) => `
    <div class="caption">${esc(cat)}</div>
    <div class="group">${list.sort((a, b) => a.name.localeCompare(b.name)).map((it) => {
      const p = L.productOf(it.name);
      const low = p && it.qty < p.pack * 0.25;
      return `<div class="swipe" data-swipe="${it.id}"><button class="swipe-rot" data-swipe-rot="${it.id}">Verdorben</button><button class="swipe-del" data-swipe-del="${it.id}" data-list="pantry">Löschen</button><div class="row"><button class="ic" style="background:var(--fill)" data-edit-pantry="${it.id}">${prodIcon(it.name, true)}</button>
        <button class="main" data-edit-pantry="${it.id}" style="text-align:left"><div class="t">${esc(it.name)}</div>${(() => { const v = L.valueOf(it.name, it.qty, priceOpts()); const lp = lastPaid(it.name); const parts = [low ? '<span style="color:var(--orange)">Fast leer</span>' : '', pricesOff() ? '' : v ? `≈ ${eur(v)}` : '<span class="no-price">Preis ergänzen</span>', lp && !pricesOff() ? `🧾 ${eur(lp.price)} bei ${esc(STORES[lp.store]?.name || lp.store)}` : '']; const t = parts.filter(Boolean).join(' · '); return t ? `<div class="s">${t}</div>` : ''; })()}</button>
        <div class="stepper"><button data-step="${it.id}|-1" aria-label="weniger">−</button><span>${L.fmtQty(it.qty, it.unit)}</span><button data-step="${it.id}|1" aria-label="mehr">+</button></div></div></div>`;
    }).join('')}</div>`).join('')}
  ${S.pantry.length ? '<div class="btns"><button class="btn secondary" data-act="copy-pantry">Vorrat als Text kopieren (für andere KI)</button></div>' : ''}`;
};

// ---------------- Einkauf ----------------
/** Für welche Gerichte wird ein Artikel gebraucht? Gespeicherter Bezug plus kommende Gerichte im Plan. */
function usesOf(it) {
  const k = L.kindOf(it.name);
  const slotN = { Frühstück: 0, Mittag: 1, Abend: 2 };
  const fromPlan = S.plan.filter((e) => e.date >= today() && !e.cooked && !e.leftover).sort((a, b) => a.date.localeCompare(b.date) || (slotN[a.slot] ?? 3) - (slotN[b.slot] ?? 3))
    .map((e) => L.recipeById(e.recipeId)).filter((r) => r && r.ing.some(([n]) => n === it.name || L.kindOf(n) === k)).map((r) => r.id);
  return [...new Set([...fromPlan, ...(it.for || [])])].filter((id) => L.recipeById(id));
}
const shortName = (r) => r.name.replace(/\s+(mit|und|in|an)\s.*$/i, '');

VIEWS.einkauf = () => {
  const all = S.shopping.map((i) => ({ i, u: usesOf(i) }));
  const dishes = [...new Set(all.filter((x) => !x.i.checked).flatMap((x) => x.u))];
  if (ui.shopFor && !dishes.includes(ui.shopFor)) ui.shopFor = null;
  const list = ui.shopFor ? all.filter((x) => x.u.includes(ui.shopFor)).map((x) => x.i) : S.shopping;
  const plan = shopPlan(list);
  const open = list.filter((i) => !i.checked);
  const done = list.filter((i) => i.checked);
  const forRow = (it) => { const u = usesOf(it); return u.length ? `<div class="s for">für ${u.slice(0, 2).map((id) => esc(shortName(L.recipeById(id)))).join(', ')}${u.length > 2 ? ` +${u.length - 2}` : ''}</div>` : ''; };
  const links = (it) => usesOf(it).slice(0, 2).map((id) => { const r = L.recipeById(id); return `<button class="rlink" data-open-recipe="${id}" aria-label="Rezept ${esc(r.name)}">${r.emoji}</button>`; }).join('');
  const seg = `<div class="seg" data-seg>
    <span class="thumb" style="left:${ui.shopView === 'laden' ? '2px' : '50%'};width:calc(50% - 2px)"></span>
    <button data-shopview="laden">Nach Laden</button><button data-shopview="liste">Liste</button></div>`;
  const row = (it, price, offer) => `<div class="swipe" data-swipe="${it.id}"><button class="swipe-del" data-swipe-del="${it.id}">Löschen</button><div class="row ${it.checked ? 'done' : ''}"><button class="check ${it.checked ? 'on' : ''}" data-check="${it.id}" aria-label="abhaken"></button>
    <button class="main" data-edit-shop="${it.id}" style="text-align:left"><div class="t">${esc(it.name)}</div><div class="s">${L.productOf(it.name) ? `${L.packsFor(it.name, it.qty)}× ${L.fmtQty(L.productOf(it.name).pack, L.productOf(it.name).unit)} · für ${L.fmtQty(it.qty, it.unit)}` : L.fmtQty(it.qty, it.unit)}</div>${(() => { const lp = lastPaid(it.name); return lp ? `<div class="s">🧾 zuletzt ${eur(lp.price)} bei ${STORES[lp.store]?.name || esc(lp.store)}, ${new Date(lp.date + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}</div>` : ''; })()}${forRow(it)}</button>${links(it)}
    ${price != null && !pricesOff() ? `<span class="val" style="text-align:right">${eur(price)}${it.store && S.settings.priceOverrides[it.name]?.[it.store] != null && !offer ? '<br><span style="font-size:11px;color:var(--tint-dark)">✓ bestätigt</span>' : ''}${offer ? `<br><span class="badge green" style="font-size:11px">🏷️ ${offerWhen(offer)}</span>` : ''}</span>` : ''}</div></div>`;
  const singles = Object.entries(plan.single).sort((a, b) => a[1] - b[1]);
  return `
  <div class="navbar"><span style="display:flex;gap:18px;align-items:center">${SEARCH_BTN}<button class="action" data-push="merkliste" aria-label="Merkliste">⭐</button></span><span style="display:flex;gap:16px;align-items:center"><button class="action ${ui.searching === 'offers' ? 'spin' : ''}" data-act="check-offers" aria-label="Angebote aktualisieren" style="font-size:22px">🔄</button><button class="action" data-act="add-shop" style="font-size:28px;line-height:1">＋</button></span></div>
  <h1 class="largetitle">Einkaufsliste</h1>
  <div class="seg2 shoptab" style="margin:0 0 12px"><button class="on">🛒 Lebensmittel</button><button data-push="getraenke">🥤 Getränke</button></div>
  ${dishes.length ? `<div class="chips shopfor"><button class="chip ${ui.shopFor ? '' : 'on'}" data-shopfor="">Alles</button>${dishes.map((id) => { const r = L.recipeById(id); return `<button class="chip ${ui.shopFor === id ? 'on' : ''}" data-shopfor="${id}">${r.emoji} ${esc(shortName(r))}</button>`; }).join('')}</div>
  ${ui.shopFor ? `<p class="footnote" style="margin:-2px 4px 10px">Nur für <button class="link" data-open-recipe="${ui.shopFor}">${esc(L.recipeById(ui.shopFor).name)}</button>: ${open.length} Artikel. Der Rest bleibt auf der Liste.</p>` : ''}` : ''}
  ${open.length && !pricesOff() ? whereCard(plan, open) : open.length ? offersCard() : ''}
  <div class="mt">${seg}</div>
  ${!S.shopping.length ? '<div class="empty-state"><div class="e">🛒</div>Alles erledigt.<br>Fehlendes aus Rezepten und leere Vorräte landen automatisch hier.</div>' : ''}
  ${ui.shopView === 'laden' ? `
    ${plan.order.map((s, i) => [s, plan.byStore[s], i]).map(([s, v, i]) => `
      <div class="store-h"><span class="store-logo" style="background:${STORES[s].color};color:${STORES[s].text}">${STORES[s].name.toUpperCase()}</span><span class="footnote" style="margin:0">${i === 0 && plan.order.length > 1 ? '1. Stopp · ' : i > 0 ? `${i + 1}. Stopp · ` : ''}${v.items.length} Artikel${v.offers ? ` · ${v.offers} im Angebot` : ''}</span>${pricesOff() ? '' : `<span class="sum">${eur(v.total)}</span>`}</div>
      ${L.aisleGroups(v.items, aisleOrder(s)).map(([cat, items]) => `<div class="aisle-h">${esc(cat)}</div><div class="group">${items.map((it) => row(it, it.price, it.offer)).join('')}</div>`).join('')}`).join('')}
    ${plan.unknown.length ? `<div class="caption">Ohne Preis (irgendwo)</div><div class="group">${plan.unknown.map((it) => row(it, null)).join('')}</div>` : ''}
    ${open.length && singles.length > 1 && !pricesOff() ? `<div class="caption">Alles in einem Laden</div><div class="group plain">${singles.map(([s, v], i) => `<div class="row"><div class="main">${STORES[s].name}${i === 0 ? ' <span class="badge green">günstigster</span>' : ''}</div><span class="val">${eur(v)}</span></div>`).join('')}</div>
    <p class="footnote">🏷️ = Angebot, das Tomou im Netz gefunden hat, mit Quelle (tippen zeigt sie). Alle anderen Preise sind Schätzungen aus typischen Prospekt- und Regalpreisen, keine Live-Preise. Eigene Preise unter Einstellungen > Preise.</p>` : ''}
  ` : `${L.aisleGroups(open, aisleOrder(plan.order[0])).map(([cat, items]) => `<div class="caption">${esc(cat)}</div><div class="group">${items.map((it) => row(it, null)).join('')}</div>`).join('')}`}
  ${done.length ? `<div class="caption" style="display:flex;justify-content:space-between;align-items:center"><span>Erledigt (${done.length})</span><button class="link" data-act="toggle-done" style="font-size:15px;text-transform:none">${S.settings.hideDone !== false ? 'Einblenden' : 'Ausblenden'}</button></div>
    ${S.settings.hideDone !== false ? '' : `<div class="group">${done.map((it) => row(it, null)).join('')}</div>`}
    <p class="footnote">Abgehakt = im Wagen. In den Vorrat kommt es erst beim Abschließen.</p>` : ''}
  ${S.shopping.length ? `<div class="btns two"><button class="btn" data-act="finish-shop">✅ Abschließen</button><label class="btn secondary" style="display:flex;align-items:center;justify-content:center;gap:6px">🧾 Kassenzettel<input type="file" accept="image/*" data-receipt hidden></label></div>
    <p class="footnote center">Kassenzettel: Tomou liest Artikel und echte Preise, du bestätigst vor dem Buchen.</p>
    <div class="btns two"><button class="btn secondary" data-act="aisle-edit">🧭 Laufweg im Laden</button><button class="btn secondary danger-text" data-act="shop-clear">🗑 Liste leeren</button></div>` : ''}`;
};

/** Preisplan der Einkaufsliste inkl. gefundener Angebote: ein Laden, zwei nur ab 20 % Ersparnis. */
function shopPlan(list) {
  return L.cheapestPlan(list, { favorite: S.settings.favorite, overrides: S.settings.priceOverrides, enabled: S.settings.stores, offers: S.offers, day: today(), oneStore: true });
}
const pct = (x) => `${Math.round(x * 100)} %`;
/** Laufweg je Laden (Familie stellt ihn einmal ein), sonst typische Reihenfolge. */
const aisleOrder = (store) => S.settings.aisles?.[store] || S.settings.aisles?.all || L.AISLES;
function aisleSheet(store = ui.aisleStore || S.settings.stores[0] || 'penny') {
  ui.aisleStore = store;
  const ord = [...aisleOrder(store)].filter((c) => c !== 'Sonstiges');
  const save = (o) => commit((st) => { st.settings.aisles = { ...(st.settings.aisles || {}), [store]: [...o, 'Sonstiges'] }; });
  const sh = sheet(`<div class="hdr"><span style="width:60px"></span><h3>Laufweg im Laden</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    <p class="footnote" style="margin:0 0 8px">So sortiert die App die Einkaufsliste: in der Reihenfolge, in der du durch den Laden gehst. Mit den Pfeilen verschieben.</p>
    <div class="chips" style="margin-bottom:10px">${(S.settings.stores || []).map((k) => `<button class="chip ${k === store ? 'on' : ''}" data-ast="${k}">${esc(STORES[k].name)}</button>`).join('')}</div>
    <div class="group">${ord.map((c, i) => `<div class="row"><div class="ic" style="background:var(--fill)">${i + 1}</div><div class="main">${esc(c)}</div><button class="btn small secondary" data-mv="${i}|-1" ${i ? '' : 'disabled'} aria-label="nach oben">↑</button><button class="btn small secondary" data-mv="${i}|1" ${i < ord.length - 1 ? '' : 'disabled'} aria-label="nach unten" style="margin-left:6px">↓</button></div>`).join('')}</div>
    <div class="btns"><button class="btn secondary" data-reset>Typische Reihenfolge</button></div>`);
  sh.querySelectorAll('[data-ast]').forEach((b) => (b.onclick = () => { closeSheet(true); setTimeout(() => aisleSheet(b.dataset.ast), 250); }));
  sh.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => { const [i, d] = b.dataset.mv.split('|').map(Number); const o = [...ord]; [o[i], o[i + d]] = [o[i + d], o[i]]; save(o); closeSheet(true); setTimeout(() => aisleSheet(store), 200); }));
  sh.querySelector('[data-reset]').onclick = () => { commit((st) => { const a = { ...(st.settings.aisles || {}) }; delete a[store]; st.settings.aisles = a; }); closeSheet(true); setTimeout(() => aisleSheet(store), 200); };
}
/** „Wo, was, wann“: Empfehlung oben auf der Einkaufsliste, mit Refresh der Angebote. */
function whereCard(plan, open) {
  const c = plan.choice || { stores: plan.order, single: [] };
  const names = c.stores.map((s) => STORES[s].name);
  const o = S.offers || {};
  const age = o.checked ? Math.round((Date.now() - o.checked) / 36e5) : null;
  const used = Object.values(plan.byStore).flatMap((v) => v.items.filter((i) => i.offer).map((i) => i.offer));
  const until = used.map((x) => x.until).filter(Boolean).sort()[0];
  const later = used.map((x) => x.from).filter((d) => d && d > today()).sort().pop();
  const confirmed = Object.values(plan.byStore).flatMap((v) => v.items).filter((i) => !i.offer && S.settings.priceOverrides[i.name]?.[i.store] != null).length;
  const est = open.length - used.length - confirmed - plan.unknown.length;
  const two = c.two;
  const why = c.stores.length > 1 ? `Zwei Läden sparen ${pct(two.gain)} (${eur(c.bestSum - two.total)}) gegenüber nur ${STORES[c.best].name}.`
    : two && two.gain > 0.005 ? `Ein zweiter Laden würde nur ${pct(two.gain)} sparen, das lohnt die Fahrt nicht.` : 'Ein Laden reicht.';
  const when = later ? `Am besten ab ${fmtDay(later)} einkaufen, dann gelten alle Angebote${until ? ` (bis ${fmtDay(until)})` : ''}.` : until ? `Angebote gelten bis ${fmtDay(until)}.` : '';
  return `<div class="card where">
    <div class="footnote" style="margin:0">${c.stores.length > 1 ? 'Diesmal lohnen sich zwei Läden' : 'Am günstigsten in einem Laden'}</div>
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px"><b style="font-size:22px">${names.map(esc).join(' + ')}</b><span class="big" style="color:var(--label)">${eur(plan.total)}</span></div>
    <p class="footnote" style="margin:4px 0 0">${why} ${when}</p>
    <div class="chips" style="margin:8px 0 0;flex-wrap:wrap">${used.length ? `<span class="badge green">🏷️ ${used.length} aus Prospekt</span>` : ''}${confirmed ? `<span class="badge">✓ ${confirmed} bestätigt</span>` : ''}${est > 0 ? `<span class="badge est">≈ ${est} geschätzt</span>` : ''}</div>
    <div style="display:flex;align-items:center;gap:10px;margin-top:10px"><div class="footnote" style="margin:0;flex:1">${o.checked ? `Angebote geprüft ${age < 1 ? 'gerade eben' : age < 24 ? `vor ${age} Std.` : `am ${new Date(o.checked).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}`}` : 'Angebote noch nicht geprüft'}${(o.items || []).length ? ' · <button class="link" data-act="show-offers" style="padding:0">ansehen</button>' : ''}</div>
      <button class="btn small" data-act="check-offers" ${ui.searching ? 'disabled' : ''}>${ui.searching === 'offers' ? '<span class="spinner"></span>' : '🔄 Angebote prüfen'}</button></div>
  </div>`;
}
const fmtDay = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }) : '');
function offerWhen(o) {
  if (o.from && o.from > today()) return `ab ${fmtDay(o.from)}${o.until ? ` bis ${fmtDay(o.until)}` : ''}`;
  return o.until ? `bis ${fmtDay(o.until)}` : 'Angebot';
}
const searchReady = () => (S.settings.ai.provider === 'claude' && !!S.settings.ai.key) || proxyActive();
const aiReady = () => (S.settings.ai.enabled && !!S.settings.ai.key) || proxyActive();

function offersCard() {
  const o = S.offers || {};
  const valid = (o.items || []).filter((x) => !x.until || x.until >= today());
  const age = o.checked ? Math.round((Date.now() - o.checked) / 36e5) : null;
  return `<div class="card mt" style="display:flex;gap:12px;align-items:center">
    <div style="font-size:30px">🏷️</div>
    <div style="flex:1;min-width:0"><b>Aktuelle Angebote</b><div class="footnote" style="margin:2px 0 0">${o.checked ? `${valid.length} gültige Angebote · geprüft ${age < 1 ? 'gerade eben' : age < 24 ? `vor ${age} Std.` : `am ${new Date(o.checked).toLocaleDateString('de-DE')}`}${o.plz ? ` für ${esc(o.plz)}` : ''}` : 'Tomou sucht die Prospekt-Angebote von Edeka, Penny und Netto für eure Liste.'}</div>
    ${valid.length ? '<button class="link" data-act="show-offers" style="padding:4px 0 0">Alle Angebote mit Quelle ansehen</button>' : ''}</div>
    <button class="btn small" data-act="check-offers" ${ui.searching ? 'disabled' : ''}>${ui.searching === 'offers' ? '<span class="spinner"></span>' : o.checked ? 'Neu prüfen' : 'Prüfen'}</button>
  </div>`;
}

// ---------------- Unterseiten ----------------
const PAGES = {};
PAGES.getraenke = () => {
  const d = S.drinks || { list: [], prices: [] };
  const valid = (d.prices || []).filter((p) => !p.until || p.until >= today());
  const rows = d.list.map((it) => ({ it, m: drinkMatch(it.name, valid) }));
  const sum = rows.filter((r) => !r.it.checked && r.m).reduce((a, r) => a + (r.m.price + (r.m.deposit || 0)) * (r.it.qty || 1), 0);
  const age = d.read ? Math.floor((Date.now() - d.read) / 864e5) : null;
  return `<div class="navbar"><button class="back" data-back>Zurück</button><button class="action" data-act="drink-add" style="font-size:28px;line-height:1">＋</button></div>
  <h1 class="largetitle">Getränke 🥤</h1>
  <p class="subtitle">Eure Getränkeliste für <b>Finkbeiner</b>. Preise kommen aus deinen Fotos vom Prospekt oder Regal, nicht geschätzt.</p>
  ${!d.list.length ? `<div class="empty-state"><div class="e">🥤</div>Noch keine Getränke auf der Liste.<br>Zum Beispiel „Sprudel“ oder „Apfelschorle“.<div class="btns"><button class="btn" data-act="drink-add">Getränk hinzufügen</button></div></div>` : `
  <div class="group mt">${rows.map(({ it, m }) => `<div class="swipe" data-swipe="${it.id}"><button class="swipe-del" data-drink-del="${it.id}">Löschen</button><div class="row ${it.checked ? 'done' : ''}"><button class="check ${it.checked ? 'on' : ''}" data-drink-check="${it.id}" aria-label="abhaken"></button>
    <div class="main"><div class="t">${it.qty > 1 ? `${it.qty}× ` : ''}${esc(it.name)}</div><div class="s">${m ? `${esc(m.product)}${m.size ? ` · ${esc(m.size)}` : ''}${m.offer ? ' · 🏷️ Angebot' : ''}${m.until ? ` bis ${fmtDay(m.until)}` : ''}` : 'noch kein Preis, Prospekt fotografieren'}</div></div>
    ${m ? `<span class="val" style="text-align:right">${eur(m.price)}${m.deposit ? `<br><span style="font-size:11px;color:var(--label2)">+ ${eur(m.deposit)} Pfand</span>` : ''}</span>` : ''}</div></div>`).join('')}</div>
  ${sum ? `<p class="footnote" style="text-align:right">Zusammen etwa <b>${eur(sum)}</b> inkl. Pfand bei Finkbeiner</p>` : ''}`}
  <div class="caption">Finkbeiner-Preise</div>
  <div class="card" style="display:flex;gap:12px;align-items:center"><div style="font-size:30px">📷</div><div style="flex:1;min-width:0"><b>${valid.length ? `${valid.length} ${valid.length === 1 ? "Preis" : "Preise"} gespeichert` : 'Noch keine Preise'}</b><div class="footnote" style="margin:2px 0 0">${d.read ? `zuletzt gelesen ${age === 0 ? 'heute' : age === 1 ? 'gestern' : `vor ${age} Tagen`}` : 'Fotografiere den Finkbeiner-Prospekt oder ein Preisschild.'}</div></div>
    <label class="btn small">${ui.drinkBusy ? '<span class="spinner"></span>' : 'Foto'}<input type="file" accept="image/*" multiple data-drink-photo hidden></label></div>
  ${valid.length ? `<div class="group mt">${[...valid].sort((a, b) => a.product.localeCompare(b.product, 'de')).map((p) => `<div class="row"><div class="main"><div class="t">${esc(p.product)}</div><div class="s">${esc(p.size || '')}${p.offer ? ' · 🏷️ Angebot' : ''}${p.until ? ` · bis ${fmtDay(p.until)}` : ''}</div></div><span class="val">${eur(p.price)}</span></div>`).join('')}</div>` : ''}
  <p class="footnote">Finkbeiner hat keine eigene Angebotsseite im Netz, deshalb liest Tomou deine Fotos (ein paar Cent pro Foto). Abgelaufene Angebote blendet die App aus.</p>`;
};
/** Passenden Finkbeiner-Preis zu einem Getränk finden (alle Wörter kommen vor), günstigsten nehmen. */
function drinkMatch(name, prices) {
  const words = String(name).toLowerCase().split(/\s+/).filter(Boolean);
  const hits = prices.filter((p) => words.every((w) => `${p.product} ${p.size || ''}`.toLowerCase().includes(w)));
  return hits.sort((a, b) => a.price - b.price)[0] || null;
}
async function drinkPhotos(files) {
  if (!chatReady()) return errorSheet('Kein KI-Zugang', 'Die Fotos liest Tomou. Dafür braucht ihr einen Claude-Schlüssel (Einstellungen > KI) oder die Freigabe durch den Admin.');
  ui.drinkBusy = true; render(); toast('📷 Tomou liest die Preise …');
  let found = [];
  try {
    for (const f of files) {
      const j = await readImageJson(f, S.settings.ai, DRINKS_PROMPT(today()), 'getraenke');
      const day = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? x : null);
      found.push(...(j?.getraenke || []).map((g) => ({ id: L.uid(), store: 'finkbeiner', product: String(g.produkt || '').slice(0, 80), size: String(g.gebinde || '').slice(0, 40), price: Number(String(g.preis).replace(',', '.')), deposit: g.pfand != null ? Number(String(g.pfand).replace(',', '.')) || 0 : 0, offer: !!g.angebot, from: day(j.gueltig_von), until: day(j.gueltig_bis) })).filter((g) => g.product && g.price > 0 && g.price < 200));
    }
    if (!found.length) throw new Error('Auf dem Foto wurden keine Getränke mit Preis erkannt.');
    commit((st) => { const d = st.drinks || { list: [], prices: [] }; const key = (p) => `${p.product}|${p.size}`.toLowerCase(); const keep = (d.prices || []).filter((p) => (!p.until || p.until >= today()) && !found.some((n) => key(n) === key(p))); st.drinks = { ...d, prices: [...keep, ...found].slice(-300), read: Date.now() }; });
    toast(`${found.length} Getränke-Preise gespeichert`);
  } catch (e) { errorSheet('Fotos nicht gelesen', e.message); }
  finally { ui.drinkBusy = false; render(); }
}
function drinkAddSheet() {
  const sh = sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Getränk</h3><button data-ok style="color:var(--blue);font-weight:600">Fertig</button></div>
    <div class="group"><div class="row"><input data-name placeholder="z. B. Sprudel, Apfelschorle" style="flex:1;font-size:17px;background:none;border:0;padding:6px 0" autocomplete="off"></div>
    <div class="row"><div class="main">Kisten / Stück</div><input data-qty inputmode="numeric" value="1" style="width:60px;text-align:right;font-size:17px;background:none;border:0"></div></div>`);
  const ok = () => { const n = sh.querySelector('[data-name]').value.trim(); const q = Math.max(1, parseInt(sh.querySelector('[data-qty]').value, 10) || 1); if (!n) return toast('Bitte einen Namen eingeben'); closeSheet(); commit((st) => { const d = st.drinks || { list: [], prices: [] }; st.drinks = { ...d, list: [...d.list, { id: L.uid(), name: n.slice(0, 60), qty: q, checked: false }] }; }); };
  sh.querySelector('[data-ok]').onclick = ok;
  sh.querySelector('[data-name]').onkeydown = (e) => { if (e.key === 'Enter') ok(); };
  setTimeout(() => sh.querySelector('[data-name]').focus(), 300);
}

PAGES.familie = () => {
  if (!ui.members && !ui.membersLoading) loadMembers();
  const recent = [...S.plan].filter((e) => e.at && !e.leftover).sort((a, b) => b.at - a.at).slice(0, 15);
  return `<div class="navbar"><button class="back" data-back>Zurück</button><span></span></div>
  <h1 class="largetitle">Familie</h1>
  <div class="group"><div class="row"><div class="main">Familienname</div><input data-family-name value="${esc(cloud.household?.name || '')}" placeholder="z. B. Familie Sonnenschein"></div></div>
  <p class="footnote">Den Namen sieht der Admin, damit er eure Familie erkennt.</p>
  <div class="caption">Mitglieder</div>
  <div class="group">${ui.members ? ui.members.map((x) => `<div class="row"><div class="avatar" style="width:40px;height:40px">${x.avatar ? `<img src="${esc(x.avatar)}" alt="" style="width:100%;height:100%;object-fit:cover">` : esc((x.name || '?')[0])}</div>
    <div class="main"><div class="t">${esc(x.name || 'Ohne Namen')}${x.me ? ' <span class="footnote" style="margin:0">(du)</span>' : ''}</div><div class="s">${agoText(x.last_seen)}</div></div>
    ${agoText(x.last_seen) === 'gerade aktiv' ? '<span class="badge green">aktiv</span>' : ''}</div>`).join('') : '<div class="row"><span class="spinner" style="border-color:var(--fill);border-top-color:var(--tint)"></span></div>'}</div>
  <div class="group" style="margin-top:12px"><button class="row chev" data-act="price-mode"><div class="ic" style="background:var(--fill)">💶</div><div class="main">Preise<div class="s">${PRICE_MODES[priceMode()].t}</div></div></button><button class="row chev" data-act="stock-every"><div class="ic" style="background:var(--fill)">🧺</div><div class="main">Vorrat prüfen lassen<div class="s">${STOCK_EVERY[stockEvery()]} · tippen zum Ändern</div></div></button><button class="row chev" data-act="stock-check"><div class="ic" style="background:var(--fill)">✅</div><div class="main">Vorrat jetzt prüfen</div></button>${cloudEnabled ? '<button class="row chev" data-act="push-settings"><div class="ic" style="background:var(--fill)">📲</div><div class="main">Erinnerung aufs Handy<div class="s">Push-Nachricht, auch wenn die App zu ist</div></div></button>' : ''}</div>
  <div class="group" style="margin-top:12px"><button class="row chev" data-push="kinder"><div class="ic" style="background:var(--fill)">🧒</div><div class="main">Kinder & Kinder-Modus<div class="s">${(S.family.kids || []).length ? esc(S.family.kids.map((k) => k.name).join(', ')) : 'noch keine Kinder angelegt'}</div></div></button></div>
  <div class="caption">Zuletzt eingetragene Gerichte</div>
  ${recent.length ? `<div class="group">${recent.map((e) => { const r = L.recipeById(e.recipeId); return r ? `<button class="row" data-plan-entry="${e.id}"><div class="ic" style="background:var(--fill)">${r.emoji}</div><div class="main"><div class="t">${esc(r.name)}</div><div class="s">${esc(e.by || '?')} · ${whenText(e.at)}${e.auto ? ' · automatisch' : ''} → ${dayName(e.date)} ${e.slot}</div></div></button>` : ''; }).join('')}</div>` : '<p class="footnote">Ab jetzt steht hier, wer welches Gericht wann eingetragen hat.</p>'}`;
};
async function loadMembers() {
  ui.membersLoading = true;
  try { ui.members = await C.familyMembers(); } catch (e) { ui.members = []; toast(e.message); }
  ui.membersLoading = false; softRender(); setTimeout(softRender, 400); // falls gerade ein Fenster zugeht
}

PAGES.admin = () => {
  if (!ui.access?.admin) return '<div class="navbar"><button class="back" data-back>Zurück</button></div><div class="empty-state">Nur für Admins.</div>';
  if (!ui.admin && !ui.adminLoading) loadAdmin();
  const a = ui.admin;
  const fams = a?.families || [];
  const open = (a?.feedback || []).filter((f) => !f.done);
  return `<div class="navbar"><button class="back" data-back>Zurück</button><button class="action" data-act="admin-reload">Neu laden</button></div>
  <h1 class="largetitle">Admin Center</h1>
  <p class="subtitle">Familien freigeben, Limits setzen, Nutzung und Meldungen sehen.</p>
  <div class="tiles"><div class="tile"><div class="k">👨‍👩‍👧 Familien</div><div class="v">${fams.length}</div></div><div class="tile"><div class="k">🔓 Freigegeben</div><div class="v">${fams.filter((f) => f.granted).length}</div></div>
    <div class="tile"><div class="k">🤖 Anfragen 30 T.</div><div class="v">${fams.reduce((n, f) => n + Number(f.calls_30d || 0), 0)}</div></div><div class="tile"><div class="k">💬 Offene Meldungen</div><div class="v">${open.length}</div></div></div>
  <div class="btns"><button class="btn secondary" data-act="admin-test">🔌 Gemeinsamen Zugang testen</button></div>
  <div class="caption">Familien</div>
  ${!a ? '<div class="center"><span class="spinner" style="border-color:var(--fill);border-top-color:var(--tint)"></span></div>' : fams.map((f) => `<div class="card mt">
    <div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${esc(f.name || (f.members || []).map((m) => m.name).filter(Boolean).join(', ') || 'Ohne Namen')}</b>${f.is_admin_family ? '<span class="badge">deine Familie</span>' : f.own_key ? '<span class="badge">eigener Schlüssel</span>' : ''}</div>
    <div class="footnote" style="margin:4px 0">${(f.members || []).map((m) => `${esc(m.name || '?')} (${agoText(m.last_seen)})`).join(' · ') || 'keine Mitglieder'}</div>
    <div class="footnote" style="margin:0 0 8px">Angelegt ${new Date(f.created_at).toLocaleDateString('de-DE')} · ${f.calls_30d} Anfragen, ${f.searches_30d} Websuchen in 30 Tagen${Number(f.in_tokens_30d) ? ` · ${Math.round((Number(f.in_tokens_30d) + Number(f.out_tokens_30d)) / 1000)}k Tokens` : ''}${Number(f.open_feedback) ? ` · 💬 ${f.open_feedback} offen` : ''}</div>
    ${f.is_admin_family || ui.admin.fam ? '' : '<div class="row" style="padding:6px 0"><div class="main">Familie aktiv<div class="s">Pausieren geht erst nach der Einrichtung von „Wir“ (Anleitung, Schritte 1 bis 3).</div></div><button class="switch on" disabled aria-label="Familie aktiv"></button></div>'}
    ${f.is_admin_family ? '' : `<div class="row" style="padding:6px 0"><div class="main" style="color:var(--red)">Familie löschen<div class="s">endgültig, mit allen Konten und Daten</div></div><button class="btn small danger" data-fam-del="${f.id}" data-fam-name="${esc(f.name || (f.members || []).map((m) => m.name).filter(Boolean).join(', ') || 'Ohne Namen')}">Löschen</button></div>`}
    ${f.is_admin_family || !ui.admin.fam ? '' : `<div class="row" style="padding:6px 0"><div class="main">Familie aktiv<div class="s">${ui.admin.fam[f.id] ? '⏸️ pausiert: kein Zugriff, Daten bleiben' : 'App und „Wir“ nutzbar'}</div></div><button class="switch ${ui.admin.fam[f.id] ? '' : 'on'}" data-fam="${f.id}" data-off="${ui.admin.fam[f.id] ? 0 : 1}" aria-label="Familie aktiv"></button></div>`}
    ${f.is_admin_family ? '' : `<div class="row" style="padding:6px 0"><div class="main">Claude-Zugang freigeben</div><button class="switch ${f.granted ? 'on' : ''}" data-grant="${f.id}" aria-label="freigeben"></button></div>
    <div class="row" style="padding:6px 0"><div class="main">Monatslimit (Anfragen)<div class="s">diesen Monat genutzt: ${f.used} von ${f.monthly_limit}</div></div><input data-limit="${f.id}" inputmode="numeric" value="${f.monthly_limit}" style="max-width:80px"></div>`}
  </div>`).join('')}
  ${a ? adminSocialHtml(a) : ''}
  <div class="caption">Meldungen</div>
  ${a && !(a.feedback || []).length ? '<p class="footnote">Noch keine Meldungen.</p>' : ''}
  <div class="group">${(a?.feedback || []).slice(0, 50).map((f) => `<div class="row ${f.done ? 'done' : ''}"><div class="main"><div class="t" style="white-space:pre-wrap">${esc(f.message)}</div><div class="s">${esc(f.name || '?')}${f.family ? ` · ${esc(f.family)}` : ''} · ${whenText(f.created_at)}${f.page ? ` · ${esc(f.page)}` : ''}</div></div>
    <button class="btn small ${f.done ? 'secondary' : ''}" data-fb-done="${f.id}" data-done="${f.done ? 0 : 1}">${f.done ? 'Wieder offen' : 'Erledigt'}</button></div>`).join('')}</div>
  <p class="footnote">Freigegebene Familien nutzen deinen Claude-Schlüssel aus den Einstellungen, aber nur über den Server (Edge Function „ai-proxy“). In ihren Browser kommt er nie. Jede Anfrage zählt gegen ihr Monatslimit. Eine Fotoanalyse ist eine Anfrage, eine Preissuche ein bis drei.</p>`;
};
function adminSocialHtml(a) {
  if (!a.social) return '<div class="caption">„Wir“ (Social)</div><p class="footnote">Noch nicht eingerichtet (supabase/social.sql fehlt).</p>';
  const so = a.social, mb = Number(so.storage_bytes) / 1048576, pc = Math.min(100, (mb / 1024) * 100);
  const users = a.susers || [];
  const lab = { pending: 'wartet', active: 'frei', blocked: 'gesperrt' };
  return `<div class="caption">„Wir“ (Social)</div>
  <div class="card"><div style="display:flex;justify-content:space-between"><b>Speicher (Gratis: 1 GB)</b><span>${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB · ${pc.toFixed(pc < 1 ? 1 : 0)} %</span></div>
    <div class="tg-bar"><i style="width:${Math.max(1, pc)}%;background:${pc > 85 ? 'var(--red)' : pc > 60 ? 'var(--orange)' : 'var(--tint)'}"></i></div>
    <div class="footnote" style="margin:6px 0 0">${so.files} Dateien · ${so.posts} Posts · ${so.profiles} Profile. Ab 85 % lieber alte Videos löschen, sonst wird hochladen gebremst. Kosten entstehen im Gratis-Tarif nicht.</div></div>
  <div class="caption">Nutzer freischalten (${users.filter((u) => u.status === 'pending').length} warten)</div>
  <div class="group">${users.map((u) => `<div class="row"><div class="main"><div class="t">${u.nickname ? `@${esc(u.nickname)}` : '<i>ohne Nickname</i>'}${u.name ? ` · ${esc(u.name)}` : ''}</div><div class="s">${lab[u.status]} · ${u.posts} Posts</div></div>
    ${u.status !== 'active' ? `<button class="btn small" data-tgu="${u.user_id}" data-st="active">Freischalten</button>` : `<button class="btn small danger" data-tgu="${u.user_id}" data-st="blocked">Sperren</button>`}</div>`).join('') || '<div class="row"><div class="main s">Noch niemand.</div></div>'}</div>
  <div class="caption">Gemeldete Inhalte (${(so.reports || []).length})</div>
  <div class="group">${(so.reports || []).map((r) => `<div class="row"><div class="main"><div class="t">${esc((r.text || '(Bild/GIF)').slice(0, 120))}</div><div class="s">${esc(r.reason)} · ${r.hidden ? 'ausgeblendet' : 'sichtbar'}${r.post_id ? ` · <button class="link" data-act="tg-open" data-id="${r.post_id}">ansehen</button>` : ''}</div></div>
    <button class="btn small secondary" data-mod="${r.id}" data-a="keep">Behalten</button><button class="btn small danger" data-mod="${r.id}" data-a="delete" style="margin-left:6px">Löschen</button></div>`).join('') || '<div class="row"><div class="main s">Keine offenen Meldungen.</div></div>'}</div>`;
}
async function loadAdmin() {
  ui.adminLoading = true;
  try {
    const [families, feedback, social, susers, fam] = await Promise.all([C.adminOverview(), C.adminFeedback(), C.adminSocial().catch(() => null), C.adminSocialUsers().catch(() => null), C.adminFamiliesDisabled().catch(() => null)]);
    ui.admin = { families: families || [], feedback: feedback || [], social, susers, fam };
  }
  catch (e) { ui.admin = { families: [], feedback: [] }; toast(e.message); }
  ui.adminLoading = false; softRender(); setTimeout(softRender, 400);
}

function feedbackSheet() {
  if (!cloud.user) return toast('Melden geht, wenn ihr mit einem Familien-Konto angemeldet seid.');
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Problem melden</h3><button data-send style="color:var(--blue);font-weight:600">Senden</button></div>
    <div class="group"><div class="row"><textarea data-msg rows="6" maxlength="2000" placeholder="Was ist passiert oder was wünschst du dir?" style="width:100%;border:0;background:none;resize:vertical"></textarea></div></div>
    <p class="footnote">Die Nachricht geht direkt an den Admin der App, mit deinem Namen und der Seite „${esc(ui.stack.at(-1)?.type || ui.tab)}“.</p>`, (sh) => {
    sh.querySelector('[data-send]').onclick = async () => {
      const msg = sh.querySelector('[data-msg]').value.trim();
      if (!msg) return toast('Bitte kurz beschreiben');
      try { await C.sendFeedback(msg, ui.stack.at(-1)?.type || ui.tab); closeSheet(); toast('Danke! Ist angekommen.'); } catch (e) { toast(e.message); }
    };
  });
}

/** Freigabe und Admin-Rechte holen; ohne eigenen Schlüssel läuft Claude dann über den Server. */
async function refreshAccess() {
  if (!cloud.user) return;
  try { ui.access = await C.myAccess(); } catch { ui.access = null; }
  useProxy(!S.settings.ai.key && (ui.access?.granted || ui.access?.admin) ? C.proxyConfig() : null);
  softRender(); setTimeout(softRender, 400);
}
PAGES.rezepte = () => {
  const f = ui.recipeFilter;
  const filters = [['alle', 'Alle'], ...(L.cuisineLikes().length ? [['geschmack', '😋 Euer Geschmack']] : []), ['passt', '✓ Passt jetzt'], ['veggie', '🥦 Vegetarisch'], ['vegan', '🌱 Vegan'], ['protein', '💪 Viel Eiweiß'], ['salat', '🥗 Salate'], ['fav', '♥ Favoriten'], ['schnell', '⚡ Schnell'], ['vorkochen', '🔁 Vorkochen'], ['fastfood', '🍔 Fast Food'], ['cheat', '🍕 Cheat Day'], ['schwaebisch', '🥨 Schwäbisch'], ['onepot', '🍲 One-Pot'], ['kind', '⭐ Kind isst mit'], ['leicht', '🔥 Unter 400 kcal'], ['Suppe', '🥣 Suppen'], ['Frühstück', '🥐 Frühstück']];
  let list = L.rankRecipes(S.pantry, S.family.servings, { recent: recentIds() });
  if (f === 'cheat') list = L.rankRecipes(S.pantry, S.family.servings, { cheat: true, recent: recentIds() });
  if (f === 'passt') list = list.filter((x) => x.score >= 0.6);
  if (f === 'geschmack') list = list.filter((x) => L.cuisineBoost(x.recipe) > 0);
  if (f === 'kind') list = list.filter((x) => x.recipe.kid);
  if (f === 'leicht') list = list.filter((x) => x.recipe.kcal < 400);
  if (f === 'veggie') list = list.filter((x) => L.recipeTags(x.recipe).veggie);
  if (f === 'vegan') list = list.filter((x) => L.recipeTags(x.recipe).vegan);
  if (f === 'protein') list = list.filter((x) => L.recipeTags(x.recipe).highProtein).sort((a, b) => L.recipeTags(b.recipe).protein - L.recipeTags(a.recipe).protein);
  if (f === 'onepot') list = list.filter((x) => x.recipe.onepot);
  if (f === 'fav') list = list.filter((x) => favsAll().includes(x.recipe.id));
  if (f === 'schnell') list = list.filter((x) => x.recipe.time <= 20);
  if (f === 'vorkochen') list = list.filter((x) => x.recipe.reheat);
  if (f === 'fastfood') list = list.filter((x) => x.recipe.fastfood);
  if (f === 'schwaebisch') list = list.filter((x) => x.recipe.swabian);
  if (f === 'salat') list = list.filter((x) => x.recipe.salad);
  if (f === 'Suppe' || f === 'Frühstück') list = list.filter((x) => x.recipe.meal === f);
  return `<div class="navbar"><button class="back" data-back>Zurück</button><span style="display:flex;gap:18px;align-items:center">${SEARCH_BTN}<button class="action" data-act="ai-recipes">Mit KI ✨</button></span></div>
  <h1 class="largetitle">Rezepte</h1>
  <div class="chips">${filters.map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-filter-set="${k}">${l}</button>`).join('')}</div>
  <div class="rgrid stagger mt">${list.map((x) => recipeCard(x)).join('') || '<div class="empty-state"><div class="e">🍽</div>Nichts gefunden.</div>'}</div>
  <p class="footnote mt">Kein Schweinefleisch, nichts mit Knochen. Fleisch nur mager (Hähnchenbrust, Pute). kcal und Eiweiß sind Schätzwerte pro Erwachsenen-Portion. „Viel Eiweiß“ heißt ab etwa 30 g pro Portion.</p>`;
};

const WEEK = 7 * 864e5;
const watchDeal = (w) => w.result && w.result.price != null && ((w.result.onSale && (!w.result.until || w.result.until >= today())) || (w.target && w.result.price <= w.target));

PAGES.merkliste = () => {
  const list = [...(S.watch || [])].sort((a, b) => (watchDeal(b) ? 1 : 0) - (watchDeal(a) ? 1 : 0) || a.name.localeCompare(b.name));
  const next = list.length ? Math.min(...list.map((w) => (w.checked || 0) + WEEK)) : 0;
  return `<div class="navbar"><button class="back" data-back>Zurück</button><button class="action" data-act="watch-add" style="font-size:28px;line-height:1">＋</button></div>
  <h1 class="largetitle">Merkliste ⭐</h1>
  <p class="subtitle">Eure Hall of Fame: Lieblingsprodukte, egal ob Kaffee oder Kopfhörer. Tomou sucht den besten Preis bei offiziellen Händlern.</p>
  ${!list.length ? `<div class="empty-state"><div class="e">⭐</div>Noch nichts auf der Merkliste.<br>Zum Beispiel „Jacobs Krönung 500 g“ oder „AirPods Pro 2“.<div class="btns"><button class="btn" data-act="watch-add">Produkt hinzufügen</button></div></div>` : `
  <div class="group mt">${list.map((w) => { const r = w.result; return `<button class="row chev" data-watch="${w.id}"><div class="ic" style="background:${watchDeal(w) ? 'rgba(52,199,89,.18)' : 'var(--fill)'}">${watchDeal(w) ? '🏷️' : '⭐'}</div>
    <div class="main"><div class="t">${esc(w.name)}</div><div class="s">${!w.checked ? 'Wird geprüft, sobald du auf „Alle prüfen“ tippst' : r?.price != null ? `${eur(r.price)} bei ${esc(r.store || '?')}${r.onSale ? ` · 🏷️ Angebot${r.until ? ` bis ${fmtDay(r.until)}` : ''}` : ''}${w.target ? ` · Wunsch ${eur(w.target)}` : ''}` : 'Kein verlässlicher Preis gefunden'}</div></div>
    ${ui.watchBusy === w.id ? '<span class="spinner" style="border-color:var(--fill);border-top-color:var(--tint)"></span>' : watchDeal(w) ? '<span class="badge green">Zuschlagen</span>' : ''}</button>`; }).join('')}</div>
  <div class="btns"><button class="btn" data-act="watch-all" ${ui.watchBusy ? 'disabled' : ''}>${ui.watchBusy ? '<span class="spinner"></span> Tomou sucht …' : '🔎 Alle jetzt prüfen'}</button></div>`}
  <p class="footnote">Einmal pro Woche prüft die App die Preise automatisch, sobald jemand von euch sie öffnet${next ? ` (nächste Prüfung ab ${new Date(next).toLocaleDateString('de-DE')})` : ''}. Ohne geöffnete App kann sie nicht suchen, weil sie keinen eigenen Server hat. Kosten pro Produkt grob 5 bis 30 Cent über euren Claude-Schlüssel (Schätzung). Preise immer über den Link beim Händler prüfen.</p>`;
};

PAGES.rezept = ({ id }) => {
  const r0 = L.recipeById(id);
  const swap = S.recipeSwap?.[id];
  const r = L.withSwap(r0, swap);
  const sv = ui.servings?.[id] ?? S.family.servings;
  const m = L.recipeMatch(r, S.pantry, sv);
  const origOf = Object.fromEntries(Object.entries(swap || {}).filter(([, a]) => a).map(([o, a]) => [a, o]));
  return `<button class="floating-back" data-back aria-label="Zurück"></button>
  ${imgBox(r, 'rimg detail-hero', r.kid ? '<span class="badge kid">⭐ Kind isst mit</span>' : '')}
  <h1 class="dtitle">${esc(r.name)}</h1>
  ${r.source?.url ? `<a class="src-link" href="${esc(r.source.url)}" target="_blank" rel="noopener">↗ Original: ${esc(r.source.by || 'Link')}</a>` : ''}
  <div class="meta" style="font-size:15px"><span>🔥 ${r.kcal} kcal/Portion</span><span>💪 ${L.recipeTags(r).protein} g Eiweiß</span><span>⏱ ${r.time} Min</span>${pricesOff() ? '' : `<span class="cost">≈ ${eur(perPortion(r0, sv, swap ? { swap } : null))} pro Portion</span>`}<span>${Math.round(m.score * 100)}% im Vorrat</span></div>
  <div class="chips" style="margin-top:8px">${(() => { const t = L.recipeTags(r); return [t.vegan ? '🌱 Vegan' : t.veggie ? '🥦 Vegetarisch' : '', t.highProtein ? '💪 Viel Eiweiß' : '', t.onepot ? '🍲 One-Pot' : '', t.quick ? '⚡ Schnell' : '', t.reheat ? '🔁 Gut zum Aufwärmen' : '', t.fastfood ? '🍔 Fast Food' : '', t.salad ? '🥗 Salat' : ''].filter(Boolean).map((x) => `<span class="chip on" style="pointer-events:none">${x}</span>`).join(''); })()}</div>
  <div class="caption">Zutaten${m.missing.length ? ' · fehlt was? Antippen für Ersatz' : ''}</div>
  <div class="group">
    <div class="row"><div class="main">Portionen</div><div class="stepper"><button data-serv="${id}|-0.5">−</button><span>${String(sv).replace('.', ',')}</span><button data-serv="${id}|0.5">+</button></div></div>
    ${m.items.map((x) => { const p = L.productOf(x.name); const o = origOf[x.name]; const tap = !x.ok || o; return `<${tap ? `button data-act="ing-alt" data-id="${id}" data-name="${esc(o || x.name)}"` : 'div'} class="row ing-row${tap ? ' chev' : ''}"><div class="ic">${prodIcon(x.name, true)}</div><div class="main"><div class="t">${esc(x.name)}</div>${o ? `<div class="s">statt ${esc(o)}</div>` : ''}</div><span class="val ${x.ok ? 'have' : 'miss'}">${L.fmtQty(x.need, p?.unit || 'g')} ${x.ok ? '✓' : x.have ? '· zu wenig' : '· fehlt'}</span></${tap ? 'button' : 'div'}>`; }).join('')}
    ${Object.entries(swap || {}).filter(([, a]) => !a).map(([o]) => `<button class="row ing-row chev" data-act="ing-alt" data-id="${id}" data-name="${esc(o)}"><div class="ic">${prodIcon(o, true)}</div><div class="main"><div class="t" style="text-decoration:line-through;color:var(--label2)">${esc(o)}</div><div class="s">weggelassen</div></div></button>`).join('')}
  </div>
  ${swap ? `<p class="footnote">✏️ Angepasst: Zutaten, Mengen, Kalorien und Zubereitung. <button class="link" data-act="swap-reset" data-id="${id}">Original wiederherstellen</button></p>` : ''}
  ${hasKids() && r.kidTip ? `<div class="kidbox">⭐ <b>Für ${esc(S.family.kidName)}:</b> ${esc(r.kidTip)}</div>` : ''}
  ${r.device ? `<div class="kidbox" style="background:rgba(0,122,255,.1)">🔧 <b>Mit euren Geräten:</b> ${esc(r.device)}</div>` : ''}
  <div class="caption">Zubereitung</div>
  <ol class="group steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
  <div class="btns">
    <button class="btn ck-start" data-act="cook-mode" data-id="${id}"><span>▶</span> Kochmodus starten</button>
    <button class="btn secondary" data-act="plan-recipe" data-id="${id}">📅 In den Wochenplan</button>
    <div class="btns two" style="margin-top:0"><button class="btn secondary ${myFavs().includes(id) ? 'fav-on' : ''}" data-act="toggle-fav" data-id="${id}">${myFavs().includes(id) ? '♥ Mein Favorit' : '♡ Mein Favorit'}</button><button class="btn secondary" data-act="toggle-dislike" data-id="${id}">${(S.avoid || []).includes(id) ? '🚫 Nicht mehr vorschlagen' : '👎 Mögen wir nicht'}</button></div>
    ${r.custom ? `<p class="footnote center">✨ Von Tomou für euch geschrieben${r.created ? ` am ${new Date(r.created).toLocaleDateString('de-DE')}` : ''}. <button class="link" data-act="del-custom" data-id="${id}" style="color:var(--red)">Aus der Sammlung entfernen</button></p>` : ''}
    <button class="btn blue" data-act="cook-now" data-id="${id}">🍳 Heute gekocht – Vorrat abziehen</button>
    ${cloudEnabled && cloud.user ? `<button class="btn secondary" data-act="tg-post-recipe" data-id="${id}">🍲 Bei „Wir“ zeigen</button>` : ''}
    ${m.missing.length ? `<button class="btn secondary" data-act="missing-to-shop" data-id="${id}">🛒 ${m.missing.length} fehlende Zutaten auf die Liste</button>` : ''}
    <label class="btn secondary">📷 Eigenes Foto vom Gericht<input type="file" accept="image/*" capture="environment" hidden data-recipe-photo="${id}"></label>
  </div>`;
};

PAGES.coach = () => {
  const m = member();
  const st = memberStats(m);
  const weeks = L.weeksToGoal(st.last, m.goal);
  const segW = 100 / S.family.members.length;
  const idx = S.family.members.findIndex((x) => x.id === m.id);
  const field = (k, label, unit, ph) => `<div class="row"><div class="main">${label}</div><input inputmode="decimal" data-mfield="${k}" value="${m[k] ?? ''}" placeholder="${ph}"><span class="val">${unit}</span></div>`;
  return `<div class="navbar"><button class="back" data-back>Zurück</button><span></span></div>
  <h1 class="largetitle">Coach</h1>
  ${S.family.members.length > 1 ? `<div class="seg"><span class="thumb" style="left:calc(${idx * segW}% + 2px);width:calc(${segW}% - 4px)"></span>${S.family.members.map((x) => `<button data-member="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : `<p class="subtitle">${esc(m.name)} · nur für dich sichtbar</p>`}
  <div class="hero">${ring(st.p, 96, m.goal ? `${Math.round(st.p * 100)}%` : '🎯')}
    <div>${st.t ? `<div class="sm">Tagesziel</div><div class="big">${st.t.target} kcal</div><div class="sm">Bedarf ca. ${st.t.tdee} kcal − 500 kcal${weeks ? ` · Ziel in ca. ${weeks} Wochen` : ''}</div>` : '<div class="big">Los geht’s</div><div class="sm">Trag unten deine Daten ein.</div>'}</div></div>
  ${m.log.length > 1 ? chart(m) : ''}
  <div class="caption">Gewicht eintragen</div>
  <div class="group"><div class="row"><div class="main">Heute</div><input inputmode="decimal" id="newkg" placeholder="${st.last ?? '80,0'}"><span class="val">kg</span><button class="btn small" data-act="log-weight" style="margin-left:8px">Sichern</button></div></div>
  <div class="caption">Meine Daten</div>
  <div class="group">
    <div class="row"><div class="main">Name</div><input data-mfield="name" value="${esc(m.name)}"></div>
    <div class="row"><div class="main">Geschlecht</div><select data-mfield="sex"><option value="m" ${m.sex === 'm' ? 'selected' : ''}>männlich</option><option value="w" ${m.sex === 'w' ? 'selected' : ''}>weiblich</option></select></div>
    ${field('age', 'Alter', 'J.', '35')}${field('height', 'Größe', 'cm', '175')}${field('start', 'Startgewicht', 'kg', '90')}${field('goal', 'Zielgewicht', 'kg', '80')}
    <div class="row"><div class="main">Bewegung</div><select data-mfield="activity">${[[1.2, 'kaum (Büro)'], [1.4, 'etwas'], [1.55, 'regelmäßig Sport'], [1.75, 'viel']].map(([v, l]) => `<option value="${v}" ${Number(m.activity) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  </div>
  ${st.t ? `<p class="footnote">Berechnung: Grundumsatz nach Mifflin-St Jeor × Bewegung, minus 500 kcal ≈ 0,5 kg pro Woche. BMI: ${L.bmi(st.last, m.height) ?? '–'}. Keine ärztliche Beratung.</p>` : ''}
  <div class="caption">Heute</div>
  <div class="group">${S.plan.filter((e) => e.date === today()).map((e) => planRow(e)).join('')}${outsideOf(m).map(outsideRow).join('')}${!S.plan.some((e) => e.date === today()) && !outsideOf(m).length ? '<div class="row"><div class="main s">Noch nichts geplant.</div></div>' : ''}
    <div class="row"><div class="main"><b>Summe Mahlzeiten</b>${L.isCheatDay(today(), S.settings.cheatDay) ? '<div class="s">🍕 Heute ist Cheat Day: zählt nicht, morgen geht es entspannt weiter.</div>' : ''}</div><span class="val">${todayKcal()} kcal</span></div></div>
  <div class="btns"><button class="btn secondary" data-act="outside-meal">🍽️ Auswärts gegessen eintragen</button></div>
  ${(() => { const past = (m.meals || []).filter((x) => x.date < today()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8); return past.length ? `<div class="caption">Auswärts gegessen</div><div class="group">${past.map(outsideRow).join('')}</div>` : ''; })()}
  <div class="caption">Tipps</div>
  <div class="group plain">${COACH_TIPS.slice(0, 6).map((t) => `<div class="row"><div class="main" style="font-size:15px">💡 ${esc(t)}</div></div>`).join('')}</div>`;
};

function chart(m) {
  const pts = m.log.slice(-20);
  const w = 340, h = 150, pad = 14;
  const vals = pts.map((p) => p.kg).concat(m.goal ? [m.goal] : []);
  const min = Math.min(...vals) - 1, max = Math.max(...vals) + 1;
  const x = (i) => pad + (i * (w - 2 * pad)) / Math.max(1, pts.length - 1);
  const y = (v) => pad + ((max - v) * (h - 2 * pad)) / (max - min);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ');
  return `<div class="card mt"><div class="footnote" style="margin:0 0 6px">Verlauf ${pts[0].date.slice(5).split('-').reverse().join('.')} – ${pts.at(-1).date.slice(5).split('-').reverse().join('.')}</div>
  <svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#34c759"/><stop offset="1" stop-color="#34c759" stop-opacity="0"/></linearGradient></defs>
  ${m.goal ? `<line class="goal" x1="0" x2="${w}" y1="${y(m.goal)}" y2="${y(m.goal)}"/>` : ''}
  <path class="area" d="${line} L${x(pts.length - 1)},${h} L${x(0)},${h} Z"/><path class="line" d="${line}"/>
  ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.kg)}" r="3.5" fill="#34c759"/>`).join('')}</svg></div>`;
}

PAGES.settings = () => {
  const s = S.settings, ai = s.ai, P = PROVIDERS[ai.provider] || PROVIDERS.claude;
  return `<div class="navbar"><button class="back" data-back>Zurück</button><span></span></div>
  <h1 class="largetitle">Einstellungen</h1>
  <div class="group" style="margin-bottom:12px"><button class="row" data-act="pro-toggle"><div class="ic" style="background:var(--fill)">🚀</div><div class="main">Profi-Modus<div class="s">${isPro() ? 'Alle Funktionen sind an' : 'Schaltet sofort alle Funktionen frei: Vorrat, Wir, Coach, Angebote und mehr'}</div></div><span class="toggle ${isPro() ? 'on' : ''}"></span></button></div>
  <div class="group" style="margin-bottom:12px"><button class="row chev" data-act="tour-start"><div class="ic" style="background:var(--fill)">🎓</div><div class="main">Einführung starten<div class="s">mit Stimme, alles Schritt für Schritt</div></div></button>
    <button class="row" data-act="tour-offer-toggle"><div class="main">Einführung & Neues anbieten<div class="s">beim Öffnen, wenn es etwas Neues gibt</div></div><span class="toggle ${tourState().off ? '' : 'on'}"></span></button>
    <button class="row chev" data-act="price-mode"><div class="ic" style="background:var(--fill)">💶</div><div class="main">Preise<div class="s">${PRICE_MODES[priceMode()].t}</div></div></button><button class="row chev" data-act="stock-every"><div class="ic" style="background:var(--fill)">🧺</div><div class="main">Vorrat prüfen lassen<div class="s">${STOCK_EVERY[stockEvery()]} · tippen zum Ändern</div></div></button><button class="row chev" data-act="stock-check"><div class="ic" style="background:var(--fill)">✅</div><div class="main">Vorrat jetzt prüfen</div></button>${cloudEnabled ? '<button class="row chev" data-act="push-settings"><div class="ic" style="background:var(--fill)">📲</div><div class="main">Erinnerung aufs Handy<div class="s">Push-Nachricht, auch wenn die App zu ist</div></div></button>' : ''}</div>
  <div class="group" style="margin-bottom:12px"><button class="row chev" data-push="kinder"><div class="ic" style="background:var(--fill)">🧒</div><div class="main">Kinder & Kinder-Modus<div class="s">${(S.family.kids || []).length ? esc(S.family.kids.map((k) => k.name).join(', ')) : 'Kinder anlegen, die sich Essen wünschen dürfen'}</div></div></button><button class="row chev" data-push="favoriten"><div class="ic" style="background:var(--fill)">♥</div><div class="main">Meine Favoriten</div></button></div>
  ${cloud.user ? `<div class="group">
    <button class="row chev" data-push="familie"><div class="ic" style="background:var(--fill)">👨‍👩‍👧</div><div class="main">Familie & Aktivität</div></button>
    ${ui.access?.admin ? '<button class="row chev" data-push="admin"><div class="ic" style="background:var(--fill)">🛠</div><div class="main">Admin Center</div></button>' : ''}
    <button class="row chev" data-act="push-settings"><div class="ic" style="background:var(--fill)">🔔</div><div class="main">Push-Nachrichten<div class="s">mit Test-Nachricht</div></div></button>
    <button class="row chev" data-act="feedback"><div class="ic" style="background:var(--fill)">💬</div><div class="main">Problem melden</div></button>
  </div>` : ''}
  <div class="caption">Familie</div>
  <div class="group">
    ${S.family.members.map((m, i) => `<div class="row"><div class="main">Erwachsene/r ${i + 1}</div><input data-member-name="${m.id}" value="${esc(m.name)}"></div>`).join('')}
    <div class="row"><div class="main">Name Kind</div><input data-family="kidName" value="${esc(S.family.kidName)}"></div>
    <div class="row"><div class="main">Portionen pro Mahlzeit</div><div class="stepper"><button data-portions="-0.5">−</button><span>${String(S.family.servings).replace('.', ',')}</span><button data-portions="0.5">+</button></div></div>
    <button class="row chev" data-act="taste"><div class="main">Was wir gern essen<div class="s">${esc(tasteText() || 'Noch nichts gewählt')}</div></div></button>
    <div class="row"><div class="main">Mögen wir nicht</div><input data-family="dislikes" value="${esc(S.family.dislikes)}" placeholder="z. B. Pilze, Fisch"></div>
    <button class="row chev" data-act="cheat-day"><div class="main">Cheat Day<div class="s">${cheatOn() ? `${WEEKDAYS[S.settings.cheatDay]}: Fertigpizza & Co., zählt beim Coach nicht` : 'Aus'}</div></div></button>
  </div>
  <p class="footnote">2 Erwachsene + 1 Kind ≈ 2,5 Portionen.</p>

  <div class="caption">KI für Foto-Analyse</div>
  <div class="group">
    <div class="row"><div class="main">Automatische Analyse</div><button class="check ${ai.enabled ? 'on' : ''}" data-act="toggle-ai" aria-label="aktivieren" style="border-radius:16px;width:51px;height:31px;${ai.enabled ? '' : 'background:var(--fill);border-color:transparent'};position:relative"><span style="position:absolute;top:2px;${ai.enabled ? 'right:2px' : 'left:2px'};width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2);transition:all .3s var(--spring)"></span></button></div>
    <div class="row"><div class="main">Anbieter</div><select data-ai="provider">${Object.entries(PROVIDERS).filter(([k]) => k !== 'manual').map(([k, v]) => `<option value="${k}" ${ai.provider === k ? 'selected' : ''}>${v.name.split(' (')[0]}</option>`).join('')}</select></div>
    <div class="row"><div class="main">API-Schlüssel</div><input type="password" autocomplete="off" data-ai="key" value="${esc(ai.key)}" placeholder="einfügen"></div>
    <div class="row"><div class="main">Modell</div>${P.models ? `<select data-ai="model">${P.models.map(([id, label]) => `<option value="${id}" ${resolveModel(ai.provider, ai.model) === id ? 'selected' : ''}>${label}</option>`).join('')}${P.models.some(([id]) => id === resolveModel(ai.provider, ai.model)) ? '' : `<option selected value="${esc(resolveModel(ai.provider, ai.model))}">${esc(resolveModel(ai.provider, ai.model))}</option>`}</select>` : `<input data-ai="model" value="${esc(ai.model)}" placeholder="${P.defaultModel || ''}">`}</div>
    <button class="row" data-act="test-ai"><div class="main" style="color:var(--blue)">Verbindung testen</div></button>
  </div>
  <p class="footnote">${ai.provider === 'claude' ? 'Opus 5.5 erkennt am genauesten und kostet pro Foto grob 1–2 Cent (Schätzung). ' + P.cheapHint + '. ' : ai.provider === 'gemini' ? 'Gemini hat ein Gratis-Kontingent mit Limits; Google darf Gratis-Daten zur Verbesserung nutzen. ' : 'OpenAI kostet pro Foto wenige Cent. '}Schlüssel holen: <a href="${P.keyUrl}" target="_blank" rel="noopener">${P.keyUrl.replace('https://', '')}</a>. ${cloudEnabled ? 'Der Schlüssel gilt für die ganze Familie und ist nur für angemeldete Familienmitglieder lesbar.' : 'Der Schlüssel bleibt nur auf diesem Gerät und wird nicht exportiert.'} Ohne Schlüssel funktioniert alles per Kopieren in einen beliebigen KI-Chat.</p>

  <div class="caption">Preissuche</div>
  <div class="group">
    <div class="row"><div class="main">Postleitzahl</div><input data-setting="plz" inputmode="numeric" maxlength="5" value="${esc(s.plz || '')}" placeholder="für regionale Angebote"></div>
    <div class="row"><div class="main">Modell für die Suche</div><select data-setting="searchModel">${PROVIDERS.claude.models.map(([id, label]) => `<option value="${id}" ${(s.searchModel || 'claude-sonnet-5-5') === id ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
  </div>
  <p class="footnote">Angebote und Merkliste sucht Tomou mit Websuche über euren Claude-Schlüssel. Sonnet 5.5 reicht dafür und kostet etwa die Hälfte von Opus. Grob 5 bis 30 Cent pro Suche (Schätzung).</p>

  <div class="caption">Läden</div>
  <div class="group">
    ${Object.entries(STORES).map(([k, v]) => `<div class="row"><span class="store-logo" style="background:${v.color};color:${v.text}">${v.name.toUpperCase()}</span><div class="main"></div><button class="check ${s.stores.includes(k) ? 'on' : ''}" data-store-toggle="${k}"></button></div>`).join('')}
    <div class="row"><div class="main">Bei Gleichstand</div><select data-setting="favorite">${Object.entries(STORES).map(([k, v]) => `<option value="${k}" ${s.favorite === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
    <div class="row"><div class="main">Einkaufen alle</div><div class="stepper"><button data-shopdays="-1">−</button><span>${s.shopDays} ${s.shopDays === 1 ? 'Tag' : 'Tage'}</span><button data-shopdays="1">+</button></div></div>
    <button class="row chev" data-act="edit-prices"><div class="main">Preise anpassen</div><span class="val">${Object.keys(s.priceOverrides).length || ''}</span></button>
  </div>

  <div class="caption">Daten & Familie teilen</div>
  <div class="group">
    <button class="row chev" data-act="export"><div class="ic" style="background:#007aff;color:#fff">⬆︎</div><div class="main"><div class="t">Daten exportieren</div><div class="s">Datei für Partnerin, Backup oder andere KI</div></div></button>
    <label class="row chev"><div class="ic" style="background:#34c759;color:#fff">⬇︎</div><div class="main"><div class="t">Daten importieren</div></div><input type="file" accept="application/json,.json" hidden data-import></label>
    <button class="row chev" data-act="copy-ai-recipe"><div class="ic" style="background:#af52de;color:#fff">✨</div><div class="main"><div class="t">Rezept-Auftrag für beliebige KI kopieren</div></div></button>
  </div>
  <p class="footnote">${cloudEnabled ? 'Vorrat, Einkauf, Wochenplan und der KI-Schlüssel sind für die ganze Familie gleich. Coach-Daten sieht nur die jeweilige Person. Fotos bleiben auf dem Gerät.' : 'Ohne Familien-Konto: exportieren und auf dem anderen Handy importieren.'}</p>
  ${cloudEnabled && cloud.user ? '<div class="btns"><button class="btn secondary" data-act="switch-member">Konto & Familie</button></div>' : ''}
  <div class="caption">Bildnachweise</div>
  <div class="group plain">${RECIPES.filter((r) => r.credit).map((r) => `<a class="row" href="${r.credit.url}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><div class="main"><div class="t" style="font-size:15px">${esc(r.name)}</div><div class="s">${esc(r.credit.by)}${r.credit.license ? ` · ${esc(r.credit.license)} · Wikimedia Commons` : ''}</div></div></a>`).join('')}</div>
  <div class="btns">${cloudEnabled && cloud.user ? '<button class="btn danger" data-act="delete-account">Konto und Daten löschen</button>' : ''}<button class="btn ${cloudEnabled && cloud.user ? 'secondary' : 'danger'}" data-act="reset">Daten auf diesem Gerät löschen</button></div>
  <p class="footnote center mt">Essensplaner · ${cloudEnabled ? (ui.syncError ? `Abgleich wartet: ${esc(ui.syncError)}` : 'mit Familien-Konto verbunden') : 'Daten nur auf diesem Gerät'}</p>`;
};

// ---------------- Auswärts gegessen ----------------
const outsideRow = (x) => `<button class="row" data-act="outside-del" data-id="${x.id}"><div class="ic" style="background:var(--tint-soft);color:var(--tint-dark)">🍽️</div><div class="main"><div class="t">${esc(x.name)}</div><div class="s">${x.date === today() ? '' : `${dayName(x.date)} · `}${esc(x.slot)} · auswärts${x.protein ? ` · ${x.protein} g Eiweiß` : ''}</div></div><span class="val">${x.kcal} kcal</span></button>`;
/** Auswärts gegessen: Text oder Sprache, Claude schätzt Kalorien, wird nur beim Coach dieser Person gebucht (kein Vorrat). */
function outsideSheet() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const yesterday = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return L.isoDate(d); })();
  let est = null, rec = null, listening = false;
  const sh = sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Auswärts gegessen</h3><span style="width:70px"></span></div>
    <p class="footnote" style="margin:0 0 10px">Schreib oder sag, was du gegessen hast. Tomou schätzt die Kalorien, du kannst alles noch ändern. Es zählt nur für ${esc(member().name)}, der Vorrat bleibt, wie er ist.</p>
    <div style="display:flex;gap:10px;align-items:flex-start"><textarea data-said style="min-height:84px;flex:1" placeholder="z. B. gestern Abend Bifteki mit Kartoffeln, Reis, Salat und Metaxa-Soße"></textarea>${SR ? '<button class="mic" data-mic aria-label="Ansagen" style="width:52px;height:52px;font-size:22px;flex:none">🎙️</button>' : ''}</div>
    <div class="btns"><button class="btn" data-est>✨ Kalorien schätzen</button></div>
    <div data-result></div>`);
  const ta = sh.querySelector('[data-said]'), out = sh.querySelector('[data-result]');
  const mic = sh.querySelector('[data-mic]');
  if (mic) mic.onclick = () => {
    if (listening) { try { rec.stop(); } catch { /* schon aus */ } return; }
    rec = new SR(); rec.lang = 'de-DE'; rec.interimResults = true; const pre = ta.value.trim();
    rec.onstart = () => { listening = true; mic.classList.add('on'); };
    rec.onresult = (e) => { ta.value = [pre, Array.from(e.results).map((r) => r[0].transcript).join(' ')].filter(Boolean).join(' '); };
    rec.onend = rec.onerror = () => { listening = false; mic.classList.remove('on'); };
    try { rec.start(); } catch { ta.focus(); }
  };
  const form = (x) => {
    const slots = ['Frühstück', 'Mittag', 'Abend', 'Snack'];
    out.innerHTML = `<div class="caption">Eintrag</div><div class="group">
      <div class="row"><div class="main">Gericht</div><input data-f="name" value="${esc(x.name)}"></div>
      <div class="row"><div class="main">Tag</div><input type="date" data-f="date" value="${x.date}" max="${today()}"></div>
      <div class="row"><div class="main">Mahlzeit</div><select data-f="slot">${slots.map((s2) => `<option ${s2 === x.slot ? 'selected' : ''}>${s2}</option>`).join('')}</select></div>
      <div class="row"><div class="main">Kalorien</div><input data-f="kcal" inputmode="numeric" value="${x.kcal || ''}" placeholder="z. B. 900"><span class="val">kcal</span></div>
      ${x.protein ? `<div class="row"><div class="main">Eiweiß · Kohlenh. · Fett</div><span class="val">${x.protein} · ${x.carbs || '?'} · ${x.fat || '?'} g</span></div>` : ''}
    </div>
    ${x.parts?.length ? `<p class="footnote">${x.parts.map(([n, k]) => `${esc(n)} ≈ ${k} kcal`).join(', ')}</p>` : ''}${x.hint ? `<p class="footnote">${esc(x.hint)}</p>` : ''}
    <div class="btns"><button class="btn" data-save>Beim Coach eintragen</button></div>`;
    out.querySelector('[data-save]').onclick = () => {
      const f = (k) => out.querySelector(`[data-f="${k}"]`).value.trim();
      const kcal = Math.round(Number(f('kcal').replace(',', '.')) || 0);
      if (!kcal) return toast('Bitte Kalorien eintragen');
      const entry = { id: L.uid(), date: f('date') || today(), slot: f('slot'), name: f('name') || 'Auswärts gegessen', kcal, protein: x.protein || null, carbs: x.carbs || null, fat: x.fat || null, text: ta.value.trim().slice(0, 300), at: Date.now() };
      closeSheet();
      commit(() => { const mm = member(); mm.meals = [...(mm.meals || []), entry].slice(-200); });
      toast(`${entry.name}: ${kcal} kcal eingetragen`);
    };
  };
  sh.querySelector('[data-est]').onclick = async (ev) => {
    const text = ta.value.trim();
    if (!text) return toast('Schreib kurz, was du gegessen hast');
    if (!chatReady()) { form({ name: text.slice(0, 60), date: /gestern/i.test(text) ? yesterday : today(), slot: /mittag/i.test(text) ? 'Mittag' : /früh/i.test(text) ? 'Frühstück' : 'Abend', kcal: '' }); return toast('Ohne Claude-Zugang: Kalorien bitte selbst eintragen'); }
    const b = ev.currentTarget; b.disabled = true; b.innerHTML = '<span class="spinner"></span> Tomou schätzt …';
    try {
      const j = extractJson(await askClaude(S.settings.ai, outsideMealPrompt(text, `${dayName(today(), true)} (${today()}), ${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`), { maxTokens: 1500 }), 'kcal');
      if (!j) throw new Error('Tomou hat keine Schätzung geliefert. Bitte noch einmal versuchen.');
      est = { name: String(j.name || text).slice(0, 80), date: /^\d{4}-\d{2}-\d{2}$/.test(j.datum) && j.datum <= today() ? j.datum : today(), slot: ['Frühstück', 'Mittag', 'Abend', 'Snack'].includes(j.mahlzeit) ? j.mahlzeit : 'Abend',
        kcal: Math.round(Number(j.kcal) || 0), protein: Math.round(Number(j.eiweiss_g) || 0) || null, carbs: Math.round(Number(j.kohlenhydrate_g) || 0) || null, fat: Math.round(Number(j.fett_g) || 0) || null,
        parts: Array.isArray(j.teile) ? j.teile.filter((t) => Array.isArray(t)).slice(0, 8).map(([n, k]) => [String(n).slice(0, 40), Math.round(Number(k) || 0)]) : [], hint: j.hinweis ? String(j.hinweis).slice(0, 200) : '' };
      form(est);
    } catch (e) { errorSheet('Schätzen hat nicht geklappt', e.message); }
    finally { b.disabled = false; b.textContent = '✨ Noch einmal schätzen'; }
  };
}

// ---------------- Cheat Day ----------------
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const cheatOn = () => S.settings.cheatDay !== '' && S.settings.cheatDay != null;
function cheatDaySheet() {
  const order = [1, 2, 3, 4, 5, 6, 0];
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Cheat Day</h3><span style="width:70px"></span></div>
    <p class="footnote" style="margin:4px 0 12px;text-align:center">Ein Tag pro Woche für Fertigpizza, Pommes oder Lieferessen. Der Coach zählt ihn nicht, und „Automatisch füllen“ plant abends etwas Fertiges ein, am liebsten aus eurem Vorrat.</p>
    <div class="group">${order.map((d) => `<button class="row" data-cheat-set="${d}"><div class="main">${WEEKDAYS[d]}</div>${String(S.settings.cheatDay) === String(d) ? '<span class="check on"></span>' : ''}</button>`).join('')}
      <button class="row" data-cheat-set=""><div class="main">Kein Cheat Day</div>${cheatOn() ? '' : '<span class="check on"></span>'}</button></div>`, (sh) => {
    sh.querySelectorAll('[data-cheat-set]').forEach((b) => (b.onclick = () => {
      closeSheet();
      const v = b.dataset.cheatSet === '' ? '' : Number(b.dataset.cheatSet);
      commit((s) => { s.settings.cheatDay = v; });
      toast(v === '' ? 'Kein Cheat Day' : `🍕 Cheat Day: ${WEEKDAYS[v]}`);
    }));
  });
}
/** Startseite: am Cheat Day eine Karte mit Fertigem aus dem Vorrat. */
function cheatCard() {
  if (!L.isCheatDay(today(), S.settings.cheatDay)) return '';
  const ready = L.readyMeals(S.pantry);
  const e = S.plan.find((x) => x.date === today() && x.slot === 'Abend');
  return `<button class="card mt cheat-card" data-act="cheat-today" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left"><div style="font-size:34px">🍕</div><div style="flex:1"><b>Heute ist Cheat Day</b><div class="footnote" style="margin:2px 0 0">${e ? `Heute Abend: ${esc(L.recipeById(e.recipeId)?.name || '')}. ` : ''}${ready.length ? `Im Vorrat: ${esc(ready.slice(0, 3).map((i) => i.name).join(', '))}` : 'Fertigpizza, Pommes oder bestellen. Zählt heute nicht.'}</div></div></button>`;
}
/** Auswahl für den Cheat Day: erst Fertiges aus dem Vorrat, dann einfache Cheat-Gerichte. */
function cheatSheet(date, slot = 'Abend') {
  const ready = L.readyMeals(S.pantry);
  const ranked = L.rankRecipes(S.pantry, S.family.servings, { cheat: true, recent: recentIds() });
  const row = (id, emoji, name, sub) => `<button class="row" data-cheat-pick="${esc(id)}"><div class="ic" style="background:linear-gradient(135deg,${grad(id).join(',')})">${emoji}</div><div class="main"><div class="t">${esc(name)}</div><div class="s">${sub}</div></div></button>`;
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>🍕 Cheat Day</h3><button class="action" data-normal style="color:var(--blue)">Normal</button></div>
    <p class="footnote" style="margin:4px 0 12px;text-align:center">${slot}, ${dayName(date, true)}. Der Coach zählt den Tag nicht. Genießt es!</p>
    ${ready.length ? `<div class="caption">Aus eurem Vorrat</div><div class="group">${ready.map((i, n) => row(`vorrat:${n}`, L.emojiFor ? L.emojiFor(i.name) : '🍽️', i.name, `${L.fmtQty(i.qty, i.unit)} da · einfach aufbacken`)).join('')}</div>` : ''}
    <div class="caption">Schnell gemacht</div><div class="group">${ranked.map((x) => row(x.recipe.id, x.recipe.emoji, x.recipe.name, `${Math.round(x.score * 100)}% im Vorrat · ${x.recipe.time} Min`)).join('')}</div>
    <p class="footnote">Lieferessen oder Essen gehen? Dann einfach nichts eintragen, der Tag zählt trotzdem nicht.</p>`, (sh) => {
    sh.querySelector('[data-normal]').onclick = () => { closeSheet(true); normalPick(date, slot); };
    sh.querySelectorAll('[data-cheat-pick]').forEach((b) => (b.onclick = () => {
      let id = b.dataset.cheatPick;
      closeSheet();
      commit((s) => {
        if (id.startsWith('vorrat:')) {
          const r = L.readyRecipe(ready[Number(id.slice(7))], s.family.servings);
          s.myRecipes = [...(s.myRecipes || []).filter((x) => x.id !== r.id), r].slice(-60);
          L.setCustomRecipes(s.myRecipes);
          id = r.id;
        }
        dropSlot(s, date, slot);
        s.plan.push({ id: L.uid(), date, slot, recipeId: id, servings: s.family.servings, cooked: false, cheat: true, ...stamp() });
      });
      toast(`🍕 ${L.recipeById(id)?.name || 'Eingeplant'}`);
      afterPlanned(id, S.family.servings);
    }));
  });
}

// ---------------- Küchen-Vorlieben ----------------
const GENERIC_CUISINES = ['vegetarisch', 'vegan', 'salate', 'suppen', 'kinder', 'fastfood'];
const TASTE_SEEN = 'essen-taste-seen';
const WELCOME_SEEN = 'essen-welcome-seen';
/** Einmal pro Person und Gerät: persönliche Begrüßung mit dem, was die App für die Familie tut. */
function welcomeSheet(next) {
  const m = member();
  const name = m.name && !['Ich', 'Partnerin'].includes(m.name) ? m.name : '';
  const fam = cloud.household?.name;
  const sh = sheet(`<div class="welcome">
      <div class="wv">🥗</div>
      <h2>${name ? `Hallo ${esc(name)}!` : 'Willkommen!'}</h2>
      <p>${fam ? `Schön, dass du bei ${esc(fam)} dabei bist.` : 'Schön, dass du da bist.'} Hier plant ihr gemeinsam, was auf den Tisch kommt, und gebt dabei weniger aus.</p>
      <div class="feat">
        <div><span class="fi">📸</span><div><b>Vorrat per Foto</b><span>Kühlschrank fotografieren, die App weiß, was da ist.</span></div></div>
        <div><span class="fi">🗓️</span><div><b>Woche mit einem Tipp</b><span>Gerichte nach eurem Geschmack, mittags schnell, abends gern doppelt für morgen.</span></div></div>
        <div><span class="fi">💶</span><div><b>Günstig einkaufen</b><span>Jedes Gericht mit Preis pro Portion, die Liste sagt, wo es am wenigsten kostet.</span></div></div>
      </div>
      <button class="btn" data-go>Los geht’s</button>
    </div>`);
  const done = () => { const who = cloud.user?.id || 'lokal'; const seen = (localStorage.getItem(WELCOME_SEEN) || '').split(',').filter(Boolean); if (!seen.includes(who)) localStorage.setItem(WELCOME_SEEN, [...seen, who].join(',')); };
  sh.querySelector('[data-go]').onclick = () => { done(); closeSheet(); next?.(); };
  document.querySelector('.backdrop').onclick = () => { done(); closeSheet(); next?.(); };
}
/** Lieblingsküchen als Text für Claude und die Einstellungen, z. B. "Schwäbisch, Italienisch; außerdem: Omas Rouladen". */
function tasteText() {
  const l = (S.family.cuisines || []).map(L.cuisineLabel).join(', ');
  const n = (S.family.cuisineNote || '').trim();
  return [l, n && (l ? `außerdem: ${n}` : n)].filter(Boolean).join('; ');
}
/** Neue Familie oder neues Mitglied: einmal pro Person und Gerät fragen, was ihr gern esst. */
function maybeAskTaste() {
  // v60: Aldi Süd einmalig als Laden dazunehmen (abschaltbar unter Einstellungen > Läden)
  if (!S.settings.aldi60) commit((st) => { if (!st.settings.stores.includes('aldi')) st.settings.stores = [...st.settings.stores, 'aldi']; st.settings.aldi60 = true; });
  if (ui.tasteAsked || ui.auth || document.querySelector('.sheet:not(.out)')) return;
  if (cloudEnabled && cloud.user && cloud.household && !String(cloud.household.name || '').trim() && !ui.nameAsked) { ui.nameAsked = true; return setTimeout(() => { if (!document.querySelector('.sheet')) familyNameSheet(); }, 700); }
  const who = cloud.user?.id || 'lokal';
  const welcomed = (localStorage.getItem(WELCOME_SEEN) || '').split(',').includes(who);
  const tasted = (localStorage.getItem(TASTE_SEEN) || '').split(',').includes(who);
  if (welcomed && tasted) {
    // Steht gerade ein anderes Fenster offen, beim nächsten Mal nochmal versuchen
    if (!S.family.priceMode && !ui.priceAsked && isPro()) { ui.priceAsked = true; setTimeout(() => { if (document.querySelector('.sheet:not(.out)') || ui.auth) ui.priceAsked = false; else priceModeSheet(true); }, 900); return; }
    if (needPantryAsk() && !ui.pantryAsk) { ui.pantryAsk = true; setTimeout(() => { if (!document.querySelector('.sheet:not(.out), .kids, .ck, .tour') && !ui.auth) pantryAskSheet(); }, 900); return; }
    // Regelmäßig nachfragen, ob der Vorrat noch stimmt (Standard: jede Woche)
    if (stockEvery() && S.pantry.length && stockAge() >= stockEvery() && !ui.stockAsked) { ui.stockAsked = true; setTimeout(() => { if (document.querySelector('.sheet:not(.out), .kids, .ck, .tour') || ui.auth) { ui.stockAsked = false; return; } stockCheckSheet(); }, 2200); return; }
    // Einmal nach dem Update: ganzen Plan gegen den Vorrat prüfen (Anton hatte vorher schon Dinge gelöscht)
    if (!modeState().planCheck57 && S.plan.some((e) => !e.cooked && e.date >= today()) && !ui.planCheck) { ui.planCheck = true; setTimeout(() => { if (document.querySelector('.sheet:not(.out), .kids, .ck, .tour') || ui.auth) { ui.planCheck = false; return; } saveMode({ planCheck57: true }); askPlanNeeds(null, { title: 'Plan-Check: Das fehlt noch' }); }, 2500); return; }
    if ((S.family.priceMode || ui.priceAsked || !isPro()) && !ui.tourAsked) { ui.tourAsked = true; setTimeout(() => { if (document.querySelector('.sheet:not(.out), .kids, .ck, .tour') || ui.auth) ui.tourAsked = false; else maybeOfferTour(); }, 1200); }
    return;
  }
  ui.tasteAsked = true;
  setTimeout(() => { if (document.querySelector('.sheet')) return; if (!isPro()) return quickStartSheet(); welcomed ? tasteSheet(true) : welcomeSheet(() => { if (!tasted) setTimeout(() => tasteSheet(true), 380); }); }, 650);
}
function tasteSheet(first) {
  // Schon bestehende Familie ohne Angabe: mit dem vorbelegen, was sich bisher gezeigt hat
  const known = S.family.cuisines ?? ((S.history.length || S.plan.length || (S.myRecipes || []).length) ? ['buergerlich', 'schwaebisch', 'italienisch'] : []);
  const pick = new Set(known);
  const done = (save) => {
    const who = cloud.user?.id || 'lokal';
    const seen = (localStorage.getItem(TASTE_SEEN) || '').split(',').filter(Boolean);
    if (!seen.includes(who)) localStorage.setItem(TASTE_SEEN, [...seen, who].join(','));
    if (save) {
      const note = sh.querySelector('[data-taste-note]').value.trim().slice(0, 200);
      commit((s) => { s.family.cuisines = CUISINES.map((c) => c.id).filter((id) => pick.has(id)); s.family.cuisineNote = note; });
      toast(pick.size || note ? 'Gespeichert. Tomou richtet Vorschläge danach aus.' : 'Gespeichert');
    }
    closeSheet();
  };
  const sh = sheet(`<div class="hdr"><button class="action" data-taste-later style="color:var(--blue)">${first ? 'Später' : 'Abbrechen'}</button><h3>Was esst ihr gern?</h3><button class="action" data-taste-save style="color:var(--blue);font-weight:600">Fertig</button></div>
    <p class="footnote" style="margin:4px 0 14px;text-align:center">Tippt alles an, was euch schmeckt. Tomou schlägt dann vor allem solche Gerichte vor, unabhängig vom Abnehmen. Später in den Einstellungen änderbar.</p>
    <div class="taste-grid no-ic">${CUISINES.map((c) => `<button class="taste ${pick.has(c.id) ? 'on' : ''}" data-taste="${c.id}"><span class="te">${c.emoji}</span><span>${esc(c.label)}</span></button>`).join('')}</div>
    <div class="group mt"><div class="row"><input data-taste-note value="${esc(S.family.cuisineNote || '')}" placeholder="Sonst noch? z. B. Omas Rouladen, Thai-Curry" style="text-align:left;width:100%"></div></div>
    <div class="btns"><button class="btn" data-taste-save>Fertig</button></div>`);
  sh.querySelectorAll('[data-taste]').forEach((b) => (b.onclick = () => { const id = b.dataset.taste; pick.has(id) ? pick.delete(id) : pick.add(id); b.classList.toggle('on', pick.has(id)); navigator.vibrate?.(8); }));
  sh.querySelectorAll('[data-taste-save]').forEach((b) => (b.onclick = () => done(true)));
  sh.querySelector('[data-taste-later]').onclick = () => done(false);
}

// ---------------- Onboarding ----------------
function onboarding() {
  return `<section class="screen" style="inset:0;display:flex;flex-direction:column;justify-content:center;padding-bottom:calc(32px + var(--safe-b))">
    <div class="stagger center">
      <div style="font-size:72px;animation:float 3s ease-in-out infinite">🥗</div>
      <h1 class="largetitle">Essensplaner</h1>
      <p style="color:var(--label2);margin-top:-6px">Gesund abnehmen, günstig einkaufen, und das Kind isst mit.</p>
      <div class="group" style="text-align:left;margin-top:18px">
        <div class="row"><div class="ic">📸</div><div class="main"><div class="t">Vorrat per Foto</div><div class="s">Kühlschrank fotografieren, Rezepte bekommen</div></div></div>
        <div class="row"><div class="ic">🛒</div><div class="main"><div class="t">Günstigster Laden</div><div class="s">Edeka, Penny oder Netto (Schätzpreise)</div></div></div>
        <div class="row"><div class="ic">🎯</div><div class="main"><div class="t">Abnehm-Coach</div><div class="s">Kalorienziel und Fortschritt für euch beide</div></div></div>
      </div>
      <div class="caption" style="text-align:left">Wer nutzt die App auf diesem Handy?</div>
      <div class="group" style="text-align:left">
        ${S.family.members.map((m, i) => `<div class="row"><input data-member-name="${m.id}" value="${['Ich', 'Partnerin'].includes(m.name) ? '' : esc(m.name)}" placeholder="${i ? 'Name Partner/in' : 'Dein Name'}" style="text-align:left"><button class="btn small" data-start-as="${m.id}">Das bin ich</button></div>`).join('')}
      </div>
    </div></section>`;
}

// ---------------- Sheets & Toasts ----------------
function sheet(html, mount) {
  closeSheet(true);
  const bd = document.createElement('div'); bd.className = 'backdrop';
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.innerHTML = `<div class="grab"></div>${html}`;
  bd.onclick = () => closeSheet();
  document.body.append(bd, sh);
  sh.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => closeSheet()));
  let y0 = null;
  sh.addEventListener('touchstart', (e) => { if (sh.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  sh.addEventListener('touchmove', (e) => { if (y0 != null) { const d = e.touches[0].clientY - y0; if (d > 0) sh.style.transform = `translateY(${d}px)`; } }, { passive: true });
  sh.addEventListener('touchend', (e) => { if (y0 == null) return; const d = e.changedTouches[0].clientY - y0; y0 = null; if (d > 120) closeSheet(); else sh.style.transform = ''; });
  hydrateImages(sh);
  mount?.(sh);
  return sh;
}
function closeSheet(instant) {
  document.querySelectorAll('.sheet, .backdrop').forEach((el) => {
    if (instant) return el.remove();
    el.style.transform = '';
    el.classList.add('out');
    setTimeout(() => el.remove(), 280);
  });
}
function toast(msg, undo = null) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = document.createElement('div'); t.className = `toast${undo ? ' has-undo' : ''}`; t.textContent = msg;
  if (undo) {
    const b = document.createElement('button'); b.className = 'toast-undo'; b.textContent = 'Rückgängig';
    b.onclick = () => { t.remove(); undo(); toast('Rückgängig gemacht'); };
    t.append(b);
  }
  document.body.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, undo ? 6000 : 2400);
  navigator.vibrate?.(10);
}
/** Änderung mit „Rückgängig“ im Hinweis: vorher Stand merken, bei Tipp zurückholen. Gegen Fehlbedienung. */
const UNDO_KEYS = ['pantry', 'shopping', 'plan', 'watch', 'swipes', 'history', 'family', 'saveLog'];
/** Vorrat außer der Reihe weniger geworden: Fehlt das jetzt für geplante Gerichte? Dann fragen, ob es auf die Einkaufsliste soll. */
function askPlanNeeds(names, { title = 'Fehlt jetzt für euren Plan' } = {}) {
  const kinds = names ? new Set(names.map((n) => L.kindOf(n))) : null; // null = alles im Plan prüfen
  const plan = S.plan.filter((e) => !e.cooked && e.date >= today()).sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));
  const need = new Map(); // Art -> { name, qty, unit, for:Set, dishes:[] }
  for (const e of plan) {
    const r0 = L.recipeById(e.recipeId); if (!r0) continue;
    const r = L.withSwap(r0, e.swap);
    for (const it of L.recipeMatch(r, [], e.servings || S.family.servings).items) {
      const k = L.kindOf(it.name); if (kinds && !kinds.has(k)) continue;
      const got = (e.booked?.[k] || 0);
      const x = need.get(k) || { name: it.name, qty: 0, ids: new Set(), dishes: [] };
      x.qty += Math.max(0, it.need - got); x.ids.add(r0.id); x.dishes.push(`${r0.name} (${e.date === today() ? 'heute' : dayName(e.date)})`); need.set(k, x);
    }
  }
  const rows = [];
  for (const [k, x] of need) {
    const have = L.pantryQty(S.pantry, x.name);
    const listed = S.shopping.filter((i) => !i.checked && L.kindOf(i.name) === k).reduce((t, i) => t + (Number(i.qty) || 0), 0);
    const short = x.qty - have - listed;
    if (short > 1e-6) rows.push({ ...x, short, unit: L.productOf(x.name)?.unit || '' });
  }
  if (!rows.length) return;
  setTimeout(() => {
    if (document.querySelector('.sheet:not(.out)')) return;
    const sh = sheet(`<div class="quick-start"><div class="wv">🛒</div><h2>${esc(title)}</h2>
      <p class="footnote center" style="margin-top:-4px">Das braucht ihr noch für geplante Gerichte.</p>
      <div class="group" style="margin-top:12px">${rows.map((x) => `<div class="row"><div class="ic" style="background:var(--fill)">${prodIcon(x.name)}</div><div class="main"><div class="t">${esc(x.name)} · ${esc(L.fmtQty(x.short, x.unit))}</div><div class="s">für ${esc(x.dishes.slice(0, 2).join(', '))}${x.dishes.length > 2 ? ' …' : ''}</div></div></div>`).join('')}</div>
      <div class="btns" style="margin-top:12px"><button class="btn" data-yes>Auf die Einkaufsliste</button><button class="btn secondary" data-no>Nein, passt so</button></div></div>`);
    sh.querySelector('[data-yes]').onclick = () => { closeSheet(); commit((st) => { st.shopping = L.mergeShopping(st.shopping, rows.map((x) => ({ name: x.name, qty: Math.round(x.short * 100) / 100, for: [...x.ids] }))); }); toast(`${rows.length === 1 ? rows[0].name : `${rows.length} Artikel`} auf der Einkaufsliste`); };
    sh.querySelector('[data-no]').onclick = () => closeSheet();
  }, 900);
}

/** Alles steht angeblich im Vorrat: fragen, ob das stimmt. */
function stockAskSheet(title, buyAll) {
  const sh = sheet(`<div class="quick-start"><div class="wv">🧺</div><h2>Laut Vorrat ist alles da</h2>
    <p class="footnote center" style="margin-top:-4px">Für ${esc(title)} habt ihr laut App alles im Haus. Stimmt das noch?</p>
    <div class="btns" style="margin-top:12px"><button class="btn" data-ok>Ja, alles da</button><button class="btn secondary" data-all>Nein, alles einkaufen</button><button class="btn secondary" data-check>Vorrat jetzt prüfen</button></div></div>`);
  sh.querySelector('[data-ok]').onclick = () => { closeSheet(); toast('Eingeplant · alles im Vorrat ✓'); };
  sh.querySelector('[data-all]').onclick = () => buyAll();
  sh.querySelector('[data-check]').onclick = () => { closeSheet(true); setTimeout(() => stockCheckSheet(), 300); };
}

/** „Stimmt euer Vorrat noch?“: alles durchgehen, Weg-Markiertes entfernen. Erinnerung je nach Einstellung (Standard: alle 7 Tage). */
const STOCK_EVERY = { 3: 'alle 3 Tage', 7: 'jede Woche', 14: 'alle 2 Wochen', 0: 'nie' };
const stockEvery = () => (S.settings.stockEvery ?? 7);
function stockCheckSheet() {
  const items = [...S.pantry].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const gone = new Set();
  if (!items.length) { commit((st) => { st.pantryChecked = Date.now(); }); return toast('Der Vorrat ist leer'); }
  const sh = sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Später</button><h3>Stimmt der Vorrat?</h3><span style="width:60px"></span></div>
    <p class="footnote" style="margin:0 0 8px">Tippe an, was nicht mehr da ist. Der Rest bleibt.</p>
    <div class="group" data-list>${items.map((it) => `<button class="row" data-g="${it.id}" style="width:100%;text-align:left"><span class="check on"></span><div class="ic" style="background:var(--fill)">${prodIcon(it.name)}</div><div class="main"><div class="t">${esc(it.name)}</div></div><span class="val">${esc(L.fmtQty(it.qty, it.unit))}</span></button>`).join('')}</div>
    <div class="btns"><button class="btn" data-done>Alles stimmt</button></div>
    <p class="footnote">Erinnerung: ${STOCK_EVERY[stockEvery()]}. Ändern unter Einstellungen.</p>`);
  const btn = sh.querySelector('[data-done]');
  sh.querySelectorAll('[data-g]').forEach((r) => (r.onclick = () => { const id = r.dataset.g; gone.has(id) ? gone.delete(id) : gone.add(id); r.classList.toggle('off', gone.has(id)); r.querySelector('.check').classList.toggle('on', !gone.has(id)); btn.textContent = gone.size ? `${gone.size} entfernen, Rest stimmt` : 'Alles stimmt'; }));
  btn.onclick = () => {
    const names = items.filter((x) => gone.has(x.id)).map((x) => x.name);
    closeSheet();
    commit((st) => { st.pantry = st.pantry.filter((x) => !gone.has(x.id)); st.pantryChecked = Date.now(); });
    toast(names.length ? `${names.length} aus dem Vorrat entfernt` : 'Danke, Vorrat geprüft ✓');
    if (names.length) askPlanNeeds(names);
  };
}

function undoable(msg, fn) {
  const snap = structuredClone(Object.fromEntries(UNDO_KEYS.map((k) => [k, S[k]])));
  commit(fn);
  toast(msg, () => commit((s) => { for (const k of UNDO_KEYS) if (snap[k] !== undefined) s[k] = snap[k]; }));
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}

// ---------------- Bilder ----------------
const seenImg = new Set();
function hydrateImages(root) {
  root.querySelectorAll('img[data-rimg]').forEach(async (img) => {
    const id = img.dataset.rimg;
    const r = L.recipeById(id);
    let url = null;
    const own = S.recipePhotos?.[id];
    if (own && photoURL.get(own)) url = photoURL.get(own);
    else url = recipeImage(r);
    if (!url) return;
    if (seenImg.has(url)) img.classList.add('instant');
    img.onload = () => { seenImg.add(url); img.classList.add('loaded'); img.style.opacity = 1; if (img.style.position === 'absolute') { img.style.width = '100%'; img.style.height = '100%'; img.style.objectFit = 'cover'; img.style.inset = '0'; } };
    img.src = url;
  });
}

// ---------------- Aktionen ----------------
function bind(root) {
  root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => go(b.dataset.tab)));
  root.querySelectorAll('[data-story]').forEach((b) => (b.onclick = () => openStory(b.dataset.story)));
  root.querySelectorAll('[data-fam]').forEach((b) => (b.onclick = () => {
    const off = b.dataset.off === '1';
    const doIt = async () => { b.disabled = true; try { await C.adminFamilySet(b.dataset.fam, off); toast(off ? 'Familie pausiert' : 'Familie wieder aktiv'); ui.admin = null; render(); } catch (e) { b.disabled = false; toast(e.message); } };
    if (!off) return doIt();
    sheet(`<h3 class="center" style="margin-top:8px">Familie pausieren?</h3><p class="footnote center">Alle in dieser Familie kommen nicht mehr in die App und nicht mehr zu „Wir“. Der geteilte Claude-Zugang wird ausgeschaltet. Es wird nichts gelöscht, du kannst sie jederzeit wieder aktivieren.</p><div class="btns"><button class="btn danger" data-ok>Pausieren</button><button class="btn secondary" data-close>Abbrechen</button></div>`, (sh) => { sh.querySelector('[data-ok]').onclick = () => { closeSheet(true); doIt(); }; });
  }));
  root.querySelectorAll('[data-fam-del]').forEach((b) => (b.onclick = () => {
    const name = b.dataset.famName;
    sheet(`<h3 class="center" style="margin-top:8px">„${esc(name)}“ löschen?</h3><p class="footnote center">Löscht die Familie endgültig: alle Konten der Mitglieder, Vorrat, Einkauf, Wochenplan, Coach-Daten, Wir-Posts mit Fotos und Kommentaren. Das kann nicht rückgängig gemacht werden. Nur pausieren geht mit dem Schalter „Familie aktiv“.</p>
      <div class="caption">Zum Bestätigen LÖSCHEN eingeben</div><div class="group"><div class="row"><input data-confirm autocapitalize="characters" autocomplete="off" placeholder="LÖSCHEN" style="text-align:left;flex:1"></div></div>
      <div class="btns"><button class="btn danger" data-go disabled>Endgültig löschen</button><button class="btn secondary" data-close>Abbrechen</button></div>`, (sh) => {
      const inp = sh.querySelector('[data-confirm]'), go = sh.querySelector('[data-go]');
      inp.oninput = () => { go.disabled = inp.value.trim().toUpperCase() !== 'LÖSCHEN'; };
      go.onclick = async () => { go.disabled = true; go.innerHTML = '<span class="spinner"></span>'; try { await C.adminFamilyDelete(b.dataset.famDel); closeSheet(); toast(`„${name}“ ist gelöscht`); ui.admin = null; render(); } catch (e) { go.disabled = false; go.textContent = 'Endgültig löschen'; toast(e.message); } };
    });
  }));
  root.querySelectorAll('[data-tgu]').forEach((b) => (b.onclick = async () => { b.disabled = true; try { await C.adminSocialSet(b.dataset.tgu, b.dataset.st); toast(b.dataset.st === 'active' ? 'Freigeschaltet ✓' : 'Gesperrt'); ui.admin = null; render(); } catch (e) { b.disabled = false; toast(e.message); } }));
  root.querySelectorAll('[data-mod]').forEach((b) => (b.onclick = async () => { b.disabled = true; try { await C.adminModerate(Number(b.dataset.mod), b.dataset.a); toast(b.dataset.a === 'delete' ? 'Gelöscht' : 'Bleibt sichtbar'); ui.admin = null; TG.loaded = false; render(); } catch (e) { b.disabled = false; toast(e.message); } }));
  wireTopf(root);
  root.querySelectorAll('[data-push]').forEach((b) => (b.onclick = () => { if (b.dataset.filter) ui.recipeFilter = b.dataset.filter; push(b.dataset.push); }));
  root.querySelectorAll('[data-back]').forEach((b) => (b.onclick = pop));
  root.querySelectorAll('[data-open-recipe]').forEach((b) => (b.onclick = () => push('rezept', b.dataset.openRecipe)));
  root.querySelectorAll('[data-grant]').forEach((b) => (b.onclick = async () => {
    const f = ui.admin.families.find((x) => x.id === b.dataset.grant);
    try { await C.adminSetAccess(f.id, !f.granted, Number(f.monthly_limit) || 100); f.granted = !f.granted; render(); toast(f.granted ? 'Freigegeben' : 'Gesperrt'); } catch (e) { toast(e.message); }
  }));
  root.querySelectorAll('[data-limit]').forEach((i) => (i.onchange = async () => {
    const f = ui.admin.families.find((x) => x.id === i.dataset.limit);
    const lim = Math.max(0, Math.min(10000, Math.round(Number(i.value) || 0)));
    try { await C.adminSetAccess(f.id, !!f.granted, lim); f.monthly_limit = lim; toast(`Limit: ${lim} Anfragen pro Monat`); } catch (e) { toast(e.message); }
  }));
  root.querySelectorAll('[data-fb-done]').forEach((b) => (b.onclick = async () => {
    try { await C.adminFeedbackDone(Number(b.dataset.fbDone), b.dataset.done === '1'); ui.admin.feedback.find((f) => String(f.id) === b.dataset.fbDone).done = b.dataset.done === '1'; render(); } catch (e) { toast(e.message); }
  }));
  root.querySelectorAll('[data-family-name]').forEach((i) => (i.onchange = async () => {
    try { await C.setFamilyName(i.value.trim().slice(0, 60)); cloud.household.name = i.value.trim().slice(0, 60); toast('Gespeichert'); } catch (e) { toast(e.message); }
  }));
  root.querySelectorAll('[data-filter-set]').forEach((b) => (b.onclick = () => { ui.recipeFilter = b.dataset.filterSet; render(); }));
  root.querySelectorAll('[data-act]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); if (b.parentElement?.closest('[data-open-recipe],[data-act]')) e.stopPropagation(); ACT[b.dataset.act]?.(b); }));
  root.querySelectorAll('[data-start-as]').forEach((b) => (b.onclick = () => commit((s) => { s.activeMember = b.dataset.startAs; s.onboarded = true; })));
  root.querySelectorAll('[data-member-name]').forEach((i) => (i.onchange = () => { S.family.members.find((m) => m.id === i.dataset.memberName).name = i.value.trim() || (i.dataset.memberName === 'p1' ? 'Ich' : 'Partnerin'); persist(); }));
  root.querySelectorAll('[data-family]').forEach((i) => (i.onchange = () => { S.family[i.dataset.family] = i.value.trim(); persist(); }));
  root.querySelectorAll('[data-portions]').forEach((b) => (b.onclick = () => commit((s) => { s.family.servings = Math.max(1, Math.min(8, s.family.servings + Number(b.dataset.portions))); })));
  root.querySelectorAll('[data-shopdays]').forEach((b) => (b.onclick = () => commit((s) => { s.settings.shopDays = Math.max(1, Math.min(7, s.settings.shopDays + Number(b.dataset.shopdays))); })));
  root.querySelectorAll('[data-ai]').forEach((i) => (i.onchange = () => {
    const firstKey = i.dataset.ai === 'key' && !S.settings.ai.key && i.value.trim();
    commit((s) => { s.settings.ai[i.dataset.ai] = i.value.trim(); if (i.dataset.ai === 'provider') s.settings.ai.model = ''; if (firstKey) s.settings.ai.enabled = true; });
    if (firstKey) toast('Schlüssel gespeichert, automatische Analyse ist an');
  }));
  root.querySelectorAll('[data-setting]').forEach((i) => (i.onchange = () => commit((s) => { s.settings[i.dataset.setting] = i.value; })));
  root.querySelectorAll('[data-store-toggle]').forEach((b) => (b.onclick = () => commit((s) => { const k = b.dataset.storeToggle; s.settings.stores = s.settings.stores.includes(k) ? s.settings.stores.filter((x) => x !== k) : [...s.settings.stores, k]; if (!s.settings.stores.length) s.settings.stores = [k]; })));
  root.querySelectorAll('[data-member]').forEach((b) => (b.onclick = () => commit((s) => { s.activeMember = b.dataset.member; })));
  root.querySelectorAll('[data-mfield]').forEach((i) => (i.onchange = () => commit((s) => {
    const m = s.family.members.find((x) => x.id === s.activeMember);
    const k = i.dataset.mfield;
    m[k] = ['name', 'sex'].includes(k) ? i.value : Number(String(i.value).replace(',', '.')) || null;
    if (k === 'start' && m.start && !m.weight) m.weight = m.start;
  })));
  root.querySelectorAll('[data-shopview]').forEach((b) => (b.onclick = () => { ui.shopView = b.dataset.shopview; render(); }));
  root.querySelectorAll('[data-shopfor]').forEach((b) => (b.onclick = () => { ui.shopFor = b.dataset.shopfor || null; render(); }));
  root.querySelectorAll('[data-drink-photo]').forEach((i) => (i.onchange = () => { const fs = [...(i.files || [])]; i.value = ''; if (fs.length) drinkPhotos(fs.slice(0, 6)); }));
  root.querySelectorAll('[data-drink-check]').forEach((b) => (b.onclick = () => commit((st) => { st.drinks.list = st.drinks.list.map((x) => (x.id === b.dataset.drinkCheck ? { ...x, checked: !x.checked } : x)); })));
  root.querySelectorAll('[data-drink-del]').forEach((b) => (b.onclick = () => { const id = b.dataset.drinkDel; undoable('Getränk gelöscht', (st) => { st.drinks.list = st.drinks.list.filter((x) => x.id !== id); }); }));
  root.querySelectorAll('[data-receipt]').forEach((i) => (i.onchange = () => { const f = i.files?.[0]; i.value = ''; if (f) receiptFlow(f); }));
  wireSwipe(root);
  root.querySelectorAll('[data-check]').forEach((b) => (b.onclick = () => commit((s) => { const it = s.shopping.find((x) => x.id === b.dataset.check); it.checked = !it.checked; })));
  root.querySelectorAll('[data-edit-shop]').forEach((b) => (b.onclick = () => editShop(b.dataset.editShop)));
  root.querySelectorAll('[data-edit-pantry]').forEach((b) => (b.onclick = () => editPantry(b.dataset.editPantry)));
  root.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => commit((s) => {
    const [id, dir] = b.dataset.step.split('|');
    const it = s.pantry.find((x) => x.id === id);
    const p = L.productOf(it.name);
    const step = it.unit === 'Stk' ? 1 : p ? Math.max(50, Math.round(p.pack / 5 / 50) * 50) : 100;
    const next = Math.max(0, it.qty + Number(dir) * step);
    if (!next) { setTimeout(() => emptySheet(id), 0); return; }
    it.qty = next;
  })));
  root.querySelectorAll('[data-search]').forEach((i) => (i.oninput = () => { ui.pantryQuery = i.value; const pos = i.selectionStart; render(); const n = document.querySelector('[data-search]'); n.focus(); n.setSelectionRange(pos, pos); }));
  root.querySelectorAll('[data-serv]').forEach((b) => (b.onclick = () => { const [id, d] = b.dataset.serv.split('|'); ui.servings ||= {}; ui.servings[id] = Math.max(0.5, (ui.servings[id] ?? S.family.servings) + Number(d)); render(); }));
  root.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => pickRecipe(...b.dataset.pick.split('|'))));
  root.querySelectorAll('[data-plan-entry]').forEach((b) => (b.onclick = () => { if (Date.now() - DRAG.endedAt < 400) return; planEntrySheet(b.dataset.planEntry); }));
  wireDrag(root);
  root.querySelectorAll('[data-watch]').forEach((b) => (b.onclick = () => watchSheet(b.dataset.watch)));
  root.querySelectorAll('[data-photo]').forEach((b) => (b.onclick = () => { const id = b.dataset.photo; ui.selected.has(id) ? ui.selected.delete(id) : ui.selected.add(id); render(); }));
  // iPhone: Feld nach jeder Auswahl durch ein frisches ersetzen, sonst öffnet die Galerie beim zweiten Mal nicht mehr
  const bindUpload = (i) => (i.onchange = () => { const files = [...(i.files || [])]; const f = i.cloneNode(); i.replaceWith(f); bindUpload(f); addPhotos(files).catch((e) => errorSheet('Foto ging nicht', e?.message || 'Bitte noch einmal versuchen.')); });
  root.querySelectorAll('[data-upload]').forEach(bindUpload);
  root.querySelectorAll('[data-recipe-photo]').forEach((i) => (i.onchange = () => setRecipePhoto(i.dataset.recipePhoto, i.files[0])));
  root.querySelectorAll('[data-import]').forEach((i) => (i.onchange = async () => {
    try { const me = cloudEnabled ? member() : null; S = importState(await i.files[0].text(), S); if (me) { S.family.members = [me]; S.activeMember = 'me'; } persist(); render(); toast('Daten importiert'); } catch (e) { toast(e.message); }
  }));
  const drop = root.querySelector('#drop');
  if (drop) {
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('drag'); };
    drop.ondragleave = () => drop.classList.remove('drag');
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('drag'); addPhotos([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))); };
  }
}

const ACT = {
  'outside-meal': () => outsideSheet(),
  'outside-del': (b) => { const id = b.dataset.id; const x = (member().meals || []).find((y) => y.id === id); if (!x) return; sheet(`<h3>${esc(x.name)}</h3><p class="footnote center" style="margin-bottom:12px">${dayName(x.date, true)}, ${esc(x.slot)} · ${x.kcal} kcal</p><div class="btns"><button class="btn danger" data-del>Eintrag löschen</button></div>`, (sh) => { sh.querySelector('[data-del]').onclick = () => { closeSheet(); undoable('Gelöscht', () => { const mm = member(); mm.meals = (mm.meals || []).filter((y) => y.id !== id); }); }; }); },
  'nm-cook': (b) => { const e = S.plan.find((x) => x.id === b.dataset.entry); if (e) cookSheet(e.recipeId, e.servings || S.family.servings, e.id); },
  'nm-shop': (b) => afterPlanned(b.dataset.id, Number(b.dataset.sv) || S.family.servings),
  'nm-plan': (b) => { const id = b.dataset.id, slot = new Date().getHours() < 14 ? 'Mittag' : 'Abend'; const old = S.plan.find((e) => e.date === today() && e.slot === slot); (old ? (fn) => undoable(`${L.recipeById(old.recipeId)?.name || 'Gericht'} ersetzt`, fn) : commit)((s) => { dropSlot(s, today(), slot); s.plan.push({ id: L.uid(), date: today(), slot, recipeId: id, servings: s.family.servings, cooked: false, ...stamp() }); }); afterPlanned(id, S.family.servings, null, !!old); },
  'autofill-week': () => { ui.weekOffset = 0; ACT.autofill(); },
  'toggle-done': () => commit((s) => { s.settings.hideDone = s.settings.hideDone === false; }),
  'cheat-day': () => cheatDaySheet(),
  'cheat-today': () => cheatSheet(today(), 'Abend'),
  taste: () => tasteSheet(false),
  'stock-every': () => { const order = [7, 14, 0, 3]; const next = order[(order.indexOf(stockEvery()) + 1) % order.length]; commit((st) => { st.settings.stockEvery = next; }); toast(`Vorrat prüfen: ${STOCK_EVERY[next]}`); },
  'stock-check': () => stockCheckSheet(),
  'shop-clear': () => { const n = S.shopping.length; undoable(`Einkaufsliste geleert (${n} Artikel)`, (st) => { st.shopping = []; }); },
  'finish-shop': () => { const done = S.shopping.filter((i) => i.checked); if (!done.length) return toast('Noch nichts abgehakt. Hake ab, was im Wagen ist, oder nimm den Kassenzettel.'); finishSheet(done.map((i) => { const p = L.productOf(i.name); return { name: i.name, qty: p ? L.packsFor(i.name, i.qty) * p.pack : i.qty, unit: i.unit, shopId: i.id }; }), {}); },
  chat: () => chatSheet(),
  search: () => searchSheet(),
  ahead: () => aheadSheet(),
  'del-custom': (b) => { const id = b.dataset.id; commit((s) => { s.myRecipes = (s.myRecipes || []).filter((r) => r.id !== id); s.plan = s.plan.filter((e) => e.recipeId !== id); }); L.setCustomRecipes(S.myRecipes); pop(); toast('Rezept entfernt'); },
  'switch-member': () => (cloudEnabled && cloud.user ? accountSheet() : ACT['switch-member-local']()),
  'switch-member-local': () => sheet(`<h3>Wer bist du?</h3><div class="group">${S.family.members.map((m) => `<button class="row" data-who="${m.id}"><div class="avatar">${esc(m.name[0])}</div><div class="main">${esc(m.name)}</div>${m.id === S.activeMember ? '<span class="check on"></span>' : ''}</button>`).join('')}</div>`,
    (sh) => sh.querySelectorAll('[data-who]').forEach((b) => (b.onclick = () => { closeSheet(); commit((s) => { s.activeMember = b.dataset.who; }); }))),
  'week-prev': () => { ui.weekOffset--; render(); },
  'week-today': () => { if (ui.weekOffset) { ui.weekOffset = 0; render(); } },
  'week-next': () => { ui.weekOffset++; render(); },
  autofill: () => {
    const days = planDays(ui.weekOffset).filter((d) => d >= today());
    const clever = S.settings.clever !== false;
    const added = L.autoPlan({ days, taken: S.plan, pantry: S.pantry, servings: S.family.servings, recent: recentIds(), clever, favs: favsAll(), avoid: S.avoid || [], cheatDay: S.settings.cheatDay, start: isoWeek(new Date(days[0] + 'T12:00')) })
      .map((e) => ({ id: L.uid(), cooked: false, ...stamp(), auto: true, ...e }));
    if (!added.length) return toast('Die Woche ist schon voll geplant');
    const rest = added.filter((e) => e.leftover).length;
    undoable(`${added.length} Gerichte geplant${rest ? `, ${rest}× Reste mittags` : ''}`, (s) => { s.plan.push(...added); });
  },
  feedback: () => feedbackSheet(),
  'admin-reload': () => { ui.admin = null; render(); },
  'admin-test': async (btn) => {
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Teste …';
    try {
      const cfg = C.proxyConfig();
      const res = await fetch(cfg.url, { method: 'POST', headers: { 'content-type': 'application/json', apikey: cfg.apikey, authorization: `Bearer ${await cfg.token()}` }, body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 20, messages: [{ role: 'user', content: 'Antworte nur mit: OK' }] }) });
      const j = await res.json().catch(() => ({}));
      if (res.ok) toast('✓ Gemeinsamer Zugang funktioniert');
      else errorSheet('Gemeinsamer Zugang geht noch nicht', j.error?.message || `Fehler ${res.status}`);
    } catch (e) { errorSheet('Gemeinsamer Zugang geht noch nicht', e.message); }
    finally { render(); }
  },
  'export-ics': () => exportIcs(),
  'cal-reset': () => { const days = planDays(ui.weekOffset); commit((s) => { for (const e of s.plan) if (days.includes(e.date)) delete e.cal; }); toast('Markierungen zurückgesetzt. Die Woche wird wieder komplett übertragen.'); },
  'toggle-fav': (b) => { const id = b.dataset.id, k = favKey(); const on = !myFavs().includes(id);
    commit((s) => { s.favBy ||= {}; const cur = s.favBy[k] || { name: member()?.name || cloud.profile?.name || '', ids: [] }; cur.name = member()?.name || cur.name; cur.ids = on ? [...cur.ids, id] : cur.ids.filter((x) => x !== id); s.favBy[k] = cur; if (!on) s.favorites = (s.favorites || []).filter((x) => x !== id); s.avoid = (s.avoid || []).filter((x) => x !== id); });
    navigator.vibrate?.(10); toast(on ? '♥ In deinen Favoriten' : 'Aus deinen Favoriten entfernt'); },
  'fav-mode': (b) => { ui.favMode = b.dataset.mode; render(); },
  'kids-mode': () => openKids(),
  'kid-add': () => kidSheet(),
  'kid-edit': (b) => kidSheet(b.dataset.id),
  'wish-ok': (b) => confirmWish(b.dataset.entry, true),
  'wish-no': (b) => confirmWish(b.dataset.entry, false),
  'toggle-dislike': (b) => { const id = b.dataset.id; commit((s) => { s.avoid = (s.avoid || []).includes(id) ? s.avoid.filter((x) => x !== id) : [...(s.avoid || []), id]; s.favorites = (s.favorites || []).filter((x) => x !== id); }); toast((S.avoid || []).includes(id) ? 'Wird nicht mehr automatisch vorgeschlagen' : 'Wird wieder vorgeschlagen'); },
  'guide-hide': () => { localStorage.setItem('essen-guide-hidden', '1'); render(); },
  'toggle-clever': () => { commit((s) => { s.settings.clever = s.settings.clever === false; }); toast(S.settings.clever === false ? 'Clever kochen aus' : 'Clever kochen an'); },
  'plan-to-shop': () => {
    const days = planDays(ui.weekOffset);
    const miss = L.missingForPlan(S.plan.filter((e) => days.includes(e.date)), S.pantry);
    commit((s) => { s.shopping = L.mergeShopping(s.shopping, miss, 'plan'); });
    toast(`${miss.length} Zutaten auf der Einkaufsliste`);
  },
  'soon-to-shop': () => {
    const entries = S.plan.filter((e) => nextDays().includes(e.date));
    shopSuggestSheet(null, `Für die nächsten ${S.settings.shopDays} Tage`, entries.length, 0, {}, entries);
  },
  'select-all': () => { const list = photoList.filter((p) => p.kind === 'vorrat'); ui.selected = ui.selected.size === list.length ? new Set() : new Set(list.map((p) => p.id)); render(); },
  'delete-photos': async () => {
    if (!confirm(`${ui.selected.size} Foto(s) löschen?`)) return;
    for (const id of ui.selected) { await photos.del(id); URL.revokeObjectURL(photoURL.get(id)); photoURL.delete(id); }
    photoList = photoList.filter((p) => !ui.selected.has(p.id)); ui.selected.clear(); render();
  },
  analyze: async (btn) => {
    const sel = analyzeTargets();
    if (!sel.length) return toast('Bitte zuerst ein Foto hinzufügen');
    const ai = S.settings.ai;
    if (!aiReady()) return manualAnalyzeSheet();
    if (ui.analyzing) return;
    ui.analyzing = true;
    btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> ${esc(aiLabel(ai))} schaut sich ${sel.length === 1 ? 'das Foto' : `${sel.length} Fotos`} an …`;
    try {
      const text = await analyzePhotos(sel.map((p) => p.blob), ai, S.pantry.map((i) => i.name));
      const items = L.parseInventoryText(text);
      if (!items.length) throw new Error('Keine Lebensmittel erkannt. Anderes Foto versuchen?');
      for (const p of sel) { p.analyzed = true; await photos.put(p); }
      reviewInventory(items);
    } catch (e) {
      errorSheet('Analyse hat nicht geklappt', e.message);
    } finally { ui.analyzing = false; render(); }
  },
  voice: () => voiceSheet(),
  'show-offers': () => offersSheet(),
  'watch-add': () => watchEditSheet(),
  'drink-add': () => drinkAddSheet(),
  'aisle-edit': () => aisleSheet(shopPlan(S.shopping).order[0]),
  'week-overview': () => { ui.weekOpen = !ui.weekOpen; render(); },
  'watch-all': () => {
    if (!searchReady()) return errorSheet('Preissuche braucht Tomou', 'Trag in den Einstellungen unter „KI“ deinen Claude-Schlüssel ein.');
    runWatch(S.watch.map((w) => w.id), true);
  },
  'check-offers': async () => {
    if (!searchReady()) return errorSheet('Preissuche braucht Tomou', 'Trag in den Einstellungen unter „KI“ deinen Claude-Schlüssel ein. Die Suche kostet pro Durchgang grob 5 bis 30 Cent (Schätzung).');
    if (!S.settings.plz) return plzSheet(() => ACT['check-offers']());
    const items = S.shopping.filter((i) => !i.checked);
    if (!items.length) return toast('Die Einkaufsliste ist leer.');
    if (ui.searching) return;
    ui.searching = 'offers'; render();
    toast('Tomou sucht Angebote … das dauert 1–2 Minuten');
    try {
      const prompt = offersPrompt({ items: items.map((i) => { const p = L.productOf(i.name); return { name: i.name, pack: p ? L.fmtQty(p.pack, p.unit) : '' }; }), stores: S.settings.stores, plz: S.settings.plz, today: today() });
      const text = await webResearch({ ...S.settings.ai, searchModel: S.settings.searchModel }, prompt, { maxSearches: 10 });
      const j = extractJson(text, 'angebote');
      if (!j) throw new Error('Die Antwort war nicht lesbar. Bitte noch einmal versuchen.');
      const names = items.map((i) => i.name);
      const day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? d : null);
      const found = (j.angebote || []).map((o) => {
        const raw = String(o.artikel || '').trim();
        const name = names.find((n) => n.toLowerCase() === raw.toLowerCase()) || (names.includes(L.findProduct(raw)?.name) ? L.findProduct(raw).name : raw);
        return { id: L.uid(), name, store: String(o.laden || '').toLowerCase().trim(), product: String(o.produkt || raw).slice(0, 120), price: Number(String(o.preis).replace(',', '.')), amount: String(o.menge || '').slice(0, 40), from: day(o.gueltig_von), until: day(o.gueltig_bis), url: String(o.quelle || '') };
      }).filter((o) => o.price > 0 && o.price < 1000 && L.STORE_KEYS.includes(o.store) && /^https?:\/\//.test(o.url));
      commit((s) => { s.offers = { checked: Date.now(), plz: s.settings.plz, hint: String(j.hinweis || '').slice(0, 400), items: found }; });
      ui.searching = false;
      offersSheet();
    } catch (e) {
      errorSheet('Angebotssuche hat nicht geklappt', e.message);
    } finally { ui.searching = false; render(); }
  },
  'paste-list': () => manualAnalyzeSheet(true),
  'add-pantry': () => addItemSheet('pantry'),
  'add-shop': () => addItemSheet('shop'),
  'copy-pantry': async () => { await copy(pantryText()); toast('Vorrat kopiert'); },
  'shop-to-pantry': () => { const n = S.shopping.filter((i) => i.checked).length; undoable(`${n} Artikel im Vorrat`, (s) => {
    const done = s.shopping.filter((i) => i.checked);
    s.pantry = L.addToPantry(s.pantry, done.map((i) => { const p = L.productOf(i.name); return { name: i.name, qty: p ? L.packsFor(i.name, i.qty) * p.pack : i.qty, unit: i.unit }; }));
    s.shopping = s.shopping.filter((i) => !i.checked);
  }); },
  'clear-done': () => undoable('Erledigte entfernt', (s) => { s.shopping = s.shopping.filter((i) => !i.checked); }),
  'plan-recipe': (b) => planRecipeSheet(b.dataset.id),
  'cook-now': (b) => cookSheet(b.dataset.id, ui.servings?.[b.dataset.id] ?? S.family.servings, null, S.recipeSwap?.[b.dataset.id]),
  'ing-alt': (b) => ingAltSheet(b.dataset.id, b.dataset.name),
  'tg-new': () => composer(),
  'tg-cook': (b) => tgPlan(b.dataset.id, true),
  'cook-mode': (b) => cookNow(b.dataset.id, { entryId: b.dataset.entry || null }),
  'save-month': (b) => { const ym = L.monthShift(ui.saveYm || curYm(), Number(b.dataset.d)); if (ym <= curYm()) { ui.saveYm = ym; render(); } },
  'save-goto': (b) => { ui.saveYm = b.dataset.ym; render(); },
  'save-share': async () => {
    const rp = saveReport(ui.saveYm || curYm());
    const blob = await saveShareImage(rp);
    const file = new File([blob], `sparbericht-${rp.ym}.png`, { type: 'image/png' });
    const canWir = cloudEnabled && cloud.user && C.social?.status === 'active';
    sheet(`<h3 class="center" style="margin-top:8px">Sparbericht teilen</h3><img src="${URL.createObjectURL(blob)}" alt="" style="width:62%;display:block;margin:8px auto 4px;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.2)">
      <div class="btns">${canWir ? '<button class="btn" data-wir>🍲 Bei „Wir“ posten</button>' : ''}${navigator.canShare?.({ files: [file] }) ? `<button class="btn ${canWir ? 'secondary' : ''}" data-sys>Teilen …</button>` : ''}<button class="btn secondary" data-close>Abbrechen</button></div>`, (sh) => {
      sh.querySelector('[data-wir]')?.addEventListener('click', () => { closeSheet(true); composer({ images: [blob], text: `Diesen ${L.monthName(rp.ym)} haben wir ${eur(rp.total)} gespart 💶` }); });
      sh.querySelector('[data-sys]')?.addEventListener('click', async () => { try { await navigator.share({ files: [file], title: 'Unser Sparbericht' }); closeSheet(); } catch { /* abgebrochen */ } });
    });
  },
  'fruit-later': () => { localStorage.setItem(FRUIT_KEY, String(Date.now() + 4 * 36e5)); toast('Okay, später nochmal'); render(); },
  'fruit-done': (b) => {
    const it = S.pantry.find((x) => x.id === b.dataset.id); if (!it) return;
    const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(10, 0, 0, 0); localStorage.setItem(FRUIT_KEY, String(t.getTime()));
    const amt = it.unit === 'Stk' ? 1 : it.unit === 'g' ? 150 : it.unit === 'kg' ? 0.15 : 0;
    const take = Math.min(it.qty, amt);
    const card = b.closest('.fruit-card'); card?.classList.add('gone');
    setTimeout(() => {
      if (!take) { toast('Super, weiter so! 💪'); return render(); }
      const saved = L.rescuedFrom([it], [[it.name, take]], { opts: priceOpts(), date: today() });
      undoable(`Lecker! ${L.fmtQty(take, it.unit)} ${it.name} gegessen${saved.length ? ', gerettet' : ''} 💪`, (s) => {
        const x = s.pantry.find((y) => y.id === it.id); if (x) x.qty = Math.round((x.qty - take) * 100) / 100; s.pantry = s.pantry.filter((y) => y.qty > 0);
        if (saved.length) s.saveLog = [...(s.saveLog || []), ...saved].slice(-500);
      });
    }, 260);
  },
  'nudge-off': (b) => { localStorage.setItem('essen-nudge-off', String(Math.floor(Date.now() / 864e5))); const a = b.closest('.tg-nudge'); a.classList.add('gone'); setTimeout(softRender, 260); },
  'price-mode': () => priceModeSheet(),
  'delete-account': () => { if (!ui.members && cloud.user) loadMembers(); deleteAccountSheet(); },
  'tour-start': () => startTour(TOUR),
  'unlock-tab': (b) => { unlockTab(b.dataset.tab); toast(`${LATER_TABS[b.dataset.tab].t} ist jetzt unten in der Leiste`); render(); },
  'merk-hide': () => { saveMode({ merkHide: true }); softRender(); },
  'pro-toggle': () => { const on = !isPro(); saveMode({ pro: on }); toast(on ? 'Profi-Modus an: alle Funktionen sind da' : 'Einfach-Modus: nur das Wichtigste'); render(); },
  'tomou-ask': (b) => { const k = b.dataset.ask; saveMode({ asked: [...(modeState().asked || []), k] }); if (k === 'kueche') tasteSheet(false); else if (k === 'preise') priceModeSheet(true); else if (k === 'kind') push('kinder'); },
  'tomou-skip': (b) => { saveMode({ asked: [...(modeState().asked || []), b.dataset.ask] }); softRender(); },
  'tour-offer-toggle': () => { const t = tourState(); saveTour({ off: !t.off }); toast(t.off ? 'Einführung wird wieder angeboten' : 'Einführung wird nicht mehr angeboten'); softRender(); },
  'tg-post-recipe': (b) => composer({ recipe: recipeSnap(L.recipeById(b.dataset.id), S.recipeSwap?.[b.dataset.id]), kind: 'recipe' }),
  'tg-like': (b) => tgLike(b.dataset.id),
  'tg-reels': (b) => openReels(b.dataset.id || null),
  'tg-vote': (b) => tgVote(b.dataset.id, Number(b.dataset.o)),
  'tg-save': async (b) => { const p = tgPost(b.dataset.id); if (!p) return; const paint = () => document.querySelectorAll(`[data-act="tg-save"][data-id="${p.id}"] path`).forEach((x) => x.setAttribute('fill', p.saved ? 'currentColor' : 'none')); p.saved = !p.saved; paint(); toast(p.saved ? 'Gemerkt 🔖' : 'Nicht mehr gemerkt'); try { await C.toggle('post_saves', p.id, p.saved); } catch (e) { p.saved = !p.saved; paint(); toast(e.message); } },
  'tg-comments': (b) => commentsSheet(b.dataset.id),
  'tg-more': (b) => postMoreSheet(b.dataset.id),
  'tg-plan': (b) => tgPlan(b.dataset.id),
  'tg-recipe': (b) => tgRecipeSheet(b.dataset.id),
  'tg-share': async (b) => { const p = tgPost(b.dataset.id); if (!p) return; const url = `${location.origin}${location.pathname}#wir/${p.id}`; const text = p.recipe ? `${p.recipe.name} bei @${p.nickname} bei „Wir“` : `@${p.nickname} bei „Wir“`; try { if (navigator.share) await navigator.share({ title: 'Wir', text, url }); else { await copy(`${text}: ${url}`); toast('Link kopiert'); } } catch { /* abgebrochen */ } },
  'tg-profile': (b) => openTgProfile(b.dataset.nick),
  'tg-open': (b) => push('tgpost', b.dataset.id),
  'tg-notes': () => { TG.notes = null; push('tgnotes'); },
  'tg-refresh': () => tgLoad(true),
  'tg-mode': (b) => { if (TG.mode === b.dataset.mode) return; TG.mode = b.dataset.mode; TG.posts = []; TG.loaded = false; TG.end = false; tgLoad(true); },
  'tg-follow': async (b) => { const pr = TG.profile[b.dataset.nick]; if (!pr) return; pr.iFollow = !pr.iFollow; pr.followers += pr.iFollow ? 1 : -1; softRender(); try { await C.follow(pr.user_id, pr.iFollow); toast(pr.iFollow ? `Du folgst @${pr.nickname}` : 'Nicht mehr gefolgt'); } catch (e) { pr.iFollow = !pr.iFollow; pr.followers += pr.iFollow ? 1 : -1; softRender(); toast(e.message); } },
  'tg-edit-profile': () => profileSheet(),
  'tg-recheck': () => { TG.ready = false; TG.err = ''; tgInit(); },
  'push-settings': () => pushSettings(),
  'swap-reset': (b) => { commit((st) => { st.recipeSwap = { ...(st.recipeSwap || {}) }; delete st.recipeSwap[b.dataset.id]; }); toast('Original-Rezept für alle'); },
  'plan-slot': (b) => pickRecipe(b.dataset.date, b.dataset.slot),
  'missing-to-shop': (b) => {
    const r = L.withSwap(L.recipeById(b.dataset.id), S.recipeSwap?.[b.dataset.id]);
    const sv = ui.servings?.[r.id] ?? S.family.servings;
    const m = L.recipeMatch(r, S.pantry, sv);
    shopSuggestSheet(null, r.name, 1, m.items.filter((x) => x.ok).length, {}, [{ recipeId: b.dataset.id, servings: sv, swap: S.recipeSwap?.[b.dataset.id], date: today() }]);
  },
  'log-weight': () => {
    const v = Number(String(document.getElementById('newkg').value).replace(',', '.'));
    if (!v || v < 30 || v > 300) return toast('Bitte Gewicht in kg eingeben');
    commit((s) => {
      const m = s.family.members.find((x) => x.id === s.activeMember);
      m.log = m.log.filter((l) => l.date !== today()); m.log.push({ date: today(), kg: v }); m.log.sort((a, b) => a.date.localeCompare(b.date));
      m.weight = v; if (!m.start) m.start = v;
    });
    toast('Gewicht gespeichert 💪');
  },
  'toggle-ai': () => {
    const ai = S.settings.ai;
    if (!ai.enabled && !ai.key) return toast('Bitte zuerst den API-Schlüssel eintragen');
    commit((s) => { s.settings.ai.enabled = !ai.enabled; });
    toast(S.settings.ai.enabled ? 'Automatische Analyse aktiv' : 'Automatische Analyse aus');
  },
  'test-ai': async (b) => {
    b.querySelector('.main').textContent = 'Teste…';
    try { await testConnection(S.settings.ai); toast(`Verbindung klappt ✓ (${aiLabel(S.settings.ai)})`); } catch (e) { errorSheet('Verbindung klappt nicht', e.message); }
    b.querySelector('.main').textContent = 'Verbindung testen';
  },
  'ai-recipes': () => ACT['copy-ai-recipe'](),
  'copy-ai-recipe': async () => {
    const txt = recipePrompt({ pantryText: pantryText() || '(leer)', people: `${S.family.members.map((m) => m.name).join(', ')} und ${S.family.kidName}`, dislikes: S.family.dislikes, taste: tasteText() });
    sheet(`<div class="hdr"><span></span><h3>Rezepte mit beliebiger KI</h3><button class="action" data-close style="color:var(--blue)">Fertig</button></div>
      <p class="footnote" style="margin:0 0 10px">Kopieren und in ChatGPT, Gemini, Claude oder Copilot einfügen.</p>
      <textarea class="mono" readonly>${esc(txt)}</textarea>
      <div class="btns"><button class="btn" data-copy>Kopieren</button></div>`, (sh) => (sh.querySelector('[data-copy]').onclick = async () => { await copy(txt); toast('Kopiert'); }));
  },
  export: () => {
    const blob = new Blob([exportState(S)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `essensplaner-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  'edit-prices': () => priceSheet(),
  reset: async () => {
    if (!confirm(cloudEnabled ? 'Vorrat, Einkaufsliste und Wochenplan für die ganze Familie leeren?' : 'Wirklich alle Daten auf diesem Gerät löschen?')) return;
    if (cloudEnabled && cloud.household) { commit((st) => { st.pantry = []; st.shopping = []; st.plan = []; st.history = []; }); return toast('Geleert'); }
    localStorage.clear(); indexedDB.deleteDatabase('essen-planer-fotos'); location.reload();
  },
};

/** Welche Fotos analysiert werden: die ausgewählten, sonst alle neuen, sonst alle. */
function analyzeTargets() {
  const list = photoList.filter((p) => p.kind === 'vorrat');
  const chosen = list.filter((p) => ui.selected.has(p.id));
  if (chosen.length) return chosen;
  const fresh = list.filter((p) => !p.analyzed);
  return fresh.length ? fresh : list;
}

function pantryText() {
  return S.pantry.map((i) => `${i.name} ${L.fmtQty(i.qty, i.unit)}`).join('\n');
}

// ---------------- Fotos speichern ----------------
async function addPhotos(files) {
  if (!files.length) return;
  let lost = 0;
  for (const f of files) {
    const blob = await shrink(f);
    const p = { id: L.uid(), blob, created: Date.now(), kind: 'vorrat', analyzed: false };
    // Klappt das Speichern auf dem Gerät nicht, bleibt das Foto trotzdem für diese Sitzung da und kann ausgewertet werden
    try { await photos.put(p); } catch { lost++; }
    photoList.unshift(p); photoURL.set(p.id, URL.createObjectURL(blob));
    ui.selected.add(p.id);
  }
  if (lost) toast('Foto ist da, aber nur bis zum Schließen der App gespeichert.');
  render();
  if (aiReady()) {
    const btn = document.querySelector('.screen:last-of-type [data-act="analyze"]') || document.querySelector('[data-act="analyze"]');
    if (btn) return ACT.analyze(btn);
  }
  toast(`${files.length} Foto${files.length > 1 ? 's' : ''} gespeichert`);
}

async function setRecipePhoto(recipeId, file) {
  if (!file) return;
  const blob = await shrink(file, 1200);
  const p = { id: L.uid(), blob, created: Date.now(), kind: 'rezept', recipeId };
  await photos.put(p);
  photoList.unshift(p); photoURL.set(p.id, URL.createObjectURL(blob));
  commit((s) => { s.recipePhotos = { ...(s.recipePhotos || {}), [recipeId]: p.id }; });
  toast('Foto gesetzt');
}

// ---------------- Sheets ----------------
/** Lesbarer Name des gewählten KI-Modells, z. B. "Opus 5.5". */
function aiLabel(ai) {
  const P = PROVIDERS[ai.provider] || {};
  const id = resolveModel(ai.provider, ai.model);
  const known = (P.models || []).find(([m]) => m === id);
  return known ? known[1].split(' (')[0] : (P.models ? id : (P.name || '').split(' (')[0]);
}

function errorSheet(title, message) {
  sheet(`<div class="hdr"><span style="width:70px"></span><h3>${esc(title)}</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    <div class="empty-state" style="padding:8px 0 4px"><div class="e">⚠️</div>${esc(message)}</div>
    <div class="btns"><button class="btn secondary" data-settings>Einstellungen öffnen</button></div>
    <p class="footnote center">Deine Fotos sind gespeichert. Du kannst es jederzeit noch einmal versuchen.</p>`, (sh) => {
    sh.querySelector('[data-settings]').onclick = () => { closeSheet(); if (!ui.stack.some((p) => p.type === 'settings')) push('settings'); };
  });
}

/** Vorrat ansagen: Spracherkennung des Geräts, Text bleibt zum Korrigieren sichtbar. */
function voiceSheet() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, listening = false, prefix = '';
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Vorrat ansagen</h3><span style="width:70px"></span></div>
    <div class="voice">
      <button class="mic" data-mic aria-label="Aufnahme starten">🎙️</button>
      <div class="voice-status" data-status>${SR ? 'Tippe auf das Mikrofon und sprich.' : 'Tippe ins Textfeld und nutze das Mikrofon auf der Tastatur.'}</div>
    </div>
    <textarea data-said placeholder="z. B. 500 Gramm Nudeln, sechs Eier, zwei Packungen Reis und Milch"></textarea>
    <div class="btns"><button class="btn" data-next>Weiter</button></div>
    <p class="footnote">Was schon im Vorrat steht, wird nicht doppelt eingetragen. Du siehst vor dem Speichern eine Liste zum Prüfen. Die Spracherkennung macht dein Gerät, das kostet nichts.</p>`, (sh) => {
    const ta = sh.querySelector('[data-said]'), mic = sh.querySelector('[data-mic]'), status = sh.querySelector('[data-status]');
    const setState = (on, text) => { listening = on; mic.classList.toggle('on', on); if (text) status.textContent = text; };
    const stop = () => { try { rec?.stop(); } catch { /* schon beendet */ } };
    const start = () => {
      if (!SR) { ta.focus(); return; }
      prefix = ta.value.trim();
      rec = new SR();
      rec.lang = 'de-DE'; rec.continuous = true; rec.interimResults = true;
      rec.onstart = () => setState(true, 'Ich höre zu … tippe zum Beenden noch einmal.');
      rec.onresult = (e) => {
        const said = Array.from(e.results).map((r) => r[0].transcript.trim()).filter(Boolean).join(', ');
        ta.value = [prefix, said].filter(Boolean).join(', ');
      };
      rec.onerror = (e) => {
        const why = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Mikrofon ist nicht erlaubt. Erlaube es im Browser oder nutze das Mikrofon auf der Tastatur.'
          : e.error === 'no-speech' ? 'Nichts gehört. Tippe auf das Mikrofon und versuch es noch einmal.'
          : e.error === 'network' ? 'Spracherkennung braucht Internet. Nutze sonst das Mikrofon auf der Tastatur.'
          : 'Spracherkennung geht hier nicht. Nutze das Mikrofon auf der Tastatur.';
        setState(false, why);
      };
      rec.onend = () => { if (listening) setState(false, ta.value.trim() ? 'Fertig. Prüfe den Text und tippe auf „Weiter“.' : 'Tippe auf das Mikrofon und sprich.'); };
      try { rec.start(); } catch { setState(false, 'Spracherkennung geht hier nicht. Nutze das Mikrofon auf der Tastatur.'); }
    };
    mic.onclick = () => (listening ? stop() : start());
    const abort = () => { try { rec?.abort(); } catch { /* egal */ } };
    sh.querySelector('[data-close]').addEventListener('click', abort);
    document.querySelector('.backdrop')?.addEventListener('click', abort);
    sh.querySelector('[data-next]').onclick = () => {
      abort();
      const items = L.parseSpokenInventory(ta.value);
      if (!items.length) return toast('Ich habe nichts verstanden. Sag oder tippe z. B. „Nudeln, sechs Eier“.');
      resultSheet(items, { supplement: true });
    };
  });
}

function manualAnalyzeSheet(pasteOnly = false) {
  const prompt = inventoryPrompt(S.pantry.map((i) => i.name));
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${pasteOnly ? 'Liste einfügen' : 'Mit KI analysieren'}</h3><span style="width:70px"></span></div>
    ${pasteOnly ? '' : `<div class="group plain">
      <div class="row"><div class="ic" style="background:var(--tint);color:#fff;border-radius:50%">1</div><div class="main"><div class="t">Auftrag kopieren</div><div class="s">Text unten, ein Tipp genügt</div></div><button class="btn small" data-copy>Kopieren</button></div>
      <div class="row"><div class="ic" style="background:var(--tint);color:#fff;border-radius:50%">2</div><div class="main"><div class="t">In KI-Chat einfügen + Fotos anhängen</div><div class="s"><a href="https://chatgpt.com" target="_blank" rel="noopener">ChatGPT</a> · <a href="https://gemini.google.com" target="_blank" rel="noopener">Gemini</a> · <a href="https://claude.ai" target="_blank" rel="noopener">Claude</a></div></div></div>
      <div class="row"><div class="ic" style="background:var(--tint);color:#fff;border-radius:50%">3</div><div class="main"><div class="t">Antwort hier einfügen</div></div></div>
    </div>
    <p class="footnote">Tipp: Fotos vorher in der Fotos-App speichern, dann im KI-Chat anhängen. Für die automatische Analyse kannst du in den Einstellungen einen API-Schlüssel eintragen.</p>`}
    <textarea class="mt" data-answer placeholder="Antwort der KI oder eigene Liste, z. B.&#10;Nudeln 500 g&#10;Eier 6&#10;Hähnchenbrust 1 kg"></textarea>
    <div class="btns"><button class="btn" data-parse>Weiter</button></div>`, (sh) => {
    sh.querySelector('[data-copy]')?.addEventListener('click', async () => { await copy(prompt); toast('Auftrag kopiert – jetzt in die KI einfügen'); });
    sh.querySelector('[data-parse]').onclick = () => {
      const items = L.parseInventoryText(sh.querySelector('[data-answer]').value);
      if (!items.length) return toast('Nichts erkannt. Eine Zeile pro Lebensmittel.');
      reviewInventory(items);
    };
  });
}

function watchEditSheet(id) {
  const w = id ? S.watch.find((x) => x.id === id) : null;
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${w ? 'Bearbeiten' : 'Zur Merkliste'}</h3><button data-save style="color:var(--blue);font-weight:600">${w ? 'Sichern' : 'Hinzufügen'}</button></div>
    <div class="group">
      <div class="row"><input data-name placeholder="Produkt, möglichst genau (z. B. Jacobs Krönung 500 g)" value="${esc(w?.name || '')}" style="text-align:left"></div>
      <div class="row"><div class="main">Wunschpreis (optional)</div><input data-target inputmode="decimal" placeholder="€" value="${w?.target ? String(w.target).replace('.', ',') : ''}" style="max-width:90px"></div>
    </div>
    <p class="footnote">Je genauer der Name (Marke, Größe, Modell), desto besser der Preisvergleich. Beim Wunschpreis zeigt die App „Zuschlagen“, sobald er erreicht ist.</p>`, (sh) => {
    sh.querySelector('[data-save]').onclick = () => {
      const name = sh.querySelector('[data-name]').value.trim();
      if (!name) return toast('Bitte ein Produkt eingeben');
      const target = Number(sh.querySelector('[data-target]').value.replace(',', '.')) || null;
      closeSheet();
      let newId = null;
      commit((s) => {
        if (w) { const x = s.watch.find((y) => y.id === id); if (x.name !== name) { x.checked = 0; x.result = null; x.typed = null; x.picked = false; } x.name = name; x.target = target; }
        else { newId = L.uid(); s.watch.push({ id: newId, name: name.slice(0, 120), target, added: Date.now(), checked: 0, result: null }); }
      });
      if (newId && searchReady()) runWatch([newId], true);
      else toast(w ? 'Gespeichert' : 'Auf der Merkliste');
    };
  });
}

function watchSheet(id) {
  const w = S.watch.find((x) => x.id === id);
  if (!w) return;
  const r = w.result;
  const link = (url, label) => (/^https?:\/\//.test(url || '') ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>` : '');
  sheet(`<div class="hdr"><span style="width:60px"></span><h3>${esc(w.name)}</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    ${r?.price != null ? `<div class="card center"><div class="footnote" style="margin:0">Bester Preis${r.onSale ? ' · 🏷️ im Angebot' : ''}</div><div style="font:700 34px/1.2 var(--font,inherit)">${eur(r.price)}</div>
      <div>${esc(r.store || '')}${r.until ? ` · gültig bis ${fmtDay(r.until)}` : ''}</div>
      ${r.normal ? `<div class="footnote" style="margin:4px 0 0">sonst ${eur(r.normal)}</div>` : ''}
      ${r.product ? `<div class="footnote" style="margin:4px 0 0">${esc(r.product)}${r.shipping ? ` · ${esc(r.shipping)}` : ''}</div>` : ''}
      <div style="margin-top:10px">${link(r.url, 'Zum Händler ↗')}</div></div>
      ${(r.others || []).length ? `<div class="caption">Weitere Händler</div><div class="group">${r.others.map((o) => `<div class="row"><div class="main">${esc(o.store)}</div><span class="val">${o.price != null ? eur(o.price) : ''}</span>${link(o.url, '↗')}</div>`).join('')}</div>` : ''}`
      : `<div class="empty-state" style="padding:16px"><div class="e">🔍</div>${w.checked ? 'Kein verlässlicher Preis gefunden.' : 'Noch nicht geprüft.'}</div>`}
    ${w.typed ? `<p class="footnote">Getippt: „${esc(w.typed)}“, korrigiert zu „${esc(w.name)}“.</p>` : ''}
    ${(r?.variants || []).length ? `<div class="caption">Welches genau? Antippen, dann suche ich gezielt danach</div><div class="chips" style="flex-wrap:wrap">${r.variants.map((v, i) => `<button class="chip" data-variant="${i}">${esc(v)}</button>`).join('')}</div>` : ''}
    ${r?.hint ? `<p class="footnote">Hinweis von Tomou: ${esc(r.hint)}</p>` : ''}
    <p class="footnote">${w.checked ? `Geprüft am ${new Date(w.checked).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}.` : ''}${w.target ? ` Wunschpreis: ${eur(w.target)}.` : ''} Preise können sich schnell ändern, bitte beim Händler prüfen.</p>
    <div class="btns"><button class="btn" data-check>🔎 Jetzt prüfen</button><button class="btn secondary" data-edit>Bearbeiten</button><button class="btn danger" data-del>Von der Merkliste nehmen</button></div>`, (sh) => {
    sh.querySelector('[data-check]').onclick = () => { closeSheet(); if (!searchReady()) return errorSheet('Preissuche braucht Tomou', 'Trag in den Einstellungen unter „KI“ deinen Claude-Schlüssel ein.'); runWatch([id], true); };
    sh.querySelector('[data-edit]').onclick = () => { closeSheet(true); watchEditSheet(id); };
    sh.querySelectorAll('[data-variant]').forEach((b) => (b.onclick = () => {
      const v = r.variants[Number(b.dataset.variant)];
      closeSheet();
      commit((s) => { const x = s.watch.find((y) => y.id === id); if (x) { x.typed = x.typed || x.name; x.name = v; x.picked = true; x.result = { ...x.result, variants: [] }; } });
      if (searchReady()) runWatch([id], true);
    }));
    sh.querySelector('[data-del]').onclick = () => { closeSheet(); undoable('Von der Merkliste entfernt', (s) => { s.watch = s.watch.filter((x) => x.id !== id); }); };
  });
}

/** Produkte der Merkliste nacheinander prüfen. manual = vom Nutzer angestoßen (Fehler anzeigen). */
async function runWatch(ids, manual = false) {
  if (!ids.length) return;
  if (ui.watchBusy) { if (manual) toast('Die Suche läuft schon …'); return; }
  commit((s) => { s.watchRun = Date.now(); });
  if (manual) toast(`Tomou sucht ${ids.length === 1 ? '' : `${ids.length} Produkte `}… etwa 20 Sekunden${ids.length > 1 ? ' pro Produkt' : ''}`);
  let deals = 0, done = 0, lastErr = null;
  for (const id of ids) {
    const w = S.watch.find((x) => x.id === id);
    if (!w) continue;
    ui.watchBusy = id; softRender(); setTimeout(softRender, 400); // falls gerade noch ein Fenster zugeht
    try {
      const text = await webResearch({ ...S.settings.ai, searchModel: S.settings.searchModel }, watchPrompt({ name: w.name, target: w.target, plz: S.settings.plz, today: today() }), { maxSearches: 6 });
      const j = extractJson(text, 'bester_preis');
      if (!j) throw new Error('Die Antwort war nicht lesbar.');
      const num = (x) => { const n = Number(String(x ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
      const url = (u) => (/^https?:\/\//.test(String(u || '')) ? String(u) : '');
      const result = {
        price: num(j.bester_preis), store: String(j.haendler || '').slice(0, 60), product: String(j.produkt || '').slice(0, 140), url: url(j.url),
        onSale: !!j.im_angebot, normal: num(j.normalpreis), until: /^\d{4}-\d{2}-\d{2}$/.test(String(j.gueltig_bis || '')) ? j.gueltig_bis : null,
        shipping: String(j.versand || '').slice(0, 80), hint: String(j.hinweis || '').slice(0, 300),
        others: (Array.isArray(j.weitere) ? j.weitere : []).slice(0, 4).map((o) => ({ store: String(o.haendler || '').slice(0, 60), price: num(o.preis), url: url(o.url) })),
      };
      result.variants = (Array.isArray(j.varianten) ? j.varianten : []).map((v) => String(v).trim().slice(0, 100)).filter(Boolean).slice(0, 4);
      const fixed = String(j.name_korrigiert || '').trim().slice(0, 120);
      commit((s) => {
        const x = s.watch.find((y) => y.id === id); if (!x) return;
        x.result = result; x.checked = Date.now();
        // Rechtschreibung: korrigierten Namen übernehmen, getippten merken
        if (fixed && !x.picked && fixed.toLowerCase() !== x.name.toLowerCase()) { x.typed = x.typed || x.name; x.name = fixed; }
      });
      done++;
      if (watchDeal(S.watch.find((x) => x.id === id))) deals++;
    } catch (e) { lastErr = e.message; }
  }
  ui.watchBusy = null; softRender();
  if (lastErr && manual) errorSheet('Preissuche hat nicht ganz geklappt', `${done} von ${ids.length} Produkten geprüft. ${lastErr}`);
  else if (done) toast(deals ? `⭐ Merkliste: ${deals} ${deals === 1 ? 'Produkt' : 'Produkte'} im Angebot!` : `Merkliste geprüft: ${done} ${done === 1 ? 'Produkt' : 'Produkte'}, gerade kein Angebot`);
}

/** Wöchentliche Prüfung, sobald jemand die App öffnet. Sperre über watchRun, damit nicht zwei Handys gleichzeitig suchen. */
function autoWatch() {
  if (!searchReady() || ui.watchBusy || ui.auth) return;
  if (Date.now() - (S.watchRun || 0) < 6 * 36e5) return;
  const due = (S.watch || []).filter((w) => Date.now() - (w.checked || 0) > WEEK).map((w) => w.id);
  if (due.length) runWatch(due, false);
}

function plzSheet(then) {
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Eure Postleitzahl</h3><span style="width:70px"></span></div>
    <div class="group"><div class="row"><input data-plz inputmode="numeric" maxlength="5" placeholder="z. B. 70173" value="${esc(S.settings.plz || '')}" style="text-align:left"></div></div>
    <p class="footnote">Prospekt-Angebote gelten oft nur regional. Die Postleitzahl geht nur mit der Suchanfrage an Tomou.</p>
    <div class="btns"><button class="btn" data-ok>Weiter</button></div>`, (sh) => {
    sh.querySelector('[data-ok]').onclick = () => {
      const v = sh.querySelector('[data-plz]').value.trim();
      if (!/^\d{5}$/.test(v)) return toast('Bitte 5 Ziffern eingeben');
      closeSheet(true); commit((s) => { s.settings.plz = v; }); then?.();
    };
  });
}

function offersSheet() {
  const o = S.offers || {};
  const list = (o.items || []).filter((x) => !x.until || x.until >= today());
  const by = L.STORE_KEYS.map((s) => [s, list.filter((x) => x.store === s)]).filter(([, l]) => l.length);
  sheet(`<div class="hdr"><span style="width:60px"></span><h3>${list.length} Angebote gefunden</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    ${by.map(([s, l]) => `<div class="store-h"><span class="store-logo" style="background:${STORES[s].color};color:${STORES[s].text}">${STORES[s].name.toUpperCase()}</span></div>
      <div class="group">${l.map((x) => `<a class="row" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:none"><div class="main"><div class="t">${esc(x.product)}</div><div class="s">für „${esc(x.name)}“${x.amount ? ` · ${esc(x.amount)}` : ''} · ${offerWhen(x)} · Quelle ↗</div></div><span class="val">${eur(x.price)}</span></a>`).join('')}</div>`).join('')}
    ${!list.length ? '<div class="empty-state"><div class="e">🔍</div>Für eure Liste gerade keine Angebote gefunden.</div>' : ''}
    ${o.hint ? `<p class="footnote">Hinweis von Tomou: ${esc(o.hint)}</p>` : ''}
    <p class="footnote">Gefunden von Tomou im Netz am ${o.checked ? new Date(o.checked).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '–'}${o.plz ? ` für PLZ ${esc(o.plz)}` : ''}. Angebote können regional abweichen oder ausverkauft sein. Tippe auf ein Angebot, um die Quelle zu prüfen.</p>`);
}

/** Nach einer Analyse: Ist schon ein Vorrat da, zeigt der Vorher-Nachher-Vergleich, was sich geändert hat. */
function reviewInventory(items) {
  return S.pantry.length ? diffSheet(items) : resultSheet(items);
}

function diffSheet(items) {
  const d = L.pantryDiff(S.pantry, items);
  const st = {
    added: d.added.map((x) => ({ ...x, on: true })),
    changed: d.changed.map((x) => ({ ...x, on: true })),
    gone: d.gone.map((x) => ({ ...x, on: false })),
  };
  let all = false, toShop = true;
  const emo = (n) => prodIcon(n);
  const qtyInput = (k, i, it) => `<input inputmode="decimal" data-q="${k}|${i}" value="${Math.round(it.qty * 10) / 10}" style="max-width:70px"><span class="val">${it.unit}</span>`;
  const draw = (sh) => {
    const sec = (title, hint, rows) => (rows ? `<div class="caption">${title}</div>${hint ? `<p class="footnote" style="margin:-2px 0 6px">${hint}</p>` : ''}<div class="group">${rows}</div>` : '');
    sh.querySelector('[data-diff]').innerHTML =
      sec(`Neu (${st.added.length})`, '', st.added.map((it, i) => `<div class="row"><button class="check ${it.on ? 'on' : ''}" data-tog="added|${i}"></button><div class="main"><div class="t">${emo(it.name)}${esc(it.name)}</div>${oddQty(it) ? '<div class="s" style="color:var(--orange)">Menge bitte prüfen</div>' : ''}</div>${qtyInput('added', i, it)}</div>`).join(''))
      + sec(`Menge geändert (${st.changed.length})`, '', st.changed.map((it, i) => `<div class="row"><button class="check ${it.on ? 'on' : ''}" data-tog="changed|${i}"></button><div class="main"><div class="t">${emo(it.name)}${esc(it.name)}</div><div class="s">vorher ${L.fmtQty(it.before, it.unit)} ${it.qty < it.before ? '↓' : '↑'}</div></div>${qtyInput('changed', i, it)}</div>`).join(''))
      + sec(`Nicht mehr zu sehen (${st.gone.length})`, all ? 'Angehaktes wird aus dem Vorrat entfernt.' : 'Bleibt im Vorrat, solange du es nicht anhakst.', st.gone.map((it, i) => `<div class="row"><button class="check ${it.on ? 'on' : ''}" data-tog="gone|${i}"></button><div class="main"><div class="t">${emo(it.name)}${esc(it.name)}</div><div class="s">${it.on ? 'wird entfernt' : `bleibt: ${L.fmtQty(it.qty, it.unit)}`}</div></div></div>`).join(''))
      + (st.gone.some((x) => x.on) ? `<div class="group"><div class="row"><div class="main">Entferntes auf die Einkaufsliste</div><button class="check ${toShop ? 'on' : ''}" data-toshop></button></div></div>` : '')
      + (d.same.length ? `<p class="footnote">${d.same.length} Lebensmittel unverändert.</p>` : '')
      + (!st.added.length && !st.changed.length && !st.gone.length ? '<div class="empty-state" style="padding:16px"><div class="e">✅</div>Alles wie vorher.</div>' : '');
    sh.querySelectorAll('[data-tog]').forEach((b) => (b.onclick = () => { const [k, i] = b.dataset.tog.split('|'); st[k][i].on = !st[k][i].on; draw(sh); }));
    sh.querySelectorAll('[data-q]').forEach((inp) => (inp.onchange = () => { const [k, i] = inp.dataset.q.split('|'); st[k][i].qty = Number(inp.value.replace(',', '.')) || 0; }));
    const ts = sh.querySelector('[data-toshop]'); if (ts) ts.onclick = () => { toShop = !toShop; draw(sh); };
  };
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Vorher und nachher</h3><span style="width:70px"></span></div>
    <div class="seg"><span class="thumb" style="left:2px;width:calc(50% - 2px)"></span><button data-scope="teil">Nur ein Teil fotografiert</button><button data-scope="alles">Alles fotografiert</button></div>
    <div data-diff></div>
    <p class="footnote">Mengen sind Schätzungen der KI, bitte kurz prüfen. Bei „Alles fotografiert“ wird entfernt, was auf den Fotos fehlt.</p>
    <div class="btns"><button class="btn" data-apply>Vorrat aktualisieren</button><button class="btn secondary" data-more>🎙️ Fehlt etwas? Ansagen</button></div>`, (sh) => {
    draw(sh);
    sh.querySelectorAll('[data-scope]').forEach((b) => (b.onclick = () => {
      all = b.dataset.scope === 'alles';
      sh.querySelector('.thumb').style.left = all ? '50%' : '2px';
      st.gone.forEach((x) => { x.on = all; });
      draw(sh);
    }));
    const apply = (then) => {
      const add = st.added.filter((x) => x.on && x.qty > 0);
      const set = st.changed.filter((x) => x.on && x.qty > 0);
      const remove = st.gone.filter((x) => x.on);
      closeSheet();
      ui.selected.clear();
      afterAdd(add.map((x) => x.name));
      commit((s) => {
        s.pantry = L.applyPantryDiff(s.pantry, { add, set, remove: remove.map((x) => x.name) });
        if (toShop && remove.length) s.shopping = L.mergeShopping(s.shopping, remove.map((x) => ({ name: x.name, qty: L.productOf(x.name)?.pack || 1 })));
      });
      const parts = [add.length ? `${add.length} neu` : '', set.length ? `${set.length} geändert` : '', remove.length ? `${remove.length} entfernt` : ''].filter(Boolean);
      toast(parts.length ? `Vorrat aktualisiert: ${parts.join(', ')}` : 'Vorrat bleibt wie er ist');
      then();
    };
    sh.querySelector('[data-apply]').onclick = () => apply(() => setTimeout(() => go('vorrat'), 500));
    sh.querySelector('[data-more]').onclick = () => apply(() => voiceSheet());
  });
}

/** Auffällig große Menge (mehr als 5 Packungen oder über 30 Stück)? */
function oddQty(it) {
  const p = L.productOf(it.name);
  return p ? it.qty > p.pack * 5 : (it.unit === 'Stk' ? it.qty > 30 : it.qty > 5000);
}

function resultSheet(items, { supplement = false } = {}) {
  let mode = 'add';
  // Ergänzen: Was schon im Vorrat ist, bleibt zunächst abgewählt
  const st = items.map((it) => { const have = L.pantryQty(S.pantry, it.name); return { ...it, have, on: !(supplement && have > 0) }; });
  const fresh = st.filter((x) => x.on).length;
  const draw = (sh) => {
    // Preis je nach Familien-Einstellung: Referenz/eigener Preis, nur eigene Preise oder gar keiner
    const price = (it) => { if (pricesOff() || !it.known) return ''; const v = L.valueOf(it.name, it.qty, priceOpts()); return v > 0 ? ` · ≈ ${eur(v)}` : priceMode() === 'manual' ? ' · noch kein eigener Preis' : ''; };
    sh.querySelector('[data-list]').innerHTML = st.map((it, i) => `<div class="row"><button class="check ${it.on ? 'on' : ''}" data-tog="${i}"></button><div class="main"><div class="t">${prodIcon(it.name)}${esc(it.name)}</div>${supplement && it.have > 0 ? `<div class="s">schon im Vorrat: ${L.fmtQty(it.have, it.unit)}${price(it)}</div>` : oddQty(it) ? '<div class="s" style="color:var(--orange)">Menge bitte prüfen</div>' : it.known ? (price(it) ? `<div class="s">${price(it).slice(3)}</div>` : '') : `<div class="s">neu${pricesOff() ? '' : ', ohne Preis'}</div>`}</div><input inputmode="decimal" data-q="${i}" value="${Math.round(it.qty * 10) / 10}" style="max-width:70px"><span class="val">${it.unit}</span></div>`).join('');
    sh.querySelectorAll('[data-tog]').forEach((b) => (b.onclick = () => { st[b.dataset.tog].on = !st[b.dataset.tog].on; draw(sh); }));
    sh.querySelectorAll('[data-q]').forEach((i) => (i.onchange = () => { st[i.dataset.q].qty = Number(i.value.replace(',', '.')) || 0; draw(sh); }));
  };
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${supplement ? `${fresh} neu${st.length - fresh ? `, ${st.length - fresh} schon da` : ''}` : `${items.length} Lebensmittel erkannt`}</h3><span style="width:70px"></span></div>
    ${supplement ? '' : '<div class="seg"><span class="thumb" style="left:2px;width:calc(50% - 2px)"></span><button data-mode="add">Hinzufügen</button><button data-mode="replace">Vorrat ersetzen</button></div>'}
    <div class="group" data-list></div>
    <p class="footnote">${supplement ? 'Angehakt wird ergänzt. Was schon im Vorrat steht, bleibt unverändert. Hake es an, wenn die Menge dazukommen soll.' : '„Vorrat ersetzen“ = komplette Bestandsaufnahme. Mengen sind Schätzungen, bitte kurz prüfen.'}</p>
    <div class="btns"><button class="btn" data-apply>Übernehmen</button>${supplement ? '' : '<button class="btn secondary" data-more>🎙️ Fehlt etwas? Ansagen</button>'}</div>`, (sh) => {
    draw(sh);
    sh.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { mode = b.dataset.mode; sh.querySelector('.thumb').style.left = mode === 'add' ? '2px' : '50%'; }));
    const apply = (then) => {
      const chosen = st.filter((x) => x.on && x.qty > 0);
      closeSheet();
      ui.selected.clear();
      afterAdd(chosen.map((x) => x.name).filter((n) => mode === 'replace' || !S.pantry.some((p) => p.name === n)));
      commit((s) => { s.pantry = L.addToPantry(s.pantry, chosen, mode); });
      toast(chosen.length ? `${chosen.length} Lebensmittel im Vorrat` : 'Nichts Neues, der Vorrat bleibt wie er ist');
      then();
    };
    sh.querySelector('[data-apply]').onclick = () => apply(() => setTimeout(() => go(supplement ? 'vorrat' : 'start'), 500));
    sh.querySelector('[data-more]')?.addEventListener('click', () => apply(() => voiceSheet()));
  });
}

function addItemSheet(target) {
  const cats = [...new Set(CATALOG.map((p) => p.cat))];
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${target === 'pantry' ? 'Zum Vorrat' : 'Zur Einkaufsliste'}</h3><button data-save style="color:var(--blue);font-weight:600">Hinzufügen</button></div>
    <div class="group"><div class="row"><input data-name placeholder="Lebensmittel" style="text-align:left" list="cat-list"><input data-qty inputmode="decimal" placeholder="Menge" style="max-width:80px"><select data-unit style="max-width:70px;flex:none"><option>g</option><option>ml</option><option>Stk</option></select></div></div>
    <datalist id="cat-list">${CATALOG.map((p) => `<option value="${esc(p.name)}">`).join('')}</datalist>
    ${cats.map((c) => `<div class="caption">${c}</div><div class="chips">${CATALOG.filter((p) => p.cat === c).map((p) => `<button class="chip" data-quick="${esc(p.name)}">${prodIcon(p.name)}${esc(p.name)}</button>`).join('')}</div>`).join('')}`, (sh) => {
    const name = sh.querySelector('[data-name]'), qty = sh.querySelector('[data-qty]'), unit = sh.querySelector('[data-unit]');
    const syncUnit = () => { const p = L.findProduct(name.value); if (p) { unit.value = p.unit; qty.placeholder = String(p.pack); } };
    name.oninput = syncUnit;
    sh.querySelectorAll('[data-quick]').forEach((b) => (b.onclick = () => { sh.querySelectorAll('.chip.on').forEach((c) => c.classList.remove('on')); b.classList.add('on'); name.value = b.dataset.quick; syncUnit(); qty.focus(); }));
    sh.querySelector('[data-save]').onclick = () => {
      if (!name.value.trim()) return toast('Bitte einen Namen eingeben');
      const p = L.findProduct(name.value);
      const item = { name: p ? L.canonicalName(name.value) : name.value.trim(), qty: Number(qty.value.replace(',', '.')) || (p ? p.pack : 1), unit: p ? p.unit : unit.value };
      closeSheet();
      commit((s) => { if (target === 'pantry') s.pantry = L.addToPantry(s.pantry, [item]); else s.shopping = L.mergeShopping(s.shopping, [item], 'sum'); });
      toast(`${item.name} hinzugefügt`);
      if (target === 'pantry') afterAdd([item.name]);
    };
  });
}

/** Geplante, noch nicht gekochte Gerichte (nächste 7 Tage), in denen dieser Artikel eine Zutat derselben Abteilung ersetzen kann. */
function swapTargets(it) {
  const kind = L.kindOf(it.name), cat = L.productOf(kind)?.cat;
  if (!cat) return [];
  const until = L.isoDate(new Date(Date.now() + 7 * 864e5));
  const out = [];
  for (const e of S.plan.filter((x) => !x.cooked && !x.leftover && x.date >= today() && x.date <= until).sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot))) {
    const r = L.recipeById(e.recipeId);
    if (!r) continue;
    for (const [n, q] of L.ingOf(r, e)) {
      if (n === kind || L.productOf(n)?.cat !== cat) continue;
      out.push({ e, r, orig: Object.entries(e.swap || {}).find(([, v]) => v === n)?.[0] || n, cur: n, need: L.needQty(n, q, e.servings || S.family.servings) });
    }
  }
  return out.slice(0, 6);
}
const slotWhen = (e) => `${e.date === today() ? 'heute' : dayName(e.date)} ${e.slot}`;

/** Vorratsartikel bearbeiten: Menge ändern oder buchen, was passiert ist (verbraucht, stattdessen verwendet, war falsch). Nachkaufen nur, wenn gewünscht. */
function editPantry(id, preset = null) {
  const it = S.pantry.find((x) => x.id === id);
  if (!it) return;
  const targets = swapTargets(it);
  const opts = [{ k: 'used', t: 'Verbraucht', s: 'wird vom Vorrat abgezogen' },
    ...targets.map((x, i) => ({ k: `swap${i}`, t: `Statt ${x.cur} verwendet`, s: `für ${x.r.name} (${slotWhen(x.e)})` })),
    { k: 'waste', t: 'Weggeworfen', s: 'abgelaufen oder verdorben, zählt im Sparbericht' },
    { k: 'wrong', t: 'War falsch, löschen', s: 'z. B. von der Foto-Analyse falsch erkannt' }];
  let pick = preset || null, rebuy = false;
  const amountFor = (k) => (k?.startsWith('swap') ? Math.min(it.qty, targets[Number(k.slice(4))].need) : it.qty);
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${esc(it.name)}</h3><button data-save style="color:var(--blue);font-weight:600">Sichern</button></div>
    <div class="group"><div class="row"><div class="main">Menge</div><input data-qty inputmode="decimal" value="${Math.round(it.qty * 10) / 10}"><span class="val">${it.unit}</span></div>
    ${pricesOff() ? '' : (() => { const o = (S.settings.ownPrices || {})[L.kindOf(it.name)]; const ref = L.unitPrice(it.name, { ...priceOpts(), own: {} }); const pk = L.productOf(it.name)?.pack; return `<div class="row"><div class="main">Preis<div class="s">${o ? 'euer eigener Preis' : ref != null ? `Referenz ≈ ${eur(ref * (pk || 1))}${pk ? ` für ${L.fmtQty(pk, it.unit)}` : ''}` : 'noch keiner, gern eintragen'}</div></div><input data-own-eur inputmode="decimal" placeholder="€" style="max-width:70px" value="${o ? String(o.eur).replace('.', ',') : ''}"><span class="val">für</span><input data-own-qty inputmode="decimal" style="max-width:56px" value="${String(o?.qty || pk || 1).replace('.', ',')}"><span class="val">${it.unit}</span></div>`; })()}</div>
    <div class="caption">Was ist passiert? Auswählen und buchen</div>
    <div class="group" data-opts></div>
    <div class="group" data-more></div>
    <div class="btns"><button class="btn" data-book disabled>Auswählen</button></div>`, (sh) => {
    const draw = () => {
      sh.querySelector('[data-opts]').innerHTML = opts.map((o) => `<button class="row" data-opt="${o.k}"><span class="check ${pick === o.k ? 'on' : ''}" style="margin-right:10px"></span><div class="main"><div class="t" style="${o.k === 'wrong' ? 'color:var(--red)' : ''}">${esc(o.t)}</div><div class="s">${esc(o.s)}</div></div></button>`).join('');
      sh.querySelector('[data-more]').innerHTML = !pick || pick === 'wrong' ? '' : `<div class="row"><div class="main">Wie viel?</div><input data-amt inputmode="decimal" value="${String(Math.round(amountFor(pick) * 10) / 10).replace('.', ',')}"><span class="val">${it.unit}</span></div>
        <button class="row" data-rebuy><div class="main">Nachkaufen<div class="s">auf die Einkaufsliste setzen</div></div><span class="toggle ${rebuy ? 'on' : ''}"></span></button>`;
      sh.querySelector('[data-more]').style.display = !pick || pick === 'wrong' ? 'none' : '';
      const b = sh.querySelector('[data-book]');
      b.disabled = !pick; b.className = `btn ${pick === 'wrong' ? 'danger' : ''}`;
      b.textContent = !pick ? 'Auswählen' : pick === 'wrong' ? 'Löschen' : 'Buchen';
      sh.querySelectorAll('[data-opt]').forEach((x) => (x.onclick = () => { pick = x.dataset.opt; draw(); }));
      sh.querySelector('[data-rebuy]')?.addEventListener('click', () => { const a = sh.querySelector('[data-amt]').value; rebuy = !rebuy; draw(); sh.querySelector('[data-amt]').value = a; });
    };
    draw();
    sh.querySelector('[data-save]').onclick = () => {
      const num = (sel) => Number(String(sh.querySelector(sel)?.value || '').replace(',', '.')) || 0;
      const oe = num('[data-own-eur]'), oq = num('[data-own-qty]'), k = L.kindOf(it.name);
      closeSheet(); commit((s) => {
        s.pantry.find((x) => x.id === id).qty = Number(sh.querySelector('[data-qty]').value.replace(',', '.')) || 0; s.pantry = s.pantry.filter((x) => x.qty > 0);
        if (sh.querySelector('[data-own-eur]')) { s.settings.ownPrices ||= {}; if (oe > 0 && oq > 0) s.settings.ownPrices[k] = { eur: Math.round(oe * 100) / 100, qty: oq, unit: it.unit }; else delete s.settings.ownPrices[k]; }
      });
      if ((Number(sh.querySelector('[data-qty]').value.replace(',', '.')) || 0) < it.qty) askPlanNeeds([it.name]);
    };
    sh.querySelector('[data-book]').onclick = () => {
      if (!pick) return;
      if (pick === 'wrong') { closeSheet(); undoable(`${it.name} gelöscht`, (s) => { s.pantry = s.pantry.filter((x) => x.id !== id); }); return askPlanNeeds([it.name]); }
      const amt = Math.max(0, Number(sh.querySelector('[data-amt]').value.replace(',', '.')) || 0);
      const tg = pick.startsWith('swap') ? targets[Number(pick.slice(4))] : null;
      const p = L.productOf(it.name);
      const waste = pick === 'waste';
      const wasteEur = waste ? L.valueOf(it.name, amt, priceOpts()) : 0;
      const rescued = waste ? [] : L.rescuedFrom([it], [[it.name, amt]], { opts: priceOpts(), date: today() });
      closeSheet();
      commit((s) => {
        if (waste && amt > 0) s.saveLog = [...(s.saveLog || []), { id: L.uid(), kind: 'waste', date: today(), name: it.name, qty: amt, unit: it.unit, eur: wasteEur }].slice(-500);
        if (rescued.length) s.saveLog = [...(s.saveLog || []), ...rescued].slice(-500);
        const x = s.pantry.find((y) => y.id === id);
        x.qty = Math.max(0, x.qty - amt);
        s.pantry = s.pantry.filter((y) => y.qty > 0);
        if (tg) {
          const e = s.plan.find((y) => y.id === tg.e.id);
          const kind = L.kindOf(it.name);
          e.swap = { ...(e.swap || {}), [tg.orig]: kind };
          e.booked = { ...(e.booked || {}), [kind]: (e.booked?.[kind] || 0) + amt }; // beim „Gekocht“ nicht noch einmal abziehen
        }
        if (rebuy) s.shopping = L.mergeShopping(s.shopping, [{ name: it.name, qty: p ? p.pack : it.qty, unit: it.unit }], 'nachkaufen');
      });
      toast(waste ? `${it.name} als weggeworfen gebucht${wasteEur ? ` (${eur(wasteEur)})` : ''}${rebuy ? ', auf der Einkaufsliste' : ''}` : tg ? `${tg.r.name}: jetzt mit ${it.name}${rebuy ? ', nachkaufen gemerkt' : ''}` : `${it.name}: ${L.fmtQty(amt, it.unit)} gebucht${rescued.length ? ', vor dem Verderben gerettet' : ''}${rebuy ? ', auf der Einkaufsliste' : ''}`);
    };
  });
}

/** Menge steht auf 0: aufgebraucht, stattdessen verwendet oder falscher Eintrag? Gleiche Auswahl wie beim Bearbeiten. */
function emptySheet(id) {
  editPantry(id, 'used');
}

function editShop(id) {
  const it = S.shopping.find((x) => x.id === id);
  const p = L.productOf(it.name);
  const ov = S.settings.priceOverrides[it.name] || {};
  const packs = p ? L.packsFor(it.name, it.qty) : 1;
  const rows = p ? L.STORE_KEYS.map((s, k) => ({ s, est: L.basePrice(p, s), own: ov[s], total: L.priceFor(it.name, s, it.qty, S.settings.priceOverrides) })).sort((a, b) => a.total - b.total) : [];
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${esc(it.name)}</h3><button data-save style="color:var(--blue);font-weight:600">Sichern</button></div>
    <div class="group"><div class="row"><div class="main">Menge</div><input data-qty inputmode="decimal" value="${Math.round(it.qty * 10) / 10}"><span class="val">${it.unit}</span></div></div>
    ${rows.length ? `<div class="caption">Preis pro ${L.fmtQty(p.pack, p.unit)} · antippen zum Korrigieren</div><div class="group plain">${rows.map((r, i) => `<div class="row"><span class="store-logo" style="background:${STORES[r.s].color};color:${STORES[r.s].text}">${STORES[r.s].name.toUpperCase()}</span><div class="main" style="font-size:13px;color:var(--label2)">${r.own != null ? '✓ von euch bestätigt' : 'Schätzung'}${i === 0 ? ' · <b style="color:var(--tint-dark)">günstigster</b>' : ''}</div><input data-price="${r.s}" inputmode="decimal" value="${r.own != null ? String(r.own).replace('.', ',') : ''}" placeholder="${r.est.toFixed(2).replace('.', ',')}" style="max-width:74px;text-align:right;background:var(--fill);border-radius:8px;padding:6px 8px"><span class="val">€</span></div>`).join('')}</div>
    <p class="footnote">${packs > 1 ? `Ihr braucht ${packs} Packungen. ` : ''}Euren echten Preis eintragen, die App merkt ihn sich für diesen Laden. Feld leeren = wieder Schätzung.</p>
    <div class="caption">Preisverlauf</div>${priceHistoryHtml(it.name)}` : ''}
    <div class="btns"><button class="btn danger" data-del>Entfernen</button></div>`, (sh) => {
    sh.querySelector('[data-save]').onclick = () => {
      const prices = {};
      sh.querySelectorAll('[data-price]').forEach((i) => { const v = parseFloat(i.value.replace(',', '.')); prices[i.dataset.price] = v > 0 ? Math.round(v * 100) / 100 : null; });
      closeSheet();
      commit((s) => {
        s.shopping.find((x) => x.id === id).qty = Number(sh.querySelector('[data-qty]').value.replace(',', '.')) || it.qty;
        if (p) { const o = { ...(s.settings.priceOverrides[it.name] || {}) }; for (const [k, v] of Object.entries(prices)) { if (v == null) delete o[k]; else { if (o[k] !== v) logPrice(s, it.name, k, v, today(), 'hand'); o[k] = v; } }
          if (Object.keys(o).length) s.settings.priceOverrides[it.name] = o; else delete s.settings.priceOverrides[it.name]; }
      });
      if (Object.values(prices).some((v) => v != null)) toast('Preis gemerkt ✓');
    };
    sh.querySelector('[data-del]').onclick = () => { closeSheet(); undoable('Von der Liste entfernt', (s) => { s.shopping = s.shopping.filter((x) => x.id !== id); }); };
  });
}

function priceSheet() {
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Fertig</button><h3>Preise je Packung</h3><span style="width:50px"></span></div>
    <p class="footnote" style="margin:0 0 10px">Trag Preise aus dem aktuellen Prospekt ein. Leer = Schätzwert.</p>
    <div class="group plain">${CATALOG.map((p) => `<div class="row" style="flex-wrap:wrap"><div class="main" style="flex-basis:100%"><b>${prodIcon(p.name)}${esc(p.name)}</b> <span class="s">${L.fmtQty(p.pack, p.unit)}</span></div>
      ${L.STORE_KEYS.map((s, i) => `<label style="display:flex;align-items:center;gap:4px;flex:1;font-size:13px;color:var(--label2)">${STORES[s].name}<input inputmode="decimal" data-price="${esc(p.name)}|${s}" value="${S.settings.priceOverrides[p.name]?.[s] ?? ''}" placeholder="${L.basePrice(p, s).toFixed(2).replace('.', ',')}" style="background:var(--fill);border-radius:6px;padding:4px 6px;width:100%"></label>`).join('')}</div>`).join('')}</div>`, (sh) => {
    sh.querySelectorAll('[data-price]').forEach((i) => (i.onchange = () => {
      const [name, s] = i.dataset.price.split('|');
      const v = Number(i.value.replace(',', '.'));
      const o = S.settings.priceOverrides;
      if (v > 0) (o[name] ||= {})[s] = v; else if (o[name]) { delete o[name][s]; if (!Object.keys(o[name]).length) delete o[name]; }
      persist();
    }));
    sh.querySelector('[data-close]').addEventListener('click', render);
  });
}

function nextDay(d) { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + 1); return L.isoDate(x); }
/** Platz im Plan frei machen; bei „doppelt gekocht“ auch die Reste am nächsten Mittag. */
function dropSlot(s, date, slot) {
  const old = s.plan.find((e) => e.date === date && e.slot === slot);
  s.plan = s.plan.filter((e) => !(e.date === date && e.slot === slot) && !(old?.double && e.leftover && e.recipeId === old.recipeId && e.date === nextDay(date)));
}

function pickRecipe(date, slot) {
  if (L.isCheatDay(date, S.settings.cheatDay)) return cheatSheet(date, slot);
  normalPick(date, slot);
}
function normalPick(date, slot) {
  const ranked = L.rankRecipes(S.pantry, S.family.servings, { recent: recentIds() });
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${slot}, ${dayName(date)}</h3><span style="width:70px"></span></div>
    <div class="group">${ranked.map((x) => `<button class="row" data-choose="${x.recipe.id}"><div class="ic" style="background:linear-gradient(135deg,${grad(x.recipe.id).join(',')})">${x.recipe.emoji}</div><div class="main"><div class="t">${esc(x.recipe.name)}</div><div class="s">${Math.round(x.score * 100)}% im Vorrat · ${x.recipe.kcal} kcal${x.recipe.kid ? ' · ⭐ Kind' : ''}</div></div></button>`).join('')}</div>`, (sh) => {
    sh.querySelectorAll('[data-choose]').forEach((b) => (b.onclick = () => {
      closeSheet();
      commit((s) => { dropSlot(s, date, slot); s.plan.push({ id: L.uid(), date, slot, recipeId: b.dataset.choose, servings: s.family.servings, cooked: false, ...stamp() }); });
      afterPlanned(b.dataset.choose, S.family.servings);
    }));
  });
}

/** Zutat fehlt: Alternativen zeigen (Vorrat zuerst); Auswahl passt das Rezept an. */
function ingAltSheet(recipeId, name) {
  const r = L.recipeById(recipeId);
  const cur = S.recipeSwap?.[recipeId] || {};
  const sv = ui.servings?.[recipeId] ?? S.family.servings;
  const q = r.ing.find(([n]) => n === name)?.[1] || 0;
  const { alts, optional } = L.altsFor(r, name, S.pantry);
  const row = (a) => { const q2 = L.swapQty(name, a.name, q); const need = L.needQty(a.name, q2, sv); const dk = Math.round(L.ingKcal(a.name, q2) - L.ingKcal(name, q));
    return `<button class="row chev" data-pick="${esc(a.name)}"><div class="ic">${prodIcon(a.name, true)}</div><div class="main"><div class="t">${esc(a.name)}${cur[name] === a.name ? ' ✓' : ''}</div><div class="s">${L.fmtQty(need, L.unitOf(a.name))} · ${dk === 0 ? 'gleich viele kcal' : `${dk > 0 ? '+' : '−'}${Math.abs(dk)} kcal pro Portion`}</div></div>${a.have > 0 ? `<span class="badge green">${a.have >= need - 1e-9 ? 'im Vorrat' : 'etwas da'}</span>` : '<span class="val">kaufen</span>'}</button>`; };
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Statt ${esc(name)}</h3><span style="width:70px"></span></div>
    ${alts.length ? `<div class="group">${alts.map(row).join('')}</div>` : '<p class="footnote">Für diese Zutat kenne ich keinen guten Ersatz.</p>'}
    <div class="group mt"><button class="row" data-pick=""><div class="ic">🚫</div><div class="main"><div class="t">Weglassen</div><div class="s">${optional ? 'Geht gut auch ohne' : 'Schmeckt dann anders, geht aber'}</div></div></button>
    ${name in cur ? `<button class="row" data-pick="__orig"><div class="ic">↩️</div><div class="main"><div class="t">Original: ${esc(name)}</div></div></button>` : ''}</div>
    <p class="footnote">Bei der Auswahl passen sich Mengen, Kalorien, Preis und Zubereitung an. Wenn du das Gericht danach einplanst oder kochst, gilt die angepasste Version.</p>`, (sh) => {
    sh.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => {
      const v = b.dataset.pick;
      const sw = { ...(S.recipeSwap?.[recipeId] || {}) };
      if (v === '__orig') delete sw[name]; else sw[name] = v;
      closeSheet(true);
      // Für die ganze Familie speichern (geteilt wie Plan und Vorrat)
      commit((st) => { st.recipeSwap = { ...(st.recipeSwap || {}) }; if (Object.keys(sw).length) st.recipeSwap[recipeId] = sw; else delete st.recipeSwap[recipeId]; });
      toast(v === '__orig' ? `Wieder mit ${name}` : v ? `${v} statt ${name} · Rezept angepasst` : `Ohne ${name} · Rezept angepasst`);
    }));
  });
}

// ---------------- Topfgucker (Social) ----------------
// Familienübergreifend: Posts, Likes, Kommentare, Folgen. Haushaltsdaten bleiben getrennt.
const TG = { posts: [], loading: false, end: false, mode: 'alle', err: '', loaded: false, unseen: 0, notes: null, profile: {}, profPosts: {}, ready: false };
const tgUrl = (p) => C.mediaUrl(p);
const isVideo = (path) => /\.(mp4|webm)$/i.test(path || '');
function timeAgo(iso) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`;
  if (s < 7 * 86400) return `vor ${Math.floor(s / 86400)} T.`;
  return new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
}
const tgAv = (p, size = 34) => {
  const n = (p?.nickname || p?.display_name || '?').trim();
  return p?.avatar_path ? `<img class="tg-av" src="${esc(tgUrl(p.avatar_path))}" alt="" style="width:${size}px;height:${size}px" loading="lazy">`
    : `<span class="tg-av ph" style="width:${size}px;height:${size}px;font-size:${size * 0.42}px;background:linear-gradient(135deg,${grad(n).join(',')})">${esc(n[0]?.toUpperCase() || '?')}</span>`;
};
const linkify = (t) => esc(t).replace(/(^|\s)#([\wäöüß]+)/gi, '$1<span class="tg-tag">#$2</span>').replace(/(^|\s)@([a-z0-9_.]+)/g, '$1<button class="tg-at" data-act="tg-profile" data-nick="$2">@$2</button>');

async function tgInit() {
  if (TG.ready || !cloudEnabled || !cloud.user) return;
  TG.ready = true;
  try { await C.socialInit(); } catch (e) { TG.err = e.message; }
  softRender();
  if (C.social.status === 'active' && C.social.me) { tgLoad(true); tgUnseen(); }
  C.adminSocialWho?.().then((w) => { TG.who = w || {}; softRender(); }).catch(() => { TG.who = null; }); // nur Admin bekommt eine Antwort
}
const tgWho = (uid) => (TG.who?.[uid] ? `<span class="tg-who-admin">👁 ${esc(TG.who[uid])}</span>` : '');
async function tgUnseen() { try { TG.unseen = await C.unseenCount(); softRender(); } catch { /* egal */ } }
async function tgLoad(reset = false) {
  if (TG.loading || (!reset && TG.end)) return;
  TG.loading = true; if (reset) softRender();
  try {
    const before = reset || !TG.posts.length ? null : TG.posts[TG.posts.length - 1].created_at;
    const rows = await C.feed({ before, following: TG.mode === 'folge' });
    TG.posts = reset ? rows : [...TG.posts, ...rows];
    TG.end = rows.length < 12; TG.err = ''; TG.loaded = true;
  } catch (e) { TG.err = e.message; }
  TG.loading = false; softRender();
}
const tgPost = (id) => TG.posts.find((p) => p.id === id) || Object.values(TG.profPosts).flat().find((p) => p.id === id) || TG.single?.[id];

function tgGate() {
  if (!cloudEnabled) return '<div class="empty-state"><div class="e">🍲</div>„Wir“ braucht das Familien-Konto. Bitte in den Einstellungen anmelden.</div>';
  if (!cloud.user) return '<div class="empty-state"><div class="e">🍲</div>Bitte zuerst anmelden.<div class="btns"><button class="btn" data-push="settings">Zu den Einstellungen</button></div></div>';
  if (!TG.ready) { setTimeout(tgInit, 0); return '<div class="center mt"><span class="spinner dark"></span></div>'; }
  if (TG.err && !C.social.status) return /could not find|does not exist|PGRST20|schema cache|404|not found/i.test(TG.err)
    ? `<div class="card mt center tg-hello"><div style="font-size:52px">🚧</div><h2>„Wir“ startet in Kürze</h2><p>Hier entsteht euer gemeinsamer Treffpunkt für alle Familien: Fotos, Videos, Rezepte und Umfragen. Der Admin schaltet ihn gerade frei.</p>${ui.access?.admin ? '<p class="footnote">Admin: In Supabase fehlt noch die Einrichtung (social.sql und die Funktion „push“).</p>' : ''}<button class="btn secondary" data-act="tg-recheck">Nochmal prüfen</button></div>`
    : `<div class="empty-state"><div class="e">⚠️</div>${esc(TG.err)}<p class="footnote">Bitte später nochmal versuchen.</p><div class="btns"><button class="btn secondary" data-act="tg-recheck">Nochmal prüfen</button></div></div>`;
  if (C.social.status === 'blocked') return '<div class="empty-state"><div class="e">🔒</div>Dein Zugang zu „Wir“ ist gerade gesperrt.<br>Bitte beim Admin melden.</div>';
  if (!C.social.me) return `<div class="card mt center tg-hello"><div style="font-size:52px">👋</div><h2>Willkommen bei „Wir“</h2><p>Euer gemeinsamer Treffpunkt: Fotos, Videos, Umfragen und Rezepte von allen Familien. Rezepte holt ihr mit einem Tipp samt Zutaten in euren Wochenplan.</p><p class="footnote">Zuerst brauchst du einen Nickname. Den sehen alle, deinen echten Namen nicht.</p><button class="btn" data-act="tg-edit-profile">Nickname wählen</button></div>`;
  if (C.social.status === 'pending') return `<div class="card mt center tg-hello"><div style="font-size:52px">⏳</div><h2>Fast geschafft, @${esc(C.social.me.nickname)}</h2><p>Der Admin muss dich einmal freischalten. Danach siehst du hier alle Posts.</p><button class="btn secondary" data-act="tg-recheck">Nochmal prüfen</button></div>`;
  return '';
}

VIEWS.topf = () => {
  const gate = tgGate();
  const me = C.social.me;
  const head = `<div class="navbar"><button class="action" data-act="tg-notes" aria-label="Mitteilungen" style="position:relative">${IC('heart')}${TG.unseen ? `<i class="tg-dot">${TG.unseen > 9 ? '9+' : TG.unseen}</i>` : ''}</button>
    <span style="display:flex;gap:16px;align-items:center">${!gate ? `<button class="action" data-act="tg-new" aria-label="Neuer Post" style="font-size:30px;line-height:1">＋</button>` : ''}${me ? `<button class="avatar-btn" data-act="tg-profile" data-nick="${esc(me.nickname)}" aria-label="Mein Profil">${tgAv(me, 34)}</button>` : ''}</span></div>
    <div class="wir-head"><h1 class="largetitle tg-title wir-mark" data-title="Wir">Wir<span class="wir-dot"></span></h1>${!gate ? '<button class="wir-play" data-act="tg-reels" aria-label="Vollbild wie bei TikTok"><span>▶</span>Vollbild</button>' : ''}</div>`;
  if (gate) return head + gate;
  if (!TG.loaded && !TG.loading) setTimeout(() => tgLoad(true), 0);
  return `${head}
  <div class="seg tg-seg"><span class="thumb" style="left:calc(${TG.mode === 'alle' ? 0 : 50}% + 2px);width:calc(50% - 4px)"></span><button data-act="tg-mode" data-mode="alle">Für alle</button><button data-act="tg-mode" data-mode="folge">Gefolgt</button></div>
  ${TG.err ? `<p class="footnote center" style="color:var(--red)">${esc(TG.err)} <button class="link" data-act="tg-refresh">Erneut versuchen</button></p>` : ''}
  <div class="tg-feed">${TG.posts.map((p, i) => postCard(p) + (i === 2 || (i > 2 && i % 9 === 2) ? healthNudge(i) : '')).join('')}</div>
  ${TG.loading ? '<div class="center mt"><span class="spinner dark"></span></div>' : ''}
  ${TG.loaded && !TG.posts.length ? `<div class="empty-state"><div class="e">📸</div>${TG.mode === 'folge' ? 'Du folgst noch niemandem. Tippe bei einem Post auf den Namen und dann auf „Folgen“.' : 'Noch keine Posts. Mach den Anfang!'}<div class="btns"><button class="btn" data-act="tg-new">Ersten Post erstellen</button></div></div>` : ''}
  ${TG.posts.length && !TG.end ? '<div class="tg-more" data-tg-more></div>' : TG.posts.length ? '<p class="footnote center">Das war alles. Schau später wieder rein 👋</p>' : ''}`;
};

function mediaHtml(p) {
  const imgs = p.images || [];
  if (!imgs.length && p.recipe) {
    const r = L.recipeById(p.recipe.id) || p.recipe;
    return `<div class="tg-media single" data-tg-dbl="${p.id}">${imgBox({ ...r, id: r.id || p.id, emoji: r.emoji || '🍽️' }, 'tg-ph')}</div>`;
  }
  if (!imgs.length) return '';
  return `<div class="tg-media" data-tg-dbl="${p.id}"><div class="tg-track">${imgs.map((m) => isVideo(m)
    ? `<div class="tg-slide"><video src="${esc(tgUrl(m))}" playsinline muted loop preload="metadata" data-tg-video></video><button class="tg-sound" data-tg-sound aria-label="Ton an/aus">🔇</button></div>`
    : `<div class="tg-slide"><img src="${esc(tgUrl(m))}" alt="" loading="lazy" decoding="async"></div>`).join('')}</div>
    ${imgs.length > 1 ? `<div class="tg-dots">${imgs.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><span class="tg-count">1/${imgs.length}</span>` : ''}<span class="tg-heart">♥</span></div>`;
}

function postCard(p) {
  const r = p.recipe;
  const mine = p.user_id === cloud.user?.id;
  const long = (p.text || '').length > 140;
  return `<article class="tg-post" data-post="${p.id}">
    <header class="tg-head"><button class="tg-who" data-act="tg-profile" data-nick="${esc(p.nickname || '')}">${tgAv(p, 36)}<span><b>${esc(p.nickname ? `@${p.nickname}` : 'Unbekannt')}</b><small>${p.kind === 'plan' ? '📅 steht bei uns auf dem Plan · ' : ''}${timeAgo(p.created_at)}${p.hidden ? ' · ausgeblendet' : ''}${tgWho(p.user_id)}</small></span></button>
      <button class="tg-dots-btn" data-act="tg-more" data-id="${p.id}" aria-label="Mehr">•••</button></header>
    ${mediaHtml(p)}
    <div class="tg-actions">
      <button class="tg-act ${p.liked ? 'liked' : ''}" data-act="tg-like" data-id="${p.id}" aria-label="Gefällt mir"><span class="tg-hrt">${p.liked ? '♥' : '♡'}</span>${p.likes ? `<span>${p.likes}</span>` : ''}</button>
      <button class="tg-act" data-act="tg-comments" data-id="${p.id}" aria-label="Kommentare">${IC('message-circle-more')}${p.comments ? `<span>${p.comments}</span>` : ''}</button>
      <button class="tg-act" data-act="tg-share" data-id="${p.id}" aria-label="Teilen"><svg viewBox="0 0 24 24" class="i"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <span style="flex:1"></span>
      <button class="tg-act ${p.saved ? 'saved' : ''}" data-act="tg-save" data-id="${p.id}" aria-label="Merken"><svg viewBox="0 0 24 24" class="i"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="${p.saved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>
    </div>
    ${p.text ? `<div class="tg-text ${long ? 'clamp' : ''}">${linkify(p.text)}</div>${long ? '<button class="tg-mehr" data-tg-mehr>mehr</button>' : ''}` : ''}
    ${p.poll ? pollHtml(p) : ''}
    ${r ? `<div class="tg-recipe"><div class="tg-r-ic">${esc(r.emoji || '🍽️')}</div><div class="main"><b>${esc(r.name)}</b><small>${[r.kcal ? `${r.kcal} kcal` : '', r.time ? `${r.time} Min` : '', `${(r.ing || []).length + (r.extra || []).length} Zutaten`].filter(Boolean).join(' · ')}</small></div>
      <span class="tg-rbtns"><button class="btn small secondary" data-act="tg-plan" data-id="${p.id}">📅 Planen</button><button class="btn small" data-act="tg-cook" data-id="${p.id}">▶ Kochen</button></span></div>
      <button class="tg-link" data-act="tg-recipe" data-id="${p.id}">Rezept ansehen</button>` : ''}
    ${p.comments ? `<button class="tg-link" data-act="tg-comments" data-id="${p.id}">${p.comments === 1 ? '1 Kommentar ansehen' : `Alle ${p.comments} Kommentare ansehen`}</button>` : `<button class="tg-link" data-act="tg-comments" data-id="${p.id}">Kommentieren …</button>`}
    ${mine ? '' : ''}
  </article>`;
}

function pollHtml(p) {
  const opts = p.poll.options || [];
  const v = p.votes || {};
  const total = opts.reduce((a, _, i) => a + Number(v[i] || 0), 0);
  const voted = p.my_vote != null;
  return `<div class="tg-poll"><div class="tg-poll-h">📊 Umfrage · ${total} ${total === 1 ? 'Stimme' : 'Stimmen'}</div>${opts.map((o, i) => { const n = Number(v[i] || 0), pc = total ? Math.round((n / total) * 100) : 0;
    return `<button class="tg-opt ${voted ? 'res' : ''} ${p.my_vote === i ? 'mine' : ''}" data-act="tg-vote" data-id="${p.id}" data-o="${i}">${voted ? `<i style="width:${pc}%"></i>` : ''}<span>${esc(o)}${p.my_vote === i ? ' ✓' : ''}</span>${voted ? `<b>${pc} %</b>` : ''}</button>`; }).join('')}
    ${voted ? '<p class="tg-poll-f">Antippen, um die Stimme zu ändern. Nochmal auf deine Antwort = Stimme zurück.</p>' : ''}</div>`;
}
async function tgVote(id, o) {
  const p = tgPost(id); if (!p) return;
  const prev = p.my_vote; const v = { ...(p.votes || {}) };
  if (prev != null) v[prev] = Math.max(0, Number(v[prev] || 0) - 1);
  const next = prev === o ? null : o;
  if (next != null) v[next] = Number(v[next] || 0) + 1;
  p.votes = v; p.my_vote = next; navigator.vibrate?.(8); softRender();
  try { await C.vote(id, next); } catch (e) { toast(e.message); }
}

/** Wischen zwischen Bildern, Doppeltipp = Like, Videos laufen, wenn sie sichtbar sind, nachladen beim Scrollen. */
function wireTopf(root) {
  root.querySelectorAll('.tg-media').forEach((m) => {
    const tr = m.querySelector('.tg-track');
    if (tr) tr.onscroll = () => { const i = Math.round(tr.scrollLeft / tr.clientWidth); m.querySelectorAll('.tg-dots i').forEach((d, k) => d.classList.toggle('on', k === i)); const c = m.querySelector('.tg-count'); if (c) c.textContent = `${i + 1}/${m.querySelectorAll('.tg-slide').length}`; };
    let last = 0;
    m.addEventListener('click', (e) => {
      if (e.target.closest('[data-tg-sound]')) return;
      const now = Date.now();
      if (now - last < 320) { const id = m.dataset.tgDbl; const p = tgPost(id); m.querySelector('.tg-heart')?.classList.remove('pop'); void m.offsetWidth; m.querySelector('.tg-heart')?.classList.add('pop'); if (p && !p.liked) tgLike(id); last = 0; } else last = now;
    });
  });
  root.querySelectorAll('[data-tg-sound]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const v = b.parentElement.querySelector('video'); v.muted = !v.muted; b.textContent = v.muted ? '🔇' : '🔊'; if (!v.muted) v.play(); }));
  root.querySelectorAll('[data-tg-mehr]').forEach((b) => (b.onclick = () => { b.previousElementSibling.classList.remove('clamp'); b.remove(); }));
  const vids = root.querySelectorAll('video[data-tg-video]');
  if (vids.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting && en.intersectionRatio > 0.6) en.target.play().catch(() => {}); else en.target.pause(); }), { threshold: [0, 0.6, 1] });
    vids.forEach((v) => io.observe(v));
  }
  const more = root.querySelector('[data-tg-more]');
  if (more && 'IntersectionObserver' in window) new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); tgLoad(); } }, { rootMargin: '600px' }).observe(more);
}

function tgLikePaint(p) {
  document.querySelectorAll(`[data-act="tg-like"][data-id="${p.id}"]`).forEach((b) => { b.classList.toggle('liked', !!p.liked); b.innerHTML = `<span class="tg-hrt">${p.liked ? '♥' : '♡'}</span>${p.likes ? `<span>${p.likes}</span>` : ''}`; });
}
async function tgLike(id) {
  const p = tgPost(id); if (!p) return;
  const on = !p.liked;
  for (const x of [p, ...Object.values(TG.profPosts).flat().filter((y) => y.id === id && y !== p)]) { x.liked = on; x.likes = Math.max(0, Number(x.likes) + (on ? 1 : -1)); }
  navigator.vibrate?.(on ? 12 : 0);
  tgLikePaint(p); // nur die Herzen aktualisieren, nicht die ganze Seite: so bleibt man genau dort, wo man ist
  try { await C.toggle('post_likes', id, on); } catch (e) { p.liked = !on; p.likes = Math.max(0, Number(p.likes) + (on ? -1 : 1)); tgLikePaint(p); toast(e.message); }
}

/** Rezept eines Posts in den eigenen Wochenplan holen (mit Vorratsabgleich und Einkaufsvorschlag). */
function tgPlan(id, now = false) {
  const p = tgPost(id); const r = p?.recipe; if (!r) return;
  let rid = r.id && L.recipeById(r.id) && !r.own ? r.id : null;
  if (!rid) {
    rid = `tg-${p.id}`;
    if (!L.recipeById(rid)) {
      const rec = { id: rid, name: r.name, emoji: r.emoji || '🍽️', kcal: Number(r.kcal) || 500, time: Number(r.time) || 30, meal: r.meal || 'Hauptgericht', ing: (r.ing || []).filter(([n, q]) => n && q > 0), steps: (r.steps || []).slice(0, 15), extra: r.extra || [], kidTip: r.kidTip || '', custom: true, created: Date.now(), from: p.nickname || '' };
      if (!rec.ing.length) return toast('Dieses Rezept hat keine Zutaten, die die App kennt.');
      commit((s) => { s.myRecipes = [...(s.myRecipes || []).filter((x) => x.id !== rid), rec].slice(-60); });
      L.setCustomRecipes(S.myRecipes);
    }
  }
  if (now) cookNow(rid); else planRecipeSheet(rid);
}

function tgRecipeSheet(id) {
  const p = tgPost(id); const r = p?.recipe; if (!r) return;
  const sv = S.family.servings;
  sheet(`<div class="hdr"><span style="width:70px"></span><h3>${esc(r.emoji || '🍽️')} Rezept</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    <h2 style="margin:4px 4px 2px">${esc(r.name)}</h2><p class="footnote" style="margin:0 4px 10px">von @${esc(p.nickname || '?')}${r.kcal ? ` · ${r.kcal} kcal pro Portion` : ''}${r.time ? ` · ${r.time} Min` : ''}</p>
    <div class="caption">Zutaten für ${String(sv).replace('.', ',')} Portionen</div>
    <div class="group">${(r.ing || []).map(([n, q]) => { const have = L.pantryQty(S.pantry, n); const need = L.needQty(n, q, sv); return `<div class="row"><div class="ic">${prodIcon(n, true)}</div><div class="main">${esc(n)}</div><span class="val ${have >= need ? 'have' : 'miss'}">${L.fmtQty(need, L.unitOf(n))} ${have >= need ? '✓' : '· fehlt'}</span></div>`; }).join('')}
      ${(r.extra || []).map((x) => `<div class="row"><div class="ic">•</div><div class="main">${esc(x)}</div></div>`).join('')}</div>
    ${(r.steps || []).length ? `<div class="caption">Zubereitung</div><ol class="group steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    <div class="btns"><button class="btn" data-plan>📅 In den Wochenplan</button></div>`, (sh) => { sh.querySelector('[data-plan]').onclick = () => { closeSheet(true); tgPlan(id); }; });
}


/** Vollbild wie bei TikTok: senkrecht wischen, Videos laufen von selbst, rechts die Knöpfe. */
function openReels(startId = null) {
  document.querySelector('.reels')?.remove();
  const el = document.createElement('div'); el.className = 'reels'; document.body.append(el);
  let sound = false, io = null;
  const close = () => { io?.disconnect(); el.classList.add('out'); setTimeout(() => { el.remove(); render(); }, 220); };
  const item = (p) => {
    const m = (p.images || [])[0];
    const r = p.recipe;
    const media = m ? (isVideo(m) ? `<video src="${esc(tgUrl(m))}" playsinline loop preload="metadata" muted></video>` : `<img src="${esc(tgUrl(m))}" alt="" decoding="async">`)
      : r ? imgBox({ ...(L.recipeById(r.id) || r), id: r.id || p.id, emoji: r.emoji || '🍽️' }, 'rl-ph') : `<div class="rl-textbg" style="background:linear-gradient(160deg,${grad(p.id).join(',')})">${p.poll ? '' : `<p>${esc((p.text || '').slice(0, 280))}</p>`}</div>`;
    return `<section class="rl-item" data-rid="${p.id}"><div class="rl-media">${media}${(p.images || []).length > 1 ? `<span class="rl-more">1/${p.images.length}</span>` : ''}</div><span class="tg-heart">♥</span>
      <div class="rl-side">
        <button class="rl-b rl-av" data-r="profile">${tgAv(p, 46)}</button>
        <button class="rl-b ${p.liked ? 'on' : ''}" data-r="like"><span class="rl-ic">${p.liked ? '♥' : '♡'}</span><small>${p.likes || ''}</small></button>
        <button class="rl-b" data-r="comments"><span class="rl-ic">💬</span><small>${p.comments || ''}</small></button>
        ${r ? '<button class="rl-b" data-r="plan"><span class="rl-ic">📅</span><small>Planen</small></button>' : ''}
        <button class="rl-b" data-r="share"><span class="rl-ic">↗</span><small>Teilen</small></button>
        <button class="rl-b" data-r="more"><span class="rl-ic">•••</span></button>
      </div>
      <div class="rl-info"><b>@${esc(p.nickname || '?')}</b> <small>${timeAgo(p.created_at)}</small>
        ${p.text && (m || r || p.poll) ? `<p class="rl-text">${linkify(p.text)}</p>` : ''}
        ${p.poll ? pollHtml(p) : ''}
        ${r ? `<button class="rl-recipe" data-r="recipe">${esc(r.emoji || '🍽️')} ${esc(r.name)}${r.kcal ? ` · ${r.kcal} kcal` : ''} ›</button>` : ''}</div></section>`;
  };
  const draw = () => {
    el.innerHTML = `<div class="rl-top"><button class="rl-x" data-x aria-label="Schließen">✕</button><span class="wir-mark rl-mark">Wir<span class="wir-dot"></span></span><button class="rl-x" data-new aria-label="Neuer Post">＋</button></div>
      <button class="rl-sound" data-sound>${sound ? '🔊' : '🔇'}</button>
      <div class="rl-feed">${TG.posts.map(item).join('')}${TG.end ? '<section class="rl-item rl-end"><div><div style="font-size:54px">🎉</div><p>Du hast alles gesehen.</p><button class="btn" data-new>Selbst etwas posten</button></div></section>' : '<section class="rl-item rl-end" data-load><span class="spinner"></span></section>'}</div>`;
    el.querySelector('[data-x]').onclick = close;
    el.querySelectorAll('[data-new]').forEach((b) => (b.onclick = () => { close(); setTimeout(() => composer(), 250); }));
    el.querySelector('[data-sound]').onclick = (e) => { sound = !sound; e.currentTarget.textContent = sound ? '🔊' : '🔇'; el.querySelectorAll('video').forEach((v) => { v.muted = !sound; }); };
    el.querySelectorAll('.rl-item[data-rid]').forEach((sec) => {
      const id = sec.dataset.rid, p = tgPost(id);
      sec.querySelectorAll('[data-r]').forEach((b) => (b.onclick = (e) => {
        e.stopPropagation();
        const a = b.dataset.r;
        if (a === 'like') { tgLike(id).then(() => {}); const q = tgPost(id); b.classList.toggle('on', q.liked); b.querySelector('.rl-ic').textContent = q.liked ? '♥' : '♡'; b.querySelector('small').textContent = q.likes || ''; }
        if (a === 'comments') commentsSheet(id);
        if (a === 'plan') tgPlan(id);
        if (a === 'recipe') tgRecipeSheet(id);
        if (a === 'share') ACT['tg-share']({ dataset: { id } });
        if (a === 'more') postMoreSheet(id);
        if (a === 'profile') { close(); setTimeout(() => openTgProfile(p.nickname), 250); }
      }));
      sec.querySelectorAll('[data-act="tg-vote"]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); tgVote(id, Number(b.dataset.o)); sec.querySelector('.tg-poll').outerHTML = pollHtml(tgPost(id)); draw(); el.querySelector(`[data-rid="${id}"]`)?.scrollIntoView(); }));
      // Doppeltipp = Like, einfacher Tipp auf Video = Pause
      let last = 0;
      sec.querySelector('.rl-media').onclick = () => {
        const now = Date.now(), v = sec.querySelector('video');
        if (now - last < 320) { const h = sec.querySelector('.tg-heart'); h.classList.remove('pop'); void h.offsetWidth; h.classList.add('pop'); if (!tgPost(id).liked) { tgLike(id); const lb = sec.querySelector('[data-r="like"]'); lb.classList.add('on'); lb.querySelector('.rl-ic').textContent = '♥'; lb.querySelector('small').textContent = tgPost(id).likes || ''; } last = 0; return; }
        last = now;
        if (v) setTimeout(() => { if (last === now) { if (v.paused) v.play(); else v.pause(); } }, 330);
      };
    });
    io = new IntersectionObserver((es) => es.forEach((en) => {
      const v = en.target.querySelector('video');
      if (en.isIntersecting && en.intersectionRatio > 0.7) { if (v) { v.muted = !sound; v.currentTime = 0; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); } if (en.target.dataset.load !== undefined) { tgLoad().then(() => { const y = el.querySelector('.rl-feed').scrollTop; draw(); el.querySelector('.rl-feed').scrollTop = y; }); } }
      else if (v) v.pause();
    }), { threshold: [0, 0.7] });
    el.querySelectorAll('.rl-item').forEach((x) => io.observe(x));
    hydrateImages(el);
  };
  draw();
  if (startId) el.querySelector(`[data-rid="${startId}"]`)?.scrollIntoView();
}

// ---------- Kommentare (Verlauf wie bei TikTok/Instagram) ----------
const QUICK_EMO = ['❤️', '😍', '😋', '🤤', '🔥', '👏', '😂', '👍', '🙏', '💯'];
// Animierte Sticker (Noto Animated Emoji von Google, Apache-Lizenz), direkt als GIF/WebP von fonts.gstatic.com
const GIFS = [['1f60b', 'lecker'], ['1f924', 'sabber'], ['1f525', 'Feuer'], ['2764_fe0f', 'Herz'], ['1f60d', 'verliebt'], ['1f602', 'lachen'], ['1f44f', 'Applaus'], ['1f64c', 'Hurra'], ['1f973', 'Party'], ['1f929', 'Wow'], ['1f44d', 'Daumen'], ['1f4af', '100'], ['1f62d', 'weinen'], ['1f914', 'hmm'], ['1f60e', 'cool'], ['1f917', 'Umarmung'], ['1f37d_fe0f', 'Teller'], ['1f355', 'Pizza'], ['1f35d', 'Pasta'], ['1f957', 'Salat'], ['1f9c1', 'Kuchen'], ['1f389', 'Konfetti'], ['2728', 'Funkeln'], ['1f44b', 'Winken']]
  .map(([c, l]) => ({ url: `https://fonts.gstatic.com/s/e/notoemoji/latest/${c}/512.gif`, label: l }));

async function commentsSheet(postId) {
  const p = tgPost(postId);
  let list = null, replyTo = null, gif = '';
  const sh = sheet(`<div class="hdr"><span style="width:70px"></span><h3>Kommentare</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    <div class="tg-clist"><div class="center mt"><span class="spinner dark"></span></div></div>
    <div class="tg-cbar"><div class="tg-emo">${QUICK_EMO.map((e) => `<button data-emo="${e}">${e}</button>`).join('')}</div>
      <div class="tg-reply" hidden></div><div class="tg-gifprev" hidden></div>
      <div class="tg-cin">${tgAv(C.social.me, 32)}<textarea rows="1" maxlength="1000" placeholder="Kommentar schreiben …" enterkeyhint="send"></textarea><button class="tg-gifbtn" data-gif aria-label="GIF">GIF</button><button class="tg-send" data-send aria-label="Senden" disabled>↑</button></div></div>`, () => {});
  sh.classList.add('tg-sheet');
  const box = sh.querySelector('.tg-clist'), ta = sh.querySelector('textarea'), send = sh.querySelector('[data-send]');
  const upd = () => { send.disabled = !ta.value.trim() && !gif; ta.style.height = 'auto'; ta.style.height = `${Math.min(110, ta.scrollHeight)}px`; };
  ta.oninput = upd;
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!send.disabled) send.click(); } };
  sh.querySelectorAll('[data-emo]').forEach((b) => (b.onclick = () => { ta.value += b.dataset.emo; upd(); ta.focus(); }));
  const setReply = (c) => { replyTo = c; const r = sh.querySelector('.tg-reply'); r.hidden = !c; r.innerHTML = c ? `Antwort an <b>@${esc(c.author?.nickname || '?')}</b> <button data-noreply>✕</button>` : ''; if (c) { r.querySelector('[data-noreply]').onclick = () => setReply(null); ta.focus(); } };
  const setGif = (u) => { gif = u; const g = sh.querySelector('.tg-gifprev'); g.hidden = !u; g.innerHTML = u ? `<img src="${esc(u)}" alt=""><button data-nogif>✕</button>` : ''; if (u) g.querySelector('[data-nogif]').onclick = () => setGif(''); upd(); };
  sh.querySelector('[data-gif]').onclick = () => {
    const g = sh.querySelector('.tg-gifs');
    if (g) return g.remove();
    const d = document.createElement('div'); d.className = 'tg-gifs';
    d.innerHTML = GIFS.map((x) => `<button data-g="${x.url}" aria-label="${x.label}"><img src="${x.url}" alt="" loading="lazy"></button>`).join('');
    sh.querySelector('.tg-cbar').prepend(d);
    d.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { setGif(b.dataset.g); d.remove(); }));
  };
  const draw = () => {
    if (!list.length) { box.innerHTML = '<div class="empty-state" style="padding:30px 10px"><div class="e">💬</div>Noch keine Kommentare.<br>Schreib den ersten!</div>'; return; }
    const top = list.filter((c) => !c.parent_id);
    const kids = (id) => list.filter((c) => c.parent_id === id);
    const one = (c, reply) => `<div class="tg-c ${reply ? 'reply' : ''}" data-cid="${c.id}">${tgAv(c.author, reply ? 26 : 32)}<div class="tg-cb"><div><b data-act="tg-profile" data-nick="${esc(c.author?.nickname || '')}">${esc(c.author?.nickname || '?')}</b>${tgWho(c.user_id)} <small>${timeAgo(c.created_at)}</small></div>
      ${c.text ? `<div class="tg-ct">${linkify(c.text)}</div>` : ''}${c.gif ? `<img class="tg-cgif" src="${esc(c.gif)}" alt="" loading="lazy">` : ''}
      <div class="tg-cact"><button data-reply="${c.id}">Antworten</button>${c.user_id === cloud.user?.id || p?.user_id === cloud.user?.id ? `<button data-cdel="${c.id}">Löschen</button>` : `<button data-crep="${c.id}">Melden</button>`}</div></div>
      <button class="tg-clike ${c.liked ? 'on' : ''}" data-clike="${c.id}" aria-label="Gefällt mir">${c.liked ? '♥' : '♡'}<small>${c.likes || ''}</small></button></div>`;
    box.innerHTML = top.map((c) => one(c) + kids(c.id).map((k) => one(k, true)).join('')).join('');
    box.querySelectorAll('[data-reply]').forEach((b) => (b.onclick = () => { const c = list.find((x) => x.id === b.dataset.reply); if (!c) return; setReply(c.parent_id ? list.find((x) => x.id === c.parent_id) : c); if (c.parent_id) ta.value = `@${c.author?.nickname || ''} `; upd(); }));
    box.querySelectorAll('[data-clike]').forEach((b) => (b.onclick = async () => { const c = list.find((x) => x.id === b.dataset.clike); if (!c || String(c.id).startsWith('tmp-')) return; c.liked = !c.liked; c.likes += c.liked ? 1 : -1; draw(); try { await C.toggle('comment_likes', c.id, c.liked); } catch (e) { toast(e.message); } }));
    box.querySelectorAll('[data-cdel]').forEach((b) => (b.onclick = async () => { const c = list.find((x) => x.id === b.dataset.cdel); if (!c || String(c.id).startsWith('tmp-')) return; list = list.filter((x) => x !== c && x.parent_id !== c.id); draw(); if (p) { p.comments = list.length; softRender(); } try { await C.deleteComment(c.id); toast('Kommentar gelöscht'); } catch (e) { toast(e.message); } }));
    box.querySelectorAll('[data-crep]').forEach((b) => (b.onclick = () => reportSheet(null, b.dataset.crep)));
    box.querySelectorAll('[data-act="tg-profile"]').forEach((b) => (b.onclick = () => { closeSheet(true); openTgProfile(b.dataset.nick); }));
  };
  send.onclick = async () => {
    const text = ta.value.trim(); if (!text && !gif) return;
    send.disabled = true;
    const tmp = { id: `tmp-${Date.now()}`, post_id: postId, user_id: cloud.user.id, parent_id: replyTo?.id || null, text, gif, created_at: new Date().toISOString(), author: C.social.me, likes: 0, liked: false };
    list.push(tmp); ta.value = ''; const g = gif; setGif(''); setReply(null); draw(); upd();
    box.scrollTop = box.scrollHeight;
    try { tmp.id = await C.addComment(postId, text, g, tmp.parent_id); draw(); if (p) { p.comments = Number(p.comments) + 1; softRender(); } }
    catch (e) { list = list.filter((x) => x !== tmp); draw(); ta.value = text; upd(); toast(e.message); }
  };
  try { list = await C.comments(postId); draw(); } catch (e) { box.innerHTML = `<p class="footnote center">${esc(e.message)}</p>`; }
}

function reportSheet(postId, commentId) {
  const reasons = ['Unpassend oder anstößig', 'Beleidigend', 'Werbung oder Spam', 'Hat nichts mit Essen zu tun', 'Etwas anderes'];
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Melden</h3><span style="width:70px"></span></div>
    <p class="footnote" style="margin:0 4px 10px">Der Admin sieht deine Meldung. Nach 3 Meldungen wird der Inhalt automatisch ausgeblendet. Wer gemeldet wird, erfährt nicht, von wem.</p>
    <div class="group">${reasons.map((r) => `<button class="row chev" data-r="${esc(r)}"><div class="main">${esc(r)}</div></button>`).join('')}</div>`, (sh) => {
    sh.querySelectorAll('[data-r]').forEach((b) => (b.onclick = async () => { closeSheet(); try { await C.report(postId, commentId, b.dataset.r); toast('Danke, gemeldet'); } catch (e) { toast(e.message); } }));
  });
}

function postMoreSheet(id) {
  const p = tgPost(id); if (!p) return;
  const mine = p.user_id === cloud.user?.id;
  sheet(`<div class="group mt">
    ${p.recipe ? '<button class="row" data-a="plan"><div class="ic">📅</div><div class="main">Rezept einplanen</div></button>' : ''}
    <button class="row" data-a="share"><div class="ic">↗️</div><div class="main">Teilen</div></button>
    <button class="row" data-a="profile"><div class="ic">👤</div><div class="main">Profil von @${esc(p.nickname || '?')}</div></button>
    ${mine ? '<button class="row" data-a="edit"><div class="ic">✏️</div><div class="main">Text ändern</div></button><button class="row" data-a="del" style="color:var(--red)"><div class="ic">🗑️</div><div class="main">Post löschen</div></button>' : '<button class="row" data-a="report" style="color:var(--red)"><div class="ic">🚩</div><div class="main">Melden</div></button>'}
    </div><div class="btns"><button class="btn secondary" data-close>Abbrechen</button></div>`, (sh) => {
    sh.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
      const a = b.dataset.a; closeSheet(true);
      if (a === 'plan') tgPlan(id);
      if (a === 'share') ACT['tg-share']({ dataset: { id } });
      if (a === 'profile') openTgProfile(p.nickname);
      if (a === 'report') reportSheet(id, null);
      if (a === 'edit') sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Text ändern</h3><button data-ok style="color:var(--blue);font-weight:600">Sichern</button></div><textarea class="tg-ta" maxlength="2200">${esc(p.text)}</textarea>`, (s2) => {
        s2.querySelector('[data-ok]').onclick = async () => { const t = s2.querySelector('textarea').value.trim(); closeSheet(); try { await C.editPost(id, t); p.text = t; softRender(); toast('Geändert'); } catch (e) { toast(e.message); } };
      });
      if (a === 'del') sheet(`<h3 class="center" style="margin-top:8px">Post wirklich löschen?</h3><p class="footnote center">Bilder, Likes und Kommentare sind danach weg. Das kann man nicht rückgängig machen.</p><div class="btns"><button class="btn danger" data-ok>Endgültig löschen</button><button class="btn secondary" data-close>Behalten</button></div>`, (s2) => {
        s2.querySelector('[data-ok]').onclick = async () => { closeSheet(); try { await C.deletePost(p); TG.posts = TG.posts.filter((x) => x.id !== id); for (const k in TG.profPosts) TG.profPosts[k] = TG.profPosts[k].filter((x) => x.id !== id); softRender(); toast('Post gelöscht'); if (ui.stack.at(-1)?.type === 'tgpost') pop(); } catch (e) { toast(e.message); } };
      });
    }));
  });
}

// ---------- Profil ----------
function openTgProfile(nick) { if (!nick) return; push('tgprofil', nick); }
PAGES.tgprofil = ({ id }) => {
  const pr = TG.profile[id];
  if (pr === undefined) { TG.profile[id] = null; (async () => { try { TG.profile[id] = (await C.profileByNick(id)) || false; if (TG.profile[id]) TG.profPosts[id] = await C.feed({ user: TG.profile[id].user_id, lim: 30 }); } catch (e) { toast(e.message); TG.profile[id] = false; } softRender(); })(); }
  const back = '<div class="navbar"><button class="back" data-back>Zurück</button><span></span></div>';
  if (!pr) return `${back}${pr === false ? '<div class="empty-state">Profil nicht gefunden.</div>' : '<div class="center mt"><span class="spinner dark"></span></div>'}`;
  const mine = pr.user_id === cloud.user?.id;
  const posts = TG.profPosts[id] || [];
  return `<div class="navbar"><button class="back" data-back>Zurück</button>${mine ? '<button class="action" data-act="push-settings" aria-label="Benachrichtigungen">🔔</button>' : '<span></span>'}</div>
  <div class="tg-prof">${tgAv(pr, 86)}<div class="tg-stats"><div><b>${posts.length}</b><small>Posts</small></div><div><b>${pr.followers}</b><small>Follower</small></div><div><b>${pr.following}</b><small>Folgt</small></div></div></div>
  <div class="tg-bio"><b>@${esc(pr.nickname)}</b>${tgWho(pr.user_id)}${pr.bio ? `<p>${linkify(pr.bio)}</p>` : ''}</div>
  <div class="btns" style="margin-top:8px">${mine ? '<div class="btns two" style="margin:0"><button class="btn secondary" data-act="tg-edit-profile">Profil bearbeiten</button><button class="btn secondary" data-act="tg-new">＋ Neuer Post</button></div>' : `<button class="btn ${pr.iFollow ? 'secondary' : ''}" data-act="tg-follow" data-nick="${esc(id)}">${pr.iFollow ? 'Gefolgt ✓' : 'Folgen'}</button>`}</div>
  <div class="tg-grid">${posts.map((p) => { const m = (p.images || [])[0]; return `<button class="tg-cell" data-act="tg-open" data-id="${p.id}">${m ? (isVideo(m) ? `<video src="${esc(tgUrl(m))}#t=0.1" muted playsinline preload="metadata"></video><span class="tg-vid">▶</span>` : `<img src="${esc(tgUrl(m))}" alt="" loading="lazy">`) : `<span class="tg-cell-e">${esc(p.recipe?.emoji || '📝')}</span><small>${esc((p.recipe?.name || p.text || '').slice(0, 40))}</small>`}${(p.images || []).length > 1 ? '<span class="tg-multi">❐</span>' : ''}</button>`; }).join('')}</div>
  ${!posts.length ? '<p class="footnote center">Noch keine Posts.</p>' : ''}`;
};
PAGES.tgpost = ({ id }) => {
  let p = tgPost(id);
  if (!p && !TG.single?.[id]) { TG.single ||= {}; TG.single[id] = null; (async () => { try { const rows = await C.feed({ before: new Date(Date.now() + 864e5).toISOString(), lim: 30 }); const hit = rows.find((x) => x.id === id); TG.single[id] = hit || false; } catch { TG.single[id] = false; } softRender(); })(); }
  p = tgPost(id);
  return `<div class="navbar"><button class="back" data-back>Zurück</button><span></span></div>${p ? `<div class="tg-feed">${postCard(p)}</div>` : TG.single?.[id] === false ? '<div class="empty-state">Dieser Post ist nicht mehr da.</div>' : '<div class="center mt"><span class="spinner dark"></span></div>'}`;
};
PAGES.tgnotes = () => {
  if (!TG.notes) { TG.notes = []; (async () => { try { TG.notes = await C.notifications(); TG.unseen = 0; C.markSeen(); } catch (e) { toast(e.message); } softRender(); })(); }
  const txt = { like: 'gefällt dein Post', comment: 'hat deinen Post kommentiert', reply: 'hat dir geantwortet', follow: 'folgt dir jetzt', post: 'hat etwas Neues gepostet', mention: 'hat dich erwähnt' };
  return `<div class="navbar"><button class="back" data-back>Zurück</button><button class="action" data-act="push-settings">🔔 Push</button></div>
  <h1 class="largetitle">Mitteilungen</h1>
  ${!TG.notes.length ? '<p class="footnote center">Noch nichts Neues.</p>' : `<div class="group">${TG.notes.map((n) => `<button class="row ${n.seen ? '' : 'unseen'}" ${n.post_id ? `data-act="tg-open" data-id="${n.post_id}"` : `data-act="tg-profile" data-nick="${esc(n.author?.nickname || '')}"`}>${tgAv(n.author, 40)}<div class="main"><div class="t"><b>@${esc(n.author?.nickname || '?')}</b> ${txt[n.kind] || ''}</div><div class="s">${timeAgo(n.created_at)}</div></div></button>`).join('')}</div>`}`;
};

function profileSheet() {
  const me = C.social.me || {};
  let avatar = me.avatar_path || '';
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${me.nickname ? 'Profil bearbeiten' : 'Dein Profil'}</h3><button data-ok style="color:var(--blue);font-weight:600">Sichern</button></div>
    <div class="center" style="margin:6px 0 12px"><label class="tg-avpick">${tgAv(me.nickname ? me : { nickname: '?' }, 86)}<input type="file" accept="image/*" hidden data-av><span>Bild ändern</span></label></div>
    <div class="group">
      <div class="row"><div class="main">Dein Name</div><input data-f="nickname" value="${esc(me.nickname || '')}" placeholder="z. B. kochfamilie_w" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="24"></div>
    </div>
    <p class="footnote" data-hint>3–24 Zeichen: Kleinbuchstaben, Zahlen, Punkt und Unterstrich. „Wir“ ist anonym: Andere sehen nur diesen Namen und dein Bild, nie eure Familie. Bitte keinen echten Namen und keinen Wohnort verwenden.</p>`, (sh) => {
    const nick = sh.querySelector('[data-f="nickname"]'), hint = sh.querySelector('[data-hint]');
    nick.oninput = () => { nick.value = nick.value.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9_.]/g, ''); };
    sh.querySelector('[data-av]').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const b = await squareThumb(f); hint.textContent = 'Bild wird hochgeladen …'; avatar = await C.upload(b, b.type === 'image/webp' ? 'webp' : 'jpg', 'avatar-'); sh.querySelector('.tg-avpick .tg-av').outerHTML = tgAv({ avatar_path: avatar }, 86); hint.textContent = 'Bild bereit. Jetzt „Sichern“.'; } catch (er) { toast(er.message); }
    };
    sh.querySelector('[data-ok]').onclick = async () => {
      const v = Object.fromEntries([...sh.querySelectorAll('[data-f]')].map((i) => [i.dataset.f, i.value.trim()]));
      if (!/^[a-z0-9_.]{3,24}$/.test(v.nickname)) { hint.style.color = 'var(--red)'; hint.textContent = 'Bitte einen Nickname mit 3–24 Zeichen (a–z, 0–9, Punkt, Unterstrich).'; return nick.focus(); }
      const real = [cloud.household?.name, ...S.family.members.map((m) => m.name), ...(S.family.kids || []).map((k) => k.name)].join(' ').toLowerCase().replace(/^familie\s+/, '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').split(/[^a-z]+/).filter((w) => w.length >= 3 && w !== 'familie');
      const bad = L.badName(v.nickname) || (real.some((w) => v.nickname.includes(w)) ? 'Bitte keinen echten Namen verwenden. „Wir“ bleibt anonym.' : '');
      v.display_name = ''; v.bio = '';
      if (bad) { hint.style.color = 'var(--red)'; hint.textContent = bad; return nick.focus(); }
      try {
        if (!(await C.nicknameFree(v.nickname))) { hint.style.color = 'var(--red)'; hint.textContent = 'Diesen Nickname gibt es schon. Bitte einen anderen.'; return; }
        await C.saveSocialProfile({ ...v, avatar_path: avatar });
        closeSheet(); TG.profile = {}; toast('Profil gespeichert'); softRender();
        if (C.social.status === 'active' && !TG.loaded) tgLoad(true);
      } catch (e) { hint.style.color = 'var(--red)'; hint.textContent = e.message; }
    };
  });
}

// ---------- Neuer Post ----------
const recipeSnap = (r, swap) => { const x = L.withSwap(r, swap); return { id: r.id, name: x.name, emoji: x.emoji, kcal: x.kcal, time: x.time, meal: x.meal, ing: x.ing, steps: x.steps, kidTip: x.kidTip || '', own: !!(swap && Object.keys(swap).length) || !!r.custom, extra: r.extra || [] }; };

function composer(pre = {}) {
  const st = { media: (pre.images || []).map((b) => ({ blob: b, url: URL.createObjectURL(b), src: b })), text: pre.text || '', recipe: pre.recipe || null, kind: pre.kind || 'free', busy: false, poll: pre.poll || null };
  document.querySelector('.tg-compose')?.remove();
  const el = document.createElement('div'); el.className = 'tg-compose'; document.body.append(el);
  const close = () => { st.media.forEach((m) => URL.revokeObjectURL(m.url)); el.classList.add('out'); setTimeout(() => el.remove(), 240); };
  const draw = () => {
    const r = st.recipe;
    el.innerHTML = `<div class="tg-ctop"><button data-x>Abbrechen</button><b>Neuer Post</b><button class="tg-share-btn" data-go ${st.busy ? 'disabled' : ''}>${st.busy ? '<span class="spinner"></span>' : 'Teilen'}</button></div>
    <div class="tg-cscroll">
      <div class="tg-cmedia">${st.media.map((m, i) => `<div class="tg-thumb">${m.video ? `<video src="${m.url}" muted playsinline></video><span class="tg-vid">▶</span>` : `<img src="${m.url}" alt="">`}<button class="tg-rm" data-rm="${i}" aria-label="Entfernen">✕</button>${m.video ? '' : `<button class="tg-edit" data-ed="${i}">Bearbeiten</button>`}</div>`).join('')}
        ${st.media.length < 10 ? `<label class="tg-add"><input type="file" accept="image/*" multiple hidden data-pick><span>🖼️</span>Fotos</label><label class="tg-add"><input type="file" accept="image/*" capture="environment" hidden data-pick><span>📷</span>Kamera</label>${st.media.some((m) => m.video) ? '' : '<label class="tg-add"><input type="file" accept="video/*" hidden data-vpick><span>🎬</span>Video</label><label class="tg-add"><input type="file" accept="video/*" capture="environment" hidden data-vpick><span>🎥</span>Filmen</label>'}` : ''}</div>
      <textarea class="tg-ta" placeholder="Was gibt’s Neues?" maxlength="2200">${esc(st.text)}</textarea>
      <div class="tg-emo">${QUICK_EMO.concat(['🍝', '🥗', '🍕', '🍲', '👨‍🍳']).map((e) => `<button data-emo="${e}">${e}</button>`).join('')}</div>
      ${st.poll ? `<div class="caption">Umfrage <button class="link" data-nopoll style="float:right;color:var(--red)">Entfernen</button></div><div class="group">${st.poll.map((o, i) => `<div class="row"><div class="ic">${i + 1}</div><input data-po="${i}" value="${esc(o)}" placeholder="Antwort ${i + 1}" maxlength="80" style="text-align:left;flex:1">${st.poll.length > 2 ? `<button class="tg-rm-o" data-pdel="${i}" aria-label="Antwort entfernen">✕</button>` : ''}</div>`).join('')}${st.poll.length < 6 ? '<button class="row" data-padd><div class="ic">＋</div><div class="main" style="color:var(--blue)">Antwort hinzufügen</div></button>' : ''}</div>` : '<button class="btn secondary" data-poll style="margin-top:10px">📊 Umfrage hinzufügen</button>'}
      <div class="caption">Rezept dazu (freiwillig)</div>
      ${r ? `<div class="tg-recipe"><div class="tg-r-ic">${esc(r.emoji || '🍽️')}</div><div class="main"><b>${esc(r.name)}</b><small>${r.kcal ? `${r.kcal} kcal · ` : ''}${(r.ing || []).length} Zutaten</small></div><button class="btn small secondary" data-norecipe>Entfernen</button></div>`
        : `<div class="group"><button class="row chev" data-r="plan"><div class="ic">📅</div><div class="main">Aus unserem Wochenplan</div></button><button class="row chev" data-r="book"><div class="ic">📖</div><div class="main">Aus der Rezeptsammlung</div></button><button class="row chev" data-r="own"><div class="ic">✍️</div><div class="main">Eigenes Rezept schreiben</div></button></div>`}
      <p class="footnote">Mit Rezept können andere Familien es mit einem Tipp samt Zutaten in ihren Wochenplan holen. Sichtbar für alle Familien bei „Wir“. Bilder werden scharf, aber platzsparend gespeichert, Videos höchstens ${MAX_VIDEO_S} Sekunden.</p>
      <div class="tg-progress" hidden><i></i><span></span></div>
    </div>`;
    const ta = el.querySelector('.tg-ta'); ta.oninput = () => { st.text = ta.value; };
    el.querySelectorAll('[data-emo]').forEach((b) => (b.onclick = () => { st.text = ta.value + b.dataset.emo; ta.value = st.text; ta.focus(); }));
    el.querySelector('[data-x]').onclick = () => { if (st.media.length || st.text.trim() || st.recipe) { sheet(`<h3 class="center" style="margin-top:8px">Entwurf verwerfen?</h3><div class="btns"><button class="btn danger" data-ok>Verwerfen</button><button class="btn secondary" data-close>Weiter bearbeiten</button></div>`, (s2) => { s2.querySelector('[data-ok]').onclick = () => { closeSheet(true); close(); }; }); } else close(); };
    el.querySelectorAll('[data-pick]').forEach((inp) => (inp.onchange = async () => {
      const files = [...inp.files].slice(0, 10 - st.media.length);
      for (const f of files) {
        const blob = files.length === 1 ? await editImage(f).catch((e) => { toast(e.message); return null; }) : await editImage(f).catch(() => null);
        if (blob) st.media.push({ blob, url: URL.createObjectURL(blob), src: f });
      }
      draw();
    }));
    el.querySelectorAll('[data-vpick]').forEach((inp) => (inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      const pr = el.querySelector('.tg-progress'); pr.hidden = false; pr.querySelector('span').textContent = 'Video wird vorbereitet …';
      try {
        const v = await prepareVideo(f, (x) => { pr.querySelector('i').style.width = `${Math.round(x * 100)}%`; pr.querySelector('span').textContent = `Video wird verkleinert … ${Math.round(x * 100)} %`; });
        st.media.push({ blob: v.blob, url: URL.createObjectURL(v.blob), video: true, ext: v.ext });
        if (v.cut) toast(`Video auf ${MAX_VIDEO_S} Sekunden gekürzt`);
      } catch (e) { toast(e.message); }
      draw();
    }));
    el.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { const m = st.media.splice(Number(b.dataset.rm), 1)[0]; URL.revokeObjectURL(m.url); draw(); }));
    el.querySelectorAll('[data-ed]').forEach((b) => (b.onclick = async () => { const m = st.media[Number(b.dataset.ed)]; const nb = await editImage(m.src || m.blob); if (nb) { URL.revokeObjectURL(m.url); m.blob = nb; m.url = URL.createObjectURL(nb); draw(); } }));
    el.querySelector('[data-norecipe]')?.addEventListener('click', () => { st.recipe = null; st.kind = 'free'; draw(); });
    const keepText = () => { st.text = ta.value; el.querySelectorAll('[data-po]').forEach((i) => { st.poll[Number(i.dataset.po)] = i.value; }); };
    el.querySelector('[data-poll]')?.addEventListener('click', () => { keepText(); st.poll = ['', '']; draw(); el.querySelector('[data-po="0"]')?.focus(); });
    el.querySelector('[data-nopoll]')?.addEventListener('click', () => { keepText(); st.poll = null; draw(); });
    el.querySelector('[data-padd]')?.addEventListener('click', () => { keepText(); st.poll.push(''); draw(); el.querySelector(`[data-po="${st.poll.length - 1}"]`)?.focus(); });
    el.querySelectorAll('[data-pdel]').forEach((b) => (b.onclick = () => { keepText(); st.poll.splice(Number(b.dataset.pdel), 1); draw(); }));
    el.querySelectorAll('[data-po]').forEach((i) => (i.oninput = () => { st.poll[Number(i.dataset.po)] = i.value; }));
    el.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => pickRecipeForPost(b.dataset.r, (rec, kind) => { st.recipe = rec; st.kind = kind; draw(); })));
    el.querySelector('[data-go]').onclick = async () => {
      if (st.busy) return;
      st.text = ta.value.trim();
      const poll = st.poll ? st.poll.map((x) => x.trim()).filter(Boolean) : null;
      if (st.poll && poll.length < 2) return toast('Eine Umfrage braucht mindestens 2 Antworten');
      if (poll && !st.text) return toast('Bitte oben die Frage zur Umfrage eintragen');
      if (!st.text && !st.media.length && !st.recipe) return toast('Bitte ein Bild, einen Text oder ein Rezept hinzufügen');
      st.busy = true; draw();
      const pr = el.querySelector('.tg-progress'); pr.hidden = false;
      try {
        const paths = [];
        for (let i = 0; i < st.media.length; i++) {
          const m = st.media[i];
          pr.querySelector('span').textContent = `Lade hoch … ${i + 1} von ${st.media.length}`; pr.querySelector('i').style.width = `${Math.round((i / st.media.length) * 100)}%`;
          paths.push(await C.upload(m.blob, m.video ? m.ext : m.blob.type === 'image/webp' ? 'webp' : 'jpg'));
        }
        pr.querySelector('span').textContent = 'Wird geteilt …'; pr.querySelector('i').style.width = '100%';
        await C.createPost({ kind: poll && !st.recipe ? 'poll' : st.kind, text: st.text, images: paths, recipe: st.recipe, poll: poll ? { options: poll } : null });
        close(); toast('Gepostet 🎉'); TG.mode = 'alle'; TG.profile = {}; go('topf'); tgLoad(true);
      } catch (e) { st.busy = false; draw(); toast(e.message); }
    };
  };
  draw();
}

function pickRecipeForPost(kind, done) {
  if (kind === 'plan') {
    const list = S.plan.filter((e) => !e.leftover && L.recipeById(e.recipeId)).sort((a, b) => Math.abs(Date.parse(a.date) - Date.now()) - Math.abs(Date.parse(b.date) - Date.now())).slice(0, 20);
    if (!list.length) return toast('Euer Wochenplan ist noch leer');
    return sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Aus dem Wochenplan</h3><span style="width:70px"></span></div><div class="group">${list.map((e) => { const r = L.withSwap(L.recipeById(e.recipeId), e.swap); return `<button class="row chev" data-e="${e.id}"><div class="ic">${r.emoji}</div><div class="main"><div class="t">${esc(r.name)}</div><div class="s">${dayName(e.date)} · ${e.slot}${e.cooked ? ' · gekocht ✓' : ''}</div></div></button>`; }).join('')}</div>`, (sh) => {
      sh.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => { const e = S.plan.find((x) => x.id === b.dataset.e); closeSheet(true); done(recipeSnap(L.recipeById(e.recipeId), e.swap), 'plan'); }));
    });
  }
  if (kind === 'book') {
    const all = [...RECIPES, ...(S.myRecipes || [])].filter((r) => !r.cheat);
    return sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Rezept wählen</h3><span style="width:70px"></span></div><input class="search" placeholder="Suchen …" data-q style="margin:0 0 10px;width:100%"><div class="group" data-l></div>`, (sh) => {
      const l = sh.querySelector('[data-l]'), q = sh.querySelector('[data-q]');
      const fill = () => { const t = q.value.toLowerCase(); l.innerHTML = all.filter((r) => !t || r.name.toLowerCase().includes(t)).slice(0, 40).map((r) => `<button class="row chev" data-id="${r.id}"><div class="ic">${r.emoji}</div><div class="main"><div class="t">${esc(r.name)}</div><div class="s">${r.kcal} kcal · ${r.time} Min</div></div></button>`).join(''); l.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => { closeSheet(true); done(recipeSnap(L.recipeById(b.dataset.id)), 'recipe'); })); };
      q.oninput = fill; fill();
    });
  }
  if (kind === 'own') {
    return sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Eigenes Rezept</h3><button data-ok style="color:var(--blue);font-weight:600">Übernehmen</button></div>
      <div class="group"><div class="row"><div class="main">Name</div><input data-f="name" placeholder="z. B. Omas Linsen" maxlength="80"></div>
      <div class="row"><div class="main">Portionen</div><input data-f="sv" inputmode="decimal" value="${S.family.servings}" style="max-width:70px"></div>
      <div class="row"><div class="main">Zeit</div><input data-f="time" inputmode="numeric" placeholder="30" style="max-width:70px"><span class="val">Min</span></div>
      <div class="row"><div class="main">Emoji</div><input data-f="emoji" value="🍽️" maxlength="4" style="max-width:70px"></div></div>
      <div class="caption">Zutaten (eine pro Zeile, für alle Portionen)</div>
      <textarea class="tg-ta" data-f="ing" rows="6" placeholder="500 g Spätzle&#10;250 g Tellerlinsen&#10;1 Zwiebel&#10;2 EL Essig"></textarea>
      <div class="caption">Zubereitung (ein Schritt pro Zeile)</div>
      <textarea class="tg-ta" data-f="steps" rows="5" placeholder="Linsen weich kochen …"></textarea>
      <p class="footnote" data-hint>Zutaten, die die App kennt, kommen beim Einplanen automatisch mit Menge in den Vorratsabgleich. Kalorien rechnet die App selbst aus.</p>`, (sh) => {
      sh.querySelector('[data-ok]').onclick = () => {
        const v = Object.fromEntries([...sh.querySelectorAll('[data-f]')].map((i) => [i.dataset.f, i.value.trim()]));
        const sv = Math.max(1, Number(String(v.sv).replace(',', '.')) || S.family.servings);
        if (!v.name) return toast('Bitte einen Namen eingeben');
        const lines = v.ing.split('\n').map((x) => x.trim()).filter(Boolean);
        const known = [], extra = [];
        for (const line of lines) { const it = L.parseInventoryText(line)[0]; if (it?.known) known.push([L.kindOf(it.name), Math.round((it.qty / sv) * 100) / 100]); else extra.push(line); }
        if (!known.length && !extra.length) return toast('Bitte mindestens eine Zutat eintragen');
        const kcal = Math.round(known.reduce((a, [n, q]) => a + L.ingKcal(n, q), 0) / 10) * 10 || 500;
        closeSheet(true);
        done({ id: null, name: v.name, emoji: v.emoji || '🍽️', kcal, time: Number(v.time) || 30, meal: 'Hauptgericht', ing: known, extra, steps: v.steps.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 15), own: true }, 'recipe');
      };
    });
  }
}

// ---------- Push ----------
const PUSH_PREFS = 'essen-push-prefs';
const pushPrefs = () => { try { return { post: true, comment: true, like: false, follow: true, stock: true, ...JSON.parse(localStorage.getItem(PUSH_PREFS) || '{}') }; } catch { return { post: true, comment: true, like: false, follow: true }; } };
const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
async function pushSub() { const reg = await navigator.serviceWorker?.getRegistration?.(); return reg ? reg.pushManager?.getSubscription() : null; }
async function pushEnable() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error(isIOS() && !isStandalone() ? 'Auf dem iPhone geht Push nur, wenn die App auf dem Home-Bildschirm liegt (Teilen → „Zum Home-Bildschirm“) und von dort geöffnet wird.' : 'Dieser Browser kann keine Push-Nachrichten.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Mitteilungen sind nicht erlaubt. In den iPhone-Einstellungen unter Mitteilungen → Essensplaner einschalten.');
  const reg = await navigator.serviceWorker.ready;
  const key = await C.pushKey();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
  await C.savePushSub(sub, pushPrefs());
  return sub;
}
async function pushSettings() {
  const sub = await pushSub().catch(() => null);
  const pf = pushPrefs();
  const row = (k, l) => `<div class="row"><div class="main">${l}</div><button class="switch ${pf[k] ? 'on' : ''}" data-pf="${k}" aria-label="${l}"></button></div>`;
  sheet(`<div class="hdr"><span style="width:70px"></span><h3>Push-Nachrichten</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    ${isIOS() && !isStandalone() ? '<div class="card" style="background:rgba(255,149,0,.12)"><b>Erst zum Home-Bildschirm hinzufügen</b><p class="footnote" style="margin:4px 0 0">Auf dem iPhone kommen Push-Nachrichten nur, wenn ihr die App über Teilen → „Zum Home-Bildschirm“ installiert habt und sie von dort öffnet.</p></div>' : ''}
    <div class="group mt"><div class="row"><div class="main"><b>Auf diesem Gerät</b><div class="s">${sub ? 'eingeschaltet ✓' : 'aus'}</div></div><button class="switch ${sub ? 'on' : ''}" data-main aria-label="Push an/aus"></button></div></div>
    <div class="caption">Benachrichtige mich bei</div>
    <div class="group">${row('stock', 'Vorrat prüfen (Erinnerung)')}${row('post', 'Neuen Posts')}${row('comment', 'Kommentaren und Antworten')}${row('follow', 'Neuen Followern')}</div>
    <div class="btns"><button class="btn secondary" data-test ${sub ? '' : 'disabled'}>📲 Test-Nachricht senden</button></div>
    <p class="footnote" data-msg>Kostenlos, ohne Werbung. Ausschalten jederzeit hier.</p>`, (sh) => {
    const msg = sh.querySelector('[data-msg]');
    sh.querySelector('[data-main]').onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const cur = await pushSub();
        if (cur) { await C.deletePushSub(cur.endpoint).catch(() => {}); await cur.unsubscribe(); toast('Push aus'); }
        else { await pushEnable(); toast('Push an ✓'); }
        closeSheet(true); pushSettings();
      } catch (er) { b.disabled = false; msg.style.color = 'var(--red)'; msg.textContent = er.message; }
    };
    sh.querySelectorAll('[data-pf]').forEach((b) => (b.onclick = async () => {
      const p = pushPrefs(); p[b.dataset.pf] = !p[b.dataset.pf]; localStorage.setItem(PUSH_PREFS, JSON.stringify(p)); b.classList.toggle('on', p[b.dataset.pf]);
      const s = await pushSub().catch(() => null); if (s) C.savePushSub(s, p).catch(() => {});
    }));
    sh.querySelector('[data-test]').onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="spinner dark"></span> Sende …';
      try { const r = await C.pushTest(); msg.style.color = ''; msg.textContent = r.sent ? 'Gesendet! Die Nachricht sollte gleich auf dem Handy erscheinen.' : 'Kein Gerät gefunden. Bitte Push hier einmal aus- und wieder einschalten.'; }
      catch (er) { msg.style.color = 'var(--red)'; msg.textContent = er.message; }
      b.disabled = false; b.textContent = '📲 Test-Nachricht senden';
    };
  });
}

// ---------------- Stories & Wischen ----------------
const STORY_SEEN = 'essen-stories-seen';
const seenStories = () => { try { return JSON.parse(localStorage.getItem(STORY_SEEN) || '{}'); } catch { return {}; } };
const fmtSlot = (d, sl) => `${d === today() ? 'Heute' : d === nextDay(today()) ? 'Morgen' : dayName(d)} ${sl}`;

/** Rubriken für die Stories oben auf der Startseite. */
function storyGroups() {
  const avoid = new Set(S.avoid || []);
  const base = L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', recent: recentIds(), favs: favsAll() }).filter((x) => !avoid.has(x.recipe.id));
  const why = (x) => (x.score >= 1 ? 'Alles im Vorrat' : `${Math.round(x.score * 100)}% im Vorrat`);
  const offers = (S.offers?.items || []).filter((o) => !o.until || o.until >= today());
  const offerOf = (r) => offers.find((o) => r.ing.some(([n]) => n === o.name || L.kindOf(n) === o.name));
  const g = [
    { id: 'schnell', label: 'Schnell', icon: '⚡', items: base.filter((x) => x.recipe.time <= 20).slice(0, 6).map((x) => ({ x, why: `In ${x.recipe.time} Minuten fertig · ${why(x)}` })) },
    { id: 'vorrat', label: 'Aus dem Vorrat', icon: '🧺', items: base.filter((x) => x.score >= 0.6).slice(0, 6).map((x) => ({ x, why: x.missing.length ? `${why(x)} · fehlt nur ${x.missing.slice(0, 2).map((m) => m.name).join(', ')}` : 'Alles im Vorrat, heute ohne Einkauf' })) },
    { id: 'kind', label: `Für ${S.family.kidName || 'das Kind'}`, icon: '⭐', items: base.filter((x) => x.recipe.kid).slice(0, 6).map((x) => ({ x, why: x.recipe.kidTip || 'Kind isst mit' })) },
    { id: 'angebot', label: 'Angebot', icon: '🏷️', items: base.filter((x) => offerOf(x.recipe)).slice(0, 6).map((x) => { const o = offerOf(x.recipe); return { x, why: `${o.product || o.name} für ${eur(o.price)} bei ${STORES[o.store]?.name || o.store}${o.until ? ` bis ${fmtDay(o.until)}` : ''}` }; }) },
    { id: 'guenstig', label: 'Günstig', icon: '💶', items: [...base.slice(0, 30)].map((x) => ({ x, c: perPortion(x.recipe) || 99 })).sort((a, b) => a.c - b.c).slice(0, 6).map(({ x, c }) => ({ x, why: `Nur ≈ ${eur(c)} pro Portion` })) },
    { id: 'saison', label: 'Saison', icon: '🍂', items: base.filter((x) => x.season).slice(0, 6).map((x) => ({ x, why: 'Frische Zutaten haben gerade Saison' })) },
  ];
  return g.filter((x) => x.items.length);
}

function storiesRow() {
  const seen = seenStories();
  const groups = storyGroups();
  const ring = (id, r, label, icon, cls = '') => `<button class="story-btn ${cls}" data-story="${id}"><span class="story-ring ${seen[id] === today() ? 'seen' : ''}">${r ? imgBox(r, 'story-img') : `<span class="story-img">${icon}</span>`}<span class="story-ic">${icon}</span></span><span class="story-l">${esc(label)}</span></button>`;
  const deck = L.swipeDeck(L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', recent: recentIds() }).filter((x) => !(S.avoid || []).includes(x.recipe.id)), S.swipes || [], 1);
  // Jede Rubrik mit eigenem Titelbild, damit die Kreise nicht gleich aussehen
  const used = new Set([deck[0]?.recipe.id]);
  const cover = (g) => { const it = g.items.find((x) => !used.has(x.x.recipe.id)) || g.items[0]; used.add(it.x.recipe.id); return it.x.recipe; };
  return `<div class="stories" role="list">${ring('wischen', deck[0]?.recipe, 'Für dich', '✨', 'foryou')}${groups.map((g) => ring(g.id, cover(g), g.label, g.icon)).join('')}</div>`;
}

/** Nächster freier Platz im Plan (abends bevorzugt), ab heute. */
function freeSlot() {
  const h = new Date().getHours();
  for (let i = 0; i < 21; i++) {
    const d = L.isoDate(new Date(Date.now() + i * 864e5));
    for (const sl of ['Abend', 'Mittag']) {
      if (i === 0 && ((sl === 'Mittag' && h >= 13) || (sl === 'Abend' && h >= 19))) continue;
      if (L.isCheatDay(d, S.settings.cheatDay)) continue;
      if (!S.plan.some((e) => e.date === d && e.slot === sl)) return [d, sl];
    }
  }
  return [nextDay(today()), 'Abend'];
}
function quickPlan(recipeId, withUndo = false) {
  const [d, sl] = freeSlot();
  const id = L.uid();
  const fn = (s) => { s.plan.push({ id, date: d, slot: sl, recipeId, servings: S.family.servings, cooked: false, ...stamp() }); };
  if (withUndo) undoable(`Eingeplant: ${fmtSlot(d, sl)}`, fn); else commit(fn);
  return { when: fmtSlot(d, sl), entryId: id };
}

/** Stories wie bei Instagram: antippen = weiter, gedrückt halten = Pause, nach unten wischen = zu. */
function openStory(groupId, idx = 0) {
  if (groupId === 'wischen') return openSwipe();
  const groups = storyGroups();
  let gi = Math.max(0, groups.findIndex((g) => g.id === groupId));
  let i = idx, timer = null, t0 = 0, left = 6000;
  document.querySelector('.story')?.remove();
  const el = document.createElement('div'); el.className = 'story'; document.body.append(el);
  const close = () => { clearTimeout(timer); el.classList.add('out'); setTimeout(() => { el.remove(); render(); }, 240); };
  const markSeen = () => { const s = seenStories(); s[groups[gi].id] = today(); localStorage.setItem(STORY_SEEN, JSON.stringify(s)); };
  const go = (d) => {
    i += d;
    if (i >= groups[gi].items.length) { gi++; i = 0; if (gi >= groups.length) return close(); }
    if (i < 0) { if (gi > 0) { gi--; i = groups[gi].items.length - 1; } else i = 0; }
    draw();
  };
  const run = (ms) => { clearTimeout(timer); t0 = Date.now(); left = ms; timer = setTimeout(() => go(1), ms); };
  const draw = () => {
    markSeen();
    const g = groups[gi], it = g.items[i], r = it.x.recipe;
    el.innerHTML = `<div class="st-bars">${g.items.map((_, k) => `<span><i class="${k < i ? 'full' : k === i ? 'run' : ''}"></i></span>`).join('')}</div>
      <div class="st-head"><span class="st-g">${g.icon} ${esc(g.label)}</span><button class="st-x" data-x aria-label="Schließen">✕</button></div>
      ${imgBox(r, 'st-media')}
      <div class="st-tap l" data-prev></div><div class="st-tap r" data-next></div>
      <div class="st-info"><h2>${esc(r.name)}</h2><div class="st-meta">🔥 ${r.kcal} kcal · ⏱ ${r.time} Min${perPortion(r) ? ` · ≈ ${eur(perPortion(r))}` : ''}</div><p class="st-why">${esc(it.why)}</p>
        <div class="st-act"><button class="btn secondary" data-open>Rezept</button><button class="btn secondary" data-plan>📅 Einplanen</button><button class="btn" data-cook>▶ Kochen</button></div></div>`;
    hydrateImages(el);
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-prev]').onclick = () => go(-1);
    el.querySelector('[data-next]').onclick = () => go(1);
    el.querySelector('[data-open]').onclick = () => { clearTimeout(timer); el.remove(); push('rezept', r.id); };
    el.querySelector('[data-plan]').onclick = () => { clearTimeout(timer); el.remove(); planRecipeSheet(r.id); };
    el.querySelector('[data-cook]').onclick = () => { clearTimeout(timer); el.remove(); cookNow(r.id); };
    run(6000);
  };
  // Gedrückt halten = Pause, nach unten ziehen = schließen
  let y0 = null, held = false, ht = null;
  el.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; ht = setTimeout(() => { held = true; clearTimeout(timer); left -= Date.now() - t0; el.classList.add('paused'); }, 220); }, { passive: true });
  el.addEventListener('touchmove', (e) => { const d = e.touches[0].clientY - y0; if (d > 0) el.style.transform = `translateY(${d}px) scale(${1 - d / 2000})`; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    clearTimeout(ht);
    const d = e.changedTouches[0].clientY - (y0 ?? 0); y0 = null;
    if (d > 110) return close();
    el.style.transform = '';
    if (held) { held = false; el.classList.remove('paused'); run(Math.max(800, left)); e.preventDefault(); }
  });
  draw();
}

/** Wischen wie bei Tinder: rechts = einplanen, links = weg. Die App merkt sich beides und lernt. */
function openSwipe() {
  const ranked = L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', recent: recentIds() }).filter((x) => !(S.avoid || []).includes(x.recipe.id));
  const deck = L.swipeDeck(ranked, S.swipes || [], 12);
  const planned = [];
  let i = 0;
  document.querySelector('.tinder')?.remove();
  const el = document.createElement('div'); el.className = 'tinder'; document.body.append(el);
  const s = seenStories(); s.wischen = today(); localStorage.setItem(STORY_SEEN, JSON.stringify(s));
  const close = () => { el.classList.add('out'); setTimeout(() => { el.remove(); render(); }, 240); };
  const card = (x, k) => { const r = x.recipe; const t = L.recipeTags(r); const c = perPortion(r);
    return `<div class="sw-card" data-k="${k}">${imgBox(r, 'sw-img')}<span class="sw-stamp yes">EINPLANEN</span><span class="sw-stamp no">NÄCHSTES</span>
      <div class="sw-info"><h2>${esc(r.name)}</h2><div class="sw-meta">🔥 ${r.kcal} kcal · ⏱ ${r.time} Min${c ? ` · ≈ ${eur(c)}` : ''}</div>
      <div class="sw-chips">${[x.score >= 1 ? '✓ Alles da' : `${Math.round(x.score * 100)}% im Vorrat`, t.vegan ? '🌱 Vegan' : t.veggie ? '🥦 Vegetarisch' : '', t.highProtein ? '💪 Eiweiß' : '', r.kid ? '⭐ Kind isst mit' : '', x.season ? '🍂 Saison' : ''].filter(Boolean).map((z) => `<span>${z}</span>`).join('')}</div></div></div>`; };
  const decide = (yes) => {
    const x = deck[i]; if (!x) return;
    const top = el.querySelector('.sw-card.top');
    if (top) { top.style.transition = 'transform .32s ease-in, opacity .32s'; top.style.transform = `translateX(${yes ? 140 : -140}%) rotate(${yes ? 18 : -18}deg)`; top.style.opacity = 0; }
    commit((st) => { st.swipes = [...(st.swipes || []), { id: x.recipe.id, yes, at: Date.now() }].slice(-400); });
    if (yes) planned.push({ id: x.recipe.id, ...quickPlan(x.recipe.id), k: i });
    if (navigator.vibrate) navigator.vibrate(8);
    i++;
    setTimeout(draw, 260);
  };
  const draw = () => {
    if (i >= deck.length) {
      el.innerHTML = `<div class="sw-head"><span></span><b>Für dich</b><button class="st-x" data-x aria-label="Schließen">✕</button></div>
        <div class="sw-done"><div style="font-size:56px">${planned.length ? '🎉' : '👍'}</div><h2>${planned.length ? `${planned.length} ${planned.length === 1 ? 'Gericht' : 'Gerichte'} eingeplant` : 'Fertig für heute'}</h2>
        ${planned.length ? `<div class="sw-plist">${planned.map((p, n) => `<div class="sw-pl"><div><b>${esc(L.recipeById(p.id).name)}</b><small>${esc(p.when)}</small></div><button data-move="${n}">Tag ändern</button><button class="go" data-cooknow="${n}" aria-label="Jetzt kochen">▶</button></div>`).join('')}</div>` : '<p>Die App merkt sich, was ihr weggewischt habt, und schlägt öfter vor, was zu euch passt.</p>'}
        ${planned.length ? '<button class="btn" data-shop>🛒 Fehlendes auf die Einkaufsliste</button>' : ''}<button class="btn secondary" data-x2>Fertig</button></div>`;
      el.querySelector('[data-x]').onclick = close; el.querySelector('[data-x2]').onclick = close;
      el.querySelectorAll('[data-move]').forEach((b) => (b.onclick = () => { const p = planned[Number(b.dataset.move)]; commit((st) => { st.plan = st.plan.filter((e) => e.id !== p.entryId); }); el.remove(); planRecipeSheet(p.id); }));
      el.querySelectorAll('[data-cooknow]').forEach((b) => (b.onclick = () => { const p = planned[Number(b.dataset.cooknow)]; commit((st) => { const e = st.plan.find((x) => x.id === p.entryId); if (e) { const sl = new Date().getHours() < 15 ? 'Mittag' : 'Abend'; st.plan = st.plan.filter((x) => x.id === e.id || !(x.date === today() && x.slot === sl)); e.date = today(); e.slot = sl; } }); el.remove(); cookNow(p.id, { entryId: p.entryId }); }));
      const sb = el.querySelector('[data-shop]');
      if (sb) sb.onclick = () => { const names = [...new Set(planned.flatMap((p) => L.recipeById(p.id).ing.map(([n]) => n)))]; const delta = L.shoppingDelta(S.plan.filter((e) => e.date >= today()), S.pantry, S.shopping, names); commit((st) => { st.shopping = L.mergeShopping(st.shopping, delta.map((d) => ({ name: d.name, qty: d.qty }))); }); toast(delta.length ? `${delta.length} Artikel auf der Einkaufsliste` : 'Alles schon da ✓'); close(); };
      return;
    }
    el.innerHTML = `<div class="sw-head"><span class="sw-count">${i + 1} / ${deck.length}</span><b>Für dich</b><button class="st-x" data-x aria-label="Schließen">✕</button></div>
      <div class="sw-stack">${deck[i + 1] ? card(deck[i + 1], i + 1).replace('sw-card', 'sw-card next') : ''}${card(deck[i], i).replace('sw-card', 'sw-card top')}</div>
      <p class="sw-hint">Nach rechts: einplanen · nach links: nicht jetzt</p>
      <div class="sw-btns"><button class="sw-b back" data-back1 aria-label="Letzte Karte zurück" ${i ? '' : 'disabled'}>↶</button><button class="sw-b no" data-no aria-label="Nicht jetzt">✕</button><button class="sw-b info" data-info aria-label="Rezept ansehen">i</button><button class="sw-b yes" data-yes aria-label="Einplanen">♥</button></div>`;
    hydrateImages(el);
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-no]').onclick = () => decide(false);
    // Versehentlich gewischt? Letzte Karte zurückholen, Einplanung und Wisch-Eintrag werden zurückgenommen
    el.querySelector('[data-back1]').onclick = () => {
      if (!i) return;
      i--;
      const p = planned.findIndex((x) => x.k === i);
      const id = deck[i].recipe.id, entryId = p >= 0 ? planned[p].entryId : null;
      if (p >= 0) planned.splice(p, 1);
      commit((st) => { const j = (st.swipes || []).map((x) => x.id).lastIndexOf(id); if (j >= 0) st.swipes.splice(j, 1); if (entryId) st.plan = st.plan.filter((e) => e.id !== entryId); });
      draw();
    };
    el.querySelector('[data-yes]').onclick = () => decide(true);
    el.querySelector('[data-info]').onclick = () => { el.remove(); push('rezept', deck[i].recipe.id); };
    const top = el.querySelector('.sw-card.top');
    let x0 = null, y0 = null, dx = 0;
    top.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; dx = 0; top.setPointerCapture(e.pointerId); top.style.transition = 'none'; });
    top.addEventListener('pointermove', (e) => {
      if (x0 == null) return;
      dx = e.clientX - x0; const dy = e.clientY - y0;
      top.style.transform = `translate(${dx}px, ${dy * 0.2}px) rotate(${dx / 18}deg)`;
      top.style.setProperty('--yes', Math.max(0, Math.min(1, dx / 100)));
      top.style.setProperty('--no', Math.max(0, Math.min(1, -dx / 100)));
    });
    const end = () => {
      if (x0 == null) return; x0 = null;
      if (Math.abs(dx) > 100) return decide(dx > 0);
      top.style.transition = 'transform .3s cubic-bezier(.2,.9,.3,1.2)'; top.style.transform = ''; top.style.setProperty('--yes', 0); top.style.setProperty('--no', 0);
    };
    top.addEventListener('pointerup', end); top.addEventListener('pointercancel', end);
  };
  draw();
}

function planRecipeSheet(recipeId) {
  const days = planDays(0).concat(planDays(1));
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Wann?</h3><span style="width:70px"></span></div>
    <div class="group">${days.map((d) => `<div class="row"><div class="main">${d === today() ? '<b>Heute</b>' : dayName(d, true)}</div>${['Mittag', 'Abend'].map((sl) => { const taken = S.plan.find((e) => e.date === d && e.slot === sl); return `<button class="chip ${taken ? '' : ''}" data-when="${d}|${sl}" style="${taken ? 'opacity:.5' : ''}">${sl}</button>`; }).join('')}</div>`).join('')}</div>
    <div class="caption">Später?</div>
    <div class="group"><div class="row"><input type="date" data-far min="${today()}" style="text-align:left;flex:1">${['Mittag', 'Abend'].map((sl) => `<button class="chip" data-far-slot="${sl}">${sl}</button>`).join('')}</div></div>
    <p class="footnote">Ausgegraut = schon belegt (wird ersetzt). Unter „Später?“ geht jedes Datum.</p>`, (sh) => {
    const book = (date, slot) => {
      ui.weekOffset = Math.max(0, offsetOf(date)); // Wochenplan springt zu dem Datum, damit man es gleich sieht
      const sv = ui.servings?.[recipeId] ?? S.family.servings;
      const swap = S.recipeSwap?.[recipeId];
      closeSheet(true);
      const old = S.plan.find((e) => e.date === date && e.slot === slot);
      const fn = (s) => {
        dropSlot(s, date, slot);
        s.plan.push({ id: L.uid(), date, slot, recipeId, servings: sv, cooked: false, ...(swap ? { swap: { ...swap } } : {}), ...stamp() });
      };
      // Belegten Platz ersetzt? Dann mit „Rückgängig“, damit nichts aus Versehen verloren geht
      if (old) undoable(`${L.recipeById(old.recipeId)?.name || 'Gericht'} ersetzt`, fn); else commit(fn);
      afterPlanned(recipeId, sv, swap, !!old);
    };
    sh.querySelectorAll('[data-when]').forEach((b) => (b.onclick = () => book(...b.dataset.when.split('|'))));
    sh.querySelectorAll('[data-far-slot]').forEach((b) => (b.onclick = () => {
      const d = sh.querySelector('[data-far]').value;
      if (!d) return toast('Bitte erst ein Datum wählen');
      book(d, b.dataset.farSlot);
    }));
  });
}

/** Nach dem Einplanen: Vorrat prüfen und Einkaufsvorschlag zeigen. */
function afterPlanned(recipeId, servings, swap = null, quiet = false) {
  const r = L.withSwap(L.recipeById(recipeId), swap);
  const m = L.recipeMatch(r, S.pantry, servings);
  if (quiet && !m.missing.length) return;
  // Nur dieses Gericht: fragt „Vorrat abziehen oder alles kaufen?“ (der Vorrat stimmt nicht immer)
  const entry = S.plan.filter((e) => e.recipeId === recipeId && e.date >= today() && !e.cooked).slice(-1);
  const entries = entry.length ? entry : [{ recipeId, servings, swap, date: today() }];
  const tips = Object.fromEntries(L.improvise(r, S.pantry, servings).map((x) => [x.name, x]));
  setTimeout(() => shopSuggestSheet(null, r.name, 1, m.items.filter((x) => x.ok).length, tips, entries), 320);
}

/** Einkaufsvorschlag: fehlende Zutaten mit dem günstigsten Laden, wichtigster Laden zuerst. */
/** Wie verlässlich ist der Vorrat? Tage seit der letzten Prüfung (oder seit der letzten Buchung). */
const stockAge = () => Math.floor((Date.now() - (S.pantryChecked || 0)) / 864e5);
/** Einkaufsvorschlag. entries = geplante Gerichte: dann fragt der Vorschlag „Vorrat abziehen oder alles kaufen?“. */
function shopSuggestSheet(items, title, dishes = 0, haveCount = 0, tips = {}, entries = null, mode = null) {
  if (entries) {
    mode ||= stockAge() > 14 ? 'all' : 'stock';
    const reopen = (m) => { closeSheet(true); setTimeout(() => shopSuggestSheet(null, title, dishes, haveCount, tips, entries, m), 300); };
    items = mode === 'all' ? L.shoppingDelta(entries, [], S.shopping) : L.shoppingDelta(entries, S.pantry, S.shopping);
    if (!items.length && mode === 'stock' && entries.length > 1) return stockAskSheet(title, () => reopen('all'));
    // Portionen vorher einstellen (ein Gericht): ändert auch die Portionen im Wochenplan
    const servingsTo = entries.length === 1 ? (sv) => {
      const e = entries[0];
      if (e.id && S.plan.some((x) => x.id === e.id)) commit((st) => { st.plan = st.plan.map((x) => (x.id === e.id ? { ...x, servings: sv } : x)); });
      closeSheet(true); setTimeout(() => shopSuggestSheet(null, title, dishes, haveCount, tips, [{ ...e, servings: sv }], mode), 300);
    } : null;
    ui.shopModeBar = { mode, reopen, servingsTo, servings: entries.length === 1 ? (entries[0].servings || S.family.servings) : null };
  } else ui.shopModeBar = null;
  if (!items.length && !ui.shopModeBar?.servingsTo) return toast(dishes ? 'Alles im Vorrat ✓' : 'Nichts geplant');
  const list = items.map((x) => ({ ...x, id: L.uid(), unit: L.unitOf(x.name), checked: false }));
  // Improvisieren: Was es als Ersatz im Vorrat gibt, wird erst mal nicht gekauft
  const skip = new Set(list.filter((x) => tips[x.name]?.alt).map((x) => x.name));
  const tipLine = (t, it) => (!t ? (Object.keys(tips).length ? '<div class="s">für eure anderen geplanten Gerichte</div>' : '') : (it.qty > t.qty + 1e-6 ? '<div class="s">inkl. Menge für eure anderen geplanten Gerichte</div>' : '')
    + (t.alt ? `<div class="tip">💡 Stattdessen ${esc(t.alt)} aus dem Vorrat nehmen</div>` : t.optional ? '<div class="tip">💡 Geht auch ohne, kann weg</div>' : ''));
  const plan = shopPlan(list);
  const first = plan.order[0];
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Später</button><h3>Einkaufsvorschlag</h3><span style="width:60px"></span></div>
    ${ui.shopModeBar?.servingsTo ? `<div class="group" style="margin-bottom:10px"><div class="row"><div class="main"><b>Portionen</b><div class="s">Mengen werden danach umgerechnet</div></div><div class="stepper"><button data-sv="-1" aria-label="weniger">−</button><span>${String(ui.shopModeBar.servings).replace('.', ',')}</span><button data-sv="1" aria-label="mehr">＋</button></div></div></div>` : ''}
    ${ui.shopModeBar ? `<div class="caption" style="margin-top:0">Auf den Vorrat verlassen?</div><div class="seg2"><button data-smode="stock" class="${ui.shopModeBar.mode === 'stock' ? 'on' : ''}">Vorrat abziehen</button><button data-smode="all" class="${ui.shopModeBar.mode === 'all' ? 'on' : ''}">Alles kaufen</button></div>
    <p class="footnote" style="margin:4px 0 8px">${S.pantryChecked ? `Vorrat zuletzt geprüft vor ${stockAge() === 0 ? 'weniger als einem Tag' : stockAge() === 1 ? '1 Tag' : `${stockAge()} Tagen`}.` : 'Der Vorrat wurde noch nie geprüft.'} ${ui.shopModeBar.mode === 'all' ? 'Alle Zutaten kommen auf die Liste.' : 'Nur was im Vorrat fehlt, kommt auf die Liste.'}</p>` : ''}
    <p class="footnote" style="margin:0 0 6px">${esc(title)}: ${haveCount && ui.shopModeBar?.mode !== 'all' ? `${haveCount} Zutaten habt ihr schon, ` : ''}${list.length} ${ui.shopModeBar?.mode === 'all' ? 'einkaufen' : 'fehlen'}.${first ? ` Am günstigsten zuerst zu <b>${STORES[first].name}</b>.` : ''}</p>
    ${plan.order.map((s, i) => `<div class="store-h"><span class="store-logo" style="background:${STORES[s].color};color:${STORES[s].text}">${STORES[s].name.toUpperCase()}</span><span class="footnote" style="margin:0">${i + 1}. Stopp${plan.byStore[s].offers ? ` · ${plan.byStore[s].offers} im Angebot` : ''}</span><span class="sum">${eur(plan.byStore[s].total)}</span></div>
      <div class="group">${plan.byStore[s].items.map((it) => `<button class="row sug ${skip.has(it.name) ? 'off' : ''}" data-sug="${esc(it.name)}" style="width:100%;text-align:left"><span class="check ${skip.has(it.name) ? '' : 'on'}"></span><div class="ic">${prodIcon(it.name, true)}</div><div class="main"><div class="t">${esc(it.name)}</div><div class="s">${L.productOf(it.name) ? `${it.packs}× ${L.fmtQty(L.productOf(it.name).pack, L.productOf(it.name).unit)}` : L.fmtQty(it.qty, it.unit)}${it.offer ? ` · 🏷️ ${offerWhen(it.offer)}` : ''}</div>${tipLine(tips[it.name], it)}</div><span class="val">${eur(it.price)}</span></button>`).join('')}</div>`).join('')}
    ${plan.unknown.length ? `<div class="caption">Ohne Preis</div><div class="group">${plan.unknown.map((it) => `<div class="row"><div class="main">${esc(it.name)}</div><span class="val">${L.fmtQty(it.qty, it.unit)}</span></div>`).join('')}</div>` : ''}
    ${plan.order.length > 1 ? `<p class="footnote">Alles in einem Laden: ${Object.entries(plan.single).sort((a, b) => a[1] - b[1]).map(([s, v]) => `${STORES[s].name} ${eur(v)}`).join(' · ')}</p>` : ''}
    ${Object.keys(tips).length ? '<p class="footnote">Tippe auf eine Zutat, um sie wegzulassen oder doch zu kaufen.</p>' : ''}
    ${!list.length ? `<div class="empty-state" style="padding:14px 0"><div class="e">✅</div>Laut Vorrat ist für ${esc(title)} alles da.<br>Stimmt das nicht, tippe oben auf „Alles kaufen“.</div>` : ''}
    <div class="btns"><button class="btn" data-add>${list.length ? `🛒 ${list.length - skip.size} auf die Einkaufsliste` : 'Passt, alles da'}</button></div>
    <p class="footnote">${plan.offerCount ? '🏷️ = gefundenes Angebot. ' : ''}Sonst Schätzpreise.${searchReady() ? ' Aktuelle Angebote prüfst du in der Einkaufsliste.' : ''}</p>`, (sh) => {
    const addBtn = sh.querySelector('[data-add]');
    sh.querySelectorAll('[data-sv]').forEach((b) => (b.onclick = () => { const v = Math.max(0.5, Math.min(20, ui.shopModeBar.servings + 0.5 * Number(b.dataset.sv))); ui.shopModeBar.servingsTo(v); }));
    sh.querySelectorAll('[data-smode]').forEach((b) => (b.onclick = () => { if (b.dataset.smode !== ui.shopModeBar.mode) ui.shopModeBar.reopen(b.dataset.smode); }));
    sh.querySelectorAll('[data-sug]').forEach((row) => (row.onclick = () => {
      const n = row.dataset.sug;
      if (skip.has(n)) skip.delete(n); else skip.add(n);
      row.classList.toggle('off', skip.has(n)); row.querySelector('.check').classList.toggle('on', !skip.has(n));
      addBtn.textContent = list.length - skip.size ? `🛒 ${list.length - skip.size} auf die Einkaufsliste` : 'Nichts kaufen, wir improvisieren';
    }));
    addBtn.onclick = () => {
      closeSheet();
      const buy = list.filter((x) => !skip.has(x.name));
      if (!buy.length) return toast(list.length ? 'Alles klar, ohne Einkauf' : 'Eingeplant · alles im Vorrat ✓');
      // Nur die Differenz kommt dazu; steht etwas schon auf der Liste, wird die Menge erhöht
      commit((st) => { st.shopping = L.mergeShopping(st.shopping, buy.map(({ name, qty, unit, for: f }) => ({ name, qty, unit, for: f })), 'sum'); });
      toast(`${buy.length} Zutaten auf der Einkaufsliste`);
    };
  });
}

function planEntrySheet(entryId) {
  const e = S.plan.find((x) => x.id === entryId);
  const r = L.recipeById(e.recipeId);
  sheet(`<h3>${esc(r.name)}</h3>
    <div class="btns">
      ${e.by || e.at ? `<p class="footnote" style="text-align:center;margin-top:-6px">Eingetragen${e.by ? ` von ${esc(e.by)}` : ''}${e.at ? `, ${whenText(e.at)}` : ''}${e.auto ? ' (automatisch geplant)' : ''}</p>` : ''}
      ${e.leftover ? '<p class="footnote">Reste vom Vorabend: Die Zutaten wurden schon beim Kochen abgezogen.</p>' : ''}
      ${e.double ? '<p class="footnote">Doppelte Menge kochen: Die Hälfte gibt es morgen Mittag aufgewärmt.</p>' : ''}
      ${e.wish?.status === 'pending' ? `<div class="wish-box"><b>⭐ ${esc(kidName(e.wish.kid))} wünscht sich das</b><span>Bestätigen setzt fehlende Zutaten auf die Einkaufsliste.</span><div class="btns two" style="margin-top:8px"><button class="btn secondary" data-a="wishno">Ablehnen</button><button class="btn" data-a="wishok">Bestätigen</button></div></div>` : ''}
      ${e.cooked || e.leftover ? '' : '<button class="btn ck-start" data-a="cookmode"><span>▶</span> Kochmodus starten</button>'}
      ${e.cooked ? '' : e.leftover ? '<button class="btn blue" data-a="eaten">✓ Gegessen</button>' : '<button class="btn secondary" data-a="cook">🍳 Gekocht – Vorrat abziehen</button>'}
      <button class="btn secondary" data-a="open">Rezept ansehen</button>
      ${cloudEnabled && cloud.user && !e.leftover ? '<button class="btn secondary" data-a="post">🍲 Bei „Wir“ posten</button>' : ''}
      ${e.cal ? `<p class="footnote" style="text-align:center">📆 Im Kalender seit ${whenText(e.cal)}</p><button class="btn secondary" data-a="uncal">Kalender-Markierung zurücksetzen</button>` : ''}
      <button class="btn secondary" data-a="swap">Anderes Gericht</button>
      <button class="btn danger" data-a="del">Aus Plan entfernen</button>
    </div>`, (sh) => {
    sh.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
      closeSheet();
      const a = b.dataset.a;
      if (a === 'cook') setTimeout(() => cookSheet(r.id, e.servings, entryId), 300);
      if (a === 'cookmode') setTimeout(() => cookNow(r.id, { entryId }), 300);
      if (a === 'wishok') confirmWish(entryId, true);
      if (a === 'wishno') confirmWish(entryId, false);
      if (a === 'eaten') commit((s) => { s.plan.find((x) => x.id === entryId).cooked = true; });
      if (a === 'open') push('rezept', r.id);
      if (a === 'post') setTimeout(() => composer({ recipe: recipeSnap(r, e.swap), kind: 'plan', text: `${e.date === today() ? 'Heute' : dayName(e.date)} gibt es bei uns ${L.withSwap(r, e.swap).name} 😋` }), 300);
      if (a === 'uncal') { commit((s) => { delete s.plan.find((x) => x.id === entryId).cal; }); toast('Wird beim nächsten Mal wieder übertragen'); }
      if (a === 'swap') setTimeout(() => pickRecipe(e.date, e.slot), 300);
      if (a === 'del') undoable(`${r.name} aus dem Plan genommen`, (s) => { s.plan = s.plan.filter((x) => x.id !== entryId && !(e.double && x.leftover && x.recipeId === e.recipeId && x.date === nextDay(e.date))); });
    }));
  });
}

/** Startseite: die nächsten 7 Tage auf einen Blick (Mittag/Abend mit Foto). */
/** Was als Nächstes gegessen wird: heute Mittag/Abend oder der nächste Eintrag im Plan. */
function nextMealEntry() {
  const h = new Date().getHours(), d = today();
  return S.plan.filter((e) => !e.cooked && (e.date > d || (e.date === d && (e.slot === 'Abend' ? h < 21 : e.slot === 'Mittag' ? h < 15 : h < 11))))
    .sort((a, b) => (a.date + ({ Frühstück: 0, Mittag: 1, Abend: 2 }[a.slot] ?? 3)).localeCompare(b.date + ({ Frühstück: 0, Mittag: 1, Abend: 2 }[b.slot] ?? 3)))[0] || null;
}
const whenLabel = (e) => `${e.date === today() ? 'Heute' : e.date === nextDay(today()) ? 'Morgen' : dayName(e.date)} ${e.slot === 'Mittag' ? 'Mittag' : e.slot === 'Abend' ? 'Abend' : e.slot}`;
const perPortion = (r, sv = S.family.servings, e = null) => pricesOff() ? 0 : L.recipeCost(r, sv, { overrides: S.settings.priceOverrides, enabled: S.settings.stores, ing: e ? L.ingOf(r, e) : null }).perPortion;
/** Ein Satz unter dem Gruß, der sagt, was heute ansteht. */
function helloLine() {
  if (L.isCheatDay(today(), S.settings.cheatDay)) return 'Heute ist <b>Cheat Day</b>. Genießt es, der Coach zählt heute nicht.';
  const e = nextMealEntry();
  if (e && e.date === today()) { const r = L.recipeById(e.recipeId); return `${e.slot === 'Mittag' ? 'Heute Mittag' : 'Heute Abend'} gibt es <b>${esc(r.name.replace(/\s*\(.*\)$/, ''))}</b>.`; }
  if (e) return `Heute ist noch nichts geplant. Als Nächstes: <b>${esc(L.recipeById(e.recipeId).name.replace(/\s*\(.*\)$/, ''))}</b>.`;
  return S.pantry.length ? 'Noch nichts geplant. Hier ist ein Vorschlag aus eurem Vorrat.' : 'Fotografiert euren Kühlschrank, dann schlage ich passende Gerichte vor.';
}
/** Große Karte: nächstes Essen mit Zustand (alles da / was fehlt) und den zwei wichtigsten Knöpfen. */
// ---------------- Einführung (mit Stimme) und „Was ist neu“ ----------------
// Neue Funktionen: einfach einen Schritt mit v: <Versionsnummer> anhängen. Wer die Einführung schon kennt,
// bekommt beim nächsten Öffnen nur die Schritte angeboten, die neuer sind als das, was er gesehen hat.
const TOUR_KEY = 'essen-tour';
const TOUR = [
  { v: 0, tab: 'start', t: 'Willkommen im Essensplaner 👋', s: 'Ich zeige dir in zwei Minuten, wie alles funktioniert. Ich lese dir alles vor. Oben rechts kannst du mich stumm schalten, und mit Weiter geht es zum nächsten Schritt.' },
  { v: 0, tab: 'start', sel: '.nextmeal', t: 'Euer nächstes Essen', s: 'Hier steht immer, was als Nächstes auf dem Tisch kommt, mit Preis pro Portion und was im Vorrat schon da ist. Ein Tipp, und du kannst kochen oder tauschen.' },
  { v: 0, tab: 'start', sel: '.quick', t: 'Schnell erledigt', s: 'Mach ein Foto vom Kühlschrank, sag einfach an, was du gekauft hast, lass die Woche automatisch füllen, oder frag Tomou etwas zum Essen.' },
  { v: 45, tab: 'start', sel: '.wstrip', t: 'Gerichte verschieben', s: 'Halte ein Gericht kurz gedrückt und zieh es auf einen anderen Tag. Liegt dort schon etwas, werden die beiden getauscht. Das geht auch im Wochenplan.' },
  { v: 0, tab: 'plan', sel: '.tabbar [data-tab="plan"]', t: 'Der Wochenplan', s: 'Hier siehst du die ganze Woche, Mittag und Abend. Tippe auf ein leeres Feld, um etwas einzuplanen. Was fehlt, kommt auf die Einkaufsliste.' },
  { v: 0, tab: 'vorrat', sel: '.tabbar [data-tab="vorrat"]', t: 'Euer Vorrat', s: 'Alles, was zu Hause ist, mit Menge und Preis. Nach links wischen löscht einen Eintrag. Tippe auf einen Eintrag, um zu buchen, was damit passiert ist.' },
  { v: 45, tab: 'vorrat', sel: '.swipe-rot', alt: '.tabbar [data-tab="vorrat"]', t: 'Verdorben? Nach rechts wischen', s: 'Ist etwas schlecht geworden, wisch es nach rechts. Es verschwindet aus dem Vorrat und wird im Sparbericht als weggeworfen notiert. So seht ihr, wo ihr besser werden könnt.' },
  { v: 45, tab: 'vorrat', sel: '.pantry-worth', alt: '.tabbar [data-tab="vorrat"]', t: 'Preise im Vorrat', s: 'Jeder Artikel zeigt seinen Wert. Zuerst zählen eure Preise vom Kassenzettel, sonst ein bekannter Referenzpreis. Wie die Preise kommen, stellt ihr unter Einstellungen, Preise ein.' },
  { v: 0, tab: 'einkauf', sel: '.tabbar [data-tab="einkauf"]', t: 'Einkaufen', s: 'Die Liste sortiert nach Laden und Regal. Abhaken heißt: liegt im Wagen. Erst mit Einkauf abschließen oder einem Foto vom Kassenzettel kommt alles in den Vorrat.' },
  { v: 0, tab: 'topf', sel: '.tabbar [data-tab="topf"]', t: 'Wir', s: 'Hier zeigen Familien, was sie gekocht haben. Du kannst liken, kommentieren und jedes Gericht direkt bei euch einplanen.' },
  { v: 45, tab: 'start', sel: '.fav-nav', t: 'Deine Favoriten', s: 'Jeder hat jetzt seine eigene Favoriten-Seite. Im Rezept auf Mein Favorit tippen, und es taucht hier auf und kommt in Vorschlägen öfter dran.' },
  { v: 45, kid: true, tab: 'start', sel: '.kids-pill', alt: '.navbar [data-push="settings"]', t: 'Kinder-Modus', s: 'Unter Einstellungen, Kinder legt ihr eure Kinder an. Dann dürfen sie sich ein Essen wünschen. Der Wunsch erscheint gelb im Plan, und erst wenn ein Erwachsener ja sagt, kommt er auf die Einkaufsliste.' },
  { v: 45, tab: 'start', sel: '.fruit-card', t: 'Obst und Gemüse zwischendurch', s: 'Ab und zu erinnere ich euch an frisches Obst und Gemüse aus dem Vorrat, mit einer Idee, wie man es roh snacken kann. Erledigt bucht es als gegessen, Später fragt in ein paar Stunden nochmal.' },
  { v: 46, kid: true, tab: 'start', sel: '.kids-pill', alt: '.navbar [data-push="settings"]', t: 'Kinder-Modus in ihrer Farbe', s: 'Jedes Kind bekommt jetzt seine eigene Farbe, zum Beispiel hellblau oder rosa. Oben gibt es die Reiter Für mich mit ihren Lieblingen und Ideen mit neuen Gerichten.' },
  { v: 46, tab: 'start', sel: '.navbar [data-push="settings"]', t: 'Viel mehr Küchen', s: 'Unter Einstellungen, Küchen-Vorlieben gibt es jetzt 36 Küchen, von Griechisch und Mexikanisch über Thai und Japanisch bis Kroatisch. Dazu kommen neue Rezepte, und Tomou schlägt passende Gerichte vor.' },
  { v: 46, tab: 'vorrat', sel: '.toast', alt: '.tabbar [data-tab="vorrat"]', t: 'Rückgängig unten', s: 'Hinweise und Rückgängig erscheinen jetzt unten über der Leiste, damit du sie gut mit dem Daumen erreichst.' },
  { v: 48, tab: 'vorrat', sel: '.tabbar [data-tab="vorrat"]', t: 'Tipps beim Benutzen', s: 'Wenn du eine Seite zum ersten Mal öffnest, zeige ich dir unten einen kurzen Tipp, zum Beispiel wie Wischen zum Löschen oder für Verdorbenes geht. Mit Verstanden ist er weg.' },
  { v: 48, tab: 'topf', sel: '.navbar', alt: '.tabbar [data-tab="topf"]', t: 'Dein Spitzname im Wir', s: 'Im Wir sehen alle Familien deinen Spitznamen. Wähle einen freundlichen Namen. Beleidigende oder anstößige Namen lässt die App nicht zu.' },
  { v: 49, tab: 'topf', sel: '.tabbar [data-tab="topf"]', t: 'Wir ist anonym', s: 'Im Wir gibt es nur noch einen Namen, deinen Spitznamen. Niemand sieht, zu welcher Familie du gehörst. Bitte keinen echten Namen verwenden.' },
  { v: 49, tab: 'start', sel: '.tabbar', t: 'Tipps zu allen Funktionen', s: 'Beim Benutzen zeige ich dir nach und nach kurze Tipps zu allen Funktionen, immer einen. Mit Keine Tipps mehr schaltest du sie ab.' },
  { v: 50, tab: 'start', sel: '[data-act="chat"]', t: 'Das ist Tomou', s: 'Euer Küchen-Assistent hat jetzt einen Namen: Tomou. Er beantwortet Fragen, schreibt Rezepte, liest Kassenzettel und sucht Angebote.' },
  { v: 51, tab: 'start', t: 'Einfacher Start', s: 'Die App zeigt am Anfang nur das Wichtigste: heutiges Essen, was ihr kochen könnt, und die Einkaufsliste. Vorrat und Wir kommen nach ein paar Tagen dazu. Unter Einstellungen, Profi-Modus, schaltest du sofort alles frei.' },
  { v: 52, tab: 'start', sel: '.discover, .merk-card', t: 'Mehr entdecken', s: 'Auf der Startseite schaltest du Vorrat, Wir oder gleich alles mit einem Tipp ein. Neu ist auch die Merkliste: Tomou sucht jede Woche den besten Preis für eure Lieblingsprodukte.' },
  { v: 62, tab: 'plan', sel: '.weekov', alt: '.tabbar [data-tab="plan"]', t: 'Wochenübersicht', s: 'Im Wochenplan siehst du oben, was die Woche kostet und wie viele Kalorien und wie viel Eiweiß pro Tag zusammenkommen. Antippen zeigt jeden Tag einzeln.' },
  { v: 62, tab: 'einkauf', sel: '[data-act="aisle-edit"]', alt: '.tabbar [data-tab="einkauf"]', t: 'Laufweg im Laden', s: 'Die Einkaufsliste ist nach Bereichen im Laden sortiert. Unter „Laufweg im Laden“ stellst du für jeden Markt ein, in welcher Reihenfolge du durchgehst.' },
  { v: 61, tab: 'plan', sel: '.tabbar [data-tab="plan"]', t: 'Erst Portionen, dann Einkauf', s: 'Nach dem Einplanen stellst du im Einkaufsvorschlag oben die Portionen ein. Die Mengen rechnen sich sofort um, und der Wochenplan übernimmt die Portionen.' },
  { v: 60, tab: 'einkauf', sel: '.tabbar [data-tab="einkauf"]', t: 'Wo einkaufen? Ein Laden reicht', s: 'Oben in der Einkaufsliste siehst du, wo alles am günstigsten ist, jetzt auch mit Aldi Süd. Zwei Läden schlage ich nur vor, wenn das mehr als 20 % spart. Mit 🔄 hole ich die aktuellen Angebote. Neu ist auch der Reiter Getränke für Finkbeiner.' },
  { v: 59, tab: 'einkauf', sel: '.tabbar [data-tab="einkauf"]', t: 'Vorrat abziehen oder alles kaufen', s: 'Beim Einkaufsvorschlag entscheidest du, ob der Vorrat abgezogen wird oder alles auf die Liste kommt. Jede Woche frage ich, ob der Vorrat noch stimmt. Die Liste kannst du unten ganz leeren.' },
  { v: 58, tab: 'start', sel: '.tabbar [data-tab="start"]', t: 'Rezepte aus Links', s: 'Schick Tomou im Chat einen Link von TikTok, YouTube oder einer Rezeptseite. Ich lese ihn aus und mache daraus ein eigenes Rezept mit Bild, das ihr speichern und einplanen könnt.' },
  { v: 57, tab: 'vorrat', sel: '.tabbar [data-tab="vorrat"]', t: 'Fehlt was für den Plan?', s: 'Löschst du etwas aus dem Vorrat, das für ein geplantes Gericht gebraucht wird, frage ich, ob es auf die Einkaufsliste soll.' },
  { v: 56, tab: 'start', sel: '.tabbar [data-tab="start"]', t: 'Im Chat ersetzen', s: 'Schlägt Tomou im Chat ein Gericht vor, tippe auf Einplanen und wähle den Tag. Steht dort schon etwas, siehst du es und ersetzt es mit einem Tipp.' },
  { v: 53, tab: 'start', sel: '.tabbar [data-tab="start"]', t: 'Vorrat gleich am Anfang', s: 'Neue Familien können ihren Vorrat direkt beim Start per Foto, Sprache oder von Hand erfassen. So passen die Rezepte von Anfang an. Beim Start lassen sich jetzt auch mehrere Kinder eintragen.' },
  { v: 52, tab: 'topf', sel: '.tabbar [data-tab="topf"]', t: 'Andere erwähnen', s: 'Schreib bei Wir ein @ und den Anfang eines Spitznamens. Ich schlage passende Namen vor, und der Erwähnte bekommt eine Mitteilung.' },
  { v: 0, tab: 'start', t: 'Fertig! 🎉', s: 'Das war es. Die Einführung findest du jederzeit unter Einstellungen. Wenn es Neues gibt, zeige ich es dir beim nächsten Öffnen. Guten Appetit!' },
];
const TOUR_V = Math.max(...TOUR.map((x) => x.v));
const tourFor = (arr) => arr.filter((x) => (!x.kid || hasKids()) && (!x.tab || tabOn(x.tab)) && (!x.pro || isPro()));
const tourState = () => { try { return JSON.parse(localStorage.getItem(TOUR_KEY)) || {}; } catch { return {}; } };
const saveTour = (p) => localStorage.setItem(TOUR_KEY, JSON.stringify({ ...tourState(), ...p }));
function maybeOfferTour() {
  const t = tourState();
  if (t.off || document.querySelector('.sheet:not(.out), .tour, .kids, .ck')) return;
  const news = t.seen != null ? tourFor(TOUR).filter((x) => x.v > t.seen) : [];
  if (t.seen != null && !news.length) return;
  if (t.snooze && Date.now() < t.snooze) return;
  const isNew = t.seen != null;
  sheet(`<div class="tour-offer"><div class="to-e">${isNew ? '✨' : '🎓'}</div>
    <h2>${isNew ? `Neu in Version ${TOUR_V}` : 'Kurze Einführung?'}</h2>
    <p>${isNew ? `${news.length} neue ${news.length === 1 ? 'Sache' : 'Sachen'}, in einer Minute erklärt. Ich lese es dir auch vor.` : 'Ich zeige dir in zwei Minuten alles Wichtige und erkläre es dir mit Stimme. Perfekt für den Anfang.'}</p>
    ${isNew ? `<ul class="to-list">${news.map((x) => `<li>${esc(x.t)}</li>`).join('')}</ul>` : ''}
    <div class="btns"><button class="btn" data-go>${isNew ? 'Zeig es mir' : 'Los geht’s'}</button><button class="btn secondary" data-later>Später</button><button class="link" data-never style="margin-top:6px">Nicht mehr anbieten</button></div></div>`, (sh) => {
    sh.querySelector('[data-go]').onclick = () => { closeSheet(); setTimeout(() => startTour(isNew ? news : TOUR), 320); };
    sh.querySelector('[data-later]').onclick = () => { saveTour({ snooze: Date.now() + 864e5 }); closeSheet(); };
    sh.querySelector('[data-never]').onclick = () => { saveTour({ off: true }); closeSheet(); toast('Okay. Die Einführung findest du unter Einstellungen.'); };
  });
}
function startTour(steps) {
  steps = tourFor(steps);
  document.querySelector('.tour')?.remove();
  let i = 0, mute = !!tourState().mute;
  const el = document.createElement('div'); el.className = 'tour'; document.body.appendChild(el);
  const say = (txt) => { if (mute || !('speechSynthesis' in window)) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'de-DE'; u.rate = 1.02; const v = speechSynthesis.getVoices().find((x) => x.lang?.startsWith('de')); if (v) u.voice = v; speechSynthesis.speak(u); } catch { /* ohne Stimme */ } };
  const end = () => { try { speechSynthesis.cancel(); } catch { /* */ } saveTour({ seen: TOUR_V, snooze: 0 }); el.classList.add('out'); setTimeout(() => el.remove(), 260); if (ui.tab !== 'start') go('start'); };
  const show = () => {
    const st = steps[i];
    if (st.tab && (ui.tab !== st.tab || ui.stack.length)) { ui.stack = []; ui.tab = st.tab; render(); }
    setTimeout(() => {
      const target = [st.sel, st.alt].filter(Boolean).map((q) => document.querySelector(q)).find((x) => x && x.getBoundingClientRect().height > 0);
      if (target && !target.closest('.tabbar, .navbar')) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setTimeout(() => {
        const r = target?.getBoundingClientRect();
        const pad = 8; const hole = r ? `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px` : 'left:50%;top:40%;width:0;height:0';
        const below = r ? r.top + r.height / 2 < innerHeight / 2 : false;
        el.innerHTML = `<div class="tour-hole ${r ? '' : 'none'}" style="${hole}"></div>
          <div class="tour-card ${r ? (below ? 'below' : 'above') : 'center'}" style="${r ? (below ? 'bottom:calc(16px + env(safe-area-inset-bottom))' : 'top:calc(14px + env(safe-area-inset-top))') : ''}">
            <div class="tc-top"><span class="tc-n">${i + 1} / ${steps.length}${st.v === TOUR_V && steps !== TOUR ? '' : st.v === TOUR_V ? ' · <b>Neu</b>' : ''}</span><button class="tc-mute" data-mute aria-label="Stimme">${mute ? '🔇' : '🔊'}</button><button class="tc-x" data-x aria-label="Beenden">✕</button></div>
            <h3>${esc(st.t)}</h3><p>${esc(st.s)}</p>
            <div class="tc-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
            <div class="tc-btns">${i ? '<button class="tc-back" data-prev>Zurück</button>' : '<span></span>'}<button class="tc-next" data-next>${i === steps.length - 1 ? 'Fertig' : 'Weiter'}</button></div></div>`;
        el.querySelector('[data-next]').onclick = () => { if (i < steps.length - 1) { i++; show(); } else end(); };
        el.querySelector('[data-prev]')?.addEventListener('click', () => { i--; show(); });
        el.querySelector('[data-x]').onclick = end;
        el.querySelector('[data-mute]').onclick = () => { mute = !mute; saveTour({ mute }); if (mute) { try { speechSynthesis.cancel(); } catch { /* */ } } else say(`${st.t}. ${st.s}`); el.querySelector('[data-mute]').textContent = mute ? '🔇' : '🔊'; };
        say(`${st.t.replace(/[^\p{L}\p{N}\s.,!?-]/gu, '')}. ${st.s}`);
      }, target && !target.closest('.tabbar, .navbar') ? 380 : 60);
    }, 120);
  };
  show();
}

// ---------------- Obst & Gemüse zwischendurch ----------------
const FRUIT_KEY = 'essen-fruit-until';
const NO_RAW = ['Kartoffeln', 'Süßkartoffeln', 'Zwiebeln', 'Rote Zwiebeln', 'Knoblauch', 'Ingwer', 'Aubergine', 'Kürbis', 'Rosenkohl', 'Lauch', 'Grüne Bohnen', 'Bohnen', 'Rhabarber', 'Zitronen', 'Limetten', 'Petersilie', 'Schnittlauch', 'Basilikum', 'Koriander', 'Frühlingszwiebeln', 'Spinat', 'Blumenkohl'];
const RAW_IDEA = { Gurke: 'in Sticks mit Kräuterquark', Karotten: 'als knackige Sticks zum Knabbern', Paprika: 'in Streifen, toll mit Hummus', Tomaten: 'einfach so, mit einer Prise Salz', Cocktailtomaten: 'direkt aus der Schale naschen', Kohlrabi: 'in dünnen Scheiben, leicht gesalzen', Radieschen: 'mit etwas Salz aufs Brot', Äpfel: 'in Spalten, mit einem Hauch Zimt', Bananen: 'pur oder mit Nussmus', Birnen: 'in Spalten zum Teilen', Trauben: 'gekühlt als Nasch-Schale', Erdbeeren: 'pur, die brauchen nichts', Heidelbeeren: 'eine Handvoll zwischendurch', Mandarinen: 'schälen und teilen', Orangen: 'in Spalten, wie früher', Kiwi: 'halbieren und auslöffeln', Champignons: 'roh in Scheiben, mit Zitrone', Brokkoli: 'kleine Röschen roh mit Dip', Zucchini: 'dünn gehobelt mit Olivenöl', Avocado: 'halbieren, Salz und Pfeffer drauf', Feldsalat: 'als kleine Schüssel nebenbei', Rucola: 'eine Handvoll aufs Brot' };
function fruitPick() {
  const now = Date.now();
  return S.pantry.filter((i) => i.qty > 0 && L.productOf(i.name)?.cat === 'Obst & Gemüse' && !NO_RAW.includes(L.kindOf(i.name)))
    .map((i) => ({ i, left: L.freshness(i, now).left })).sort((a, b) => (a.left ?? 99) - (b.left ?? 99))[0] || null;
}
function fruitCard() {
  const h = new Date().getHours();
  if (h < 9 || h >= 21 || Date.now() < Number(localStorage.getItem(FRUIT_KEY) || 0)) return '';
  const f = fruitPick(); if (!f) return '';
  const { i, left } = f; const k = L.kindOf(i.name); const p = L.productOf(i.name);
  const idea = RAW_IDEA[k] || (/Obst|beere|Apfel|Birne|Pfirsich|Pflaume|Mango|Melone/i.test(k) ? 'einfach so, zwischendurch' : 'roh als Sticks mit einem Dip');
  const urgent = left != null && left <= 2;
  return `<section class="fruit-card${urgent ? ' urgent' : ''}" data-fruit="${i.id}">
    <div class="fc-emo"><span>${esc(p?.emoji || '🥕')}</span></div>
    <div class="fc-body"><p class="fc-k">${urgent ? (left <= 0 ? 'Jetzt essen, sonst verdirbt es' : `Nur noch ${left === 1 ? 'einen Tag' : `${left} Tage`} frisch`) : 'Frisch für zwischendurch'}</p>
      <h3>${esc(i.name)}</h3><p class="fc-s">Roh ${esc(idea)}. Gut für euch und nichts landet im Müll.</p>
      <div class="fc-btns"><button class="fc-done" data-act="fruit-done" data-id="${i.id}">✓ Erledigt</button><button class="fc-later" data-act="fruit-later">Später</button></div></div></section>`;
}
const FEED_NUDGES = [
  { e: '🥕🍎🥦', t: 'Kleiner Reminder', s: 'Ein Teller Gemüse-Sticks oder ein Apfel zwischendurch. Fünf Hände voll Obst & Gemüse am Tag sind das Ziel.' },
  { e: '💪🥒', t: 'Snack-Tausch', s: 'Heute mal Gurke, Paprika oder Karotte statt Chips. Knackt genauso und macht stark.' },
  { e: '🍓🫐', t: 'Bunt essen', s: 'Je bunter der Teller, desto besser. Was liegt bei euch gerade im Vorrat?' },
  { e: '🥗✨', t: 'Ihr macht das super', s: 'Jede Portion Gemüse zählt. Postet euren gesündesten Teller und motiviert die anderen!' },
];
function healthNudge(i) {
  const day = Math.floor(Date.now() / 864e5);
  if (localStorage.getItem('essen-nudge-off') === String(day)) return '';
  const n = FEED_NUDGES[(day + Math.floor(i / 9)) % FEED_NUDGES.length];
  return `<aside class="tg-nudge"><div class="tn-e">${n.e}</div><div class="tn-b"><b>${n.t}</b><p>${n.s}</p></div><button class="tn-x" data-act="nudge-off" aria-label="Ausblenden">✕</button></aside>`;
}
function nextMealCard() {
  const e = nextMealEntry();
  let r, sv, when;
  if (e) { r = L.recipeById(e.recipeId); sv = e.servings || S.family.servings; when = whenLabel(e); }
  else {
    const top = L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', recent: recentIds(), favs: favsAll() }).find((x) => !(S.avoid || []).includes(x.recipe.id));
    if (!top || !S.pantry.length) return '';
    r = top.recipe; sv = S.family.servings; when = 'Vorschlag für heute';
  }
  const m = L.recipeMatch({ ...r, ing: L.ingOf(r, e) }, S.pantry, sv);
  const cost = perPortion(r, sv, e);
  const [c1, c2] = grad(r.id);
  return `<div class="nextmeal">
    <button class="rimg" data-open-recipe="${r.id}" style="--c1:${c1};--c2:${c2};width:100%"><span>${r.emoji}</span><img data-rimg="${r.id}" alt=""><span class="scrim"></span>
      <span class="nm-play" data-act="cook-mode" data-id="${r.id}"${e ? ` data-entry="${e.id}"` : ''} role="button" aria-label="Kochmodus starten">▶ Kochen</span>
      <span class="nm-top"><span class="nm-when">${esc(when)}${e?.leftover ? ' · Reste von gestern' : ''}</span>${(() => { const [main, sub] = r.name.split(/\s*\((.*)\)\s*$/); return `<span class="nm-title" style="display:block">${esc(main)}</span>${sub ? `<span class="nm-sub">${esc(sub)}</span>` : ''}`; })()}</span></button>
    <div class="nm-body">
      <div class="nm-facts"><span><b>${r.time} Min</b></span><span><b>${r.kcal}</b> kcal</span>${cost ? `<span class="cost"><b>${eur(cost)}</b> pro Portion</span>` : ''}${m.missing.length ? `<span class="miss">${m.missing.length} ${m.missing.length === 1 ? 'Zutat fehlt' : 'Zutaten fehlen'}</span>` : '<span class="ok">Alles da</span>'}</div>
      <div class="nm-actions">${e
        ? `${m.missing.length ? `<button class="btn secondary" data-act="nm-shop" data-id="${r.id}" data-sv="${sv}">Fehlendes besorgen</button>` : `<button class="btn secondary" data-open-recipe="${r.id}">Rezept</button>`}<button class="btn" data-act="nm-cook" data-entry="${e.id}">Gekocht</button>`
        : `<button class="btn secondary" data-open-recipe="${r.id}">Rezept</button><button class="btn" data-act="nm-plan" data-id="${r.id}">Für heute einplanen</button>`}</div>
    </div></div>`;
}

/** Wochenübersicht im Wochenplan: Kosten, kcal und Eiweiß je Tag (pro Person, nur Mittag + Abend). */
function weekOverview(days) {
  const w = L.weekSummary(days, S.plan, { overrides: S.settings.priceOverrides, enabled: S.settings.stores });
  if (!w.meals) return '';
  const m = S.family.members?.find((x) => x.id === S.activeMember) || S.family.members?.[0];
  const t = m ? L.calorieTarget(m) : null;
  const max = Math.max(...w.days.map((x) => x.kcal), t ? t.target * 0.7 : 0, 1);
  const open = ui.weekOpen;
  return `<button class="card weekov" data-act="week-overview" style="width:100%;text-align:left;margin-bottom:12px">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><b>Wochenübersicht</b><span class="footnote" style="margin:0">${open ? 'weniger ▴' : 'mehr ▾'}</span></div>
    <div class="wo-stats">
      ${pricesOff() ? '' : `<div><span class="big">${eur(w.cost)}</span><small>Kosten, ${w.meals} Essen</small></div>`}
      <div><span class="big">${w.kcalAvg}</span><small>kcal pro Tag und Person</small></div>
      <div><span class="big">${w.proteinAvg} g</span><small>Eiweiß pro Tag</small></div>
    </div>
    ${open ? `<div class="wo-bars">${w.days.map((x) => { const dt = new Date(x.date + 'T12:00'); return `<div class="wo-day"><div class="wo-bar"><span style="height:${Math.round(x.kcal / max * 100)}%"></span></div><small>${dt.toLocaleDateString('de-DE', { weekday: 'short' })}</small><small class="wo-k">${x.kcal || '–'}</small>${pricesOff() ? '' : `<small class="wo-c">${x.cost ? eur(x.cost) : '&nbsp;'}</small>`}</div>`; }).join('')}</div>
    <p class="footnote" style="margin:8px 0 0">Nur Mittag und Abend, Frühstück und Snacks zählen nicht mit.${t ? ` Dein Tagesziel sind ${t.target} kcal insgesamt.` : ''} ${w.veggie ? `${w.veggie} von ${w.meals} Essen sind vegetarisch.` : ''} Kosten sind Schätzpreise für alle Portionen.</p>` : ''}
  </button>`;
}

function weekStrip() {
  const days = []; let d = today(); for (let n = 0; n < 7; n++) { days.push(d); d = nextDay(d); }
  const cell = (dd, sl) => { const e = S.plan.find((x) => x.date === dd && x.slot === sl); const r = e && L.recipeById(e.recipeId);
    return r ? `<span class="wm ${e.cooked ? 'done' : ''} ${e.wish?.status === 'pending' ? 'wish' : ''}" data-plan-entry="${e.id}" data-drop="${dd}|${sl}"><span class="wimg" style="background:linear-gradient(135deg,${grad(r.id).join(',')})">${r.emoji}<img data-rimg="${r.id}" alt=""></span><span class="wn">${esc(r.name)}</span></span>`
      : `<span class="wm empty" data-act="plan-slot" data-date="${dd}" data-slot="${sl}" data-drop="${dd}|${sl}"><span class="wimg">＋</span><span class="wn">${sl}</span></span>`; };
  const planned = S.plan.filter((e) => days.includes(e.date) && !e.leftover).length;
  const weekCost = S.plan.filter((e) => days.includes(e.date) && !e.leftover).reduce((a, e) => { const r = L.recipeById(e.recipeId); return a + (r ? L.recipeCost(r, e.servings || S.family.servings, { overrides: S.settings.priceOverrides, enabled: S.settings.stores, ing: L.ingOf(r, e) }).total : 0); }, 0);
  return `<div class="section-h"><h2>Eure Woche</h2><button class="link" data-tab="plan">${planned} von 14 geplant${weekCost && !pricesOff() ? ` · ≈ ${eur(weekCost)}` : ''}</button></div>
  <div class="wstrip">${days.map((dd, n) => { const dt = new Date(dd + 'T12:00');
    return `<div class="wday ${n === 0 ? 'now' : ''}"><div class="wd">${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : dt.toLocaleDateString('de-DE', { weekday: 'short' })}<small>${dt.getDate()}.${dt.getMonth() + 1}.</small></div>${cell(dd, 'Mittag')}${cell(dd, 'Abend')}</div>`; }).join('')}</div>`;
}

/** Einkaufsliste: nach links wischen zeigt „Löschen“ (wie in iOS). */
function wireSwipe(root) {
  const W = 88;
  const closeAll = (except) => root.querySelectorAll('.swipe.open, .swipe.open-r').forEach((x) => { if (x !== except) { x.classList.remove('open', 'open-r'); x.querySelector('.row').style.transform = ''; } });
  root.querySelectorAll('[data-swipe]').forEach((el) => {
    const row = el.querySelector('.row');
    const rot = el.querySelector('[data-swipe-rot]'); // Vorrat: nach rechts = verdorben
    let x0 = 0, y0 = 0, dx = 0, mode = null, base = 0;
    row.addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; mode = null; base = el.classList.contains('open') ? -W : el.classList.contains('open-r') ? W : 0; row.style.transition = 'none'; }, { passive: true });
    row.addEventListener('touchmove', (e) => {
      const t = e.touches[0]; const mx = t.clientX - x0, my = t.clientY - y0;
      if (!mode) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; mode = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (mode === 'x') closeAll(el); }
      if (mode !== 'x') return;
      e.preventDefault(); dx = mx;
      const x = Math.min(rot ? row.offsetWidth * 0.9 : 0, Math.max(-W * 1.4, base + dx));
      row.style.transform = `translateX(${x}px)`;
      if (rot) el.classList.toggle('rot-arm', x > Math.max(150, row.offsetWidth * 0.45));
    }, { passive: false });
    row.addEventListener('touchend', () => {
      row.style.transition = '';
      if (mode !== 'x') return;
      const x = base + dx;
      if (rot && el.classList.contains('rot-arm')) { el.classList.remove('rot-arm'); row.style.transform = `translateX(${row.offsetWidth}px)`; return rot.onclick(); }
      const open = x < -W / 2, openR = !!rot && x > W / 2;
      el.classList.toggle('open', open); el.classList.toggle('open-r', openR);
      row.style.transform = open ? `translateX(-${W}px)` : openR ? `translateX(${W}px)` : '';
    });
    // Antippen einer geöffneten Zeile schließt sie nur
    row.addEventListener('click', (e) => { if (el.classList.contains('open') || el.classList.contains('open-r') || mode === 'x') { e.stopPropagation(); e.preventDefault(); if (mode !== 'x') { el.classList.remove('open', 'open-r'); row.style.transform = ''; } mode = null; } }, true);
  });
  root.querySelectorAll('[data-swipe-del]').forEach((b) => (b.onclick = () => {
    const list = b.dataset.list === 'pantry' ? 'pantry' : 'shopping'; // Vorrat: nur weg, nichts auf die Einkaufsliste
    const it = S[list].find((x) => x.id === b.dataset.swipeDel); if (!it) return;
    const el = b.closest('.swipe'); el.classList.add('gone');
    setTimeout(() => { undoable(`${it.name} gelöscht`, (s) => { s[list] = s[list].filter((x) => x.id !== it.id); }); if (list === 'pantry') askPlanNeeds([it.name]); }, 220);
  }));
  root.querySelectorAll('[data-swipe-rot]').forEach((b) => (b.onclick = () => {
    const it = S.pantry.find((x) => x.id === b.dataset.swipeRot); if (!it) return;
    const el = b.closest('.swipe'); el.classList.add('gone');
    const eurV = L.valueOf(it.name, it.qty, priceOpts());
    setTimeout(() => { undoable(`${it.name} verdorben${eurV ? ` (≈ ${eur(eurV)})` : ''}, im Sparbericht notiert`, (s) => {
      s.pantry = s.pantry.filter((x) => x.id !== it.id);
      s.saveLog = [...(s.saveLog || []), { id: L.uid(), kind: 'waste', date: today(), name: it.name, qty: it.qty, unit: it.unit, eur: eurV, via: 'swipe' }].slice(-500);
    }); askPlanNeeds([it.name]); }, 220);
  }));
}

/** Rezept gekocht: Vorrat abziehen, Leeres auf die Einkaufsliste, im Plan abhaken. */
function cookSheet(recipeId, servings, entryId, swap = null) {
  const r = L.recipeById(recipeId);
  const entry = entryId ? S.plan.find((x) => x.id === entryId) : swap ? { swap } : null;
  const st = L.ingOf(r, entry).map(([name, q]) => { const have = L.pantryQty(S.pantry, name); const need = L.needQty(name, q, servings); const booked = entry?.booked?.[name] || 0; const rest = Math.max(0, need - booked); return { name, unit: L.unitOf(name), have, booked, qty: Math.round(Math.min(rest, have || rest) * 10) / 10, on: have > 0 && rest > 0 }; });
  // Ersatz: Vorratsartikel derselben Abteilung (z. B. Hähnchenbrust statt Putenbrust)
  const subs = (it) => { const cat = L.productOf(it.orig || it.name)?.cat; return [...new Set(S.pantry.filter((p) => p.qty > 0 && L.productOf(p.name)?.cat === cat && L.kindOf(p.name) !== L.kindOf(it.orig || it.name)).map((p) => L.kindOf(p.name)))].slice(0, 12); };
  const draw = (sh) => {
    sh.querySelector('[data-list]').innerHTML = st.map((it, i) => `<div class="row" style="${it.on || it.orig ? '' : 'opacity:.5'}"><button class="check ${it.on ? 'on' : ''}" data-tog="${i}" aria-label="verwendet"></button>
      <div class="main"><div class="t">${prodIcon(it.name)}${esc(it.name)}</div><div class="s">${it.booked ? `${L.fmtQty(it.booked, it.unit)} schon abgebucht · ` : ''}${it.have > 0 ? `im Vorrat: ${L.fmtQty(it.have, it.unit)}${it.orig ? ` · statt ${esc(it.orig)}` : ''}` : 'nicht im Vorrat'}</div>${it.have > 0 && !it.orig ? '' : subs(it).length ? `<select data-sub="${i}" class="subsel"><option value="">${it.orig ? 'zurück' : 'ersetzen durch …'}</option>${subs(it).map((n) => `<option>${esc(n)}</option>`).join('')}</select>` : ''}</div>
      <input inputmode="decimal" data-q="${i}" value="${String(it.qty).replace('.', ',')}" style="max-width:66px" ${it.on ? '' : 'disabled'}><span class="val">${it.unit}</span></div>`).join('');
    sh.querySelectorAll('[data-tog]').forEach((b) => (b.onclick = () => { st[b.dataset.tog].on = !st[b.dataset.tog].on; draw(sh); }));
    sh.querySelectorAll('[data-q]').forEach((i) => (i.onchange = () => { st[i.dataset.q].qty = Math.max(0, Number(i.value.replace(',', '.')) || 0); }));
    sh.querySelectorAll('[data-sub]').forEach((sel) => (sel.onchange = () => { const it = st[sel.dataset.sub]; const n = sel.value || it.orig; if (!n) return;
      if (!it.orig) it.orig = it.name; if (n === it.orig) { it.name = it.orig; it.orig = null; } else it.name = n;
      it.unit = L.unitOf(it.name); it.have = L.pantryQty(S.pantry, it.name); it.on = it.have > 0; draw(sh); }));
    sh.querySelector('[data-go]').textContent = `${st.filter((x) => x.on && x.qty > 0).length} Zutaten abbuchen`;
  };
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${esc(r.emoji)} Gekocht</h3><span style="width:70px"></span></div>
    <p class="footnote" style="margin:0 0 8px">Abgebucht wird nur, was angehakt ist. Antippen nimmt eine Zutat raus, z. B. wenn sie gefehlt hat oder du nur einen Teil gekocht hast. Mengen sind änderbar.</p>
    <div class="group" data-list></div>
    <div class="btns"><button class="btn blue" data-go></button></div>`, (sh) => {
    draw(sh);
    sh.querySelector('[data-go]').onclick = () => {
      const ing = st.filter((x) => x.on && x.qty > 0).map((x) => [x.name, x.qty]);
      closeSheet(true);
      cook(recipeId, servings, entryId, ing);
    };
  });
}

function cook(recipeId, servings, entryId, ing = null) {
  const r = L.recipeById(recipeId);
  const res = ing ? L.consumeRecipe(S.pantry, { ...r, ing }, 1) : L.consumeRecipe(S.pantry, r, servings);
  const used = ing || r.ing.map(([n, q]) => [n, L.needQty(n, q, servings)]);
  const saved = L.rescuedFrom(S.pantry, used, { opts: priceOpts(), recipeId, date: today() });
  const savedEur = saved.reduce((t, x) => t + x.eur, 0);
  undoable(savedEur >= 0.1 ? `Guten Appetit! ${eur(savedEur)} vor dem Verderben gerettet` : 'Guten Appetit! Vorrat aktualisiert', (s) => {
    s.pantry = res.pantry;
    if (saved.length) s.saveLog = [...(s.saveLog || []), ...saved].slice(-500);
    s.history.push({ date: today(), recipeId });
    if (entryId) s.plan.find((x) => x.id === entryId).cooked = true;
    else if (!s.plan.some((x) => x.date === today() && x.recipeId === recipeId)) {
      const hour = new Date().getHours();
      s.plan.push({ id: L.uid(), date: today(), slot: hour < 15 ? 'Mittag' : 'Abend', recipeId, servings, cooked: true, ...stamp() });
    } else s.plan.find((x) => x.date === today() && x.recipeId === recipeId).cooked = true;
  });
  if (res.emptied.length) setTimeout(() => rebuySheet(res.emptied), 600);
}

/** Nach dem Kochen: was ist leer geworden? Nur das Angehakte kommt auf die Einkaufsliste. */
function rebuySheet(items) {
  const on = new Set();
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Nicht nötig</button><h3>Leer geworden</h3><span style="width:70px"></span></div>
    <p class="footnote" style="margin:0 0 8px;text-align:center">Was davon wollt ihr nachkaufen? Nur Angehaktes kommt auf die Einkaufsliste.</p>
    <div class="group">${items.map((x, i) => `<button class="row" data-rb="${i}"><span class="check" style="margin-right:10px"></span><div class="main">${prodIcon(x.name)}${esc(x.name)}</div></button>`).join('')}</div>
    <div class="btns"><button class="btn" data-rb-go>Nichts nachkaufen</button></div>`, (sh) => {
    sh.querySelectorAll('[data-rb]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.rb); on.has(i) ? on.delete(i) : on.add(i); b.querySelector('.check').classList.toggle('on', on.has(i)); sh.querySelector('[data-rb-go]').textContent = on.size ? `${on.size} auf die Einkaufsliste` : 'Nichts nachkaufen'; }));
    sh.querySelector('[data-rb-go]').onclick = () => {
      closeSheet();
      if (!on.size) return;
      commit((s) => { s.shopping = L.mergeShopping(s.shopping, items.filter((_, i) => on.has(i)), 'nachkaufen'); });
      toast(`${on.size} auf der Einkaufsliste`);
    };
  });
}

// ---------------- Einfach-Modus ----------------
// Neue und bestehende Familien starten einfach: Start, Plan, Einkauf. Vorrat und „Wir“ kommen nach ein paar Tagen
// (oder sobald man sie öffnet) mit „Neu für dich“ dazu. Profi-Modus in den Einstellungen schaltet alles sofort frei.
// Gilt je Gerät und Person (localStorage), damit jeder in seinem Tempo lernt.
const MODE_KEY = 'essen-mode';
const modeState = () => { try { return JSON.parse(localStorage.getItem(MODE_KEY)) || {}; } catch { return {}; } };
const saveMode = (p) => localStorage.setItem(MODE_KEY, JSON.stringify({ ...modeState(), ...p }));
if (!modeState().since) saveMode({ since: Date.now() });
const isPro = () => !!modeState().pro;
const daysIn = () => Math.floor((Date.now() - (modeState().since || Date.now())) / 864e5);
const LATER_TABS = { vorrat: { day: 2, t: 'Vorrat', s: 'Hier seht ihr, was zu Hause ist. Nach dem Einkauf kommt alles automatisch hierher, und ich schlage Gerichte vor, die dazu passen.' }, topf: { day: 4, t: 'Wir', s: 'Hier zeigen Familien anonym, was sie gekocht haben. Rezepte holt ihr mit einem Tipp in euren Plan.' } };
const tabOn = (k) => isPro() || !LATER_TABS[k] || (modeState().open || []).includes(k);
function unlockTab(k, announce = false) { const m = modeState(); if ((m.open || []).includes(k)) return; saveMode({ open: [...(m.open || []), k], ...(announce ? { announce: k } : {}) }); }
function checkUnlocks() { if (isPro()) return; for (const [k, u] of Object.entries(LATER_TABS)) if (!tabOn(k) && daysIn() >= u.day) { unlockTab(k, true); break; } }

/** Start im Einfach-Modus: heutiges Essen, „Was koche ich heute?“, Einkaufsliste. */
function simpleStart() {
  const m = member();
  const h = new Date().getHours();
  const greet = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
  const ranked = L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', recent: recentIds(), favs: favsAll() }).filter((x) => !(S.avoid || []).includes(x.recipe.id));
  const open = S.shopping.filter((i) => !i.checked);
  return `
  <div class="navbar"><span style="display:flex;gap:18px;align-items:center"><button class="action" data-push="settings" aria-label="Einstellungen">${I.gear}</button>${SEARCH_BTN}</span><span></span></div>
  <header class="hello"><p class="hello-date">${dayName(today(), true)}</p><h1 class="hello-t" data-title="Heute">${greet}${m.name && m.name !== 'Ich' ? `, ${esc(m.name)}` : ''}</h1></header>
  ${wishCards()}
  ${hasKids() ? `<button class="kids-pill" data-act="kids-mode"><span class="kp-av">${S.family.kids.slice(0, 3).map((k) => `<i>${esc(k.emoji || '🧒')}</i>`).join('')}</span><span><b>Kinder-Modus</b><small>${esc(S.family.kids.map((k) => k.name).join(' & '))} ${S.family.kids.length > 1 ? 'dürfen' : 'darf'} sich etwas wünschen</small></span><span class="kp-go">›</span></button>` : ''}
  ${nextMealCard()}
  ${tomouAsks()}
  <div class="section-h"><h2>Was koche ich heute?</h2><button class="link" data-push="rezepte">Alle</button></div>
  <div class="hscroll">${ranked.slice(0, 8).map((x) => recipeCard(x)).join('')}</div>
  ${merkCard()}
  <button class="card mt simple-shop" data-tab="einkauf"><span class="ss-ic">🛒</span><span class="ss-t"><b>Einkaufsliste</b><small>${open.length ? `${open.length} ${open.length === 1 ? 'Sache' : 'Sachen'}: ${esc(open.slice(0, 3).map((i) => i.name).join(', '))}${open.length > 3 ? ' …' : ''}` : 'Alles erledigt'}</small></span><span class="kp-go">›</span></button>
  ${discoverCard()}
  <p class="footnote center mt">Version ${APP_VERSION}</p>`;
}

/** Tomou fragt nebenbei, was wir beim Start weggelassen haben (Küchen, Preise), immer nur eine Frage. */
function tomouAsks() {
  const asked = modeState().asked || [];
  const qs = [
    { k: 'kueche', on: S.family.cuisines == null, t: 'Welche Küchen mögt ihr?', s: 'Dann passen meine Vorschläge besser zu euch.' },
    { k: 'preise', on: !S.family.priceMode, t: 'Sollen Preise angezeigt werden?', s: 'Ich kann Preise schätzen, ihr tragt eure eigenen ein, oder wir lassen sie weg.' },
  ].filter((q) => q.on && !asked.includes(q.k));
  if (!qs.length || daysIn() < 1 && !(S.history || []).length) return '';
  const q = qs[0];
  return `<div class="card mt tomou-ask"><div class="ta-h">💬 Tomou fragt</div><b>${q.t}</b><p>${q.s}</p><div class="btns two" style="margin:0"><button class="btn secondary small" data-act="tomou-skip" data-ask="${q.k}">Später</button><button class="btn small" data-act="tomou-ask" data-ask="${q.k}">Antworten</button></div></div>`;
}

/** Start in unter einer Minute: wie viele, Kind ja/nein, was esst ihr nicht. Den Rest fragt Tomou später. */
function quickStartSheet() {
  const who = cloud.user?.id || 'lokal';
  const NOGOS = ['Fisch', 'Rind', 'Pilze', 'Scharf', 'Nüsse', 'Milch', 'Gluten', 'Ei'];
  const st = { n: Math.max(1, Math.round(Number(S.family.servings) || 2)), kid: hasKids() ? true : null, nogo: new Set(String(S.family.dislikes || '').split(/,\s*/).filter(Boolean)) };
  const sh = sheet(`<div class="quick-start"><div class="wv">🥗</div><h2>Schön, dass du da bist!</h2><p class="footnote center" style="margin-top:-4px">Drei kurze Fragen, dann geht es los.</p>
    <div class="caption">Für wie viele kocht ihr?</div>
    <div class="qs-n"><button data-n="-1" aria-label="weniger">−</button><b data-nv>${st.n}</b><button data-n="1" aria-label="mehr">+</button></div>
    <div class="caption">Sind Kinder dabei?</div>
    <div class="chips" data-kidq><button class="chip ${st.kid === true ? 'on' : ''}" data-k="1">Ja</button><button class="chip ${st.kid === false ? 'on' : ''}" data-k="0">Nein</button></div>
    <div data-kids style="display:${st.kid && !hasKids() ? 'block' : 'none'}"><div data-kidlist><input data-kidname placeholder="Vorname 1. Kind" style="margin-top:8px" class="qs-in" maxlength="20" autocomplete="off"></div>
      <button class="btn small secondary" data-addkid style="margin-top:8px">＋ Weiteres Kind</button></div>
    <div class="caption">Was esst ihr nicht?</div>
    <div class="chips" data-nogo>${NOGOS.map((x) => `<button class="chip ${st.nogo.has(x) ? 'on' : ''}" data-v="${x}">${x}</button>`).join('')}</div>
    <div class="btns" style="margin-top:16px"><button class="btn" data-go>Los geht’s</button></div></div>`);
  const nv = sh.querySelector('[data-nv]');
  sh.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => { st.n = Math.min(12, Math.max(1, st.n + Number(b.dataset.n))); nv.textContent = st.n; }));
  sh.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { st.kid = b.dataset.k === '1'; sh.querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x === b)); sh.querySelector('[data-kids]').style.display = st.kid && !hasKids() ? 'block' : 'none'; }));
  sh.querySelector('[data-addkid]').onclick = () => { const list = sh.querySelector('[data-kidlist]'); const n = list.children.length + 1; if (n > 8) return; list.insertAdjacentHTML('beforeend', `<input data-kidname placeholder="Vorname ${n}. Kind" style="margin-top:8px" class="qs-in" maxlength="20" autocomplete="off">`); list.lastElementChild.focus(); };
  sh.querySelectorAll('[data-nogo] [data-v]').forEach((b) => (b.onclick = () => { const v = b.dataset.v; st.nogo.has(v) ? st.nogo.delete(v) : st.nogo.add(v); b.classList.toggle('on', st.nogo.has(v)); }));
  const finish = () => {
    for (const k of [WELCOME_SEEN, TASTE_SEEN]) { const seen = (localStorage.getItem(k) || '').split(',').filter(Boolean); if (!seen.includes(who)) localStorage.setItem(k, [...seen, who].join(',')); }
    const names = [...sh.querySelectorAll('[data-kidname]')].map((i) => i.value.trim()).filter(Boolean);
    const kidName = names[0] || '';
    commit((s) => {
      s.family.servings = st.n;
      s.family.dislikes = [...st.nogo].join(', ');
      if (st.kid && kidName && !(s.family.kids || []).length) { s.family.kids = names.map((name, i) => ({ id: L.uid(), name, emoji: '🧒', color: Object.keys(KID_COLORS)[i % Object.keys(KID_COLORS).length] })); if (s.family.kidName === 'Kind' || !s.family.kidName) s.family.kidName = names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : kidName; }
    });
  };
  sh.querySelector('[data-go]').onclick = () => { finish(); closeSheet(); setTimeout(() => pantryAskSheet(), 420); };
  document.querySelector('.backdrop').onclick = () => { finish(); closeSheet(); };
}

/** Gleich am Anfang fragen, ob der Vorrat erfasst werden soll (im Einfach-Modus ist der Reiter sonst noch versteckt). Einmal je Gerät. */
function needPantryAsk() { return !isPro() && !modeState().pantryAsked && !S.pantry.length; }
function pantryAskSheet() {
  if (document.querySelector('.sheet:not(.out)')) return;
  saveMode({ pantryAsked: true });
  const sh = sheet(`<div class="quick-start pantry-ask"><div class="wv">🧺</div><h2>Vorrat jetzt erfassen?</h2>
    <p class="footnote center" style="margin-top:-4px">Dann schlage ich Rezepte vor, die zu dem passen, was ihr schon zu Hause habt.</p>
    <div class="group" style="margin-top:12px">
      <button class="row chev" data-p="foto"><div class="ic" style="background:#007aff;color:#fff">📸</div><div class="main"><div class="t">Fotos machen</div><div class="s">Kühlschrank und Schrank fotografieren, ich erkenne die Lebensmittel</div></div></button>
      <button class="row chev" data-p="voice"><div class="ic" style="background:#ff3b30;color:#fff">🎙️</div><div class="main"><div class="t">Ansagen</div><div class="s">Sag einfach: zwei Gurken, ein Liter Milch …</div></div></button>
      <button class="row chev" data-p="hand"><div class="ic" style="background:#34c759;color:#fff">✍️</div><div class="main"><div class="t">Von Hand eintragen</div><div class="s">Lebensmittel einzeln eintippen</div></div></button>
    </div>
    <div class="btns" style="margin-top:12px"><button class="btn secondary" data-p="later">Später</button></div></div>`);
  sh.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => {
    const p = b.dataset.p; closeSheet();
    if (p === 'later') return toast('Okay! Den Vorrat findest du später unter „Mehr entdecken“.');
    unlockTab('vorrat');
    if (p === 'foto') go('fotos');
    else { go('vorrat'); setTimeout(() => (p === 'voice' ? voiceSheet() : addItemSheet('pantry')), 420); }
  }));
}

/** „Mehr entdecken“: was der Einfach-Modus noch versteckt, mit einem Tipp einschalten. */
function discoverCard() {
  if (isPro()) return '';
  const rows = Object.entries(LATER_TABS).filter(([k]) => !tabOn(k)).map(([k, u]) => `<div class="row"><div class="ic" style="background:var(--fill)">${k === 'vorrat' ? '🧺' : '🍲'}</div><div class="main">${esc(u.t)}<div class="s">${k === 'vorrat' ? 'Was zu Hause ist, Fotos vom Kühlschrank, Verdorbenes zählen' : 'Anonym zeigen, was ihr kocht, Rezepte anderer Familien holen'}</div></div><button class="btn small" data-act="unlock-tab" data-tab="${k}">Einschalten</button></div>`);
  return `<div class="section-h"><h2>Mehr entdecken</h2></div>
  <div class="group discover">${rows.join('')}
    <div class="row"><div class="ic" style="background:var(--fill)">🚀</div><div class="main">Alles auf einmal<div class="s">Profi-Modus: Coach, Angebote, Kalorien, Sparbericht und alles andere</div></div><button class="btn small secondary" data-act="pro-toggle">Einschalten</button></div>
  </div>`;
}

/** Merkliste gezielt anbieten und erklären, was sie kann. */
function merkCard() {
  if (modeState().merkHide || (S.watch || []).length) return '';
  return `<div class="card mt merk-card"><div class="mk-h"><span class="mk-e">⭐</span><div><b>Eure Merkliste spart Geld</b><small>Lieblingsprodukte, die ihr sowieso kauft</small></div><button class="mk-x" data-act="merk-hide" aria-label="Ausblenden">✕</button></div>
    <ul class="mk-l"><li><b>Ihr legt fest, was euch wichtig ist:</b> Kaffee, Windeln, Waschmittel oder sogar Kopfhörer.</li><li><b>Tomou sucht jede Woche</b> bei Edeka, Penny, Netto und offiziellen Händlern den besten Preis.</li><li><b>Ihr bekommt Bescheid,</b> sobald es günstig ist, mit Quelle und gültig bis.</li></ul>
    <button class="btn small" data-push="merkliste">Merkliste anlegen</button></div>`;
}

// ---------------- @-Erwähnungen bei „Wir“ ----------------
// Beim Tippen von @ erscheinen passende Spitznamen. Nur Spitzname und Bild, nichts über die Familie.
let atPop = null, atT = null;
function atClose() { atPop?.remove(); atPop = null; }
document.addEventListener('input', (e) => {
  const ta = e.target;
  if (!(ta instanceof HTMLTextAreaElement) || !ta.closest('.tg-cin, .tg-compose, .sheet') || ta.dataset.f || !cloudEnabled || !C.social?.me) return;
  const before = ta.value.slice(0, ta.selectionStart);
  const m = /(^|\s)@([a-z0-9_.]{0,24})$/.exec(before);
  if (!m) return atClose();
  clearTimeout(atT);
  atT = setTimeout(async () => {
    let list = [];
    try { list = (await C.searchNicks(m[2])).filter((x) => x.nickname !== C.social.me?.nickname); } catch { /* offline */ }
    atClose();
    if (!list.length) return;
    const r = ta.getBoundingClientRect();
    atPop = document.createElement('div'); atPop.className = 'at-pop';
    atPop.innerHTML = list.map((x) => `<button data-n="${esc(x.nickname)}">${tgAv(x, 26)}<span>@${esc(x.nickname)}</span></button>`).join('');
    atPop.style.left = `${Math.max(8, r.left)}px`; atPop.style.bottom = `${window.innerHeight - r.top + 6}px`;
    document.body.appendChild(atPop);
    atPop.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      const pos = ta.selectionStart, head = ta.value.slice(0, pos).replace(/@([a-z0-9_.]{0,24})$/, `@${b.dataset.n} `);
      ta.value = head + ta.value.slice(pos); ta.selectionStart = ta.selectionEnd = head.length;
      ta.dispatchEvent(new Event('input', { bubbles: true })); atClose(); ta.focus();
    }));
  }, 180);
});
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.closest?.('.at-pop')) atClose(); }, 150));

// ---------------- Tipps im Alltag ----------------
// Kleine Hinweise beim ersten Benutzen einer Seite (zusätzlich zur Einführung), damit neue Nutzer wissen, was geht.
const HINT_KEY = 'essen-hints';
const HINTS = [
  { id: 'start-rezept', tab: 'start', sel: '.rcard', t: 'Rezept antippen', s: 'Dort siehst du Zutaten und Schritte. Mit „Einplanen“ kommt es in den Wochenplan, mit ♥ zu deinen Favoriten.' },
  { id: 'plan-ziehen', tab: 'plan', sel: '[data-plan-entry]', t: 'Gerichte verschieben', s: 'Gericht gedrückt halten und auf einen anderen Tag ziehen. Antippen zeigt alles weitere: Kochmodus, Gekocht, Anderes Gericht oder Entfernen.' },
  { id: 'vorrat-wischen', tab: 'vorrat', sel: '.swipe', t: 'Wischen im Vorrat', s: 'Nach links wischen löscht einen Artikel. Nach rechts wischen heißt verdorben. Das zählt im Sparbericht, damit ihr seht, was weggeworfen wird.' },
  { id: 'einkauf-wagen', tab: 'einkauf', sel: '.swipe', t: 'Abhaken heißt: im Wagen', s: 'Abgehakt bleibt erst mal auf der Liste. Mit „Abschließen“ kommt alles in den Vorrat. Nach links wischen löscht einen Artikel.' },
  { id: 'wir-post', tab: 'topf', sel: '[data-act="tg-new"]', t: 'Mitmachen bei Wir', s: 'Mit ＋ postest du ein Foto oder Rezept. Doppelt aufs Bild tippen heißt „Gefällt mir“. Rezepte anderer holst du mit einem Tipp in euren Plan.' },
  { id: 'start-suche', tab: 'start', sel: '[data-act="search"]', t: 'Alles finden', s: 'Mit der Lupe suchst du Rezepte, Zutaten und Vorrat auf einmal. Tippfehler sind egal.' },
  { id: 'start-ansagen', tab: 'start', sel: '[data-act="voice"]', t: 'Einfach ansagen', s: 'Sag zum Beispiel: zwei Gurken und ein Liter Milch. Ich trage es in den Vorrat oder auf die Liste ein.' },
  { id: 'start-fav', tab: 'start', sel: '[data-push="favoriten"]', t: 'Deine Favoriten', s: 'Hier liegen deine Lieblingsgerichte. Jeder in der Familie hat seine eigenen.' },
  { id: 'start-kinder', tab: 'start', sel: '.kids-pill', t: 'Kinder-Modus', s: 'Hier wünscht sich euer Kind mit Bildern ein Essen. Der Wunsch erscheint gelb im Plan, bis ein Erwachsener ja sagt.' },
  { id: 'start-chat', tab: 'start', sel: '[data-act="chat"]', t: 'Frag Tomou', s: 'Fragen rund ums Kochen, Ersatz für eine Zutat oder eine Idee für heute Abend: einfach hier fragen.' },
  { id: 'plan-auto', tab: 'plan', sel: '[data-act="autofill"]', t: 'Woche automatisch füllen', s: 'Ich plane die Woche passend zu eurem Vorrat und Geschmack. Einzelne Gerichte könnt ihr danach tauschen.' },
  { id: 'plan-einkauf', tab: 'plan', sel: '[data-act="plan-to-shop"], [data-act="soon-to-shop"]', t: 'Zutaten auf die Liste', s: 'Was für die geplanten Gerichte fehlt, kommt mit einem Tipp auf die Einkaufsliste.' },
  { id: 'plan-clever', tab: 'plan', sel: '[data-act="toggle-clever"]', t: 'Clever kochen', s: 'Mittags schnelle Gerichte, abends solche, die man am nächsten Tag aufwärmen kann.' },
  { id: 'plan-cheat', tab: 'plan', sel: '[data-act="cheat-day"]', t: 'Cheat Day', s: 'Ein Tag pro Woche ohne Plan und ohne Kalorienzählen. Den Wochentag wählt ihr selbst.' },
  { id: 'plan-kalender', tab: 'plan', sel: '[data-act="export-ics"]', t: 'In den Kalender', s: 'Übertrage den Plan in den Handy-Kalender. Übertragene Gerichte bekommen ein 📆 und kommen nie doppelt.' },
  { id: 'vorrat-foto', tab: 'vorrat', sel: '[data-tab="fotos"]', t: 'Vorrat per Foto', s: 'Fotografiere Kühlschrank oder Einkauf, und die Lebensmittel landen im Vorrat.' },
  { id: 'vorrat-menge', tab: 'vorrat', sel: '[aria-label="weniger"]', t: 'Menge ändern', s: 'Mit Plus und Minus passt du die Menge an, wenn ihr etwas verbraucht habt.' },
  { id: 'vorrat-merk', tab: 'vorrat', sel: '[data-push="merkliste"]', t: 'Merkliste mit Bestpreis', s: 'Lege Dinge wie Kaffee auf die Merkliste. Ich suche jede Woche das beste Angebot.' },
  { id: 'einkauf-abschluss', tab: 'einkauf', sel: '[data-act="finish-shop"]', t: 'Einkauf abschließen', s: 'Nach dem Einkauf hier tippen: Alles Abgehakte kommt in den Vorrat. Oder fotografiere den Kassenzettel, dann übernehme ich auch die Preise.' },
  { id: 'einkauf-plus', tab: 'einkauf', sel: '[data-act="add-shop"]', t: 'Etwas hinzufügen', s: 'Mit Plus setzt du etwas auf die Liste. Die Liste sortiert sich nach Laden und Regal.' },
  { id: 'wir-vollbild', tab: 'topf', sel: '[data-act="tg-reels"]', t: 'Vollbild', s: 'Hier schaust du Posts und Videos bildschirmfüllend und wischst nach oben zum nächsten.' },
  { id: 'wir-mitteilungen', tab: 'topf', sel: '[data-act="tg-notes"]', t: 'Mitteilungen', s: 'Hier siehst du Likes, Kommentare und Antworten. Push-Nachrichten stellst du dort mit der Glocke ein.' },
];
const hintState = () => { try { return JSON.parse(localStorage.getItem(HINT_KEY)) || {}; } catch { return {}; } };
const saveHints = (p) => localStorage.setItem(HINT_KEY, JSON.stringify({ ...hintState(), ...p }));
function maybeHint() {
  const st = hintState();
  if (st.off || ui.stack.length || document.querySelector('.sheet:not(.out), .tour, .kids, .ck, .hint-tip')) return;
  const tour = tourState();
  if (tour.seen == null && !tour.off && !(tour.snooze && Date.now() < tour.snooze)) return; // erst die Einführung anbieten
  const done = st.done || [];
  const ann = modeState().announce;
  if (ann && LATER_TABS[ann]) {
    const u = LATER_TABS[ann];
    const el = document.createElement('div'); el.className = 'hint-tip'; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="ht-t">✨ Neu für dich: ${esc(u.t)}</div><p>${esc(u.s)} Du findest es jetzt unten in der Leiste.</p><div class="ht-b"><button class="link" data-ok>Später</button><button class="btn small" data-go>Ansehen</button></div>`;
    document.body.appendChild(el);
    const close = () => { saveMode({ announce: '' }); el.classList.add('out'); setTimeout(() => el.remove(), 260); };
    el.querySelector('[data-ok]').onclick = close;
    el.querySelector('[data-go]').onclick = () => { close(); go(ann); };
    document.querySelector(`.tabbar [data-tab="${ann}"]`)?.classList.add('tab-new');
    return;
  }
  let h, target;
  for (const x of HINTS) { if (x.tab !== ui.tab || done.includes(x.id)) continue; const el = document.querySelector(`.screen[data-key="tab-${ui.tab}"] :is(${x.sel})`); if (el && el.offsetParent !== null) { h = x; target = el; break; } }
  if (!h) return;
  target.classList.add(target.classList.contains('swipe') ? 'hint-peek' : 'hint-on');
  const el = document.createElement('div'); el.className = 'hint-tip'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="ht-t">💡 ${esc(h.t)}</div><p>${esc(h.s)}</p><div class="ht-b"><button class="link" data-off>Keine Tipps mehr</button><button class="btn small" data-ok>Verstanden</button></div>`;
  document.body.appendChild(el);
  const close = (off) => { saveHints({ done: [...new Set([...(hintState().done || []), h.id])], ...(off ? { off: true } : {}) }); target.classList.remove('hint-on', 'hint-peek'); el.classList.add('out'); setTimeout(() => el.remove(), 260); if (off) toast('Okay, keine Tipps mehr. Die Einführung findest du unter Einstellungen.'); };
  el.querySelector('[data-ok]').onclick = () => close(false);
  el.querySelector('[data-off]').onclick = () => close(true);
}

// ---------------- Familienname, Favoriten, Kinder-Modus ----------------
const PRICE_MODES = {
  auto: { e: '✨', t: 'Referenzpreise übernehmen', s: 'Eure Kassenzettel-Preise zuerst. Wo keiner da ist, nimmt die App einen bekannten Ladenpreis als Referenz. So gibt es immer Kosten.' },
  manual: { e: '✍️', t: 'Preise selbst ergänzen', s: 'Nur eure Preise vom Kassenzettel oder selbst eingetragene. Fehlt einer, steht dort „Preis ergänzen“.' },
  off: { e: '🚫', t: 'Ohne Preise', s: 'Die App zeigt keine Preise, Kosten und Sparbericht an.' },
};
/** Jede Familie entscheidet selbst, woher Preise kommen (auch später unter Familie > Preise). */
function priceModeSheet(first = false) {
  let pick = S.family.priceMode || 'auto';
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">${first ? 'Später' : 'Abbrechen'}</button><h3>Preise</h3><button data-save style="color:var(--blue);font-weight:600">Sichern</button></div>
    <p class="footnote" style="margin:4px 4px 12px">${first ? 'Kurze Frage an eure Familie: ' : ''}Woher sollen die Preise im Vorrat, auf der Einkaufsliste und im Sparbericht kommen? Gilt für die ganze Familie und lässt sich jederzeit unter Familie > Preise ändern.</p>
    <div class="group" data-pm></div>`, (sh) => {
    const draw = () => { sh.querySelector('[data-pm]').innerHTML = Object.entries(PRICE_MODES).map(([k, m]) => `<button class="row pm-row ${pick === k ? 'on' : ''}" data-pm-k="${k}"><span class="pm-e">${m.e}</span><div class="main"><div class="t">${m.t}</div><div class="s">${m.s}</div></div><span class="check ${pick === k ? 'on' : ''}"></span></button>`).join('');
      sh.querySelectorAll('[data-pm-k]').forEach((b) => (b.onclick = () => { pick = b.dataset.pmK; draw(); })); };
    draw();
    sh.querySelector('[data-save]').onclick = () => { closeSheet(); commit((s) => { s.family.priceMode = pick; }); toast(PRICE_MODES[pick].t); if (first) setTimeout(maybeAskTaste, 400); };
  });
}
function familyNameSheet() {
  sheet(`<div class="center" style="font-size:52px;margin-top:6px">🏡</div><h3 class="center" style="margin:4px 0">Wie heißt eure Familie?</h3>
    <p class="footnote center" style="margin-top:0">Jede Familie braucht einen Namen, damit ihr euch bei „Wir“ und im Admin Center erkennt. Ändern geht später unter Einstellungen › Familie.</p>
    <div class="group"><div class="row"><input data-fname placeholder="z. B. Familie Sonnenschein" maxlength="60" style="text-align:left;flex:1" enterkeyhint="done"></div></div>
    <div class="btns"><button class="btn" data-ok disabled>Speichern</button></div>`, (sh) => {
    const i = sh.querySelector('[data-fname]'), b = sh.querySelector('[data-ok]');
    i.oninput = () => { b.disabled = i.value.trim().length < 2; };
    const save = async () => { const v = i.value.trim().slice(0, 60); if (v.length < 2) return; b.disabled = true; try { await C.setFamilyName(v); cloud.household.name = v; closeSheet(); toast(`Willkommen, ${v}!`); setTimeout(() => { ui.tasteAsked = false; maybeAskTaste(); }, 900); } catch (e) { b.disabled = false; toast(e.message); } };
    b.onclick = save; i.onkeydown = (e) => { if (e.key === 'Enter') save(); };
    setTimeout(() => i.focus(), 350);
  });
}

PAGES.favoriten = () => {
  const mode = ui.favMode || 'meine';
  const mine = myFavs().map((id) => L.recipeById(id)).filter(Boolean);
  const people = Object.entries(S.favBy || {}).filter(([, v]) => (v.ids || []).length);
  const legacy = (S.favorites || []).filter((id) => L.recipeById(id));
  const card = (r) => recipeCard({ recipe: r, ...L.recipeMatch(r, S.pantry, S.family.servings) });
  return `<div class="navbar"><button class="back" data-back>Zurück</button><span></span></div>
  <h1 class="largetitle">Favoriten</h1>
  <div class="seg"><span class="thumb" style="left:calc(${mode === 'meine' ? 0 : 50}% + 2px);width:calc(50% - 4px)"></span><button data-act="fav-mode" data-mode="meine">Meine</button><button data-act="fav-mode" data-mode="familie">Ganze Familie</button></div>
  ${mode === 'meine' ? (mine.length ? `<p class="footnote">${mine.length} ${mine.length === 1 ? 'Gericht' : 'Gerichte'}, nur deine. Sie kommen in Vorschlägen öfter dran.</p><div class="rgrid mt">${mine.map(card).join('')}</div>`
      : '<div class="empty-state"><div class="e">♡</div>Noch keine eigenen Favoriten.<br>Im Rezept auf „♡ Mein Favorit“ tippen.<div class="btns"><button class="btn secondary" data-push="rezepte">Rezepte ansehen</button></div></div>')
    : `${people.map(([k, v]) => `<div class="caption">${esc(k === favKey() ? 'Du' : v.name || 'Ohne Namen')} · ${v.ids.length}</div><div class="hscroll">${v.ids.map((id) => L.recipeById(id)).filter(Boolean).map(card).join('')}</div>`).join('')}
       ${legacy.length ? `<div class="caption">Familie (früher gemerkt)</div><div class="hscroll">${legacy.map((id) => card(L.recipeById(id))).join('')}</div>` : ''}
       ${!people.length && !legacy.length ? '<div class="empty-state"><div class="e">♥</div>Noch niemand hat Favoriten gesetzt.</div>' : ''}`}`;
};

const hasKids = () => (S.family.kids || []).length > 0;
const kidName = (id) => (S.family.kids || []).find((k) => k.id === id)?.name || 'Kind';
const KID_COLORS = { blau: ['#e3f2ff', '#cfe6ff', '#4a90d9'], rosa: ['#ffe8f2', '#ffd3e6', '#e0518f'], lila: ['#f1e8ff', '#e2d3ff', '#8e5bd9'], gruen: ['#e6f8e8', '#d0f0d4', '#3f9d52'], gelb: ['#fff7d1', '#ffe9a3', '#c99700'] };
const kidColor = (k) => KID_COLORS[k?.color] || KID_COLORS.gelb;
const KID_EMOJI = ['🧒', '👧', '👦', '👶', '🦄', '🐻', '🐰', '🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐧', '🦖', '🚀', '⚽', '🎀', '🌈', '⭐'];
PAGES.kinder = () => `<div class="navbar"><button class="back" data-back>Zurück</button><span></span></div>
  <h1 class="largetitle">Kinder</h1>
  <div class="caption">Eure Kinder</div>
  <div class="group">${(S.family.kids || []).map((k) => `<button class="row chev" data-act="kid-edit" data-id="${k.id}"><div class="kid-av">${esc(k.emoji || '🧒')}</div><div class="main"><div class="t">${esc(k.name)}</div><div class="s">${S.plan.filter((e) => e.wish?.kid === k.id).length} Wünsche bisher</div></div></button>`).join('')}<button class="row" data-act="kid-add"><div class="ic">＋</div><div class="main" style="color:var(--blue)">Kind hinzufügen</div></button></div>
  <p class="footnote">Im Kinder-Modus suchen sich Kinder per Bild ein Gericht aus. Es erscheint gelb im Wochenplan, bis ein Erwachsener es bestätigt. Erst dann kommen die Zutaten auf die Einkaufsliste.</p>
  ${(S.family.kids || []).length ? '<div class="btns"><button class="btn" data-act="kids-mode">🧒 Kinder-Modus öffnen</button></div>' : ''}
  <p class="footnote">Wünsche gehen frühestens ${Math.max(2, Number(S.settings.shopDays) || 2)} Tage im Voraus (bis zum nächsten Einkauf). Ist alles im Vorrat, auch früher.</p>`;

function kidSheet(id = null) {
  const k = id ? (S.family.kids || []).find((x) => x.id === id) : null;
  let emoji = k?.emoji || '🧒', color = k?.color || 'blau';
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>${k ? 'Kind bearbeiten' : 'Kind hinzufügen'}</h3><button data-ok style="color:var(--blue);font-weight:600">Sichern</button></div>
    <div class="kid-big" data-em style="background:linear-gradient(135deg,${KID_COLORS[color][0]},${KID_COLORS[color][1]})">${emoji}</div>
    <div class="group"><div class="row"><div class="main">Name</div><input data-kname value="${esc(k?.name || '')}" placeholder="Vorname" maxlength="30"></div></div>
    <div class="caption">Farbe im Kinder-Modus</div><div class="kid-colors">${Object.entries(KID_COLORS).map(([n, c]) => `<button data-col="${n}" class="${n === color ? 'on' : ''}" style="background:linear-gradient(135deg,${c[0]},${c[1]});--kc:${c[2]}" aria-label="${n}"></button>`).join('')}</div>
    <div class="caption">Bild</div><div class="kid-emojis">${KID_EMOJI.map((e) => `<button data-e="${e}" class="${e === emoji ? 'on' : ''}">${e}</button>`).join('')}</div>
    ${k ? '<div class="btns"><button class="btn danger" data-del>Entfernen</button></div>' : ''}`, (sh) => {
    sh.querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { color = b.dataset.col; sh.querySelectorAll('[data-col]').forEach((x) => x.classList.toggle('on', x === b)); sh.querySelector('[data-em]').style.background = `linear-gradient(135deg,${KID_COLORS[color][0]},${KID_COLORS[color][1]})`; }));
    sh.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => { emoji = b.dataset.e; sh.querySelector('[data-em]').textContent = emoji; sh.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('on', x === b)); }));
    sh.querySelector('[data-ok]').onclick = () => {
      const name = sh.querySelector('[data-kname]').value.trim().slice(0, 30);
      if (!name) return toast('Bitte einen Namen eingeben');
      closeSheet();
      commit((s) => { s.family.kids ||= []; if (k) Object.assign(s.family.kids.find((x) => x.id === k.id), { name, emoji, color }); else s.family.kids.push({ id: L.uid(), name, emoji, color }); if (s.family.kidName === 'Kind' || !s.family.kidName) s.family.kidName = name; });
      toast(k ? 'Gespeichert' : `${name} kann sich jetzt etwas wünschen`);
    };
    sh.querySelector('[data-del]')?.addEventListener('click', () => { closeSheet(); undoable(`${k.name} entfernt`, (s) => { s.family.kids = (s.family.kids || []).filter((x) => x.id !== k.id); }); });
  });
}

/** Wünsche der Kinder, die ein Erwachsener noch bestätigen muss (Karte auf Start). */
function wishCards() {
  const list = S.plan.filter((e) => e.wish?.status === 'pending' && e.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
  if (!list.length) return '';
  return `<div class="wishes">${list.map((e) => { const r = L.recipeById(e.recipeId); const k = (S.family.kids || []).find((x) => x.id === e.wish.kid); return r ? `<div class="wish-card"><span class="wc-av">${esc(k?.emoji || '🧒')}</span><div class="wc-main"><b>${esc(k?.name || 'Kind')} wünscht sich</b><span>${esc(r.name)}</span><small>${esc(fmtSlot(e.date, e.slot))}</small></div><div class="wc-btns"><button data-act="wish-no" data-entry="${e.id}" aria-label="Ablehnen">✕</button><button class="ok" data-act="wish-ok" data-entry="${e.id}">Okay</button></div></div>` : ''; }).join('')}</div>`;
}
function confirmWish(entryId, ok) {
  const e = S.plan.find((x) => x.id === entryId); if (!e) return;
  const r = L.recipeById(e.recipeId), who = kidName(e.wish?.kid);
  if (!ok) return undoable(`Wunsch von ${who} abgelehnt`, (s) => { s.plan = s.plan.filter((x) => x.id !== entryId); });
  const delta = L.shoppingDelta([{ ...e, wish: null }], S.pantry, S.shopping);
  undoable(delta.length ? `Bestätigt: ${delta.length} Zutaten auf der Einkaufsliste` : `Bestätigt: ${r?.name || 'Gericht'}, alles da`, (s) => {
    const x = s.plan.find((y) => y.id === entryId); x.wish = { ...x.wish, status: 'ok', okBy: member()?.name || '' };
    if (delta.length) s.shopping = L.mergeShopping(s.shopping, delta.map((d) => ({ name: d.name, qty: d.qty, for: [e.recipeId] })), `Wunsch von ${who}`);
  });
  navigator.vibrate?.(12);
}

/** Kinder-Modus: groß, bunt, nur Bilder. Kind wählt sich, dann ein Gericht, dann einen Tag. */
function openKids() {
  const kids = S.family.kids || [];
  if (!kids.length) return push('kinder');
  const st = { kid: kids.length === 1 ? kids[0] : null, r: null, step: kids.length === 1 ? 'food' : 'who', tab: 'mine' };
  document.querySelector('.kids')?.remove();
  const el = document.createElement('div'); el.className = 'kids'; document.body.append(el);
  const minDays = Math.max(2, Number(S.settings.shopDays) || 2);
  const recipes = () => L.rankRecipes(S.pantry, S.family.servings, { meal: 'Hauptgericht', recent: recentIds(), favs: favsAll() }).filter((x) => !(S.avoid || []).includes(x.recipe.id))
    .sort((a, b) => (b.recipe.kid ? 1 : 0) - (a.recipe.kid ? 1 : 0) || b.score - a.score).slice(0, 40);
  // "Für mich": was das Kind schon gewünscht hat, Familien-Favoriten und Kindergerichte. "Ideen": alles andere.
  const mineIds = () => new Set([...S.plan.filter((e) => e.wish?.kid === st.kid?.id).map((e) => e.recipeId), ...favsAll()]);
  const list = () => { const all = recipes(), ids = mineIds(); const mine = all.filter((x) => x.recipe.kid || ids.has(x.recipe.id)); return st.tab === 'mine' && mine.length ? mine : all.filter((x) => st.tab === 'mine' || !(x.recipe.kid || ids.has(x.recipe.id))); };
  const shortN = (n) => n.replace(/\s*\(.*\)\s*$/, '').replace(/\s+(mit|und|in|an)\s.*$/i, '');
  const close = () => { el.classList.add('out'); setTimeout(() => { el.remove(); render(); }, 260); };
  const draw = () => {
    const head = `<div class="kd-top"><button class="kd-exit" data-hold aria-label="Gedrückt halten zum Beenden"><span class="kd-ring"></span>✕</button><span class="kd-title">${st.kid ? `${esc(st.kid.emoji || '🧒')} ${esc(st.kid.name)}` : 'Wer bist du?'}</span>${st.step !== 'who' && kids.length > 1 || st.step === 'day' ? '<button class="kd-back" data-kback aria-label="Zurück">‹</button>' : '<span style="width:52px"></span>'}</div>`;
    let body = '';
    if (st.step === 'who') body = `<h2 class="kd-h">Wer wünscht sich was?</h2><div class="kd-who">${kids.map((k) => `<button data-kid="${k.id}"><span>${esc(k.emoji || '🧒')}</span><b>${esc(k.name)}</b></button>`).join('')}</div>`;
    if (st.step === 'food') body = `<h2 class="kd-h">Worauf hast du Hunger?</h2><div class="kd-tabs"><button data-ktab="mine" class="${st.tab === 'mine' ? 'on' : ''}">⭐ Für mich</button><button data-ktab="ideen" class="${st.tab === 'ideen' ? 'on' : ''}">✨ Ideen</button></div><div class="kd-grid">${list().map((x, i) => { const r = x.recipe; const [c1, c2] = grad(r.id); return `<button data-r="${r.id}" style="--c1:${c1};--c2:${c2};animation-delay:${Math.min(i, 12) * 35}ms"><span class="kd-img"><span>${r.emoji}</span><img data-rimg="${r.id}" alt=""></span><b>${esc(shortN(r.name))}</b>${x.score >= 1 ? '<i class="kd-have">✓ alles da</i>' : ''}${r.kid ? '<i class="kd-star">⭐</i>' : ''}</button>`; }).join('')}</div>`;
    if (st.step === 'day') {
      const r = st.r, full = L.recipeMatch(r, S.pantry, S.family.servings).score >= 1;
      const days = []; let d = today(); for (let n = 0; n < 10; n++) { days.push(d); d = nextDay(d); }
      body = `<div class="kd-pick"><span class="kd-img big" style="--c1:${grad(r.id)[0]};--c2:${grad(r.id)[1]}"><span>${r.emoji}</span><img data-rimg="${r.id}" alt=""></span><b>${esc(shortN(r.name))}</b></div>
        <h2 class="kd-h">Wann möchtest du das essen?</h2>
        <div class="kd-days">${days.map((dd, n) => { const ok = full || n >= minDays; const dt = new Date(dd + 'T12:00'); return `<div class="kd-day ${ok ? '' : 'off'}"><div class="kd-dn"><b>${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : dt.toLocaleDateString('de-DE', { weekday: 'long' })}</b><small>${dt.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}</small></div>${['Mittag', 'Abend'].map((sl) => { const taken = S.plan.find((e) => e.date === dd && e.slot === sl); return `<button data-when="${dd}|${sl}" ${!ok || taken ? 'disabled' : ''}>${sl === 'Mittag' ? '☀️' : '🌙'} ${sl}${taken ? '<small>schon was geplant</small>' : ''}</button>`; }).join('')}</div>`; }).join('')}</div>
        <p class="kd-note">${full ? 'Alles ist da, du darfst sogar heute! 🎉' : `Erst ab ${minDays === 2 ? 'übermorgen' : `in ${minDays} Tagen`}, weil wir noch einkaufen müssen.`}</p>`;
    }
    if (st.step === 'done') body = `<div class="kd-done"><div class="kd-confetti">${[...Array(18)].map((_, i) => `<i style="--a:${i * 20}deg;--c:${['#ffd60a', '#ff9f0a', '#30d158', '#64d2ff', '#ff375f', '#bf5af2'][i % 6]};--d:${(i % 4) * 50}ms"></i>`).join('')}</div><div class="kd-bigemo">${st.r.emoji}</div><h2>Super, ${esc(st.kid.name)}!</h2><p>Dein Wunsch ist gespeichert. Mama oder Papa sagen noch Okay.</p><button class="kd-btn" data-again>Noch was wünschen</button><button class="kd-btn ghost" data-end>Fertig</button></div>`;
    const c = kidColor(st.kid); el.style.setProperty('--k1', c[0]); el.style.setProperty('--k2', c[1]); el.style.setProperty('--k3', c[2]);
    el.innerHTML = head + `<div class="kd-body">${body}</div>${st.step !== 'done' ? '<p class="kd-hint">Zum Beenden ✕ gedrückt halten</p>' : ''}`;
    hydrateImages(el);
    el.querySelectorAll('[data-ktab]').forEach((b) => (b.onclick = () => { st.tab = b.dataset.ktab; navigator.vibrate?.(8); draw(); }));
    el.querySelectorAll('[data-kid]').forEach((b) => (b.onclick = () => { st.kid = kids.find((k) => k.id === b.dataset.kid); st.step = 'food'; navigator.vibrate?.(10); draw(); }));
    el.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { st.r = L.recipeById(b.dataset.r); st.step = 'day'; navigator.vibrate?.(10); draw(); el.querySelector('.kd-body').scrollTop = 0; }));
    el.querySelector('[data-kback]')?.addEventListener('click', () => { st.step = st.step === 'day' ? 'food' : 'who'; draw(); });
    el.querySelectorAll('[data-when]').forEach((b) => (b.onclick = () => {
      const [date, slot] = b.dataset.when.split('|');
      commit((s) => { s.plan.push({ id: L.uid(), date, slot, recipeId: st.r.id, servings: S.family.servings, cooked: false, wish: { kid: st.kid.id, status: 'pending', at: Date.now() }, ...stamp() }); });
      st.step = 'done'; navigator.vibrate?.([20, 40, 20]); draw();
    }));
    el.querySelector('[data-again]')?.addEventListener('click', () => { st.step = 'food'; draw(); });
    el.querySelector('[data-end]')?.addEventListener('click', close);
    // Beenden nur mit gedrückt halten (1,2 s), damit Kinder nicht aus Versehen rausfallen
    const hb = el.querySelector('[data-hold]'); let ht = null;
    const down = () => { hb.classList.add('holding'); ht = setTimeout(() => { navigator.vibrate?.(30); close(); }, 1200); };
    const up = () => { hb.classList.remove('holding'); clearTimeout(ht); };
    hb.addEventListener('pointerdown', down); hb.addEventListener('pointerup', up); hb.addEventListener('pointerleave', up); hb.addEventListener('pointercancel', up);
    hb.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  draw();
  requestAnimationFrame(() => el.classList.add('in'));
}

// ---------------- Gerichte verschieben (gedrückt halten und ziehen) ----------------
const DRAG = { endedAt: 0, active: null };
const rectsOf = () => Object.fromEntries([...document.querySelectorAll('[data-plan-entry]')].map((el) => [el.dataset.planEntry, el.getBoundingClientRect()]));
/** FLIP: Karten gleiten von der alten an die neue Stelle. */
function flip(before, skip = null) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of document.querySelectorAll('[data-plan-entry]')) {
    const id = el.dataset.planEntry, a = before[id]; if (!a || id === skip) continue;
    const b = el.getBoundingClientRect(); const dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1.1)' });
  }
}
/** Eintrag auf Tag/Mahlzeit legen. Belegt? Dann tauschen. Doppelt gekochte Reste wandern mit auf den nächsten Mittag. */
function movePlanEntry(id, date, slot) {
  const a = S.plan.find((x) => x.id === id); if (!a) return;
  if (a.date === date && a.slot === slot) return;
  const b = S.plan.find((x) => x.date === date && x.slot === slot && x.id !== id);
  const ra = L.recipeById(a.recipeId), rb = b && L.recipeById(b.recipeId);
  const before = rectsOf();
  const short = (r) => { const n = (r?.name || 'Gericht').replace(/\s*\(.*\)\s*$/, ''); return n.length > 24 ? `${n.slice(0, 22)}…` : n; };
  undoable(b ? `Getauscht: ${short(ra)} ⇄ ${short(rb)}` : `${short(ra)} → ${fmtSlot(date, slot)}`, (s) => {
    const A = s.plan.find((x) => x.id === id), B = b && s.plan.find((x) => x.id === b.id);
    const leftoverOf = (x) => x?.double ? s.plan.find((y) => y.leftover && y.recipeId === x.recipeId && y.date === nextDay(x.date) && y.slot === 'Mittag') : null;
    const loA = leftoverOf(A), loB = leftoverOf(B);
    const from = { date: A.date, slot: A.slot };
    Object.assign(A, { date, slot }); delete A.cal;
    if (B) { Object.assign(B, from); delete B.cal; }
    for (const [x, lo] of [[A, loA], [B, loB]]) {
      if (!x || !lo) continue;
      const dest = { date: nextDay(x.date), slot: 'Mittag' };
      const occ = s.plan.find((y) => y.date === dest.date && y.slot === dest.slot && y.id !== lo.id && y.id !== x.id);
      if (occ) { Object.assign(occ, { date: lo.date, slot: lo.slot }); delete occ.cal; }
      Object.assign(lo, dest); delete lo.cal;
    }
  });
  requestAnimationFrame(() => flip(before, id));
}

function wireDrag(root) {
  root.querySelectorAll('[data-plan-entry][data-drop]').forEach((el) => {
    if (el.dataset.dragWired) return; el.dataset.dragWired = '1';
    let timer = null, sx = 0, sy = 0, pid = null;
    const cancel = () => { clearTimeout(timer); timer = null; };
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || DRAG.active) return;
      const entry = S.plan.find((x) => x.id === el.dataset.planEntry);
      sx = e.clientX; sy = e.clientY; pid = e.pointerId;
      timer = setTimeout(() => { timer = null; if (entry?.cooked) { toast('Schon gekocht, bleibt an seinem Tag'); navigator.vibrate?.(20); return; } startDrag(el, sx, sy, pid); }, e.pointerType === 'mouse' ? 220 : 380);
    });
    el.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 9) cancel(); });
    el.addEventListener('pointerup', cancel); el.addEventListener('pointercancel', cancel);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}

function startDrag(el, x, y, pointerId) {
  const id = el.dataset.planEntry;
  const r = el.getBoundingClientRect();
  const ghost = el.cloneNode(true); ghost.classList.add('drag-ghost'); ghost.removeAttribute('data-drop');
  Object.assign(ghost.style, { width: `${r.width}px`, height: `${r.height}px`, left: `${r.left}px`, top: `${r.top}px` });
  document.body.append(ghost);
  requestAnimationFrame(() => ghost.classList.add('lift'));
  el.classList.add('drag-src');
  document.body.classList.add('is-dragging');
  document.querySelectorAll('[data-drop]').forEach((t) => t !== el && t.classList.add('drop-ok'));
  navigator.vibrate?.(18);
  const ox = x - r.left, oy = y - r.top;
  const scroller = el.closest('.screen');
  let over = null, lx = x, ly = y, raf = 0;
  DRAG.active = { id };
  const hit = () => {
    ghost.style.visibility = 'hidden';
    const t = document.elementFromPoint(lx, ly)?.closest('[data-drop]');
    ghost.style.visibility = '';
    const target = t && t !== el ? t : null;
    if (target !== over) { over?.classList.remove('drop-hover'); over = target; if (over) { over.classList.add('drop-hover'); navigator.vibrate?.(8); } }
  };
  // Am Rand automatisch weiterscrollen (Seite hoch/runter, Wochenleiste seitlich)
  const auto = () => {
    raf = requestAnimationFrame(auto);
    const H = innerHeight, W = innerWidth, edge = 70;
    if (scroller) { if (ly < edge + 40) scroller.scrollTop -= 10; else if (ly > H - edge - 80) scroller.scrollTop += 10; }
    const hs = el.closest('.wstrip');
    if (hs && ly > hs.getBoundingClientRect().top && ly < hs.getBoundingClientRect().bottom) { if (lx < edge) hs.scrollLeft -= 9; else if (lx > W - edge) hs.scrollLeft += 9; }
    hit();
  };
  raf = requestAnimationFrame(auto);
  const move = (e) => {
    const p = e.touches ? e.touches[0] : e; if (!p) return;
    if (e.cancelable) e.preventDefault();
    lx = p.clientX; ly = p.clientY;
    ghost.style.transform = `translate(${lx - ox - r.left}px, ${ly - oy - r.top}px) scale(1.06) rotate(-2deg)`;
  };
  const end = () => {
    cancelAnimationFrame(raf);
    removeEventListener('touchmove', move, { passive: false }); removeEventListener('pointermove', move);
    removeEventListener('touchend', end); removeEventListener('pointerup', end); removeEventListener('touchcancel', end); removeEventListener('pointercancel', end);
    DRAG.active = null; DRAG.endedAt = Date.now();
    document.body.classList.remove('is-dragging');
    document.querySelectorAll('.drop-ok, .drop-hover').forEach((t) => t.classList.remove('drop-ok', 'drop-hover'));
    const target = over;
    const to = (target || el).getBoundingClientRect();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finish = () => { ghost.remove(); el.classList.remove('drag-src'); if (target) { const [d, sl] = target.dataset.drop.split('|'); movePlanEntry(id, d, sl); } };
    if (reduce) return finish();
    ghost.classList.add('drop');
    ghost.style.transform = `translate(${to.left - r.left + (to.width - r.width) / 2}px, ${to.top - r.top + (to.height - r.height) / 2}px) scale(${target ? 0.96 : 1})`;
    setTimeout(finish, 260);
  };
  addEventListener('touchmove', move, { passive: false }); addEventListener('pointermove', move);
  addEventListener('touchend', end); addEventListener('pointerup', end); addEventListener('touchcancel', end); addEventListener('pointercancel', end);
  try { el.releasePointerCapture?.(pointerId); } catch { /* */ }
}

// ---------------- Sparbericht ----------------
const SAVE_COL = { offer: '#6ee7a0', rescue: '#ffb340', less: '#5ac8fa', waste: '#ff3b30' };
const curYm = () => today().slice(0, 7);
const saveReport = (ym = curYm()) => L.savingsReport({ priceLog: S.priceLog || [], saveLog: S.saveLog || [] }, ym);
const storeName = (k) => STORES[k]?.name || k;

/** Kleine Karte auf Start: Gespart im Monat, mit Mini-Balken der letzten Monate. */
function saveCard() {
  const rp = saveReport();
  const max = Math.max(...rp.hist.map((h) => h.total), 0.01);
  const anyData = (S.priceLog || []).some((x) => x.src === 'bon') || (S.saveLog || []).length;
  if (!anyData) return `<button class="savecard empty" data-push="sparen"><span class="sv-ic">💶</span><span class="sv-main"><b>Sparbericht</b><small>Seht jeden Monat, was ihr durch Angebote und weniger Wegwerfen spart</small></span><span class="sv-chev">›</span></button>`;
  return `<button class="savecard" data-push="sparen"><span class="sv-main"><small>Gespart im ${esc(L.monthName(rp.ym))}</small><b class="sv-num">${eur(rp.total)}</b>${rp.wasteEur ? `<small class="sv-w">${eur(rp.wasteEur)} weggeworfen</small>` : rp.rescueEur ? `<small>davon ${eur(rp.rescueEur)} gerettet</small>` : ''}</span>
    <span class="sv-bars" aria-hidden="true">${rp.hist.map((h, i) => `<i style="height:${Math.max(6, Math.round(h.total / max * 100))}%;${i === rp.hist.length - 1 ? 'background:#fff' : ''}"></i>`).join('')}</span><span class="sv-chev">›</span></button>`;
}

function donut(parts, size = 168, stroke = 18) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const sum = parts.reduce((t, p) => t + p.v, 0);
  let off = 0;
  const gap = parts.filter((p) => p.v > 0).length > 1 ? 4 : 0;
  const segs = sum > 0 ? parts.filter((p) => p.v > 0).map((p) => { const len = Math.max(0, p.v / sum * c - gap); const s = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${p.c}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}" class="dn-seg"/>`; off += p.v / sum * c; return s; }).join('') : '';
  return `<svg class="donut" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="${stroke}"/>${segs}</svg>`;
}

PAGES.sparen = () => {
  const ym = ui.saveYm || curYm();
  const rp = saveReport(ym);
  const isNow = ym === curYm();
  const max = Math.max(...rp.hist.map((h) => h.total), 0.01);
  const top = (() => { const cnt = {}; for (const h of S.history || []) if (h.recipeId) cnt[h.recipeId] = (cnt[h.recipeId] || 0) + 1; const id = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0]; return id ? L.recipeById(id) : L.recipeById('nudeln-tomate') || null; })();
  const pp = top ? L.recipeCost(top, 1, priceOpts()).perPortion : 0;
  const equiv = top && pp > 0.3 && rp.total >= pp ? `Das sind etwa <b>${Math.floor(rp.total / pp)} Portionen ${esc(top.name.replace(/\s*\(.*\)\s*$/, ''))}</b>.` : '';
  const parts = [{ k: 'offer', t: 'Angebote & Rabatte', s: 'laut Kassenzettel', v: rp.offerEur, c: SAVE_COL.offer }, { k: 'rescue', t: 'Gerettet', s: 'Bald-Verderbliches verbraucht', v: rp.rescueEur, c: SAVE_COL.rescue }, { k: 'less', t: 'Weniger weggeworfen', s: rp.hasPrev ? `als im ${L.monthName(L.monthShift(ym, -1))}` : 'ab dem 2. Monat', v: rp.lessWaste, c: SAVE_COL.less }];
  const row = (ic, t, s, val, cls = '') => `<div class="row"><div class="ic">${ic}</div><div class="main"><div class="t">${t}</div>${s ? `<div class="s">${s}</div>` : ''}</div><span class="val sv-val ${cls}">${val}</span></div>`;
  const wasteTrend = rp.hasPrev ? (rp.wasteEur < rp.prevWasteEur ? `<span class="sv-good">↓ ${eur(rp.prevWasteEur - rp.wasteEur)} weniger als im ${esc(L.monthName(L.monthShift(ym, -1)))}</span>` : rp.wasteEur > rp.prevWasteEur ? `<span class="sv-bad">↑ ${eur(rp.wasteEur - rp.prevWasteEur)} mehr als im ${esc(L.monthName(L.monthShift(ym, -1)))}</span>` : 'Genauso viel wie im Vormonat') : '';
  return `<div class="navbar"><button class="back" data-back>Zurück</button><span class="title">Sparbericht</span><button class="action" data-act="save-share" aria-label="Teilen"><svg viewBox="0 0 24 24" class="i"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
  <section class="svhero">
    <div class="sv-month"><button data-act="save-month" data-d="-1" aria-label="Vormonat">‹</button><span>${esc(L.monthName(ym, true))}</span><button data-act="save-month" data-d="1" ${isNow ? 'disabled' : ''} aria-label="Nächster Monat">›</button></div>
    <div class="sv-ring">${donut(parts.map((p) => ({ v: p.v, c: p.c })))}<div class="sv-center"><small>${isNow ? 'bisher gespart' : 'gespart'}</small><b class="sv-count" data-to="${rp.total}">${eur(rp.total)}</b></div></div>
    ${equiv ? `<p class="sv-equiv">${equiv}</p>` : rp.empty ? '<p class="sv-equiv">Noch nichts gebucht in diesem Monat.</p>' : ''}
    <div class="sv-legend">${parts.map((p) => `<div><i style="background:${p.c}"></i><span>${p.t}<small>${esc(p.s)}</small></span><b>${eur(p.v)}</b></div>`).join('')}</div>
  </section>
  <div class="caption">Letzte 6 Monate</div>
  <div class="card sv-chart">${rp.hist.map((h) => `<button data-act="save-goto" data-ym="${h.ym}" class="${h.ym === ym ? 'on' : ''}"><span class="sv-amt">${h.total >= 1 ? Math.round(h.total) + ' €' : h.total > 0 ? eur(h.total) : ''}</span><span class="sv-col"><i style="height:${Math.max(3, Math.round(h.total / max * 100))}%"></i></span><small>${esc(L.monthName(h.ym).slice(0, 3))}</small></button>`).join('')}</div>
  <p class="footnote center">Dieses Jahr bisher: <b>${eur(rp.yearTotal)}</b> gespart</p>

  ${rp.offers.length ? `<div class="caption">Beste Schnäppchen</div><div class="group">${rp.offers.slice(0, 8).map((x) => row(prodIcon(x.name, true), esc(x.name), `${esc(storeName(x.store))} · ${x.n > 1 ? `${x.n}× ` : ''}${eur(x.paid)}${x.ref ? ` statt ${eur(x.ref)}` : ''}${x.how === 'rabatt' ? ' · Rabatt' : ''}`, `−${eur(x.eur)}`, 'good')).join('')}${rp.offers.length > 8 ? `<div class="row"><div class="main s">und ${rp.offers.length - 8} weitere</div></div>` : ''}</div>` : ''}

  ${rp.rescued.length ? `<div class="caption">Vor dem Verderben gerettet</div><div class="group">${rp.rescued.slice(0, 8).map((x) => { const r = x.recipeId && L.recipeById(x.recipeId); return row(prodIcon(x.name, true), esc(x.name), `${L.fmtQty(x.qty, x.unit)}${r ? ` für ${esc(r.name)}` : ''}${x.left != null ? ` · ${x.left <= 0 ? 'war schon fällig' : x.left === 1 ? 'noch 1 Tag' : `noch ${x.left} Tage`}` : ''}`, `+${eur(x.eur)}`, 'warm'); }).join('')}</div>` : ''}

  <div class="caption">Weggeworfen</div>
  ${rp.wasted.length ? `<div class="group">${rp.wasted.slice(0, 8).map((x) => row(prodIcon(x.name, true), esc(x.name), `${L.fmtQty(x.qty, x.unit)} · ${fmtDay(x.date)}`, eur(x.eur), 'bad')).join('')}<div class="row"><div class="main"><div class="t">Zusammen ${eur(rp.wasteEur)}</div><div class="s">${wasteTrend}</div></div></div></div>`
    : `<div class="card sv-none"><b>${rp.hasPrev && rp.prevWasteEur ? 'Nichts weggeworfen 👏' : 'Nichts gebucht'}</b><p>Wenn mal etwas schlecht wird: im Vorrat antippen und „Weggeworfen“ wählen. So seht ihr, ob es weniger wird.</p></div>`}
  ${rp.oftenWasted.length ? `<div class="card sv-tip"><b>💡 ${esc(rp.oftenWasted[0].name)} landet öfter im Müll</b><p>${rp.oftenWasted[0].n}× weggeworfen. Kleinere Packung kaufen oder in den ersten zwei Tagen nach dem Einkauf einplanen. Die App schlägt Gerichte mit Bald-Verderblichem automatisch weiter oben vor.</p></div>` : ''}

  ${rp.empty && isNow ? `<div class="caption">So füllt sich der Bericht</div><div class="group">
    <button class="row chev" data-tab="einkauf"><div class="ic">🧾</div><div class="main"><div class="t">Kassenzettel fotografieren</div><div class="s">Rabatte und Preise unter Normalpreis zählen als Ersparnis</div></div></button>
    <button class="row chev" data-tab="vorrat"><div class="ic">⏳</div><div class="main"><div class="t">Bald-Verderbliches kochen</div><div class="s">Was kurz vor dem Ablauf verbraucht wird, gilt als gerettet</div></div></button>
    <button class="row chev" data-tab="vorrat"><div class="ic">🗑️</div><div class="main"><div class="t">Weggeworfenes buchen</div><div class="s">Im Vorrat antippen, „Weggeworfen“ wählen</div></div></button></div>` : ''}
  <details class="sv-how"><summary>So rechnet die App</summary><p><b>Angebote:</b> Rabattzeilen vom Kassenzettel zählen genau. Ohne Rabattzeile zählt, was mindestens 8 % unter dem üblichen Ladenpreis lag (Schätzpreise der App). <b>Gerettet:</b> Wert der Zutaten, die höchstens 2 Tage vor dem Verderben gekocht oder verbraucht wurden. <b>Weniger weggeworfen:</b> Unterschied zum Vormonat, wenn es weniger war. Werte in Euro sind Schätzungen über den günstigsten eurer Läden.</p></details>`;
};

/** Teilbild (1080×1350) fürs Handy: Monat, Summe, drei Teile. */
async function saveShareImage(rp) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0f5132'); bg.addColorStop(1, '#1f8a52'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(W - 120 + i * 10, 160 + i * 40, 260 - i * 30, 0, 7); g.fill(); }
  const font = (w, s) => `${w} ${s}px ui-rounded, "SF Pro Rounded", -apple-system, system-ui, sans-serif`;
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = font(600, 44); g.fillText(`Unser Sparbericht · ${L.monthName(rp.ym, true)}`, 80, 150);
  g.fillStyle = '#fff'; g.font = font(800, 190); g.fillText(eur(rp.total), 72, 380);
  g.font = font(600, 52); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillText('gespart mit dem Essensplaner', 80, 470);
  const parts = [['Angebote & Rabatte', rp.offerEur, '#7ee2a8'], ['Gerettet', rp.rescueEur, '#ffc46b'], ['Weniger weggeworfen', rp.lessWaste, '#8cc8ff']];
  const sum = parts.reduce((t, p) => t + p[1], 0) || 1;
  let x = 80; const bw = W - 160;
  for (const [, v, c] of parts) { const w = v / sum * bw; g.fillStyle = c; g.beginPath(); g.roundRect(x, 560, Math.max(0, w - 6), 46, 23); g.fill(); x += w; }
  parts.forEach(([t, v, c], i) => { const y = 720 + i * 130; g.fillStyle = c; g.beginPath(); g.arc(104, y - 18, 22, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = font(600, 50); g.fillText(t, 150, y); g.font = font(800, 56); const s = eur(v); g.fillText(s, W - 80 - g.measureText(s).width, y); });
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = font(500, 40); g.fillText(`Dieses Jahr: ${eur(rp.yearTotal)}`, 80, H - 110);
  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}

// ---------------- Kochmodus ----------------
const SPK_ON = '<svg viewBox="0 0 24 24" class="i"><path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', SPK_OFF = '<svg viewBox="0 0 24 24" class="i"><path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="m16 9 5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', MIC_I = '<svg viewBox="0 0 24 24" class="i"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const CK = { timers: [], tick: 0, audio: null, alarmOn: false };
const fmtClock = (s) => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const fmtDur = (sec) => sec >= 3600 ? `${String(Math.round(sec / 360) / 10).replace('.', ',')} Std` : sec >= 60 ? `${Math.round(sec / 60)} Min` : `${sec} Sek`;

function beep() {
  try {
    CK.audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const a = CK.audio, t = a.currentTime;
    [0, 0.22, 0.44].forEach((d, i) => { const o = a.createOscillator(), v = a.createGain(); o.type = 'sine'; o.frequency.value = i === 2 ? 1175 : 880; v.gain.setValueAtTime(0.0001, t + d); v.gain.exponentialRampToValueAtTime(0.5, t + d + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18); o.connect(v).connect(a.destination); o.start(t + d); o.stop(t + d + 0.2); });
  } catch { /* ohne Ton */ }
}

/** „Jetzt kochen“: fehlt etwas, erst fragen (Alternativen oder trotzdem), sonst gleich in den Kochmodus. */
function cookNow(recipeId, { entryId = null } = {}) {
  const e = entryId ? S.plan.find((x) => x.id === entryId) : null;
  const r0 = L.recipeById(recipeId); if (!r0) return;
  const swap = e?.swap || S.recipeSwap?.[recipeId] || null;
  const sv = e?.servings || ui.servings?.[recipeId] || S.family.servings;
  const m = L.recipeMatch(L.withSwap(r0, swap), S.pantry, sv);
  if (!m.missing.length) return openCook(recipeId, { servings: sv, entryId, swap });
  sheet(`<h3 class="center" style="margin-top:8px">${esc(r0.emoji)} ${esc(r0.name)}</h3>
    <p class="footnote center" style="margin-top:0">${m.missing.length === 1 ? 'Eine Zutat fehlt' : `${m.missing.length} Zutaten fehlen`}:</p>
    <div class="group">${m.missing.map((x) => `<button class="row chev" data-alt="${esc(x.name)}"><div class="ic">${prodIcon(x.name, true)}</div><div class="main"><div class="t">${esc(x.name)}</div><div class="s">${L.altsFor(r0, x.name, S.pantry).alts.some((a) => a.have) ? 'Ersatz im Vorrat, antippen' : 'Alternativen ansehen'}</div></div><span class="val miss">${x.have ? 'zu wenig' : 'fehlt'}</span></button>`).join('')}</div>
    <div class="btns"><button class="btn" data-go>▶ Trotzdem kochen</button><button class="btn secondary" data-close>Abbrechen</button></div>`, (sh) => {
    sh.querySelector('[data-go]').onclick = () => { closeSheet(true); openCook(recipeId, { servings: sv, entryId, swap }); };
    sh.querySelectorAll('[data-alt]').forEach((b) => (b.onclick = () => { closeSheet(true); push('rezept', recipeId); setTimeout(() => ACT['ing-alt']?.({ dataset: { id: recipeId, name: b.dataset.alt } }), 350); }));
  });
}

function openCook(recipeId, { servings = null, entryId = null, swap = null } = {}) {
  const entry = entryId ? S.plan.find((x) => x.id === entryId) : null;
  const sw = swap || entry?.swap || S.recipeSwap?.[recipeId] || null;
  const r = L.withSwap(L.recipeById(recipeId), sw);
  if (!r) return;
  const st = { i: 0, sv: servings || entry?.servings || ui.servings?.[recipeId] || S.family.servings, got: new Set(), listen: false, speak: false, rec: null, lock: null, vid: null, heard: '', lastCmd: 0, expanded: null };
  const pages = r.steps.length + 2; // Bereitlegen, Schritte, Fertig
  const kidStep = r.steps.findIndex((s) => /kind/i.test(s));
  document.querySelector('.ck')?.remove();
  const el = document.createElement('div'); el.className = 'ck'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Kochmodus ${r.name}`);
  document.body.append(el);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const [c1, c2] = grad(r.id);

  const ingList = () => L.ingOf(r, null).map(([n, q]) => ({ name: n, qty: L.needQty(n, q, st.sv), unit: L.unitOf(n) }));
  const stepHtml = (s, k) => {
    const timers = L.stepTimers(s), ings = L.stepIngredients(s, r.ing, st.sv);
    return `<section class="ck-page ck-step" data-p="${k + 1}"><div class="ck-in">
      <div class="ck-no">Schritt ${k + 1} <span>von ${r.steps.length}</span></div>
      <p class="ck-text">${esc(s)}</p>
      ${ings.length ? `<div class="ck-ings">${ings.map((x) => `<span>${prodIcon(x.name)}<b>${L.fmtQty(x.qty, x.unit)}</b> ${esc(x.name)}</span>`).join('')}</div>` : ''}
      ${timers.map((t) => `<button class="ck-tbtn" data-start="${t.sec}" data-label="${esc(t.label)}"><span class="ck-tic">⏱</span><span><b>${fmtDur(t.sec)}</b> ${esc(t.label)}</span><span class="ck-go">Start</span></button>`).join('')}
      ${k === kidStep ? `<div class="ck-kid">⭐ ${esc(r.kidTip || '')}</div>` : ''}
    </div></section>`;
  };
  const introHtml = () => `<section class="ck-page ck-intro" data-p="0"><div class="ck-in">
      <div class="ck-hero" style="--c1:${c1};--c2:${c2}"><span>${r.emoji}</span><img data-rimg="${r.id}" alt=""></div>
      <h2 class="ck-name">${esc(r.name)}</h2>
      <div class="ck-facts"><span>⏱ ${r.time} Min</span><span>🔥 ${r.kcal} kcal</span><span>${r.steps.length} Schritte</span></div>
      <div class="ck-serv"><span>Portionen</span><div class="stepper"><button data-sv="-0.5" aria-label="weniger">−</button><span>${String(st.sv).replace('.', ',')}</span><button data-sv="0.5" aria-label="mehr">+</button></div></div>
      <div class="ck-sub">Bereitlegen <small>antippen zum Abhaken</small></div>
      <div class="ck-mise">${ingList().map((x) => `<button class="${st.got.has(x.name) ? 'on' : ''}" data-got="${esc(x.name)}"><span class="ck-chk"></span>${prodIcon(x.name)}<span class="ck-mn">${esc(x.name)}</span><b>${L.fmtQty(x.qty, x.unit)}</b></button>`).join('')}</div>
      ${r.device ? `<div class="ck-note">🔧 ${esc(r.device)}</div>` : ''}
      ${SR ? '<div class="ck-note">🎙️ Tipp: Mikrofon oben antippen und mit „weiter“, „zurück“, „nochmal“ oder „Timer“ steuern. Hände bleiben sauber.</div>' : ''}
    </div></section>`;
  const endHtml = () => `<section class="ck-page ck-end" data-p="${pages - 1}"><div class="ck-in">
      <div class="ck-burst" aria-hidden="true">${[...Array(14)].map((_, i) => `<i style="--a:${i * 360 / 14}deg;--d:${(i % 3) * 60}ms;--c:${['#ffd60a', '#ff9f0a', '#30d158', '#64d2ff', '#ff375f'][i % 5]}"></i>`).join('')}</div>
      <div class="ck-done">🍽️</div><h2>Fertig!</h2><p>Guten Appetit${S.family.kidName && S.family.kidName !== 'Kind' ? `, auch an ${esc(S.family.kidName)}` : ''}!</p>
      <button class="btn" data-ck="booked">Gekocht – Vorrat abziehen</button>
      ${cloudEnabled && cloud.user && C.social?.status === 'active' ? '<button class="btn secondary ck-sec" data-ck="post">📷 Foto bei „Wir“ posten</button>' : ''}
      <button class="btn secondary ck-sec" data-ck="close">Schließen</button>
    </div></section>`;

  const timerDock = () => CK.timers.map((t) => {
    const left = t.paused ? t.left : (t.end - Date.now()) / 1000;
    const p = Math.max(0, Math.min(1, 1 - left / t.total));
    return `<div class="ck-timer ${t.done ? 'done' : ''} ${t.paused ? 'paused' : ''}" data-tid="${t.id}"><button class="ck-tmain" data-tt="${t.id}" style="--p:${p * 360}deg"><span class="ck-ring"></span><span class="ck-tl"><b>${t.done ? 'Fertig!' : fmtClock(left)}</b><small>${esc(t.label)}</small></span></button>
      ${st.expanded === t.id || t.done ? `<span class="ck-tact">${t.done ? `<button data-tstop="${t.id}">Aus</button>` : `<button data-tplus="${t.id}">+1</button><button data-tpause="${t.id}">${t.paused ? '▶' : '❚❚'}</button><button data-tstop="${t.id}" aria-label="Timer löschen">✕</button>`}</span>` : ''}</div>`;
  }).join('');

  const draw = () => {
    el.innerHTML = `<div class="ck-bg" style="--c1:${c1};--c2:${c2}"></div>
    <div class="ck-top"><div class="ck-prog">${[...Array(pages)].map((_, i) => `<i class="${i < st.i ? 'done' : i === st.i ? 'cur' : ''}"></i>`).join('')}</div>
      <div class="ck-bar"><button class="ck-x" data-ck="x" aria-label="Kochmodus schließen">✕</button><span class="ck-title">${esc(r.name)}</span>
      <span class="ck-tools"><button class="ck-tool ${st.speak ? 'on' : ''}" data-ck="speak" aria-label="Vorlesen" aria-pressed="${st.speak}">${st.speak ? SPK_ON : SPK_OFF}</button>${SR ? `<button class="ck-tool ${st.listen ? 'on rec' : ''}" data-ck="mic" aria-label="Sprachsteuerung" aria-pressed="${st.listen}">${MIC_I}</button>` : ''}</span></div></div>
    <div class="ck-track">${introHtml()}${r.steps.map(stepHtml).join('')}${endHtml()}</div>
    <div class="ck-heard ${st.listen ? 'show' : ''}">${st.listen ? `<span class="ck-wave"><i></i><i></i><i></i></span>${st.heard ? `„${esc(st.heard)}“` : 'Ich höre zu: „weiter“, „zurück“, „nochmal“, „Timer“'}` : ''}</div>
    <div class="ck-dock">${timerDock()}</div>
    <div class="ck-nav ${st.i === 0 ? 'first' : st.i === pages - 1 ? 'last' : ''}"><button class="ck-prev" data-ck="prev" ${st.i === 0 ? 'disabled' : ''}>‹ Zurück</button><button class="ck-next" data-ck="next">${st.i === 0 ? 'Los geht’s' : st.i === pages - 2 ? 'Fertig' : st.i === pages - 1 ? 'Schließen' : 'Weiter ›'}</button></div>`;
    hydrateImages(el);
    const tr = el.querySelector('.ck-track');
    tr.scrollLeft = st.i * tr.clientWidth;
    let t0;
    tr.onscroll = () => { clearTimeout(t0); t0 = setTimeout(() => { const i = Math.round(tr.scrollLeft / tr.clientWidth); if (i !== st.i) setStep(i, false); }, 90); };
    wire();
  };
  const softDraw = () => { // nur Kopf, Leiste, Dock und Höre-Zeile, ohne die Seiten neu zu bauen (Scroll bleibt)
    el.querySelectorAll('.ck-prog i').forEach((x, i) => (x.className = i < st.i ? 'done' : i === st.i ? 'cur' : ''));
    const nx = el.querySelector('.ck-next'); if (nx) nx.textContent = st.i === 0 ? 'Los geht’s' : st.i === pages - 2 ? 'Fertig' : st.i === pages - 1 ? 'Schließen' : 'Weiter ›';
    const pv = el.querySelector('.ck-prev'); if (pv) pv.disabled = st.i === 0;
    el.querySelector('.ck-nav')?.classList.toggle('first', st.i === 0);
    el.querySelector('.ck-nav')?.classList.toggle('last', st.i === pages - 1);
    dock();
  };
  const dock = () => { const d = el.querySelector('.ck-dock'); if (d) { d.innerHTML = timerDock(); wireDock(); } };
  const heard = () => { const h = el.querySelector('.ck-heard'); if (h) { h.className = `ck-heard ${st.listen ? 'show' : ''}`; h.innerHTML = st.listen ? `<span class="ck-wave"><i></i><i></i><i></i></span>${st.heard ? `„${esc(st.heard)}“` : 'Ich höre zu: „weiter“, „zurück“, „nochmal“, „Timer“'}` : ''; } };

  const say = (text) => {
    if (!('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 1;
      const v = speechSynthesis.getVoices().find((x) => x.lang?.startsWith('de')); if (v) u.voice = v;
      if (st.rec) { st.pausedForSpeech = true; try { st.rec.abort(); } catch { /* */ } }
      u.onend = u.onerror = () => { st.pausedForSpeech = false; if (st.listen) startRec(); };
      speechSynthesis.speak(u);
    } catch { /* ohne Vorlesen */ }
  };
  const readStep = () => {
    if (st.i === 0) say(`${r.name}. Legt bereit: ${ingList().map((x) => `${L.fmtQty(x.qty, x.unit).replace('Stk', 'Stück')} ${x.name}`).join(', ')}.`);
    else if (st.i === pages - 1) say('Fertig! Guten Appetit.');
    else say(`Schritt ${st.i}. ${r.steps[st.i - 1]}`);
  };
  const setStep = (i, scroll = true) => {
    i = Math.max(0, Math.min(pages - 1, i));
    const changed = i !== st.i; st.i = i;
    if (scroll) { const tr = el.querySelector('.ck-track'); tr.scrollTo({ left: i * tr.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    softDraw();
    if (changed && (st.speak || st.listen)) readStep();
    if (changed && i === pages - 1) { el.querySelector('.ck-end')?.classList.remove('go'); requestAnimationFrame(() => el.querySelector('.ck-end')?.classList.add('go')); navigator.vibrate?.([30, 40, 30]); }
  };

  // Timer
  const addTimer = (sec, label) => {
    CK.audio ||= (() => { try { return new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } })();
    CK.audio?.resume?.();
    const t = { id: L.uid(), label, total: sec, end: Date.now() + sec * 1000, done: false, paused: false, left: sec };
    CK.timers.push(t); dock(); toast(`⏱ ${fmtDur(sec)} ${label} läuft`);
    runTick();
  };
  const runTick = () => {
    if (CK.tick) return;
    CK.tick = setInterval(() => {
      let ring = false;
      for (const t of CK.timers) if (!t.done && !t.paused && t.end <= Date.now()) { t.done = true; ring = true; say(`${t.label} ist fertig.`); navigator.vibrate?.([300, 120, 300, 120, 300]); }
      if (CK.timers.some((t) => t.done)) { if (ring || Date.now() % 2000 < 260) beep(); }
      if (!document.body.contains(el) || !CK.timers.length) { clearInterval(CK.tick); CK.tick = 0; return; }
      // nur Zeiten aktualisieren
      for (const t of CK.timers) { const b = el.querySelector(`[data-tt="${t.id}"]`); if (!b) { dock(); break; } const left = t.paused ? t.left : (t.end - Date.now()) / 1000; b.style.setProperty('--p', `${Math.max(0, Math.min(1, 1 - left / t.total)) * 360}deg`); b.querySelector('b').textContent = t.done ? 'Fertig!' : fmtClock(left); if (t.done && !b.parentElement.classList.contains('done')) dock(); }
    }, 250);
  };
  const stopAlarm = () => { const n = CK.timers.length; CK.timers = CK.timers.filter((t) => !t.done); if (n !== CK.timers.length) dock(); };
  const wireDock = () => {
    el.querySelectorAll('[data-tt]').forEach((b) => (b.onclick = () => { const t = CK.timers.find((x) => x.id === b.dataset.tt); if (t?.done) return stopAlarm(); st.expanded = st.expanded === b.dataset.tt ? null : b.dataset.tt; dock(); }));
    el.querySelectorAll('[data-tplus]').forEach((b) => (b.onclick = () => { const t = CK.timers.find((x) => x.id === b.dataset.tplus); if (!t) return; if (t.paused) t.left += 60; else t.end += 60000; t.total += 60; dock(); }));
    el.querySelectorAll('[data-tpause]').forEach((b) => (b.onclick = () => { const t = CK.timers.find((x) => x.id === b.dataset.tpause); if (!t) return; if (t.paused) { t.end = Date.now() + t.left * 1000; t.paused = false; } else { t.left = (t.end - Date.now()) / 1000; t.paused = true; } dock(); }));
    el.querySelectorAll('[data-tstop]').forEach((b) => (b.onclick = () => { CK.timers = CK.timers.filter((x) => x.id !== b.dataset.tstop); st.expanded = null; dock(); }));
  };

  // Sprache
  const COMMANDS = [
    [/\b(stopp?|stop|ruhe|alarm aus|aus)\b/, () => { if (CK.timers.some((t) => t.done)) { stopAlarm(); return true; } return false; }],
    [/\b(weiter|nächste[rnms]?|vorwärts|next|okay weiter)\b/, () => { if (st.i < pages - 1) setStep(st.i + 1); return true; }],
    [/\b(zurück|vorherige[rnms]?|davor)\b/, () => { setStep(st.i - 1); return true; }],
    [/\b(timer|wecker|stell|starte)\b/, () => { const s = st.i > 0 && st.i < pages - 1 ? L.stepTimers(r.steps[st.i - 1])[0] : null; if (s) addTimer(s.sec, s.label); else say('In diesem Schritt gibt es keine Zeit.'); return true; }],
    [/\b(zutaten|was brauch)/, () => { const ings = st.i > 0 && st.i < pages - 1 ? L.stepIngredients(r.steps[st.i - 1], r.ing, st.sv) : ingList(); say(ings.length ? ings.map((x) => `${L.fmtQty(x.qty, x.unit).replace('Stk', 'Stück')} ${x.name}`).join(', ') : 'Keine Zutaten in diesem Schritt.'); return true; }],
    [/\b(nochmal|noch mal|wiederhol|vorlesen|lies)/, () => { readStep(); return true; }],
  ];
  const onSpeech = (text, final) => {
    const t = text.toLowerCase().trim(); if (!t) return;
    st.heard = text.trim().split(' ').slice(-6).join(' '); heard();
    if (Date.now() - st.lastCmd < 1400) return;
    for (const [re, fn] of COMMANDS) if (re.test(t) && fn()) { st.lastCmd = Date.now(); navigator.vibrate?.(15); el.querySelector('.ck-heard')?.classList.add('hit'); setTimeout(() => el.querySelector('.ck-heard')?.classList.remove('hit'), 500); try { st.rec?.abort(); } catch { /* */ } return; }
    if (final) setTimeout(() => { if (st.heard === text.trim().split(' ').slice(-6).join(' ')) { st.heard = ''; heard(); } }, 2500);
  };
  const startRec = () => {
    if (!SR || !st.listen || st.pausedForSpeech || !document.body.contains(el)) return;
    try {
      const rec = new SR(); st.rec = rec;
      rec.lang = 'de-DE'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
      rec.onresult = (e) => { const res = e.results[e.results.length - 1]; onSpeech(res[0].transcript, res.isFinal); };
      rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { st.listen = false; st.rec = null; toast('Mikrofon nicht erlaubt. In den iPhone-Einstellungen bei Safari erlauben.'); draw(); } };
      rec.onend = () => { if (st.rec === rec) st.rec = null; if (st.listen && !st.pausedForSpeech) setTimeout(startRec, 250); };
      rec.start();
    } catch { setTimeout(startRec, 600); }
  };

  // Bildschirm anlassen: Wake Lock, sonst ein stummes Mini-Video in Schleife (älteres iOS)
  const keepAwake = async () => {
    try { if ('wakeLock' in navigator) { st.lock = await navigator.wakeLock.request('screen'); return; } } catch { /* Fallback */ }
    if (!st.vid) { const v = document.createElement('video'); v.src = 'assets/wach.mp4'; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;bottom:0;left:0'; el.append(v); st.vid = v; }
    st.vid.play().catch(() => {});
  };
  const onVis = () => { if (document.visibilityState === 'visible' && document.body.contains(el)) keepAwake(); };
  document.addEventListener('visibilitychange', onVis);

  const close = (force = false) => {
    if (!force && CK.timers.some((t) => !t.done)) {
      return sheet(`<h3 class="center" style="margin-top:8px">Timer laufen noch</h3><p class="footnote center">Beim Schließen werden ${CK.timers.length === 1 ? 'der Timer' : `${CK.timers.length} Timer`} beendet.</p><div class="btns"><button class="btn danger" data-ok>Schließen und Timer beenden</button><button class="btn secondary" data-close>Weiterkochen</button></div>`, (s2) => { s2.querySelector('[data-ok]').onclick = () => { closeSheet(true); close(true); }; });
    }
    st.listen = false; try { st.rec?.abort(); } catch { /* */ }
    try { speechSynthesis.cancel(); } catch { /* */ }
    try { st.lock?.release(); } catch { /* */ }
    st.vid?.pause();
    CK.timers = []; clearInterval(CK.tick); CK.tick = 0;
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('keydown', onKey);
    el.classList.add('out'); setTimeout(() => el.remove(), 260);
  };
  const onKey = (e) => { if (e.key === 'ArrowRight') setStep(st.i + 1); else if (e.key === 'ArrowLeft') setStep(st.i - 1); else if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);

  const wire = () => {
    el.querySelectorAll('[data-ck]').forEach((b) => (b.onclick = () => {
      const k = b.dataset.ck;
      if (k === 'x' || k === 'close') close();
      else if (k === 'prev') setStep(st.i - 1);
      else if (k === 'next') { if (st.i === pages - 1) close(); else setStep(st.i + 1); }
      else if (k === 'speak') { st.speak = !st.speak; b.classList.toggle('on', st.speak); b.innerHTML = st.speak ? SPK_ON : SPK_OFF; b.setAttribute('aria-pressed', st.speak); if (st.speak) readStep(); else try { speechSynthesis.cancel(); } catch { /* */ } }
      else if (k === 'mic') { st.listen = !st.listen; b.classList.toggle('on', st.listen); b.classList.toggle('rec', st.listen); b.setAttribute('aria-pressed', st.listen); st.heard = ''; heard(); if (st.listen) { CK.audio ||= (() => { try { return new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } })(); CK.audio?.resume?.(); startRec(); } else try { st.rec?.abort(); } catch { /* */ } }
      else if (k === 'booked') { if (CK.timers.some((t) => !t.done)) return toast('Erst die Timer beenden oder abwarten'); close(true); setTimeout(() => cookSheet(recipeId, st.sv, entryId, sw), 280); }
      else if (k === 'post') { close(true); setTimeout(() => composer({ recipe: recipeSnap(L.recipeById(recipeId), sw), kind: 'recipe' }), 280); }
    }));
    el.querySelectorAll('[data-sv]').forEach((b) => (b.onclick = () => { st.sv = Math.max(0.5, Math.min(12, st.sv + Number(b.dataset.sv))); draw(); }));
    el.querySelectorAll('[data-got]').forEach((b) => (b.onclick = () => { const n = b.dataset.got; st.got.has(n) ? st.got.delete(n) : st.got.add(n); b.classList.toggle('on', st.got.has(n)); navigator.vibrate?.(8); }));
    el.querySelectorAll('[data-start]').forEach((b) => (b.onclick = () => { if (b.classList.contains('on')) return; b.classList.add('on'); b.querySelector('.ck-go').textContent = 'Läuft'; addTimer(Number(b.dataset.start), b.dataset.label); }));
    wireDock();
  };

  draw();
  requestAnimationFrame(() => el.classList.add('in'));
  keepAwake();
  if (CK.timers.length) runTick();
}

// ---------------- Familien-Konto (Cloud) ----------------
const UID_KEY = 'essen-cloud-uid';
const INVITE_KEY = 'essen-einladung';   // Einladungscode aus dem Link, bis der Beitritt erledigt ist
const PASSKEY_OK = 'essen-passkey-ok';  // auf diesem Gerät wurde ein Passkey angelegt
const pendingInvite = () => localStorage.getItem(INVITE_KEY);
const inviteLink = () => `${location.origin}${location.pathname}#einladung=${cloud.household?.invite_code || ''}`;

/** Einladungslink erkennen (…/#einladung=CODE), Code merken und die Adresse wieder säubern. */
function readInviteFromUrl() {
  const m = /[#?&]einladung=([A-Za-z0-9]{4,16})/.exec(location.hash + location.search);
  if (!m) return;
  localStorage.setItem(INVITE_KEY, m[1].toUpperCase());
  history.replaceState(null, '', location.pathname);
}
const COACH_FIELDS = ['sex', 'age', 'height', 'weight', 'goal', 'start', 'activity', 'log', 'avatar', 'meals'];
const coachOf = (m) => Object.fromEntries(COACH_FIELDS.map((k) => [k, m[k] ?? null]));
const sharedOf = (st) => ({
  pantry: st.pantry, shopping: st.shopping, plan: st.plan, history: st.history.slice(-200), favorites: st.favorites, avoid: st.avoid || [], swipes: (st.swipes || []).slice(-400), favBy: st.favBy || {}, recipeSwap: st.recipeSwap || {}, drinks: st.drinks || { list: [], prices: [] }, pantryChecked: st.pantryChecked || 0, saveLog: (st.saveLog || []).slice(-500), myRecipes: st.myRecipes || [], priceLog: (st.priceLog || []).slice(-600), offers: st.offers, watch: st.watch, watchRun: st.watchRun || 0,
  family: { kidName: st.family.kidName, kids: st.family.kids || [], servings: st.family.servings, dislikes: st.family.dislikes, cuisines: st.family.cuisines ?? null, cuisineNote: st.family.cuisineNote || '' },
  settings: { shopDays: st.settings.shopDays, favorite: st.settings.favorite, stores: st.settings.stores, priceOverrides: st.settings.priceOverrides, plz: st.settings.plz, searchModel: st.settings.searchModel, clever: st.settings.clever, cheatDay: st.settings.cheatDay ?? '', stockEvery: st.settings.stockEvery ?? 7, aldi60: !!st.settings.aldi60, aisles: st.settings.aisles || {} },
});

function applyShared(doc, ai) {
  if (doc && Object.keys(doc).length) {
    for (const k of ['pantry', 'shopping', 'plan', 'history', 'favorites', 'avoid', 'swipes', 'saveLog', 'watch', 'myRecipes', 'priceLog']) if (Array.isArray(doc[k])) S[k] = doc[k];
    if (doc.favBy && typeof doc.favBy === 'object') S.favBy = doc.favBy;
    if (doc.recipeSwap && typeof doc.recipeSwap === 'object') S.recipeSwap = doc.recipeSwap;
    if (doc.drinks && Array.isArray(doc.drinks.list)) S.drinks = doc.drinks;
    if (doc.pantryChecked) S.pantryChecked = Math.max(S.pantryChecked || 0, doc.pantryChecked);
    if (doc.watchRun) S.watchRun = Math.max(S.watchRun || 0, doc.watchRun);
    if (doc.offers && typeof doc.offers === 'object') S.offers = { checked: 0, plz: '', hint: '', items: [], ...doc.offers };
    cleanState();
    Object.assign(S.family, doc.family || {});
    Object.assign(S.settings, doc.settings || {});
  }
  if (ai && Object.keys(ai).length) S.settings.ai = { ...S.settings.ai, ...ai };
}

/** Alte Fehleinträge reparieren und Plan-Einträge zu entfernten Rezepten weglassen. */
function cleanState() {
  L.setCustomRecipes(S.myRecipes || []);
  S.pantry = L.sanitizePantry(S.pantry);
  S.plan = (S.plan || []).filter((e) => L.recipeById(e.recipeId));
  S.history = (S.history || []).filter((h) => !h.recipeId || L.recipeById(h.recipeId));
}

/** Beide haben gleichzeitig geändert: Listen nach id zusammenführen, eigene Änderung gewinnt. */
function mergeShared(remote, local) {
  const out = { ...remote, ...local };
  for (const k of ['pantry', 'shopping', 'plan', 'watch']) {
    const ids = new Set((local[k] || []).map((x) => x.id));
    out[k] = [...(local[k] || []), ...((remote?.[k] || []).filter((x) => !ids.has(x.id)))];
  }
  return out;
}

let pushTimer = null, pushing = false, dirty = false;
function schedulePush() {
  if (!cloudEnabled || !cloud.household) return;
  dirty = true;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushNow, 700);
}
async function pushNow() {
  if (pushing || !cloud.household) return;
  pushing = true;
  try {
    while (dirty) {
      dirty = false;
      let r = await C.saveShared(sharedOf(S), S.settings.ai);
      if (r.conflict) {
        const localAi = S.settings.ai;
        applyShared(mergeShared(r.remote.state, sharedOf(S)), localAi.key ? localAi : r.remote.ai);
        save(S);
        r = await C.saveShared(sharedOf(S), S.settings.ai);
        if (r.conflict) dirty = true;
        softRender();
      }
      const m = member();
      await C.saveProfile(m.name, coachOf(m));
    }
    ui.syncError = null;
  } catch (e) {
    ui.syncError = e.message;
    dirty = true; // beim nächsten Speichern oder Öffnen erneut versuchen
  } finally {
    pushing = false;
  }
}

/** Neu zeichnen, ohne beim Tippen oder in einem offenen Sheet zu stören. */
let softPending = false;
function softRender() {
  const a = document.activeElement;
  // Gerade ist ein Fenster offen oder jemand tippt: später nachholen, damit nichts verloren geht
  if (document.querySelector('.sheet') || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && !a.closest('.tg-compose, .ed, .story, .tinder'))) {
    if (!softPending) { softPending = true; setTimeout(() => { softPending = false; softRender(); }, 600); }
    return;
  }
  render();
}

function onRemote(row) {
  if (dirty || pushing) return; // eigener Stand wird gleich gespeichert und dabei zusammengeführt
  cloud.rev = row.rev;
  applyShared(row.state, row.ai);
  save(S);
  softRender();
}

async function pullNow() {
  if (!cloudEnabled || !cloud.household || !cloud.user) return;
  if (dirty) return pushNow();
  try {
    const row = await C.fetchHousehold();
    if (row.rev > cloud.rev) onRemote(row);
    ui.syncError = null;
  } catch (e) { ui.syncError = e.message; }
}

/** Nach der Anmeldung: Profil und Familie laden und in die App übernehmen. */
async function enterCloud() {
  ui.auth = 'loading'; ui.authError = null; render();
  try {
    const local = member();
    await C.loadAll(ui.pendingName || (local.name !== 'Ich' ? local.name : ''));
    // Konto ohne Passwort: erst wenn der Passkey angelegt ist, geht es weiter (sonst käme man nie wieder hinein)
    if (cloud.user.is_anonymous && !localStorage.getItem(PASSKEY_OK)) { ui.anon = true; ui.auth = 'passkey'; return render(); }
    if (!cloud.household && pendingInvite()) {
      try { await C.joinHousehold(pendingInvite()); localStorage.removeItem(INVITE_KEY); toast('Willkommen in der Familie 🎉'); }
      catch (e) { localStorage.removeItem(INVITE_KEY); ui.auth = 'family'; ui.authError = `Der Einladungslink hat nicht funktioniert: ${e.message}`; return render(); }
    }
    if (cloud.paused) { ui.auth = 'paused'; return render(); }
    if (!cloud.household) { ui.auth = 'family'; return render(); }
    localStorage.removeItem(INVITE_KEY);
    adoptCloud();
  } catch (e) {
    ui.auth = cloud.user ? 'family' : 'login'; ui.authError = e.message; render();
  }
}

function adoptCloud() {
  const p = cloud.profile, h = cloud.household;
  const sameDeviceUser = !localStorage.getItem(UID_KEY) || localStorage.getItem(UID_KEY) === cloud.user.id;
  const local = member();
  const hasCoach = p.coach && Object.keys(p.coach).length > 0;
  const base = { sex: 'm', age: null, height: null, weight: null, goal: null, start: null, activity: 1.4, log: [] };
  const me = { ...base, ...(hasCoach ? p.coach : sameDeviceUser ? coachOf(local) : {}), id: 'me', name: p.name || ui.pendingName || 'Ich' };
  if (!Array.isArray(me.log)) me.log = [];
  S.family.members = [me];
  S.activeMember = 'me';
  S.onboarded = true;
  const empty = !h.state || !Object.keys(h.state).length;
  if (!empty) applyShared(h.state, h.ai);
  localStorage.setItem(UID_KEY, cloud.user.id);
  save(S);
  ui.auth = null; ui.pendingName = null;
  render();
  if (empty || !hasCoach || p.name !== me.name) schedulePush(); // erster Upload der vorhandenen Daten
  C.subscribe(() => pullNow()).catch(() => {}); // Hinweis vom Live-Kanal: frischen Stand holen
  C.touchSeen().catch(() => {});
  refreshAccess();
  setTimeout(autoWatch, 5000);
}

function authScreen() {
  if (ui.googleOn == null && cloudEnabled) { ui.googleOn = false; Promise.resolve(C.googleEnabled?.()).then((on) => { if (on) { ui.googleOn = true; if (ui.auth) render(); } }); }
  const err = ui.authError ? `<p class="footnote" style="color:var(--red);text-align:center;margin:10px 0 0">${esc(ui.authError)}</p>` : '';
  const head = (emoji, title, sub) => `<div class="center"><div style="font-size:64px;animation:float 3s ease-in-out infinite">${emoji}</div><h1 class="largetitle">${title}</h1><p style="color:var(--label2);margin-top:-6px">${sub}</p></div>`;
  const wrap = (inner) => `<section class="screen enter" style="inset:0;display:flex;flex-direction:column;justify-content:center;padding-bottom:calc(32px + var(--safe-b))"><div class="stagger">${inner}</div></section>`;
  const field = (attrs, ph) => `<div class="row"><input ${attrs} placeholder="${ph}" style="text-align:left"></div>`;
  if (ui.auth === 'loading') return wrap(head('🥗', 'Essensplaner', 'Einen Moment …') + '<div class="center mt"><span class="spinner" style="display:inline-block;border-color:var(--fill);border-top-color:var(--tint)"></span></div>');
  if (ui.auth === 'signup' && C.passkeySupported()) return wrap(`${head('👋', 'Willkommen', 'Nur dein Vorname und Face ID. Kein Passwort, keine E-Mail.')}
    <form data-form="signup-passkey"><div class="group mt">${field('name="name" autocomplete="given-name" required', 'Dein Vorname')}</div>${err}
    <div class="btns"><button class="btn" type="submit">🔑 Weiter mit Face ID</button>
    ${ui.googleOn ? '<button class="btn secondary google-btn" data-auth-act="google"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Mit Google weiter</button>' : ''}
    <button class="btn secondary" type="button" data-auth="signup-mail">Lieber mit E-Mail und Passwort</button>
    <button class="btn secondary" type="button" data-auth="login">Ich habe schon ein Konto</button></div></form>`);
  if (ui.auth === 'signup' || ui.auth === 'signup-mail') return wrap(`${head('👋', 'Konto anlegen', 'Einmalig, dauert eine Minute.')}
    <form data-form="signup"><div class="group mt">
      ${field('name="name" autocomplete="given-name" required', 'Dein Vorname')}
      ${field(`name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" required value="${esc(ui.loginMail || '')}"`, 'E-Mail')}
      ${field('name="password" type="password" autocomplete="new-password" minlength="8" required', 'Passwort (mind. 8 Zeichen)')}
    </div>
    <p class="footnote">Das Passwort ist nur die Reserve. Im nächsten Schritt richtest du Face ID als Passkey ein.</p>${err}
    <div class="btns"><button class="btn" type="submit">Konto anlegen</button><button class="btn secondary" type="button" data-auth="login">Ich habe schon ein Konto</button></div></form>`);
  if (ui.auth === 'invite') return wrap(`${head('💌', 'Du bist eingeladen', 'Tritt eurer Familie im Essensplaner bei. Ohne Passwort, nur mit Face ID oder Fingerabdruck.')}
    <form data-form="invite"><div class="group mt">${field('name="name" autocomplete="given-name" required', 'Dein Vorname')}</div>${err}
    <div class="btns"><button class="btn" type="submit">🔑 Weiter mit Passkey</button>
    <button class="btn secondary" type="button" data-auth="signup">Lieber mit E-Mail und Passwort</button>
    <button class="btn secondary" type="button" data-auth="login">Ich habe schon ein Konto</button></div></form>`);
  if (ui.auth === 'passkey') return wrap(`${head('🔑', 'Passkey einrichten', ui.anon ? 'Bestätige mit Face ID oder Fingerabdruck. Damit meldest du dich künftig an, ganz ohne Passwort.' : 'Ab jetzt mit Face ID oder Touch ID anmelden, ohne Passwort.')}${err}
    <div class="btns"><button class="btn" data-auth-act="register-passkey">Passkey erstellen</button>${ui.anon ? '<button class="btn secondary" data-auth-act="cancel-invite">Abbrechen</button>' : '<button class="btn secondary" data-auth-act="skip-passkey">Später</button>'}</div>`);
  if (ui.auth === 'paused') return wrap(`${head('⏸️', 'Gerade pausiert', 'Der Zugang eurer Familie ist im Moment pausiert. Eure Daten sind sicher und bleiben erhalten.')}
    <p class="footnote center">Bei Fragen bitte beim Betreiber der App melden.</p><div class="btns"><button class="btn secondary" data-auth-act="retry-paused">Nochmal prüfen</button></div>`);
  if (ui.auth === 'family') return wrap(`${head('🏡', 'Eure Familie', 'Alle in der Familie sehen denselben Vorrat, Einkauf und Wochenplan.')}
    <div class="btns"><button class="btn" data-auth-act="create-family">Neue Familie anlegen</button></div>
    <div class="caption">Oder beitreten</div>
    <form data-form="join"><div class="group"><div class="row"><input name="code" autocapitalize="characters" autocomplete="off" placeholder="Einladungscode" style="text-align:left" required><button class="btn small" type="submit">Beitreten</button></div></div></form>
    <p class="footnote">Den Code findet die erste Person in der App: oben rechts auf den Kreis mit dem Buchstaben tippen.</p>${err}
    <div class="btns"><button class="btn secondary" data-auth-act="logout">Abmelden</button></div>`);
  return wrap(`${head('🥗', 'Essensplaner', 'Gesund abnehmen, günstig einkaufen, und das Kind isst mit.')}
    <div class="btns">${C.passkeySupported() ? '<button class="btn" data-auth-act="passkey-login">🔑 Mit Passkey anmelden</button>' : ''}<button class="btn secondary" data-auth="signup">✨ Neu hier? In 10 Sekunden starten</button>${ui.googleOn ? '<button class="btn secondary google-btn" data-auth-act="google"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Mit Google weiter</button>' : ''}</div>
    <div class="caption center" style="margin:18px 0 8px">oder mit E-Mail und Passwort</div>
    <form data-form="login"><div class="group">
      ${field(`name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" required value="${esc(ui.loginMail || '')}"`, 'E-Mail')}
      ${field('name="password" type="password" autocomplete="current-password" required', 'Passwort')}
    </div>${err}
    <div class="btns"><button class="btn secondary" type="submit">Anmelden</button>${ui.loginFailed ? '<button class="btn" type="button" data-auth="signup-mail">Neues Konto mit dieser E-Mail anlegen</button>' : ''}</div></form>`);
}

function bindAuth(root) {
  const busy = async (btn, fn) => {
    const old = btn?.innerHTML;
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>'; }
    ui.authError = null;
    try { await fn(); } catch (e) { ui.authError = e.message; if (btn) { btn.disabled = false; btn.innerHTML = old; } render(); }
  };
  root.querySelectorAll('[data-auth]').forEach((b) => (b.onclick = () => { ui.auth = b.dataset.auth; ui.authError = null; ui.loginFailed = false; render(); }));
  root.querySelectorAll('[data-form]').forEach((f) => (f.onsubmit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    const btn = f.querySelector('[type=submit]');
    if (f.dataset.form === 'login') busy(btn, async () => { ui.loginMail = d.email.trim(); ui.loginFailed = false; try { await C.signIn(d.email.trim(), d.password); } catch (e) { ui.loginFailed = /kein Konto/.test(e.message); throw e; } await enterCloud(); });
    if (f.dataset.form === 'signup') busy(btn, async () => {
      await C.signUp(d.email.trim(), d.password);
      ui.pendingName = d.name.trim();
      ui.auth = C.passkeySupported() ? 'passkey' : 'loading'; render();
      if (ui.auth === 'loading') await enterCloud();
    });
    if (f.dataset.form === 'join') busy(btn, async () => { await C.joinHousehold(d.code); adoptCloud(); });
    if (f.dataset.form === 'signup-passkey') busy(btn, async () => {
      ui.pendingName = d.name.trim();
      try { await C.signInAnonymously(); } catch (e) {
        if (/anonymous|ohne Passwort/i.test(e.message)) { ui.auth = 'signup-mail'; throw new Error('Die Anmeldung nur mit Face ID ist gerade noch nicht freigeschaltet. Bitte einmal mit E-Mail anlegen, danach geht es mit Face ID.'); }
        throw e;
      }
      ui.anon = true; ui.auth = 'passkey'; render();
    });
    if (f.dataset.form === 'invite') busy(btn, async () => {
      ui.pendingName = d.name.trim();
      if (!C.passkeySupported()) throw new Error('Dieses Gerät kann keine Passkeys. Bitte E-Mail und Passwort nutzen.');
      await C.signInAnonymously();
      ui.anon = true; ui.auth = 'passkey'; render();
    });
  }));
  const acts = {
    google: async () => { localStorage.setItem('essen-google-pending', '1'); await C.signInWithGoogle(); },
    'passkey-login': async () => { await C.signInWithPasskey(); localStorage.setItem(PASSKEY_OK, '1'); await enterCloud(); },
    'register-passkey': async () => { await C.registerPasskey(); localStorage.setItem(PASSKEY_OK, '1'); ui.anon = false; toast('Passkey eingerichtet ✓'); await enterCloud(); },
    'cancel-invite': async () => { try { await C.signOut(); } catch { /* egal */ } ui.anon = false; ui.auth = pendingInvite() ? 'invite' : 'signup'; render(); },
    'skip-passkey': () => enterCloud(),
    'create-family': async () => { await C.createHousehold(); adoptCloud(); },
    'retry-paused': () => enterCloud(),
    logout: async () => { await C.signOut(); ui.auth = pendingInvite() ? 'invite' : 'login'; render(); },
  };
  root.querySelectorAll('[data-auth-act]').forEach((b) => (b.onclick = () => busy(b, acts[b.dataset.authAct])));
}

/** Kreis oben rechts: eigenes Profilbild oder der Anfangsbuchstabe. */
function avatarInner(m) {
  return m.avatar ? `<img src="${esc(m.avatar)}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block">` : esc(m.name[0] || '?');
}

/** Foto quadratisch zuschneiden und klein rechnen (ca. 10 KB), damit es mit dem Profil gespeichert werden kann. */
async function makeAvatar(file) {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height), size = 192;
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  return c.toDataURL('image/jpeg', 0.8);
}

function accountSheet() {
  const m = member();
  sheet(`<div class="hdr"><span style="width:60px"></span><h3>Konto & Familie</h3><button data-close style="color:var(--blue);font-weight:600">Fertig</button></div>
    <div class="center" style="margin:4px 0 14px">
      <label style="display:inline-block;cursor:pointer"><span class="avatar" data-avatar-preview style="width:96px;height:96px;font-size:40px;margin:0 auto">${avatarInner(m)}</span>
        <input type="file" accept="image/*" hidden data-avatar>
        <span style="display:block;color:var(--blue);font-size:15px;margin-top:8px">Profilbild ${m.avatar ? 'ändern' : 'hinzufügen'}</span></label>
      ${m.avatar ? '<div><button data-avatar-del style="color:var(--red);font-size:14px;margin-top:6px">Bild entfernen</button></div>' : ''}
    </div>
    <div class="group">
      <div class="row"><div class="main">Name</div><input data-acc-name value="${esc(m.name)}"></div>
      <div class="row"><div class="main">Anmeldung</div><span class="val" style="font-size:14px">${esc(cloud.user?.email || 'Passkey, ohne Passwort')}</span></div>
    </div>
    <div class="group mt">
      <button class="row chev" data-goto="familie"><div class="ic" style="background:var(--fill)">👨‍👩‍👧</div><div class="main">Familie & Aktivität</div></button>
      ${ui.access?.admin ? '<button class="row chev" data-goto="admin"><div class="ic" style="background:var(--fill)">🛠</div><div class="main">Admin Center</div></button>' : ''}
      <button class="row chev" data-feedback><div class="ic" style="background:var(--fill)">💬</div><div class="main">Problem melden oder Wunsch schicken</div></button>
    </div>
    ${!S.settings.ai.key ? `<p class="footnote">${ui.access?.granted ? `✓ Eure Familie nutzt den freigegebenen Claude-Zugang (${ui.access.used} von ${ui.access.limit} Anfragen diesen Monat).` : 'Für Fotoanalyse und Preissuche: eigenen Claude-Schlüssel in den Einstellungen eintragen oder beim Admin um Freigabe bitten.'}</p>` : ''}
    <div class="caption">Familie einladen</div>
    <div class="btns" style="margin-top:0"><button class="btn" data-share-invite>💌 Einladungslink teilen</button></div>
    <p class="footnote">Link per Nachricht schicken. Wer ihn öffnet, gibt nur den Vornamen ein und bestätigt mit Face ID. Kein Passwort nötig.</p>
    <div class="group"><button class="row" data-copy-code><div class="main"><div class="t" style="font:600 22px ui-monospace,Menlo,monospace;letter-spacing:3px">${esc(cloud.household?.invite_code || '–')}</div><div class="s">Einladungscode · antippen zum Kopieren</div></div></button></div>
    <p class="footnote">Der Code geht auch von Hand: Konto anlegen und Code eingeben. Gib Link und Code nur an eure Familie weiter.</p>
    <div class="btns">
      ${C.passkeySupported() ? '<button class="btn" data-add-passkey>🔑 Passkey auf diesem Gerät einrichten</button>' : ''}
      <button class="btn danger" data-logout>Abmelden</button>
      <button class="btn secondary" data-del-account style="color:var(--red)">Konto löschen</button>
    </div>
    <p class="footnote center">${ui.syncError ? `Abgleich wartet: ${esc(ui.syncError)}` : 'Alles abgeglichen ✓'}</p>`, (sh) => {
    sh.querySelector('[data-acc-name]').onchange = (e) => { m.name = e.target.value.trim() || m.name; persist(); };
    sh.querySelectorAll('[data-goto]').forEach((b) => (b.onclick = () => { closeSheet(); push(b.dataset.goto); }));
    sh.querySelector('[data-feedback]').onclick = () => { closeSheet(true); feedbackSheet(); };
    sh.querySelector('[data-avatar]').onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try { m.avatar = await makeAvatar(f); persist(); render(); accountSheet(); toast('Profilbild gespeichert'); }
      catch { toast('Dieses Bild kann ich nicht lesen. Bitte ein anderes Foto nehmen.'); }
    };
    sh.querySelector('[data-avatar-del]')?.addEventListener('click', () => { m.avatar = null; persist(); render(); accountSheet(); });
    sh.querySelector('[data-copy-code]').onclick = async () => { await copy(cloud.household?.invite_code || ''); toast('Code kopiert'); };
    sh.querySelector('[data-share-invite]').onclick = async () => {
      const url = inviteLink();
      const data = { title: 'Essensplaner', text: 'Komm in unsere Familie im Essensplaner:', url };
      try { if (navigator.share) return await navigator.share(data); } catch (e) { if (e.name === 'AbortError') return; }
      await copy(url); toast('Einladungslink kopiert');
    };
    sh.querySelector('[data-add-passkey]')?.addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try { await C.registerPasskey(); localStorage.setItem(PASSKEY_OK, '1'); toast('Passkey eingerichtet ✓'); } catch (err) { toast(err.message); }
      b.disabled = false;
    });
    sh.querySelector('[data-logout]').onclick = async () => {
      if (!confirm('Auf diesem Gerät abmelden?')) return;
      closeSheet(true);
      if (dirty) await pushNow();
      try { await C.signOut(); } catch { /* offline: lokal trotzdem abmelden */ }
      localStorage.removeItem(UID_KEY); localStorage.removeItem('essen-planer-v1');
      S = load(); ui.auth = 'login'; ui.stack = []; ui.tab = 'start'; render();
    };
    sh.querySelector('[data-del-account]').onclick = () => { closeSheet(true); setTimeout(deleteAccountSheet, 50); };
    sh.querySelector('[data-close]').addEventListener('click', () => setTimeout(render, 300));
  });
}

/** Konto löschen (DSGVO): mit Erklärung, Auswahl und Bestätigungswort. */
function deleteAccountSheet() {
  let whole = false;
  const others = (ui.members || []).filter((x) => !x.me).length;
  sheet(`<div class="hdr"><button data-close style="color:var(--blue)">Abbrechen</button><h3>Konto löschen</h3><span style="width:70px"></span></div>
    <p class="footnote" style="margin:4px 4px 12px">Das kann nicht rückgängig gemacht werden. Gelöscht werden deine Anmeldung, dein Name und Coach-Daten, dein Wir-Profil mit allen Posts, Fotos, Kommentaren und Likes sowie deine Push-Einstellungen.</p>
    <div class="group" data-scope></div>
    <div class="caption">Zum Bestätigen LÖSCHEN eingeben</div>
    <div class="group"><div class="row"><input data-confirm autocapitalize="characters" autocomplete="off" placeholder="LÖSCHEN" style="text-align:left;flex:1"></div></div>
    <div class="btns"><button class="btn danger" data-go disabled>Endgültig löschen</button></div>`, (sh) => {
    const draw = () => { sh.querySelector('[data-scope]').innerHTML = [[false, 'Nur mein Konto', others ? `Vorrat, Einkauf und Wochenplan bleiben für die anderen ${others === 1 ? 'Person' : `${others} Personen`} der Familie.` : 'Du bist allein in der Familie: Vorrat, Einkauf, Wochenplan und KI-Schlüssel werden mit gelöscht.'], [true, 'Mein Konto und die ganze Familie', 'Auch Vorrat, Einkauf, Wochenplan, Kinder, Preise und KI-Schlüssel der Familie werden gelöscht. Die anderen behalten nur ihre eigene Anmeldung.']].map(([v, t, d]) => `<button class="row" data-w="${v}"><span class="check ${whole === v ? 'on' : ''}" style="margin-right:10px"></span><div class="main"><div class="t">${t}</div><div class="s" style="white-space:normal">${d}</div></div></button>`).join('');
      sh.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => { whole = b.dataset.w === 'true'; draw(); })); };
    draw();
    const inp = sh.querySelector('[data-confirm]'), go = sh.querySelector('[data-go]');
    inp.oninput = () => { go.disabled = inp.value.trim().toUpperCase() !== 'LÖSCHEN'; };
    go.onclick = async () => {
      go.disabled = true; go.innerHTML = '<span class="spinner"></span>';
      try {
        await C.deleteMyAccount(whole);
        Object.keys(localStorage).filter((k) => k.startsWith('essen')).forEach((k) => localStorage.removeItem(k));
        localStorage.removeItem(UID_KEY); localStorage.removeItem(PASSKEY_OK);
        try { for (const k of await caches.keys()) if (k === 'bilder') await caches.delete(k); } catch { /* egal */ }
        closeSheet(true); S = load(); ui.auth = 'login'; ui.stack = []; ui.tab = 'start'; render();
        toast('Dein Konto und deine Daten sind gelöscht.');
      } catch (e) { go.disabled = false; go.textContent = 'Endgültig löschen'; toast(e.message); }
    };
  });
}

async function startCloud() {
  ui.auth = 'loading'; render();
  try {
    if (await C.init()) return enterCloud();
    ui.auth = pendingInvite() ? 'invite' : 'login'; render();
  } catch (e) {
    // Offline oder Server nicht erreichbar: mit dem letzten Stand weiterarbeiten, falls schon angemeldet
    if (localStorage.getItem(UID_KEY)) { ui.auth = null; ui.syncError = 'offline'; render(); }
    else { ui.auth = 'login'; ui.authError = 'Keine Verbindung. Bitte Internet prüfen.'; render(); }
  }
}

// Nichts soll still scheitern: unerwartete Fehler kurz anzeigen
window.addEventListener('unhandledrejection', (e) => { ui.analyzing = false; console.error(e.reason); const m = e.reason?.message || (typeof e.reason === 'string' ? e.reason : ''); toast(m ? `Fehler: ${m}` : 'Da ist etwas schiefgegangen. Bitte noch einmal versuchen.'); });
window.addEventListener('error', (e) => { if (e.message && !/ResizeObserver|Script error/i.test(e.message)) toast(`Fehler: ${e.message}`); });

// ---------------- Start ----------------
(async function init() {
  cleanState();
  try {
    photoList = await photos.all();
    for (const p of photoList) photoURL.set(p.id, URL.createObjectURL(p.blob));
  } catch { /* privates Fenster o. ä. */ }
  if (cloudEnabled) {
    readInviteFromUrl();
    await startCloud();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') (cloud.user ? pullNow() : !ui.auth && startCloud()); });
    window.addEventListener('online', () => (cloud.user ? pullNow() : !ui.auth && startCloud()));
    // Falls der Live-Kanal einmal hängt: alle 30 Sekunden kurz nachsehen, solange die App offen ist
    setInterval(() => { if (document.visibilityState === 'visible' && cloud.user && !ui.auth) { pullNow(); C.touchSeen().catch(() => {}); } }, 30000);
  } else { render(); setTimeout(autoWatch, 5000); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // Neue App-Version: beim Zurückkommen nachsehen und von selbst neu laden, damit niemand auf altem Stand hängt
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || ui.analyzing || document.querySelector('.sheet, .tg-compose, .ed')) return;
      reloaded = true; location.reload();
    });
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { reg.update().catch(() => {}); checkVersion(); if (TG.ready) tgUnseen(); } });
    }).catch(() => {});
    // Push angetippt, während die App offen ist
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'open') openDeep(e.data.url); });
  }
  setTimeout(() => openDeep(location.href), 900);
})();

/** Link aus einer Push-Nachricht oder „Teilen“: #topfgucker oder #topfgucker/<post-id> */
function openDeep(url) {
  if (/#vorrat-pruefen/.test(url || '') && S.onboarded) { history.replaceState(null, '', location.pathname + location.search); ui.stockAsked = true; go('vorrat'); return setTimeout(() => stockCheckSheet(), 400); }
  const m = /#(?:wir|topfgucker)(?:\/([\w-]{8,40}))?/.exec(url || '');
  if (!m || !S.onboarded) return;
  history.replaceState(null, '', location.pathname + location.search);
  go('topf');
  if (m[1]) push('tgpost', m[1]);
}

/** Online-Version mit der laufenden vergleichen; bei Abweichung neu laden (höchstens zweimal pro Minute, keine Schleife). */
async function checkVersion() {
  try {
    const t = await (await fetch('./sw.js', { cache: 'no-store' })).text();
    const v = t.match(/VERSION = '([^']+)'/)?.[1];
    if (!v || v === APP_VERSION || ui.analyzing || document.querySelector('.sheet, .tg-compose, .ed')) return false;
    const last = +sessionStorage.getItem('essen-reload') || 0;
    if (Date.now() - last < 30000) return false;
    sessionStorage.setItem('essen-reload', Date.now());
    await (await navigator.serviceWorker?.getRegistration?.())?.update().catch(() => {});
    location.reload();
    return true;
  } catch { return false; }
}
setTimeout(checkVersion, 3000);

// ---------------- Nach unten ziehen = aktualisieren (auf jeder Seite) ----------------
(() => {
  const ptr = document.createElement('div'); ptr.className = 'ptr'; ptr.innerHTML = '<span class="ptr-ic">↓</span>';
  document.body.append(ptr);
  let y0 = null, dy = 0, busy = false, scr = null;
  const set = (d) => { ptr.style.transform = `translate(-50%, ${Math.min(d, 90) - 50}px)`; ptr.style.opacity = Math.min(1, d / 60); ptr.classList.toggle('ready', d > 70); };
  document.addEventListener('touchstart', (e) => {
    scr = e.target.closest?.('.screen');
    y0 = !busy && scr && scr.scrollTop <= 0 && !document.querySelector('.sheet') && e.touches.length === 1 ? e.touches[0].clientY : null; dy = 0;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    dy = (e.touches[0].clientY - y0) * 0.5;
    if (dy <= 0 || scr.scrollTop > 0) { set(0); return; }
    set(dy);
  }, { passive: true });
  document.addEventListener('touchend', async () => {
    if (y0 == null) return; y0 = null;
    if (dy <= 70) { ptr.style.transition = 'transform .25s, opacity .25s'; set(0); setTimeout(() => (ptr.style.transition = ''), 260); return; }
    busy = true; ptr.classList.add('busy'); ptr.style.transform = 'translate(-50%, 20px)';
    try {
      if (await checkVersion()) return;
      await Promise.all([pullNow(), new Promise((r) => setTimeout(r, 600))]);
      render(); toast('Aktualisiert');
    } finally { busy = false; ptr.classList.remove('busy', 'ready'); ptr.style.transition = 'transform .25s, opacity .25s'; set(0); setTimeout(() => (ptr.style.transition = ''), 260); }
  });
})();

// ---------------- Rezept-Reihen als Diashow ----------------
// Läuft von selbst weiter, Anfassen hält sie an. Pfeile nur am PC (Maus), am Handy wischt man.
let carouselPause = 0;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function enhanceCarousels(root) {
  root.querySelectorAll('.hscroll').forEach((h) => {
    if (h.parentElement.classList.contains('carousel')) return;
    const wrap = document.createElement('div'); wrap.className = 'carousel';
    h.before(wrap); wrap.append(h);
    for (const dir of [-1, 1]) {
      const b = document.createElement('button'); b.className = `car-arrow ${dir < 0 ? 'prev' : 'next'}`; b.setAttribute('aria-label', dir < 0 ? 'Zurück' : 'Weiter');
      b.onclick = () => { carouselPause = Date.now() + 15000; slide(h, dir); };
      wrap.append(b);
    }
  });
}
function slide(h, dir) {
  const cards = [...h.children]; if (cards.length < 2) return;
  const x = h.scrollLeft, end = h.scrollWidth - h.clientWidth - 4;
  let target;
  if (dir > 0) target = x >= end ? 0 : (cards.find((c) => c.offsetLeft - h.offsetLeft > x + 8)?.offsetLeft ?? 0) - h.offsetLeft;
  else target = x <= 4 ? end : ([...cards].reverse().find((c) => c.offsetLeft - h.offsetLeft < x - 8)?.offsetLeft ?? 0) - h.offsetLeft;
  h.scrollTo({ left: Math.max(0, target - parseFloat(getComputedStyle(h).paddingLeft || 0)), behavior: 'smooth' });
}
['touchstart', 'pointerdown', 'wheel'].forEach((t) => document.addEventListener(t, (e) => { if (e.target.closest?.('.hscroll')) carouselPause = Date.now() + 12000; }, { passive: true }));
setInterval(() => {
  if (reduceMotion || document.visibilityState !== 'visible' || Date.now() < carouselPause || document.querySelector('.sheet')) return;
  const screens = document.querySelectorAll('#app .screen'); const top = screens[screens.length - 1];
  top?.querySelectorAll('.hscroll').forEach((h) => {
    const r = h.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight && h.scrollWidth > h.clientWidth + 4) slide(h, 1);
  });
}, 4500);

CH.wireCharts();

export { S as state };

// Am PC: "/" oder Strg/Cmd+K öffnet die Suche
document.addEventListener('keydown', (e) => {
  if (document.querySelector('.sheet') || /input|textarea|select/i.test(e.target.tagName)) return;
  if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); searchSheet(); }
});
