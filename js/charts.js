// Kleine SVG-Diagramme ohne Bibliothek. Farben über CSS-Variablen (--s1 … --s3), hell/dunkel in app.css.
// Antippen oder Überfahren eines Balkens/Punkts zeigt den Wert in der Kopfzeile (data-tip).

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (x, d = 0) => Number(x).toLocaleString('de-DE', { maximumFractionDigits: d });

function frame(title, sub, body, table) {
  return `<div class="dchart"><div class="dchart-h"><b>${esc(title)}</b><span class="dchart-tip" aria-live="polite">${esc(sub)}</span></div>${body}
    <details class="chart-table"><summary>Als Tabelle</summary><table>${table.map((r, i) => `<tr>${r.map((c) => i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`).join('')}</tr>`).join('')}</table></details></div>`;
}

/** Senkrechte Balken (eine Reihe) mit optionaler Ziellinie. items: [{label, value, tip, hi}] */
export function bars(title, sub, items, { target = null, unit = '' } = {}) {
  const W = 320, H = 150, top = 14, bottom = 22, left = 4, right = 4;
  const max = Math.max(1, target || 0, ...items.map((i) => i.value)) * 1.08;
  const bw = (W - left - right) / items.length;
  const y = (v) => top + (H - top - bottom) * (1 - v / max);
  const base = H - bottom;
  const bar = (i, k) => {
    const x = left + k * bw + bw * 0.22, w = bw * 0.56, h = Math.max(0, base - y(i.value));
    const r = Math.min(4, h, w / 2);
    const d = h ? `M${x},${base}V${base - h + r}q0,-${r} ${r},-${r}h${w - 2 * r}q${r},0 ${r},${r}V${base}Z` : '';
    return `<g data-tip="${esc(i.tip)}" class="hit"><rect x="${left + k * bw}" y="${top}" width="${bw}" height="${base - top}" fill="transparent"/>
      ${d ? `<path d="${d}" class="${i.hi ? 'm1' : 'm1 dim'}"/>` : ''}
      <text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" class="ax${i.hi ? ' strong' : ''}">${esc(i.label)}</text></g>`;
  };
  const tl = target ? `<line x1="${left}" x2="${W - right}" y1="${y(target)}" y2="${y(target)}" class="goal"/><text x="${W - right}" y="${y(target) - 4}" text-anchor="end" class="ax">Ziel ${nf(target)}${unit}</text>` : '';
  const body = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(title)}"><line x1="${left}" x2="${W - right}" y1="${base}" y2="${base}" class="base"/>${items.map(bar).join('')}${tl}</svg>`;
  return frame(title, sub, body, [['', ...items.map((i) => i.label)], [unit.trim() || 'Wert', ...items.map((i) => nf(i.value))]]);
}

/** Waagerechter gestapelter Balken mit Legende. parts: [{label, value}] (max. 3, feste Reihenfolge) */
export function stack(title, sub, parts) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  let x = 0;
  const segs = parts.filter((p) => p.value).map((p) => {
    const i = parts.indexOf(p), w = (p.value / total) * 100;
    const s = `<div class="sbseg s${i + 1}" style="left:${x}%;width:calc(${w}% - 2px)" data-tip="${esc(`${p.label}: ${p.value} (${Math.round(w)} %)`)}"></div>`;
    x += w; return s;
  }).join('');
  const legend = parts.map((p, i) => `<span class="lg"><i class="s${i + 1}"></i>${esc(p.label)} <b>${p.value}</b></span>`).join('');
  return frame(title, sub, `<div class="stackbar">${segs}</div><div class="legend">${legend}</div>`, [parts.map((p) => p.label), parts.map((p) => p.value)]);
}

/** Linie mit Punkten (eine Reihe), z. B. Gewicht. pts: [{label, value}] */
export function line(title, sub, pts, { goal = null, unit = '', dec = 1 } = {}) {
  const W = 320, H = 150, top = 16, bottom = 22, left = 30, right = 12;
  // Ziel nur einzeichnen, wenn es nah ist; sonst wird die Kurve platt gedrückt
  if (goal && Math.min(...pts.map((p) => p.value)) - goal > 3) goal = null;
  const vals = pts.map((p) => p.value).concat(goal ? [goal] : []);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max((hi - lo) * 0.15, Math.abs(hi) * (dec > 1 ? 0.05 : 0.005), dec > 1 ? 0.05 : 0.5); lo -= pad; hi += pad;
  const x = (k) => left + (pts.length === 1 ? 0.5 : k / (pts.length - 1)) * (W - left - right);
  const y = (v) => top + (H - top - bottom) * (1 - (v - lo) / (hi - lo));
  const path = pts.map((p, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const ticks = [lo + pad, hi - pad].map((v) => `<text x="${left - 6}" y="${y(v) + 4}" text-anchor="end" class="ax">${nf(v, dec > 1 ? 2 : 0)}</text><line x1="${left}" x2="${W - right}" y1="${y(v)}" y2="${y(v)}" class="grid"/>`).join('');
  const show = new Set([0, pts.length - 1]);
  const dots = pts.map((p, k) => `<g class="hit" data-tip="${esc(`${p.label}: ${nf(p.value, dec)}${unit}`)}"><circle cx="${x(k)}" cy="${y(p.value)}" r="12" fill="transparent"/><circle cx="${x(k)}" cy="${y(p.value)}" r="4" class="dot"/>${show.has(k) ? `<text x="${x(k)}" y="${H - 6}" text-anchor="${k ? 'end' : 'start'}" class="ax">${esc(p.label)}</text>` : ''}</g>`).join('');
  const gl = goal ? `<line x1="${left}" x2="${W - right}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/><text x="${W - right}" y="${y(goal) - 4}" text-anchor="end" class="ax">Ziel ${nf(goal)}${unit}</text>` : '';
  const body = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(title)}">${ticks}${gl}<path d="${path}" class="ln"/>${dots}</svg>`;
  return frame(title, sub, body, [['Datum', unit.trim() || 'Wert'], ...pts.map((p) => [p.label, nf(p.value, dec)])]);
}

/** Waagerechte Balken (eine Reihe), z. B. Einkauf je Laden. items: [{label, value, note}] */
export function hbars(title, sub, items, fmt) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const rows = items.map((i) => `<div class="hb" data-tip="${esc(`${i.label}: ${fmt(i.value)}`)}"><span class="hb-l">${esc(i.label)}</span><span class="hb-t"><span class="hb-b${i.hi ? '' : ' dim'}" style="width:${(i.value / max) * 100}%"></span></span><span class="hb-v">${fmt(i.value)}${i.note ? ` <small>${esc(i.note)}</small>` : ''}</span></div>`).join('');
  return frame(title, sub, `<div class="hbars">${rows}</div>`, [items.map((i) => i.label), items.map((i) => fmt(i.value))]);
}

/** Kopfzeile zeigt den angetippten Wert. Einmal beim Start aufrufen. */
export function wireCharts(root = document) {
  const show = (e) => {
    const t = e.target.closest?.('[data-tip]'); if (!t) return;
    const c = t.closest('.dchart'); if (!c) return;
    const tip = c.querySelector('.dchart-tip');
    tip.dataset.def ??= tip.textContent;
    tip.textContent = t.dataset.tip; tip.classList.add('on');
    c.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); t.classList.add('sel');
  };
  const reset = (e) => {
    const c = e.target.closest?.('.dchart'); if (!c || c.contains(e.relatedTarget)) return;
    const tip = c.querySelector('.dchart-tip'); if (tip.dataset.def != null) tip.textContent = tip.dataset.def; tip.classList.remove('on');
    c.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'));
  };
  root.addEventListener('pointerover', show);
  root.addEventListener('click', show);
  root.addEventListener('pointerout', reset);
}
