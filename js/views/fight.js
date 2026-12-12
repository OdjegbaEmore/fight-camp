// Fight — the fight you're training for, sparring and coach notes, skill
// ratings over time, a drill library and the tips library.

import { state, hooks } from '../state.js';
import { el, fmt, shortDate, longDate, escapeAttr, todayISO, isoMinusDays } from '../util.js';
import { saveFightLog, deleteFightLog, rateSkill, saveFightProfile } from '../data.js';
import { pastReservations, displayClass, localNow } from '../archetype.js';
import { tapConfirm } from '../tapconfirm.js';
import { tips, TIP_CATEGORIES } from '../content.js';
import { SKILLS, DRILLS, RATING_WORDS } from '../drills.js';

let pane = 'log';          // log | skills | drills | tips
let tipCat = '';           // '' = all
let drillSkill = '';       // '' = all
let editingProfile = false;
let form = null;           // the log entry being written, or null
let shownForm = null;      // the form last copied into the inputs, so a redraw never wipes typing

// ---------------------------------------------------------------------------
// Helpers shared with Today
// ---------------------------------------------------------------------------
export function daysToFight(){
  const d = state.fight && state.fight.date;
  if (!d) return null;
  return Math.round((new Date(d + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 86400000);
}

// Sparring and class numbers for the last `days` days, for the readiness grid and Today.
export function fightStats(days = 30){
  const from = isoMinusDays(todayISO(), days - 1);
  const spars = (state.fightLog || []).filter(x => x.kind === 'spar' && x.date >= from);
  const rounds = spars.reduce((a, x) => a + (Number(x.rounds) || 0), 0);
  const feels = spars.filter(x => x.feel).map(x => Number(x.feel));
  const avgFeel = feels.length ? feels.reduce((a, b) => a + b, 0) / feels.length : null;
  const classes = state.reservations
    ? pastReservations(state.reservations, localNow())
        .filter(r => r.date >= from && r.status !== 'cancelled' && !r.noShow).length
    : null;
  return { spars: spars.length, rounds, avgFeel, classes };
}

export function latestCoachNote(){
  return (state.fightLog || []).find(x => x.kind === 'coach' && (x.fix || x.worked)) || null;
}

export function latestRating(skillId){
  const list = (state.skillRatings || []).filter(r => r.skill === skillId);
  return list.length ? list[list.length - 1] : null;
}

// Today's Sparring button lands here with the form open.
export function openSparForm(kind = 'spar'){
  pane = 'log';
  form = { id:null, kind, date: todayISO(), rounds: kind === 'spar' ? 3 : null, partner:'',
           feel: kind === 'spar' ? 6 : null, worked:'', fix:'', videoUrl:'', className:'' };
  location.hash = '#/fight';
  hooks.render();
}

export function showTips(category){
  pane = 'tips'; tipCat = category || '';
  location.hash = '#/fight';
  hooks.render();
}

export function showDrills(skillId){
  pane = 'drills'; drillSkill = skillId || '';
  location.hash = '#/fight';
  hooks.render();
}

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------
export function renderFight(){
  const ready = state.fightLog !== null && state.skillRatings !== null && state.fight.ready;
  el('fi_setup').hidden = ready;

  renderProfile();
  renderReadiness();

  el('fi_seg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.pane === pane));
  ['log','skills','drills','tips'].forEach(p => el('fi_' + p).hidden = p !== pane);
  if (pane === 'log') renderLog();
  else if (pane === 'skills') renderSkills();
  else if (pane === 'drills') renderDrills();
  else renderTips();
}

function renderProfile(){
  const f = state.fight;
  const days = daysToFight();
  el('fi_when').textContent = days === null ? 'No date set'
    : days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} out`
    : days === 0 ? 'Fight day' : 'Fight done';

  el('fi_name').textContent = f.name || 'White Collar Fight Night';
  el('fi_days').textContent = days === null ? '— —' : days > 0 ? fmt(days) : days === 0 ? 'Today' : '✓';
  el('fi_days_lab').textContent = days === null ? 'Set the date when you have it' : days > 0 ? 'days to go' : '';
  const bits = [];
  if (f.date) bits.push(longDate(f.date));
  if (f.weight) bits.push(`Fight weight ${fmt(f.weight, 1)} lb`);
  el('fi_meta').textContent = bits.length ? bits.join(' · ') : 'Fall 2027 · no date or weight yet';

  el('fi_form').hidden = !editingProfile;
  el('fi_edit').hidden = editingProfile || !f.ready;
  if (editingProfile) {
    el('fi_f_name').value = f.name || '';
    el('fi_f_date').value = f.date || '';
    el('fi_f_weight').value = f.weight ?? '';
  }
}

function renderReadiness(){
  const s = fightStats(30);
  const cells = [
    { lab:'Spars', val: fmt(s.spars), note:'Last 30 days' },
    { lab:'Rounds sparred', val: fmt(s.rounds), note:'Last 30 days' },
    { lab:'Avg feel', val: s.avgFeel === null ? '—' : `${fmt(s.avgFeel, 1)}<small> / 10</small>`, note:'How sparring felt' },
    { lab:'Classes', val: s.classes === null ? '—' : fmt(s.classes), note:'Attended, last 30 days' }
  ];
  el('fi_grid').innerHTML = cells.map(c => `
    <div><div class="lab">${c.lab}</div><div class="cell-v">${c.val}</div><div class="cell-n">${c.note}</div></div>`).join('');
}

// ---------------------------------------------------------------------------
// Log: sparring and coach notes
// ---------------------------------------------------------------------------
function renderLog(){
  if (!form) shownForm = null;
  el('lf_wrap').hidden = !form;
  el('fi_addrow').hidden = !!form;
  if (form && form !== shownForm) {
    shownForm = form;
    const spar = form.kind === 'spar';
    el('lf_title').textContent = (form.id ? 'Edit ' : 'New ') + (spar ? 'sparring session' : 'coach note');
    el('lf_spar_only').hidden = !spar;
    el('lf_coach_only').hidden = spar;
    el('lf_worked_lab').textContent = spar ? 'What worked' : 'What they liked';
    el('lf_fix_lab').textContent = spar ? 'What to fix' : 'What to work on';
    el('lf_date').value = form.date;
    el('lf_rounds').value = form.rounds ?? '';
    el('lf_partner').value = form.partner;
    el('lf_feel').value = form.feel ?? 6;
    el('lf_feel_v').textContent = form.feel ?? 6;
    el('lf_worked').value = form.worked;
    el('lf_fix').value = form.fix;
    el('lf_video').value = form.videoUrl;
    el('lf_class').value = form.className;
  }

  const list = state.fightLog || [];
  if (state.fightLog === null) { el('fi_list').innerHTML = ''; return; }
  el('fi_list').innerHTML = list.length ? list.slice(0, 60).map(x => {
    const spar = x.kind === 'spar';
    const head = spar
      ? `Sparring${x.rounds ? ` · ${x.rounds} ${x.rounds === 1 ? 'round' : 'rounds'}` : ''}${x.partner ? ' · ' + escapeAttr(x.partner) : ''}`
      : `Coach note${x.className ? ' · ' + escapeAttr(x.className) : ''}`;
    return `
      <div class="log-item" data-id="${x.id}">
        <div class="row-between" style="align-items:flex-start;">
          <div style="min-width:0;">
            <div class="listrow-t">${head}</div>
            <div class="listrow-s">${longDate(x.date)}</div>
          </div>
          ${spar && x.feel ? `<span class="feel-badge" title="How it felt">${x.feel}<small>/10</small></span>` : `<span class="chip">${spar ? 'Spar' : 'Coach'}</span>`}
        </div>
        ${x.worked ? `<div class="log-line"><span class="log-k good">${spar ? 'Worked' : 'Liked'}</span>${escapeAttr(x.worked)}</div>` : ''}
        ${x.fix ? `<div class="log-line"><span class="log-k fix">Fix</span>${escapeAttr(x.fix)}</div>` : ''}
        <div class="log-acts">
          ${x.videoUrl ? `<a href="${escapeAttr(x.videoUrl)}" target="_blank" rel="noopener" class="btn-quiet log-btn">Video ↗</a>` : ''}
          <button type="button" class="btn-quiet log-btn" data-edit="${x.id}">Edit</button>
          <button type="button" class="btn-quiet log-btn" data-del="${x.id}">Remove</button>
        </div>
      </div>`;
  }).join('') : `<div class="empty-note">Nothing logged yet. After your next spar, log how many rounds, how it felt, one thing that worked and one thing to fix. That's the fastest way to see yourself improve.</div>`;
}

function readForm(){
  const n = v => v === '' ? null : Number(v);
  return Object.assign(form, {
    date: el('lf_date').value || todayISO(),
    rounds: form.kind === 'spar' ? n(el('lf_rounds').value) : null,
    partner: form.kind === 'spar' ? el('lf_partner').value.trim() : '',
    feel: form.kind === 'spar' ? n(el('lf_feel').value) : null,
    worked: el('lf_worked').value.trim(),
    fix: el('lf_fix').value.trim(),
    videoUrl: el('lf_video').value.trim(),
    className: form.kind === 'coach' ? el('lf_class').value.trim() : ''
  });
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------
function renderSkills(){
  const all = state.skillRatings || [];
  const today = todayISO();
  el('fi_skill_list').innerHTML = SKILLS.map(s => {
    const hist = all.filter(r => r.skill === s.id);
    const last = hist[hist.length - 1];
    const prev = hist.length > 1 ? hist[hist.length - 2] : null;
    const cur = last ? last.rating : 0;
    const trend = last && prev ? (last.rating > prev.rating ? '▲' : last.rating < prev.rating ? '▼' : '') : '';
    const dots = [1,2,3,4,5].map(i => `<button type="button" class="dot${i <= cur ? ' on' : ''}"
        data-skill="${s.id}" data-r="${i}" aria-label="Rate ${escapeAttr(s.name)} ${i} of 5: ${RATING_WORDS[i]}"></button>`).join('');
    const spark = hist.slice(-12).map(r => `<i style="height:${r.rating * 20}%"></i>`).join('');
    return `
      <div class="skill">
        <div class="row-between" style="align-items:flex-start;">
          <div style="min-width:0;">
            <div class="listrow-t">${escapeAttr(s.name)} ${trend ? `<span class="trend ${trend === '▲' ? 'up' : 'down'}">${trend}</span>` : ''}</div>
            <div class="listrow-s">${last ? `${RATING_WORDS[cur]} · rated ${last.date === today ? 'today' : shortDate(last.date)}` : 'Not rated yet'}</div>
          </div>
          ${hist.length > 1 ? `<div class="spark" aria-hidden="true">${spark}</div>` : ''}
        </div>
        <div class="row-between" style="margin-top:8px;">
          <div class="dots">${dots}</div>
          <button type="button" class="btn-quiet log-btn" data-drills="${s.id}">Drills ›</button>
        </div>
      </div>`;
  }).join('');
}

// ---------------------------------------------------------------------------
// Drills (static library) and Tips (from the content table)
// ---------------------------------------------------------------------------
function renderDrills(){
  el('fi_drill_cats').innerHTML = [['', 'All'], ...SKILLS.map(s => [s.id, s.name])].map(([k, label]) =>
    `<button type="button" class="chip-f${k === drillSkill ? ' on' : ''}" data-skill="${k}"
       aria-pressed="${k === drillSkill}">${escapeAttr(label)}</button>`).join('');
  const list = DRILLS.filter(d => !drillSkill || d.skill === drillSkill);
  const skillName = id => (SKILLS.find(s => s.id === id) || {}).name || '';
  el('fi_drill_list').innerHTML = list.map(d => `
    <details class="tip">
      <summary>
        <span class="listrow-t">${escapeAttr(d.name)}</span>
        <span class="listrow-s">${escapeAttr(skillName(d.skill))} · ${escapeAttr(d.dose)}</span>
      </summary>
      <div class="tip-body">${escapeAttr(d.how)}</div>
    </details>`).join('');
}

function renderTips(){
  el('tp_cats').innerHTML = [['', 'All'], ...TIP_CATEGORIES.map(c => [c, c])].map(([k, label]) =>
    `<button type="button" class="chip-f${k === tipCat ? ' on' : ''}" data-cat="${escapeAttr(k)}"
       aria-pressed="${k === tipCat}">${escapeAttr(label)}</button>`).join('');
  if (state.content === null) {
    el('tp_list').innerHTML = `<div class="empty-note">Tips could not be loaded.</div>`;
    return;
  }
  const total = tips().length;
  const list = tips(tipCat);
  el('tp_list').innerHTML = list.length
    ? list.map(t => `
        <details class="tip">
          <summary>
            <span class="listrow-t">${escapeAttr(t.title)}</span>
            <span class="listrow-s">${escapeAttr(t.category)}</span>
          </summary>
          <div class="tip-body">${escapeAttr(t.body)}${t.sourceUrl
            ? ` <a href="${escapeAttr(t.sourceUrl)}" target="_blank" rel="noopener">Source ↗</a>` : ''}</div>
        </details>`).join('')
    : `<div class="empty-note">${total ? `No ${escapeAttr(tipCat)} tips yet.` : 'No tips yet.'}</div>`;
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------
export function wireFight(){
  el('fi_seg').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-pane]');
    if (b) { pane = b.dataset.pane; hooks.render(); }
  });

  el('fi_edit').addEventListener('click', () => { editingProfile = true; renderProfile(); });
  el('fi_f_cancel').addEventListener('click', () => { editingProfile = false; renderProfile(); });
  el('fi_f_save').addEventListener('click', async () => {
    const ok = await saveFightProfile({
      name: el('fi_f_name').value.trim(), date: el('fi_f_date').value || null, weight: el('fi_f_weight').value
    });
    if (ok) { editingProfile = false; hooks.render(); }
  });

  el('fi_add_spar').addEventListener('click', () => openSparForm('spar'));
  el('fi_add_coach').addEventListener('click', () => openSparForm('coach'));
  el('lf_feel').addEventListener('input', ev => { el('lf_feel_v').textContent = ev.target.value; });
  el('lf_cancel').addEventListener('click', () => { form = null; hooks.render(); });
  el('lf_save').addEventListener('click', async () => {
    if (!form) return;
    readForm();
    const btn = el('lf_save');
    btn.disabled = true;
    const ok = await saveFightLog(form);
    btn.disabled = false;
    if (ok) { form = null; hooks.render(); }
  });

  el('fi_list').addEventListener('click', ev => {
    const edit = ev.target.closest('[data-edit]');
    const del = ev.target.closest('[data-del]');
    if (edit) {
      const x = (state.fightLog || []).find(i => i.id === Number(edit.dataset.edit));
      if (x) { form = Object.assign({}, x); hooks.render(); window.scrollTo(0, 0); }
    } else if (del) {
      tapConfirm(del, 'Tap again', () => deleteFightLog(Number(del.dataset.del)));
    }
  });

  el('fi_skill_list').addEventListener('click', ev => {
    const dot = ev.target.closest('.dot');
    const dr = ev.target.closest('[data-drills]');
    if (dot) rateSkill(dot.dataset.skill, Number(dot.dataset.r), todayISO());
    else if (dr) showDrills(dr.dataset.drills);
  });

  el('fi_drill_cats').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-skill]');
    if (b) { drillSkill = b.dataset.skill; renderDrills(); }
  });
  el('tp_cats').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-cat]');
    if (b) { tipCat = b.dataset.cat; renderTips(); }
  });
}
