// Me — the camp, body scans, where the data comes from, and a few settings.

import { sb, state } from '../state.js';
import { el, todayISO } from '../util.js';
import { CAMP } from '../camp-plan.js';
import { campRow, campOn, campStartWeight } from '../day.js';
import { esc, n0, n1, signed, dayName, daysBetween, openSheet, closeSheet, toast, confirmTap } from '../ui.js';
import { saveCamp, addDexaScan, saveSettings } from '../data.js';
import { openWeigh } from './vitals.js';
import { sortedDates, intakeFor, burnFor, rmrFor } from '../calc.js';

const short = iso => dayName(iso, { month:'short', day:'numeric' });
const long = iso => dayName(iso, { month:'short', day:'numeric', year:'numeric' });

// The name lives on the sign-in account (Supabase auth user_metadata.full_name),
// so it needs no database change. Tap it to set or change it.
const fullName = () => ((state.user && state.user.user_metadata && state.user.user_metadata.full_name) || '').trim();
const initials = () => fullName() ? fullName().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() : 'Me';
function nameHead(){
  return fullName()
    ? `<h1><button class="h1btn" data-act="name">${esc(fullName())}</button></h1>`
    : `<h1><button class="h1btn" data-act="name">Me</button></h1><button class="sub link" data-act="name">Add your name ›</button>`;
}

function openName(){
  openSheet(`<h2>Your name</h2><div class="sub">Shown at the top of this tab.</div>
    <label class="f">Full name</label><input type="text" id="nm_v" autocomplete="name" value="${esc(fullName())}">
    <div class="gap"></div><button class="btn" id="nm_save">Save</button>`, body => {
    body.querySelector('#nm_save').onclick = async () => {
      const v = body.querySelector('#nm_v').value.trim();
      if (!v) { toast('Enter your name'); return; }
      const { data, error } = await sb.auth.updateUser({ data: { full_name: v } });
      if (error) { toast('Could not save'); return; }
      state.user = data.user; closeSheet(); renderMe(); toast('Saved');
    };
  });
}

export function renderMe(){
  el('view-me').innerHTML = `
    <header class="top"><div><div class="when">Goal: win at White Collar Fight Night, fall 2027</div>${nameHead()}</div><span class="avatar">${esc(initials())}</span></header>
    ${state.phase10 ? '' : setupCard()}
    ${campCard()}
    ${scanCard()}
    ${connCard()}
    <div class="card list">
      <button class="li" data-act="weigh"><span>Log a weigh-in</span><span class="sub">›</span></button>
      <button class="li" data-act="rmr"><span>Resting burn</span><span class="sub">${n0(state.settings.rmr)} kcal ›</span></button>
      <button class="li" data-act="export"><span>Export my data</span><span class="sub">CSV ›</span></button>
      <a class="li" href="classic.html"><span>Classic app</span><span class="sub">Round timer, drills, planner ›</span></a>
      <button class="li" data-act="out"><span>Sign out</span><span class="sub sync-status"></span></button>
    </div>`;
}

function setupCard(){
  return `<div class="card setup"><div class="lab down">Finish setup</div>
    <div class="note" style="margin-top:6px">Workout notes and punch speed need one database step. In Supabase, open the SQL editor, paste <b>supabase-phase10.sql</b> from the app folder and run it. It only adds columns, nothing is changed or deleted. Sparring notes work without it.</div></div>`;
}

function campCard(){
  const t = todayISO(), c = campOn(t), row = campRow();
  const start = campStartWeight();
  const span = `${dayName(CAMP.startDate)} to ${dayName(CAMP.endDate)}`;
  const progress = c.phase === 'during'
    ? `<div class="bar" style="margin-top:12px"><i style="width:${c.dayIndex / c.total * 100}%"></i></div>
       <div class="row sub" style="margin-top:6px"><span>Day ${c.dayIndex} of ${c.total}</span><span>${c.daysLeft} days left</span></div>`
    : c.phase === 'before' ? `<div class="sub" style="margin-top:6px">Starts in ${c.daysToStart} day${c.daysToStart === 1 ? '' : 's'}.</div>`
    : `<div class="sub" style="margin-top:6px">Finished.</div>`;
  const targets = `<div class="grid2">
      <div><span class="lab">Weight</span><span class="v">${start != null ? n1(start) : '—'} → ${row && row.targetWeight != null ? n1(row.targetWeight) : '—'}<small>lb</small></span></div>
      <div><span class="lab">Eat</span><span class="v">${n0(CAMP.kcal)}<small>kcal</small></span></div>
      <div><span class="lab">Protein</span><span class="v">${CAMP.protein}<small>g</small></span></div>
      <div><span class="lab">Deficit</span><span class="v">${n0(CAMP.deficit)}<small>a day</small></span></div></div>`;
  return `<div class="card glow">
    <div class="row"><span class="lab">${c.phase === 'before' ? 'Next camp' : 'Current camp'}</span>${row ? '<button class="linkish" data-act="camp">Edit</button>' : ''}</div>
    <div class="verdict" style="margin-top:6px">${esc(row ? row.name : CAMP.name)}</div>
    <div class="sub">${span} · 8 weeks</div>
    ${progress}${targets}
    ${row ? '' : `<div class="note">Set your target weight to see progress on Vitals.</div><div class="gap"></div><button class="btn" data-act="camp">Set up this camp</button>`}
    <div class="row" style="margin-top:14px"><button class="linkish" data-act="past">Past camps ›</button>${row ? '<button class="linkish" data-act="end" style="color:var(--clay)">End camp</button>' : ''}</div>
  </div>`;
}

function scanCard(){
  const scans = (state.dexaScans || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const next = CAMP.scans.find(d => d >= todayISO());
  if (!scans.length) return `<div class="card"><div class="row"><span class="lab">Body scans · DEXA</span><button class="linkish" data-act="scan">+ Add scan</button></div><div class="note">No scans yet.</div></div>`;
  const last = scans[0], first = scans[scans.length - 1];
  const fat = s => s.weight != null && s.bf != null ? s.weight * s.bf / 100 : null;
  const missingDec = !scans.some(s => s.date === '2026-12-18');
  return `<div class="card">
    <div class="row"><span class="lab">Body scans · DEXA</span><button class="linkish" data-act="scan">+ Add scan</button></div>
    ${missingDec ? `<div class="note down">Your Dec 18 scan isn't in the app yet. <button class="linkish" data-act="scan-dec">Add it</button></div>` : ''}
    <div class="row" style="align-items:flex-end;margin-top:8px">
      <div class="big" style="font-size:46px">${n1(last.bf)}<small>% fat</small></div>
      <div style="text-align:right"><div class="sub">Latest: ${short(last.date)}</div>${scans.length > 1 ? `<div class="sub"><span class="${last.bf <= first.bf ? 'up' : 'down'}">${signed(last.bf - first.bf)} pts</span> since ${short(first.date)}</div>` : ''}</div>
    </div>
    <div class="grid3">
      <div><span class="lab">Fat</span><span class="v">${n1(fat(last))}${scans.length > 1 && fat(first) != null ? `<small class="${fat(last) <= fat(first) ? 'up' : 'down'}">${signed(fat(last) - fat(first))}</small>` : ''}</span></div>
      <div><span class="lab">Lean</span><span class="v">${n1(last.lean)}${scans.length > 1 ? `<small class="${last.lean >= first.lean ? 'up' : 'down'}">${signed(last.lean - first.lean)}</small>` : ''}</span></div>
      <div><span class="lab">Resting burn</span><span class="v">${n0(state.settings.rmr)}</span></div>
    </div>
    <div class="rows">
      ${scans.map(s => `<div class="row"><span>${long(s.date)}</span><span class="sub">${n1(s.weight)} lb · ${n1(s.bf)}%</span></div>`).join('')}
      ${next ? `<div class="row"><span class="up">Next: ${dayName(next)}${CAMP.scans.filter(d => d > next).map(d => ', then ' + dayName(d)).join('')}</span><span></span></div>` : ''}
    </div>
    <div class="note">Resting burn comes from your latest scan and drives the deficit numbers.</div></div>`;
}

function connCard(){
  const t = todayISO();
  const latest = (arr, k) => (arr || []).map(x => x[k]).filter(Boolean).sort().pop() || null;
  const items = [
    ['Myzone', latest(state.workouts, 'date')],
    ['Archetype classes', latest((state.reservations || []).filter(r => r.date <= t), 'date')],
    ['FightCamp', state.fcWorkouts === null ? 'missing' : latest(state.fcWorkouts, 'date')],
    ['Oura', state.oura === null ? 'missing' : latest(state.oura, 'day')],
  ];
  return `<div class="card"><div class="lab">Where your data comes from</div>
    ${items.map(([n, d]) => {
      const age = d && d !== 'missing' ? daysBetween(d, t) : null;
      const cls = d === 'missing' ? 'old' : age != null && age <= 3 ? 'ok' : 'old';
      const txt = d === 'missing' ? 'Not set up' : d ? (age === 0 ? 'Today' : age === 1 ? 'Yesterday' : short(d)) : 'Nothing yet';
      return `<div class="conn"><span class="dot ${cls}"></span><span>${n}</span><span class="sub">Latest: ${txt}</span></div>`;
    }).join('')}
    <div class="note">The MacBook Air syncs these at 9 AM, noon and 9 PM. Punch speed is typed in by hand.</div></div>`;
}

// ---------------------------------------------------------------- sheets
function openCamp(){
  const row = campRow();
  const v = row || { name: CAMP.name, startDate: CAMP.startDate, endDate: CAMP.endDate, targetWeight: null };
  openSheet(`<h2>${row ? 'Edit camp' : 'Set up this camp'}</h2><div class="sub">Calories, protein and Myzone targets come from the camp plan.</div>
    <label class="f">Name</label><input id="cp_n" value="${esc(v.name)}">
    <div class="f2"><div><label class="f">Start</label><input type="date" id="cp_s" value="${v.startDate}"></div><div><label class="f">End</label><input type="date" id="cp_e" value="${v.endDate}"></div></div>
    <label class="f">Target weight (lb)</label><input type="number" step="0.5" inputmode="decimal" id="cp_t" value="${v.targetWeight ?? ''}" placeholder="e.g. 245">
    <div class="gap"></div><button class="btn" id="cp_save">Save</button>`, body => {
    const q = id => body.querySelector(id);
    q('#cp_save').onclick = async () => {
      const tw = q('#cp_t').value === '' ? null : Number(q('#cp_t').value);
      const camp = { id: row && row.id, name: q('#cp_n').value.trim() || CAMP.name,
        startDate: q('#cp_s').value, endDate: q('#cp_e').value, targetWeight: tw, archived: false };
      if (!camp.startDate || !camp.endDate || camp.endDate < camp.startDate) { toast('Check the dates'); return; }
      closeSheet();
      toast(await saveCamp(camp) ? 'Camp saved' : 'Could not save');
    };
  });
}

function openPast(){
  const rows = (state.camps || []).filter(c => c.archived || c.endDate < todayISO())
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  openSheet(`<h2>Past camps</h2>${rows.length ? `<div class="rows" style="border-top:0">${rows.map(c =>
    `<div class="row"><span>${esc(c.name)}</span><span class="sub">${short(c.startDate)} to ${short(c.endDate)}${c.targetWeight ? ' · target ' + n1(c.targetWeight) : ''}</span></div>`).join('')}</div>` : '<div class="note">None yet.</div>'}`);
}

function openScan(prefill){
  const p = prefill || {};
  openSheet(`<h2>Add DEXA scan</h2><div class="sub">From the BodySpec report.</div>
    <label class="f">Date</label><input type="date" id="sc_d" value="${p.date || todayISO()}">
    <div class="f2"><div><label class="f">Total weight (lb)</label><input type="number" step="0.1" inputmode="decimal" id="sc_w" value="${p.weight ?? ''}"></div>
      <div><label class="f">Body fat %</label><input type="number" step="0.1" inputmode="decimal" id="sc_bf" value="${p.bf ?? ''}"></div></div>
    <div class="f2"><div><label class="f">Lean (lb)</label><input type="number" step="0.1" inputmode="decimal" id="sc_l" value="${p.lean ?? ''}"></div>
      <div><label class="f">Resting burn (RMR)</label><input type="number" inputmode="numeric" id="sc_r" value="${p.rmr ?? ''}"></div></div>
    <div class="gap"></div><button class="btn" id="sc_save">Save scan</button>`, body => {
    const q = id => body.querySelector(id), num = id => q(id).value === '' ? null : Number(q(id).value);
    q('#sc_save').onclick = async () => {
      const s = { date: q('#sc_d').value, weight: num('#sc_w'), bf: num('#sc_bf'), lean: num('#sc_l'), rmr: num('#sc_r'), label: 'DEXA' };
      if (!s.date || s.weight == null || s.bf == null || s.lean == null) { toast('Fill in date, weight, body fat and lean'); return; }
      if ((state.dexaScans || []).some(x => x.date === s.date)) { toast('There is already a scan on that date'); return; }
      closeSheet();
      toast(await addDexaScan(s) ? 'Scan saved' : 'Could not save');
    };
  });
}

function openRmr(){
  openSheet(`<h2>Resting burn</h2><div class="sub">Calories you burn at rest, from your latest DEXA. Changing it affects today on; past days keep the number they were logged with.</div>
    <label class="f">RMR (kcal)</label><input type="number" inputmode="numeric" id="rm_v" value="${state.settings.rmr}">
    <div class="gap"></div><button class="btn" id="rm_save">Save</button>`, body => {
    body.querySelector('#rm_save').onclick = async () => {
      const v = Number(body.querySelector('#rm_v').value);
      if (!(v > 1000 && v < 4000)) { toast('Enter a number between 1,000 and 4,000'); return; }
      closeSheet(); await saveSettings({ rmr: v }); toast('Saved');
    };
  });
}

function exportCsv(){
  let csv = 'date,weight,training_cal,rmr_used,intake,burn,net_deficit,notes\n';
  sortedDates().forEach(d => {
    const e = state.entries[d];
    const intake = state.foodDays && state.foodDays[d] && state.foodDays[d].kcal ? state.foodDays[d].kcal : intakeFor(e);
    const burn = burnFor(e);
    csv += [d, e.weight ?? '', e.trainingCal || 0, rmrFor(e), intake, burn, burn - intake, '"' + String(e.notes || '').replace(/"/g, '""') + '"'].join(',') + '\n';
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type:'text/csv' }));
  a.download = `fight-camp-${todayISO()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function wireMe(){
  el('view-me').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'camp') openCamp();
    else if (a === 'past') openPast();
    else if (a === 'end') confirmTap(b, 'Tap again to end the camp', async () => {
      const row = campRow(); if (!row) return;
      toast(await saveCamp(Object.assign({}, row, { archived: true })) ? 'Camp ended. It moved to Past camps.' : 'Could not save');
    });
    else if (a === 'scan') openScan();
    else if (a === 'scan-dec') openScan({ date:'2026-12-18', weight:269.0, bf:28.2, lean:183.9, rmr:2140 });
    else if (a === 'name') openName();
    else if (a === 'weigh') openWeigh();
    else if (a === 'rmr') openRmr();
    else if (a === 'export') exportCsv();
    else if (a === 'out') confirmTap(b.querySelector('span'), 'Tap again to sign out', () => sb.auth.signOut());
  });
}
