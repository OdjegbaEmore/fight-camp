// Small hand-drawn SVG charts. No chart library: they render offline, instantly,
// and in the app's own colours.

export const COL = { accent:'#7dd3a8', clay:'#ff8a65', muted:'#959e98', grid:'rgba(255,255,255,.07)',
                     fill:'rgba(125,211,168,.2)', fillWarn:'rgba(255,138,101,.22)' };

const W = 340, H = 150, P = { l:30, r:6, t:8, b:18 };

function frame(lo, hi, ticks, fmt){
  const y = v => P.t + (1 - (v - lo) / ((hi - lo) || 1)) * (H - P.t - P.b);
  let s = '';
  ticks.forEach(v => {
    s += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="${COL.grid}"/>`
       + `<text x="0" y="${y(v) + 3}">${fmt(v)}</text>`;
  });
  return { y, s };
}
const xOf = (i, n) => P.l + (n <= 1 ? (W - P.l - P.r) / 2 : (i / (n - 1)) * (W - P.l - P.r));
const short = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month:'short', day:'numeric' });

function xLabels(dates){
  if (!dates.length) return '';
  return `<text x="${P.l}" y="${H - 3}">${short(dates[0])}</text>`
       + `<text x="${W - P.r}" y="${H - 3}" text-anchor="end">${short(dates[dates.length - 1])}</text>`;
}

// dates: every day in range. raw/avg: values per day (null where none). target: a dashed line.
export function weightChart(dates, raw, avg, target){
  const vals = raw.concat(avg).filter(v => v != null);
  if (!vals.length) return '';
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (target != null && target >= lo - 8) lo = Math.min(lo, target);
  lo = Math.floor(lo - 1); hi = Math.ceil(hi + 1);
  const f = frame(lo, hi, [lo, Math.round((lo + hi) / 2), hi], v => v);
  let s = f.s;
  if (target != null && target >= lo) s += `<line x1="${P.l}" x2="${W - P.r}" y1="${f.y(target)}" y2="${f.y(target)}" stroke="${COL.clay}" stroke-dasharray="4 4"/>`;
  s += path(avg, dates.length, f.y, COL.accent, 2.5);
  raw.forEach((v, i) => { if (v != null) s += `<circle cx="${xOf(i, dates.length)}" cy="${f.y(v)}" r="2.6" fill="${COL.muted}" opacity=".6"/>`; });
  return s + xLabels(dates);
}

function path(vals, n, y, color, w){
  let d = '', pen = false;
  vals.forEach((v, i) => {
    if (v == null) { pen = false; return; }
    d += (pen ? ' L' : ' M') + xOf(i, n).toFixed(1) + ',' + y(v).toFixed(1); pen = true;
  });
  return d ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>` : '';
}

// Sleep hours as bars (warm under 6.5 h), HRV as a line on its own scale.
export function sleepChart(dates, hours, hrv){
  if (!hours.some(v => v != null) && !hrv.some(v => v != null)) return '';
  const f = frame(0, 9, [0, 4.5, 9], v => v + 'h');
  const hv = hrv.filter(v => v != null);
  const hlo = hv.length ? Math.min(...hv) - 5 : 0, hhi = hv.length ? Math.max(...hv) + 5 : 1;
  const yh = v => P.t + (1 - (v - hlo) / ((hhi - hlo) || 1)) * (H - P.t - P.b);
  const bw = Math.max(2, (W - P.l - P.r) / dates.length * 0.6);
  let s = f.s + `<line x1="${P.l}" x2="${W - P.r}" y1="${f.y(7)}" y2="${f.y(7)}" stroke="${COL.accent}" stroke-dasharray="3 4" opacity=".5"/>`;
  hours.forEach((v, i) => {
    if (v == null) return;
    const h = Math.min(9, v);
    s += `<rect x="${xOf(i, dates.length) - bw / 2}" y="${f.y(h)}" width="${bw}" height="${f.y(0) - f.y(h)}" rx="3" fill="${v < 6.5 ? COL.fillWarn : COL.fill}"/>`;
  });
  return s + path(hrv, dates.length, yh, COL.clay, 2) + xLabels(dates);
}

// Daily deficit bars against a target line. Faded = under target.
export function deficitChart(dates, vals, target){
  const v = vals.filter(x => x != null);
  if (!v.length) return '';
  const hi = Math.max(target || 0, ...v, 1000) * 1.1, lo = Math.min(0, ...v);
  const f = frame(lo, hi, [lo, Math.round(hi / 2 / 100) * 100, Math.round(hi / 100) * 100], x => (x / 1000).toFixed(1) + 'k');
  const bw = Math.max(2, (W - P.l - P.r) / dates.length * 0.6);
  let s = f.s;
  if (target) s += `<line x1="${P.l}" x2="${W - P.r}" y1="${f.y(target)}" y2="${f.y(target)}" stroke="${COL.clay}" stroke-dasharray="4 4"/>`;
  vals.forEach((x, i) => {
    if (x == null) return;
    const top = f.y(Math.max(0, x)), bot = f.y(Math.min(0, x));
    s += `<rect x="${xOf(i, dates.length) - bw / 2}" y="${top}" width="${bw}" height="${Math.max(1, bot - top)}" rx="3" fill="${x < 0 ? COL.clay : COL.accent}" opacity="${!target || x >= target ? 1 : .45}"/>`;
  });
  return s + xLabels(dates);
}

// One line of values over dates, for punch speed and the like.
export function lineChart(dates, vals, fmt = v => v){
  const v = vals.filter(x => x != null);
  if (!v.length) return '';
  const lo = Math.floor(Math.min(...v) - 1), hi = Math.ceil(Math.max(...v) + 1);
  const f = frame(lo, hi, [lo, (lo + hi) / 2, hi], fmt);
  let s = f.s + path(vals, dates.length, f.y, COL.accent, 2.5);
  vals.forEach((x, i) => { if (x != null) s += `<circle cx="${xOf(i, dates.length)}" cy="${f.y(x)}" r="3" fill="${COL.accent}"/>`; });
  return s + xLabels(dates);
}
