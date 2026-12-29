// Vitals — Today (weight, recovery, energy) and Trends (charts, week vs week).

import { state } from '../state.js';
import { el, todayISO } from '../util.js';
import { recoveryFor } from '../recovery.js';
import { esc, n0, n1, signed, dayName, addDays, sleepHM, openSheet, closeSheet, toast } from '../ui.js';
import { weightChart, sleepChart, deficitChart } from '../charts.js';
import { campOn, campRow, targetsOn, myzoneOn, eatenOn, rmrOn, deficitOn, weightOn,
         campStartWeight, weekAverage, CAMP } from '../day.js';
import { plannedMeals } from '../camp-plan.js';
import { upsertEntry } from '../data.js';

let pane = 'today';
let range = 'camp';

export function renderVitals(){
  const t = todayISO();
  const c = campOn(t);
  const row = campRow();
  const latest = latestWeigh();
  const start = campStartWeight();
  const changeChip = c.phase !== 'before' && start != null && latest
    ? `<span class="chip">${signed(latest.w - start)} lb since ${dayName(CAMP.startDate, { month:'short', day:'numeric' })}</span>` : '';
  const when = c.phase === 'during' ? `${dayName(t)} · Camp week ${c.day.week} of 9`
    : c.phase === 'before' ? `${dayName(t)} · Camp starts in ${c.daysToStart} day${c.daysToStart === 1 ? '' : 's'}`
    : dayName(t);

  el('view-vitals').innerHTML = `
    <header class="top"><div><div class="when">${esc(when)}</div><h1>Vitals</h1></div>${changeChip}</header>
    <div class="seg" id="vi_seg"><button data-p="today" class="${pane === 'today' ? 'on' : ''}">Today</button><button data-p="trends" class="${pane === 'trends' ? 'on' : ''}">Trends</button></div>
    ${pane === 'today' ? todayHTML(t, c, row, latest, start) : trendsHTML(t, row)}`;
}

function latestWeigh(){
  const ds = Object.keys(state.entries).filter(d => weightOn(d) != null).sort();
  return ds.length ? { d: ds[ds.length - 1], w: weightOn(ds[ds.length - 1]) } : null;
}

// ---------------------------------------------------------------- Today
function todayHTML(t, c, row, latest, start){
  return weightCard(t, row, latest, start) + recoveryCard(t, c) + energyCard(t);
}

function weightCard(t, row, latest, start){
  const avg = weekAverage(t), avgPrev = weekAverage(addDays(t, -7));
  const target = row && row.targetWeight != null ? Number(row.targetWeight) : null;
  const today = weightOn(t);
  const lab = today != null ? 'Weight · this morning' : latest ? `Last weigh-in · ${dayName(latest.d, { month:'short', day:'numeric' })}` : 'Weight';
  const now = avg ?? (latest && latest.w);
  let progress = '';
  if (start != null && target != null && now != null && start > target) {
    const pct = Math.max(0, Math.min(100, (start - now) / (start - target) * 100));
    progress = `<div class="bar" style="margin-top:14px"><i style="width:${pct}%"></i></div>
      <div class="row sub" style="margin-top:6px"><span>Start ${n1(start)}</span><span>${n1(Math.max(0, now - target))} to go</span><span>Target ${n1(target)}</span></div>`;
  }
  return `<div class="card glow">
    <div class="row"><span class="lab">${esc(lab)}</span><button class="linkish" data-act="weigh">${today != null ? 'Edit' : 'Log weigh-in'}</button></div>
    <div class="row" style="align-items:flex-end;margin-top:8px;">
      <div class="big">${latest ? n1(today ?? latest.w) : '—'}<small>lb</small></div>
      <div style="text-align:right">
        <div class="v">${n1(avg)}<small>7-day avg</small></div>
        <div class="sub">${avg != null && avgPrev != null ? `<span class="${avg <= avgPrev ? 'up' : 'down'}">${signed(avg - avgPrev)}</span> vs last week` : 'Watch the average, not the day'}</div>
      </div>
    </div>${progress}</div>`;
}

const VERDICT = { push:'Ready. Push it today.', plan:'Steady. Train as planned.', easy:'Low. Go easy today.' };

function recoveryCard(t, c){
  if (state.oura === null) return '';
  const r = recoveryFor(state.oura, t);
  if (!r) return `<div class="card"><div class="lab">Recovery</div><div class="note">No Oura data yet. It syncs from the Air at 9 AM.</div></div>`;
  const row = r.row;
  const pill = `<span class="pill ${r.call === 'push' ? 'push' : r.call === 'easy' ? 'easy' : ''}">${esc(r.label)}</span>`;
  const verdict = r.label === 'No score' ? 'No score yet.' : VERDICT[r.call];
  const plan = c.phase === 'during' ? `Today: ${c.day.am}${c.day.pm && c.day.pm !== 'Rest' ? '. Then ' + c.day.pm : ''}.` : '';
  return `<div class="card glow-warm">
    <div class="row"><span class="lab">Recovery · ${r.stale ? dayName(row.day, { month:'short', day:'numeric' }) : 'last night'}</span>${pill}</div>
    <div class="verdict">${esc(verdict)}</div>
    <div class="grid3">
      <div><span class="lab">Readiness</span><span class="v">${row.readiness_score ?? '—'}</span></div>
      <div><span class="lab">Sleep</span><span class="v">${sleepHM(row.total_sleep_min)}</span></div>
      <div><span class="lab">HRV</span><span class="v">${row.avg_hrv != null ? Math.round(row.avg_hrv) : '—'}<small>ms${r.hrvPct != null ? ' ' + (r.hrvPct >= 0 ? '+' : '') + r.hrvPct + '%' : ''}</small></span></div>
    </div>
    <div class="grid3">
      <div><span class="lab">Resting HR</span><span class="v">${row.lowest_hr ?? '—'}<small>bpm</small></span></div>
      <div><span class="lab">Deep sleep</span><span class="v">${sleepHM(row.deep_sleep_min)}</span></div>
      <div><span class="lab">Temp</span><span class="v">${row.temp_deviation != null ? signed(Number(row.temp_deviation)) + '°' : '—'}</span></div>
    </div>
    <div class="note">${esc(r.why)}${plan ? '<br>' + esc(plan) : ''}</div></div>`;
}

function energyCard(t){
  const tg = targetsOn(t);
  const mz = myzoneOn(t), eaten = eatenOn(t), rmr = rmrOn(t);
  const meter = (label, v, target, over) => {
    const pct = target ? Math.min(100, v / target * 100) : 0;
    return `<div class="meter"><div class="row"><span>${label}</span><span><b>${n0(v)}</b>${target ? ' / ' + n0(target) : ''}</span></div>
      ${target ? `<div class="bar"><i class="${over ? 'over' : ''}" style="width:${pct}%"></i></div>` : ''}</div>`;
  };
  if (!tg) {
    const net = rmr + mz - eaten.kcal;
    return `<div class="card"><div class="row"><span class="lab">Energy · so far today</span><span class="pill muted">Myzone 9, 12 and 9</span></div>
      ${meter('Burned on Myzone', mz)}${meter('Eaten', eaten.kcal)}${meter('Net so far', net)}
      <div class="note">Net = resting burn (${n0(rmr)}) + Myzone − what you ate.</div></div>`;
  }
  // Projected: if the rest of today's plan is eaten and Myzone reaches its target.
  const ticked = new Set(state.diaryDate === t ? state.diary.filter(d => d.source === 'plan').map(d => d.name) : []);
  const rest = plannedMeals(t).filter(m => !ticked.has(m.name)).reduce((a, m) => a + m.kcal, 0);
  const proj = rmr + Math.max(mz, tg.myzone) - (eaten.kcal + rest);
  return `<div class="card"><div class="row"><span class="lab">Energy · so far today</span><span class="pill muted">Myzone syncs 9, 12, 9</span></div>
    ${meter('Burned on Myzone', mz, tg.myzone)}
    ${meter('Eaten', eaten.kcal, tg.kcal, eaten.kcal > tg.kcal)}
    ${meter('Projected deficit', proj, tg.deficit, proj < tg.deficit)}
    <div class="note">Projected = resting burn (${n0(rmr)}) + Myzone ${n0(Math.max(mz, tg.myzone))} − food (eaten plus the rest of today's plan).</div></div>`;
}

// ---------------------------------------------------------------- Trends
function trendsHTML(t, row){
  const from = range === '7' ? addDays(t, -6) : range === '30' ? addDays(t, -29)
    : (t >= CAMP.startDate ? CAMP.startDate : addDays(t, -29));
  const to = t;
  const dates = []; for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  const campLabel = t >= CAMP.startDate ? 'This camp' : '30 days';

  const raw = dates.map(weightOn), avg = dates.map(d => weekAverage(d));
  const target = row && row.targetWeight != null ? Number(row.targetWeight) : null;
  const firstW = raw.find(v => v != null), lastW = [...avg].reverse().find(v => v != null);
  const ouraBy = new Map((state.oura || []).map(o => [o.day, o]));
  const hours = dates.map(d => ouraBy.has(d) && ouraBy.get(d).total_sleep_min != null ? ouraBy.get(d).total_sleep_min / 60 : null);
  const hrv = dates.map(d => ouraBy.has(d) && ouraBy.get(d).avg_hrv != null ? Number(ouraBy.get(d).avg_hrv) : null);
  const defs = dates.map(d => d === t ? null : deficitOn(d));
  const mean = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; };
  const deficitTarget = t >= CAMP.startDate ? CAMP.deficit : null;

  const svg = s => s ? `<svg class="chart" viewBox="0 0 340 150" preserveAspectRatio="none">${s}</svg>` : '<div class="empty">Nothing logged in this range yet.</div>';
  return `
    <div class="chips" id="vi_range">
      ${[['7', '7 days'], ['30', '30 days'], ['camp', campLabel]].filter((x, i, a) => !(x[0] === 'camp' && campLabel === '30 days')).map(([k, l]) =>
        `<button class="chip ${range === k ? 'green' : ''}" data-r="${k}">${l}</button>`).join('')}
    </div>
    <div class="card">
      <div class="row"><span class="lab">Weight</span><span class="sub">${firstW != null && lastW != null ? `<b class="${lastW <= firstW ? 'up' : 'down'}">${signed(lastW - firstW)} lb</b> in range` : ''}</span></div>
      ${svg(weightChart(dates, raw, avg, target))}
      <div class="legend"><span><i style="background:var(--accent)"></i>7-day average</span><span><i style="background:var(--muted);height:6px;width:6px;border-radius:50%"></i>Weigh-ins</span>${target != null ? '<span><i style="background:var(--clay)"></i>Target</span>' : ''}</div>
    </div>
    ${state.oura === null ? '' : `<div class="card">
      <div class="row"><span class="lab">Sleep and HRV</span><span class="sub">avg ${sleepHM(mean(hours) != null ? mean(hours) * 60 : null)} · ${mean(hrv) != null ? Math.round(mean(hrv)) + ' ms' : '—'}</span></div>
      ${svg(sleepChart(dates, hours, hrv))}
      <div class="legend"><span><i style="background:rgba(125,211,168,.35);height:8px"></i>Hours slept</span><span><i style="background:var(--clay)"></i>HRV (ms)</span></div>
    </div>`}
    <div class="card">
      <div class="row"><span class="lab">Daily deficit</span><span class="sub">${deficitTarget ? 'target ' + n0(deficitTarget) + ' · ' : ''}avg <b>${n0(mean(defs))}</b></span></div>
      ${svg(deficitChart(dates, defs, deficitTarget))}
      <div class="sub" style="margin-top:4px">Days with no food logged are left out.</div>
    </div>
    ${weekVsWeek(t)}`;
}

function weekVsWeek(t){
  const span = (end) => { const a = []; for (let i = 6; i >= 0; i--) a.push(addDays(end, -i)); return a; };
  const cur = span(t), prev = span(addDays(t, -7));
  const mean = a => { const v = a.filter(x => x != null && !isNaN(x)); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; };
  const sum = a => a.reduce((p, q) => p + (Number(q) || 0), 0);
  const ouraBy = new Map((state.oura || []).map(o => [o.day, o]));
  const o = (ds, k) => mean(ds.map(d => ouraBy.has(d) ? ouraBy.get(d)[k] : null));
  const eaten = ds => mean(ds.filter(d => eatenOn(d).logged).map(d => eatenOn(d).kcal));
  const rounds = ds => sum((state.fightLog || []).filter(n => n.kind === 'spar' && ds.includes(n.date)).map(n => n.rounds));
  const rows = [
    ['Avg weight', weekAverage(t), weekAverage(addDays(t, -7)), v => n1(v), -1, 1],
    ['Resting HR', o(cur, 'lowest_hr'), o(prev, 'lowest_hr'), v => n0(v), -1, 0],
    ['Myzone kcal', sum(cur.map(myzoneOn)), sum(prev.map(myzoneOn)), v => n0(v), 1, 0],
    ['Avg eaten', eaten(cur), eaten(prev), v => n0(v), 0, 0],
    ['Avg sleep', o(cur, 'total_sleep_min'), o(prev, 'total_sleep_min'), v => sleepHM(v), 1, -1],
    ['Sparring rounds', rounds(cur), rounds(prev), v => n0(v), 1, 0],
  ];
  return `<div class="card"><div class="lab">Last 7 days vs the 7 before</div><div class="grid2">${rows.map(([l, a, b, f, good, d]) => {
    let delta = '';
    if (a != null && b != null) {
      const diff = a - b;
      const cls = good === 0 || !diff ? '' : (diff * good > 0 ? 'up' : 'down');
      const txt = d === -1 ? (diff >= 0 ? '+' : '−') + sleepHM(Math.abs(diff)).replace(/^0h /, '') : signed(diff, d);
      delta = `<small class="${cls}">${txt}</small>`;
    }
    return `<div><span class="lab">${l}</span><span class="v">${a == null ? '—' : f(a)} ${delta}</span></div>`;
  }).join('')}</div></div>`;
}

// ---------------------------------------------------------------- weigh-in
export function openWeigh(date = todayISO()){
  const e = state.entries[date];
  openSheet(`<h2>Log weigh-in</h2><div class="sub">On waking, before food. Watch the 7-day average, not the day.</div>
    <label class="f">Date</label><input type="date" id="wi_date" value="${date}" max="${todayISO()}">
    <label class="f">Weight (lb)</label><input type="number" step="0.1" inputmode="decimal" id="wi_w" value="${e && e.weight != null ? e.weight : ''}" placeholder="e.g. 262.4">
    <div class="gap"></div><button class="btn" id="wi_save">Save</button>`, body => {
    const w = body.querySelector('#wi_w'); setTimeout(() => w.focus(), 250);
    body.querySelector('#wi_date').onchange = ev => {
      const x = state.entries[ev.target.value]; w.value = x && x.weight != null ? x.weight : '';
    };
    body.querySelector('#wi_save').onclick = async () => {
      const d = body.querySelector('#wi_date').value, v = parseFloat(w.value);
      if (!d || isNaN(v) || v < 80 || v > 500) { toast('Enter a weight in lb'); return; }
      const base = state.entries[d] || { weight:null, extraCal:0, trainingCal:0, notes:'', trainingCalManual:false, rmrUsed:null, baseCalUsed:null };
      closeSheet();
      await upsertEntry(d, Object.assign({}, base, { weight: v }));
      toast(`Saved ${v} lb`);
    };
  });
}

export function wireVitals(){
  el('view-vitals').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.p) { pane = b.dataset.p; renderVitals(); }
    else if (b.dataset.r) { range = b.dataset.r; renderVitals(); }
    else if (b.dataset.act === 'weigh') openWeigh();
  });
}
