// Training — the day's plan, then every session: Archetype class, Myzone,
// FightCamp and notes joined by the rules in sessions.js.

import { state } from '../state.js';
import { el, todayISO } from '../util.js';
import { localNow } from '../archetype.js';
import { sessionsFor } from '../sessions.js';
import { planDay, planWeek, SC, SC_INTRO, SC_INTERVALS, SC_WEEKS } from '../camp-plan.js';
import { myzoneOn } from '../day.js';
import { esc, n0, dayName, clock, addDays, mondayOf, openSheet, closeSheet, toast, confirmTap } from '../ui.js';
import { saveFightLog, deleteFightLog, saveFcSpeed, saveFcLink, saveWorkoutName } from '../data.js';

let sel = null;
const DOW = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

export function renderTraining(){
  const t = todayISO();
  if (!sel) sel = t;
  const mon = mondayOf(sel);
  const pd = planDay(sel), wk = pd && planWeek(pd.week);
  const { sessions, loneNotes } = sessionsFor(sel, localNow());

  const days = DOW.map((d, i) => {
    const iso = addDays(mon, i);
    const n = sessionsFor(iso, localNow()).sessions.length;
    const planned = planDay(iso) && iso > t ? 2 : 0;
    const dots = n ? '<i></i>'.repeat(Math.min(n, 4)) : '<i class="p"></i>'.repeat(planned);
    return `<button class="day ${iso === sel ? 'on' : ''} ${iso === t ? 'today' : ''}" data-day="${iso}"><span class="d">${d}</span><span class="n">${Number(iso.slice(8))}</span><span class="dots">${dots}</span></button>`;
  }).join('');

  el('view-training').innerHTML = `
    <header class="top"><div><div class="when">${wk ? `Camp week ${wk.n} · ${esc(wk.title)}` : dayName(sel, { weekday:'long', month:'short', day:'numeric' })}</div><h1>Training</h1></div>
      <button class="chip green" data-act="log">+ Notes</button></header>
    <div class="weeknav"><button class="arr" data-wk="-7" aria-label="Previous week">‹</button>${days}<button class="arr" data-wk="7" aria-label="Next week">›</button></div>
    ${planCard(sel, t, pd, wk, sessions)}
    <div class="section-h"><span class="lab">${sessions.length ? `Logged · ${sessions.length} session${sessions.length > 1 ? 's' : ''}` : 'Logged'}</span>${sessions.length ? '<span class="sub">Tap a session for details</span>' : ''}</div>
    ${sessions.length ? sessions.map(s => sessionCard(s, pd)).join('') : `<div class="card sub">${sel > t ? 'Nothing yet: this day is still ahead.' : 'Nothing logged. Classes come from the Archetype sync and Myzone from the 9, 12 and 9 syncs on the Air.'}</div>`}
    ${loneNotes.length ? `<div class="card"><div class="lab">Notes for the day</div>${loneNotes.map(noteBox).join('')}</div>` : ''}`;
}

function planCard(iso, t, pd, wk, sessions){
  if (!pd) return '';
  const half = s => s.start ? (s.start < '12:00' ? 'AM' : 'PM') : null;
  const status = (w) => {
    if (iso > t) return '<span class="pill muted">Planned</span>';
    if (sessions.some(s => half(s) === w)) return '<span class="pill">Done</span>';
    if (iso < t || (w === 'AM' && localNow().time > '12:00')) return '<span class="pill muted">Not logged</span>';
    return '<span class="pill muted">Later</span>';
  };
  const mz = myzoneOn(iso);
  const lines = [['AM', pd.am], ['PM', pd.pm]].filter(([, x]) => x)
    .map(([w, x]) => `<div class="plan-line"><span class="w">${w}</span><span>${esc(x)}</span><span class="st">${x === 'Rest' ? '' : status(w)}</span></div>`).join('');
  return `<div class="card">
    <div class="row"><span class="lab">${iso === t ? "Today's plan" : dayName(iso) + ' plan'}</span><span class="sub">Myzone <b>${n0(mz)}</b> / ${n0(pd.myzone)}</span></div>
    <div style="margin-top:6px">${lines}</div>
    ${scBlocks(pd, wk)}
    <div class="note">Skill: ${esc(wk.skill)}. Sparring: ${esc(wk.sparring)}.</div></div>`;
}

// The S&C workout(s) named in the day's plan, spelled out, with this week's sets.
function scBlocks(pd, wk){
  const txt = [pd.am, pd.pm].filter(Boolean).join(' ');
  return ['A', 'B'].filter(k => txt.includes('S&C ' + k)).map((k, i) => {
    const w = SC_WEEKS[wk.n], s = SC[k];
    const sets = w ? w[k === 'A' ? 0 : 1] : null;
    const iv = txt.match(/intervals x (\d+)/);
    return `<details class="sc"${i === 0 ? '' : ''}>
      <summary><span>${esc(s.title)}</span><span class="sub">${sets ? sets + ' sets' : ''} ›</span></summary>
      <div class="note" style="margin-top:6px">${esc(SC_INTRO)}${w ? ' ' + esc(w[2]) + '.' : ''}</div>
      <div class="rows" style="border-top:0">${s.moves.map(([m, r, how]) =>
        `<div class="row sc-move"><div><div>${esc(m)}</div><div class="sub">${esc(how)}</div></div><span class="sub">${sets ? sets + ' × ' : ''}${esc(r)}</span></div>`).join('')}</div>
      <div class="note">${esc(s.note)}${k === 'A' && iv ? ' ' + esc(SC_INTERVALS) + ' ' + iv[1] + ' rounds today.' : ''}</div>
    </details>`;
  }).join('');
}

// A solo workout's name: its own (typed or synced), else bag work when FightCamp
// joined it, else the day's PM plan for an afternoon session (S&C, bike, walk).
function solName(s, pd){
  if (s.workout && s.workout.name) return s.workout.name;
  if (s.fc) return 'Bag work';
  if (pd && s.start && s.start >= '12:00' && pd.pm && pd.pm !== 'Rest') return pd.pm.split('. ')[0];
  if (pd && s.start && s.start < '12:00' && /^(Easy|Test|Retest)/.test(pd.am)) return pd.am.split('. ')[0];
  return 'Solo workout';
}

// What a session is called: a name you typed wins; otherwise the class, or the
// automatic solo name. (A name the Archetype sync wrote is not "typed".)
function typedName(w){ return w && w.name && w.name !== w.nameAuto ? w.name : ''; }
function sName(s, pd){ return typedName(s.workout) || (s.kind === 'class' ? s.title : solName(s, pd)); }

function sessionCard(s, pd){
  const title = sName(s, pd);
  const w = s.workout, f = s.fc;
  const speed = f ? (f.avgSpeed != null ? `<span class="v">${f.avgSpeed}<small>mph</small></span>`
    : `<button class="src add" style="align-self:flex-start;margin-top:3px" data-speed="${f.id}">+ Add</button>`) : '';
  const stats = f
    ? `<div><span class="lab">Strikes</span><span class="v">${n0(f.strikes)}</span></div>
       <div><span class="lab">Output</span><span class="v">${n0(f.output)}</span></div>
       <div><span class="lab">Avg speed</span>${speed}</div>
       <div><span class="lab">${w ? 'Myzone' : 'Minutes'}</span><span class="v">${w ? n0(w.calories) : n0(f.minutes)}</span></div>`
    : w ? `<div><span class="lab">Kcal</span><span class="v">${n0(w.calories)}</span></div>
       <div><span class="lab">Minutes</span><span class="v">${n0(w.minutes)}</span></div>
       <div><span class="lab">Effort</span><span class="v">${w.avgEffort != null ? n0(w.avgEffort) + '<small>%</small>' : '—'}</span></div>
       <div><span class="lab">Started</span><span class="v" style="font-size:16px">${clock(w.startTime)}</span></div>`
    : '';
  const when = s.start ? clock(s.start) : 'Time not given';
  return `<div class="card tap" data-sess="${esc(s.key)}">
    <div class="row"><span class="lab">${when}${s.coach ? ' · ' + esc(s.coach) : ''}</span>${s.kind === 'class' ? '<span class="pill">Class</span>' : '<span class="pill muted">Solo</span>'}</div>
    <div class="sess-title">${esc(title)}</div>
    ${stats ? `<div class="stats">${stats}</div>` : ''}
    ${s.notes.map(noteBox).join('')}
    <div class="srcs">
      <span class="src ${s.classes.length ? 'on' : ''}">${s.classes.length ? 'Archetype ✓' : 'No class'}</span>
      <span class="src ${w ? 'on' : ''}">${w ? 'Myzone ✓' : 'No Myzone'}</span>
      <span class="src ${f ? 'on' : ''}">FightCamp ${f ? '✓' : '–'}</span>
      <button class="src ${s.notes.length ? 'on' : 'add'}" data-notes="${esc(s.key)}">${s.notes.length ? 'Notes ✓' : '+ Notes'}</button>
    </div></div>`;
}

function noteBox(n){
  if (n.kind === 'spar') return `<div class="notebox"><b>${n.rounds ? n.rounds + ' rounds' : 'Sparring'}${n.partner ? ' with ' + esc(n.partner) : ''}</b>${n.feel ? ' · felt ' + n.feel + '/10' : ''}
    ${n.worked ? `<br><span class="k good">Worked</span>${esc(n.worked)}` : ''}${n.fix ? `<br><span class="k fix">Fix</span>${esc(n.fix)}` : ''}</div>`;
  if (n.kind === 'coach') return `<div class="notebox"><b>Coach note</b><br>${esc(n.fix || n.worked)}</div>`;
  return `<div class="notebox"><b>Workout note</b>${n.feel ? ' · effort ' + n.feel + '/10' : ''}${n.worked ? '<br>' + esc(n.worked) : ''}</div>`;
}

const find = key => sessionsFor(sel, localNow()).sessions.find(s => s.key === key);

// ---------------------------------------------------------------- notes sheet
function openNotes(key, existing){
  const s = key ? find(key) : null;
  const opts = sessionsFor(sel, localNow()).sessions;
  const isRing = s && s.classes.some(c => /ring/i.test(c.className));
  const kind = existing ? (existing.kind === 'spar' ? 'spar' : 'workout') : (isRing ? 'spar' : 'workout');
  const e = existing || {};
  const p10 = state.phase10;
  openSheet(`<h2>Notes</h2><div class="sub">${dayName(sel)}${s ? ' · ' + esc(sName(s, planDay(sel))) : ''}</div>
    ${!key && opts.length ? `<label class="f">Session</label><select id="nt_sess"><option value="">The day in general</option>${opts.map(o => `<option value="${esc(o.key)}">${o.start ? clock(o.start) + ' · ' : ''}${esc(sName(o, planDay(sel)))}</option>`).join('')}</select>` : ''}
    <div class="seg" id="nt_seg" style="margin-top:14px"><button data-k="workout" class="${kind === 'workout' ? 'on' : ''}">Workout notes</button><button data-k="spar" class="${kind === 'spar' ? 'on' : ''}">Sparring notes</button></div>
    <div id="nt_workout" ${kind === 'workout' ? '' : 'hidden'}>
      ${p10 ? '' : '<div class="note down">Workout notes need one database step first: see Me, "Finish setup".</div>'}
      <label class="f">Effort · <span id="nt_ev">${e.kind === 'workout' && e.feel ? e.feel : 6}</span>/10</label><input type="range" min="1" max="10" value="${e.kind === 'workout' && e.feel ? e.feel : 6}" id="nt_effort">
      <label class="f">How it went</label><textarea id="nt_text" placeholder="Weights, how your body felt, anything to remember next time">${e.kind === 'workout' ? esc(e.worked) : ''}</textarea></div>
    <div id="nt_spar" ${kind === 'spar' ? '' : 'hidden'}>
      <div class="f2"><div><label class="f">Rounds</label><input type="number" inputmode="numeric" id="nt_rounds" value="${e.rounds ?? ''}" placeholder="4"></div><div><label class="f">Partner</label><input id="nt_partner" value="${esc(e.partner)}" placeholder="Name"></div></div>
      <label class="f">How it felt · <span id="nt_fv">${e.kind === 'spar' && e.feel ? e.feel : 7}</span>/10</label><input type="range" min="1" max="10" value="${e.kind === 'spar' && e.feel ? e.feel : 7}" id="nt_feel">
      <label class="f">What worked</label><textarea id="nt_worked" placeholder="One thing that went right">${e.kind === 'spar' ? esc(e.worked) : ''}</textarea>
      <label class="f">What to fix</label><textarea id="nt_fix" placeholder="One thing to work on">${e.kind === 'spar' ? esc(e.fix) : ''}</textarea></div>
    <div class="gap"></div>
    <div class="btnrow">${existing ? '<button class="btn ghost" id="nt_del" style="color:var(--clay)">Delete</button>' : ''}<button class="btn" id="nt_save">Save notes</button></div>`, body => {
    const q = id => body.querySelector(id);
    let k = kind;
    q('#nt_seg').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; k = b.dataset.k;
      q('#nt_seg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      q('#nt_workout').hidden = k !== 'workout'; q('#nt_spar').hidden = k !== 'spar'; };
    q('#nt_effort').oninput = ev => { q('#nt_ev').textContent = ev.target.value; };
    q('#nt_feel').oninput = ev => { q('#nt_fv').textContent = ev.target.value; };
    if (q('#nt_del')) q('#nt_del').onclick = ev => confirmTap(ev.target, 'Tap again to delete', async () => {
      closeSheet(); await deleteFightLog(existing.id); toast('Note deleted'); });
    q('#nt_save').onclick = async () => {
      const sessKey = key || (q('#nt_sess') && q('#nt_sess').value) || (existing && existing.sessionKey) || null;
      const ses = sessKey ? opts.find(o => o.key === sessKey) : null;
      let item;
      if (k === 'workout') {
        if (!p10) { toast('Run the database step in Me first'); return; }
        const text = q('#nt_text').value.trim();
        if (!text) { toast('Write a line about the workout'); return; }
        item = { kind:'workout', feel: Number(q('#nt_effort').value), worked: text };
      } else {
        const worked = q('#nt_worked').value.trim(), fix = q('#nt_fix').value.trim();
        const rounds = q('#nt_rounds').value === '' ? null : Number(q('#nt_rounds').value);
        if (!worked && !fix && rounds == null) { toast('Add rounds or a note'); return; }
        item = { kind:'spar', rounds, partner: q('#nt_partner').value.trim(), feel: Number(q('#nt_feel').value), worked, fix };
      }
      Object.assign(item, { id: existing && existing.id, date: sel,
        sessionKey: p10 ? sessKey : null,
        className: ses && ses.classes.length ? ses.title : (existing && existing.className) || null });
      closeSheet();
      const ok = await saveFightLog(item);
      toast(ok ? 'Notes saved' : 'Could not save. Check your connection.');
    };
  });
}

// ---------------------------------------------------------------- session details
function openSession(key){
  const s = find(key); if (!s) return;
  const pd = planDay(sel), w = s.workout, f = s.fc;
  const sameDay = sessionsFor(sel, localNow()).sessions.filter(x => x.workout);
  openSheet(`<h2>${esc(sName(s, pd))}</h2>
    <div class="sub">${dayName(sel)}${s.start ? ' · ' + clock(s.start) : ''}${s.coach ? ' · ' + esc(s.coach) : ''}</div>
    <div class="card" style="margin-top:12px"><div class="lab">${s.classes.length ? 'Archetype class' : 'No class booked'}</div>
      <div class="sub" style="margin-top:4px">${s.classes.length ? s.classes.map(c => clock(c.startTime) + ' ' + esc(c.className)).join('<br>') + (w ? '<br>Matched to the Myzone workout by time.' : '<br>No Myzone workout overlaps this class.') : 'A Myzone workout with no class at the same time.'}</div></div>
    ${w ? `<div class="card"><div class="lab">Myzone</div><div class="grid2">
      <div><span class="lab">Calories</span><span class="v">${n0(w.calories)}</span></div><div><span class="lab">Minutes</span><span class="v">${n0(w.minutes)}</span></div>
      <div><span class="lab">Avg effort</span><span class="v">${w.avgEffort != null ? n0(w.avgEffort) + '<small>%</small>' : '—'}</span></div><div><span class="lab">Started</span><span class="v">${clock(w.startTime)}</span></div></div></div>` : ''}
    ${f ? `<div class="card"><div class="lab">FightCamp punch tracker${f.title ? ' · ' + esc(f.title) : ''}</div><div class="grid2">
      <div><span class="lab">Strikes</span><span class="v">${n0(f.strikes)}</span></div><div><span class="lab">Output</span><span class="v">${n0(f.output)}</span></div>
      <div><span class="lab">Per minute</span><span class="v">${f.minutes ? n0(f.strikes / f.minutes) : '—'}</span></div><div><span class="lab">Rounds</span><span class="v">${f.roundMin ? f.roundMin + '<small>min</small>' : '—'}</span></div>
      <div><span class="lab">Avg speed · typed in</span><span class="v">${f.avgSpeed != null ? f.avgSpeed + '<small>mph</small>' : '—'}</span></div><div><span class="lab">Avg / peak HR</span><span class="v">${f.avgHr ?? '—'}<small>/ ${f.peakHr ?? '—'}</small></span></div></div>
      <div class="note">FightCamp's calories aren't counted, so the session isn't counted twice with Myzone.</div>
      ${state.phase10 ? `<label class="f">Belongs with</label><select id="sd_link">
        <option value="auto" ${f.workoutLink == null ? 'selected' : ''}>Match automatically</option>
        ${sameDay.map(x => `<option value="${x.workout.id}" ${f.workoutLink === x.workout.id ? 'selected' : ''}>${clock(x.start)} · ${esc(sName(x, pd))}</option>`).join('')}
        <option value="0" ${f.workoutLink === 0 ? 'selected' : ''}>Keep it on its own</option></select>` : ''}
      <div class="gap"></div><button class="btn ghost" id="sd_speed">${f.avgSpeed != null ? 'Edit' : '+ Add'} punch speed</button></div>` : ''}
    ${s.notes.length ? `<div class="card"><div class="lab">Notes</div>${s.notes.map(n => `<div data-note="${n.id}" style="cursor:pointer">${noteBox(n)}</div>`).join('')}<div class="sub" style="margin-top:6px">Tap a note to edit it.</div></div>` : ''}
    <button class="btn ${s.notes.length ? 'ghost' : ''}" id="sd_notes">+ Add notes</button>
    ${w ? '<button class="btn ghost" id="sd_rename" style="margin-top:8px">Rename workout</button>' : ''}`, body => {
    const q = id => body.querySelector(id);
    if (q('#sd_rename')) q('#sd_rename').onclick = () => openRename(s, pd);
    q('#sd_notes').onclick = () => openNotes(key);
    if (q('#sd_speed')) q('#sd_speed').onclick = () => openSpeed(f);
    body.querySelectorAll('[data-note]').forEach(d => d.onclick = () =>
      openNotes(key, s.notes.find(n => String(n.id) === d.dataset.note)));
    if (q('#sd_link')) q('#sd_link').onchange = async ev => {
      const v = ev.target.value; closeSheet();
      await saveFcLink(f.id, v === 'auto' ? null : Number(v)); toast('Link saved');
    };
  });
}

function openRename(s, pd){
  const w = s.workout, auto = s.kind === 'class' ? s.title : solName(Object.assign({}, s, { workout: Object.assign({}, w, { name: w.nameAuto || '' }) }), pd);
  openSheet(`<h2>Rename workout</h2><div class="sub">${dayName(s.workout.date)}${s.start ? ' · ' + clock(s.start) : ''}. Call it what you actually did. Syncs won't change it.</div>
    <label class="f">Name</label><input id="rn_v" value="${esc(typedName(w) || sName(s, pd))}" autocomplete="off">
    <div class="gap"></div><button class="btn" id="rn_save">Save</button>
    ${typedName(w) ? `<button class="btn ghost" id="rn_reset" style="margin-top:8px">Go back to "${esc(auto)}"</button>` : ''}`, body => {
    const q = id => body.querySelector(id);
    setTimeout(() => { q('#rn_v').focus(); q('#rn_v').select(); }, 250);
    const save = async v => {
      closeSheet();
      const ok = await saveWorkoutName(w.id, v);
      renderTraining();
      toast(ok ? (v ? 'Renamed' : 'Back to the automatic name') : 'Could not save. Check your connection.');
    };
    q('#rn_save').onclick = () => { const v = q('#rn_v').value.trim(); if (!v) { toast('Enter a name'); return; } save(v); };
    if (q('#rn_reset')) q('#rn_reset').onclick = () => save('');
  });
}

function openSpeed(f){
  if (!state.phase10) { toast('Run the database step in Me first'); return; }
  const recent = (state.fcWorkouts || []).filter(x => x.avgSpeed != null && x.id !== f.id).slice(0, 4).map(x => x.avgSpeed);
  openSheet(`<h2>Average punch speed</h2><div class="sub">${dayName(f.date)}${f.title ? ' · ' + esc(f.title) : ''}. Copy it from the workout summary in the FightCamp app.</div>
    <label class="f">Average speed (mph)</label><input type="number" step="0.1" inputmode="decimal" id="sp_v" value="${f.avgSpeed ?? ''}" placeholder="e.g. 17.4">
    ${recent.length ? `<div class="sub" style="margin-top:8px">Your last ${recent.length}: ${recent.join(', ')} mph</div>` : ''}
    <div class="gap"></div><button class="btn" id="sp_save">Save</button>`, body => {
    const i = body.querySelector('#sp_v'); setTimeout(() => i.focus(), 250);
    body.querySelector('#sp_save').onclick = async () => {
      const v = i.value === '' ? null : parseFloat(i.value);
      if (v != null && (isNaN(v) || v <= 0 || v > 60)) { toast('Enter mph, e.g. 17.4'); return; }
      closeSheet();
      const ok = await saveFcSpeed(f.id, v);
      toast(ok ? (v == null ? 'Speed cleared' : `Saved ${v} mph`) : 'Could not save');
    };
  });
}

export function wireTraining(){
  el('view-training').addEventListener('click', ev => {
    const b = ev.target.closest('button,[data-sess]'); if (!b) return;
    if (b.dataset.day) { sel = b.dataset.day; renderTraining(); return; }
    if (b.dataset.wk) { sel = addDays(sel, Number(b.dataset.wk)); renderTraining(); return; }
    if (b.dataset.act === 'log') { openNotes(null); return; }
    if (b.dataset.speed) { ev.stopPropagation(); const f = (state.fcWorkouts || []).find(x => String(x.id) === b.dataset.speed); if (f) openSpeed(f); return; }
    if (b.dataset.notes) { ev.stopPropagation(); openNotes(b.dataset.notes); return; }
    if (b.dataset.sess) openSession(b.dataset.sess);
  });
}

export function showTrainingDay(iso){ sel = iso; }
