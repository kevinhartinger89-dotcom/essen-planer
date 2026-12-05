// Wetter zur Postleitzahl: Ort über zippopotam.us, Vorhersage über Open-Meteo (beides frei, ohne Schlüssel).
// Zwischengespeichert für eine Stunde, der Ort dauerhaft.
const KEY = 'essen-wetter';

export async function getWeather(plz) {
  if (!/^\d{5}$/.test(plz || '')) return null;
  let c = {};
  try { c = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  if (c.plz === plz && c.data && Date.now() - c.t < 36e5) return c.data;
  let geo = c.geo?.plz === plz ? c.geo : null;
  if (!geo) {
    const r = await fetch(`https://api.zippopotam.us/de/${plz}`);
    if (!r.ok) throw new Error('Postleitzahl nicht gefunden');
    const p = (await r.json()).places?.[0];
    geo = { plz, lat: +p.latitude, lon: +p.longitude, place: p['place name'] };
  }
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FBerlin&forecast_days=6`;
  const r = await fetch(u);
  if (!r.ok) throw new Error('Wetter nicht erreichbar');
  const j = await r.json();
  const d = j.daily;
  const data = {
    place: geo.place, temp: Math.round(j.current.temperature_2m), code: j.current.weather_code,
    tmax: Math.round(d.temperature_2m_max[0]), tmin: Math.round(d.temperature_2m_min[0]), rain: d.precipitation_probability_max[0] ?? 0,
    days: d.time.map((t, i) => ({ date: t, code: d.weather_code[i], tmax: Math.round(d.temperature_2m_max[i]), tmin: Math.round(d.temperature_2m_min[i]), rain: d.precipitation_probability_max[i] ?? 0 })),
  };
  localStorage.setItem(KEY, JSON.stringify({ plz, t: Date.now(), geo, data }));
  return data;
}

/** WMO-Wettercode -> [Symbol, Text] */
export function wxText(code) {
  if (code === 0) return ['☀️', 'Sonnig'];
  if (code <= 2) return ['🌤️', 'Leicht bewölkt'];
  if (code === 3) return ['☁️', 'Bewölkt'];
  // Das Nebel-Symbol sieht auf dem iPhone wie ein graues Kästchen aus, daher Wolke + Wort
  if (code <= 48) return ['☁️', 'Nebel'];
  if (code <= 57) return ['🌦️', 'Nieselregen'];
  if (code <= 67) return ['🌧️', 'Regen'];
  if (code <= 77) return ['❄️', 'Schnee'];
  if (code <= 82) return ['🌧️', 'Schauer'];
  if (code <= 86) return ['🌨️', 'Schneeschauer'];
  return ['⛈️', 'Gewitter'];
}
