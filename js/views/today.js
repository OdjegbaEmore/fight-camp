// Today — one screen for the whole day: weight and camp at a glance, one-tap
// actions, the next class with the week's focus, fuel and sparring summaries,
// a tip, and today's Myzone sessions.

import { state, hooks } from '../state.js';
import { el, fmt, shortDate, longDate, shortTime, escapeAttr, todayISO } from '../util.js';
import { saveWorkoutName } from '../data.js';
import { upcomingReservations, displayClass, gymLink, localNow } from '../archetype.js';
import { focusFor, isoWeekOf, tips, tipOfDay } from '../content.js';
import { showTips, openSparForm, daysToFight, fightStats, latestCoachNote } from './fight.js';
import { openEntry } from './entry.js';
import { openAdd } from './fuel.js';
import { setPane as setTrainPane } from './train.js';
import { recoveryFor, sleepText } from '../recovery.js';
import { campMode, netFor, latestWeight, baselineWeight, weekAverage } from '../calc.js';

const RING = 239;   // circumference of the r=38 ring

export function renderToday(){
  const t = todayISO();
  el('t_when').textContent = longDate(t) + ' · week ' + isoWeekOf(t).week;

  const days = daysToFight();
  el('t_fightchip').textContent = days === null ? 'Set fight date'
    : days > 0 ? `Fight in ${fmt(days)} ${days === 1 ? 'day' : 'days'}` : days === 0 ? 'Fight day' : 'Fight done';

  renderHero(t);
  renderRecovery(t);
  renderWeeklyFocus();
  renderCoachNote();
  renderGlance(t);
  renderDailyTip();
  renderNextSession();
  renderBreakdown();
}

function renderHero(t){
  const cm = campMode();
  const lw = latestWeight();
  const base = baselineWeight();
  const e = state.entries[t];
  const avg = weekAverage(t);
  let pct = 0;

  el('t_ring_v').textContent = lw ? fmt(lw.weight, 1) : '—';
  el('t_ring_u').textContent = lw ? (lw.date === t ? 'lb today' : 'lb · ' + shortDate(lw.date)) : 'no weigh-in';

  if (cm.active) {
    const target = cm.camp.targetWeight;
    el('t_hero_lab').textContent = `${cm.camp.name} · day ${cm.dayIndex} of ${cm.dayCount}`;
    if (target && lw && base) {
      const span = base.weight - target, done = base.weight - lw.weight;
      pct = span > 0 ? Math.min(100, Math.max(0, (done / span) * 100)) : 0;
      const togo = lw.weight - target;
      el('t_hero_title').textContent = togo > 0 ? `${fmt(togo, 1)} lb to ${fmt(target, 0)}` : `Target ${fmt(target, 0)} reached`;
    } else {
      pct = cm.pct;
      el('t_hero_title').textContent = `${cm.daysOut} ${cm.daysOut === 1 ? 'day' : 'days'} left`;
    }
    el('t_hero_sub').textContent = (lw && base)
      ? `${base.weight - lw.weight >= 0 ? '−' : '+'}${fmt(Math.abs(base.weight - lw.weight), 1)} lb since ${shortDate(base.date)}`
        + (avg !== null ? ` · 7-day avg ${fmt(avg, 1)}` : '')
      : 'Log a weigh-in to start the count';
    if (e) {
      const net = netFor(e);
      el('t_hero_net').textContent = `Net ${net >= 0 ? 'deficit' : 'surplus'} today ${fmt(Math.abs(net))} kcal`;
    } else el('t_hero_net').textContent = '';
  } else {
    el('t_hero_lab').textContent = 'Off-season';
    el('t_hero_title').textContent = avg !== null ? `7-day avg ${fmt(avg, 1)} lb` : 'No recent weigh-ins';
    el('t_hero_sub').textContent = 'No camp running. Start one from Me › Progress.';
    el('t_hero_net').textContent = '';
    pct = 0;
  }
  el('t_ring').setAttribute('stroke-dasharray', `${(pct / 100) * RING} ${RING}`);
  el('t_ring').style.opacity = pct > 0 ? '1' : '0';   // a zero-length round cap still draws a dot
}

// Fuel and sparring summaries, each a door into its tab.
function renderRecovery(t){
  const card = el('t_rec_card');
  const r = state.oura ? recoveryFor(state.oura, t) : null;
  card.hidden = !r;          // table missing or nothing synced yet
  if (!r) return;
  const row = r.row;
  el('t_rec_lab').textContent = r.stale ? 'Recovery · ' + shortDate(row.day) : 'Recovery · last night';
  const call = el('t_rec_call');
  call.textContent = r.label;
  call.className = 'rec-call' + (r.call === 'push' ? ' push' : r.call === 'easy' ? ' easy' : '');
  el('t_rec_ready').textContent = row.readiness_score != null ? fmt(row.readiness_score) : '—';
  el('t_rec_sleep').textContent = sleepText(row.total_sleep_min) || '—';
  const hrv = el('t_rec_hrv');
  hrv.textContent = row.avg_hrv != null ? fmt(Math.round(row.avg_hrv)) : '—';
  if (row.avg_hrv != null){
    const u = document.createElement('small');
    u.textContent = r.hrvPct != null ? `ms ${r.hrvPct >= 0 ? '+' : ''}${r.hrvPct}%` : 'ms';
    hrv.appendChild(u);
  }
  el('t_rec_why').textContent = r.why;
}

function renderGlance(t){
  const plan = (state.plans || []).find(p => p.active);
  const kcalT = plan && plan.kcalTarget ? Number(plan.kcalTarget) : null;
  const protT = plan && plan.proteinTarget ? Number(plan.proteinTarget) : null;
  const items = state.diaryDate === t ? state.diary : [];
  const kcal = items.reduce((a, d) => a + Number(d.kcal || 0), 0);
  const prot = items.reduce((a, d) => a + Number(d.protein || 0), 0);
  el('t_kcal').textContent = fmt(kcal);
  el('t_kcal_t').textContent = kcalT ? ' / ' + fmt(kcalT) : '';
  el('t_kcal_bar').style.width = kcalT ? Math.min(100, (kcal / kcalT) * 100) + '%' : '0%';
  el('t_protein').textContent = `Protein ${fmt(prot)}${protT ? ' / ' + fmt(protT) : ''} g`;

  const s = fightStats(30);
  if (state.fightLog === null) {
    el('t_spars').textContent = '—'; el('t_spars_u').textContent = '';
    el('t_spars_n').textContent = 'Fight tab not set up yet';
  } else {
    el('t_spars').textContent = fmt(s.spars);
    el('t_spars_u').textContent = s.spars === 1 ? ' spar' : ' spars';
    el('t_spars_n').textContent = `${fmt(s.rounds)} rounds in 30 days${s.avgFeel !== null ? ` · felt ${fmt(s.avgFeel, 1)}/10` : ''}`;
  }
}

function renderCoachNote(){
  const n = latestCoachNote();
  el('t_coach_block').hidden = !n;
  if (!n) return;
  el('t_coach').textContent = (n.fix || n.worked) + ` (${shortDate(n.date)}${n.className ? ', ' + n.className : ''})`;
}


// Written on Sunday night for the week ahead, from the camp, class and training data.
function renderWeeklyFocus(){
  const t = todayISO();
  const f = focusFor(t);
  el('t_focus_eyebrow').textContent = 'Weekly focus · week ' + isoWeekOf(t).week;
  el('t_focus_title').textContent = f ? f.title : 'No focus set this week';
  el('t_focus_body').textContent = f ? f.body : '';
  el('t_focus_body').hidden = !f;
}

// A new tip each day from the week's focus category, so the tip backs up the focus.
// With no focus, or no tips in its category, it draws from the whole library.
function renderDailyTip(){
  const t = todayISO();
  const focus = focusFor(t);
  const cat = focus && focus.category && tips(focus.category).length ? focus.category : '';
  const tip = tipOfDay(t, cat);
  el('t_tip_block').hidden = !tip;
  if (!tip) return;
  el('t_tip_lab').textContent = 'Tip of the day · ' + tip.category;
  el('t_tip_title').textContent = tip.title;
  el('t_tip_body').textContent = tip.body;
  const src = el('t_tip_src');
  src.hidden = !tip.sourceUrl;
  if (tip.sourceUrl) src.href = tip.sourceUrl;
  const more = el('t_tip_more');
  more.dataset.cat = cat;
  more.textContent = `More ${cat ? cat + ' ' : ''}tips · ${tips(cat).length} ›`;
}

export function wireToday(){
  el('t_tip_more').addEventListener('click', ev => showTips(ev.currentTarget.dataset.cat || ''));
  el('t_hero').addEventListener('click', () => openEntry(todayISO()));
  el('qa_weigh').addEventListener('click', () => openEntry(todayISO()));
  el('qa_food').addEventListener('click', () => { location.hash = '#/fuel'; openAdd(defaultMeal()); });
  el('qa_rounds').addEventListener('click', () => { location.hash = '#/train'; setTrainPane('templates'); });
  el('qa_spar').addEventListener('click', () => openSparForm('spar'));
  el('t_fightchip').addEventListener('click', () => { location.hash = '#/fight'; });
  el('t_fuel_card').addEventListener('click', () => { location.hash = '#/fuel'; });
  el('t_fight_card').addEventListener('click', () => { location.hash = '#/fight'; });
}

// The meal you're most likely logging right now.
function defaultMeal(){
  const h = new Date().getHours();
  return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'extra';
}

// The soonest booked class, from the gym's confirmation emails. Links out to the
// gym's app on a phone (its web schedule on desktop) — there is no Book button,
// booking lives in the gym's app.
function renderNextSession(){
  const now = localNow();
  const title = el('t_next_title'), meta = el('t_next_meta');
  const link = date => {
    const g = gymLink(date);
    // The shortcuts:// link must open in place; a new tab would leave a blank one behind.
    return `<a class="lab" href="${g.url}"${g.external ? ' target="_blank" rel="noopener"' : ''}
        style="display:inline-block; padding:4px 0 4px 12px; color:var(--accent); text-decoration:none;">${g.label} ↗</a>`;
  };

  if (state.reservations === null) {
    title.textContent = '— —';
    meta.textContent = 'Reservations could not be loaded.';
    el('t_next_right').innerHTML = link(now.date);
    return;
  }

  const next = upcomingReservations(state.reservations, now)[0];
  if (!next) {
    title.textContent = 'Nothing booked';
    meta.textContent = 'Book in the Archetype app and it appears here.';
    el('t_next_right').innerHTML = link(now.date);
    return;
  }

  const tomorrow = localNow(new Date(Date.now() + 86400000)).date;
  const day = next.date === now.date ? 'Today' : next.date === tomorrow ? 'Tomorrow' : longDate(next.date);
  title.textContent = displayClass(next.className);
  meta.textContent = `${day} · ${shortTime(next.startTime)}${next.instructors ? ' · ' + next.instructors : ''}`;
  el('t_next_right').innerHTML = link(next.date);
}

// Per-session breakdown, straight from Myzone. The design's category bars
// (Boxing/Bag/Strength/…) need session names, which Myzone does not supply and
// which get auto-filled from reservations in Phase 5 — so this stays per-session.
function renderBreakdown(){
  const t = todayISO();
  const list = state.workouts.filter(w => w.date === t)
                             .sort((a,b) => String(a.startTime).localeCompare(String(b.startTime)));
  const wrap = el('w_list');
  const total = el('w_total');

  if (list.length === 0) {
    total.textContent = '— —';
    const e = state.entries[t];
    wrap.innerHTML = `<div class="empty-note">${
      e && e.trainingCalManual
        ? 'This day is set to manual, so there is no per-session detail — only the override total.'
        : 'No sessions logged today. Myzone summaries arrive by email after each session.'
    }</div>`;
    return;
  }

  total.textContent = `${list.length} ${list.length === 1 ? 'session' : 'sessions'} · ${fmt(
    list.reduce((a,w) => a + (Number(w.calories)||0), 0))} kcal`;

  wrap.innerHTML = list.map(w => `
    <div class="wo">
      <input class="wo-name" data-wid="${w.id}" value="${escapeAttr(w.name)}"
             placeholder="Name this activity" aria-label="Activity name">
      <div class="wo-metrics">
        <div><div class="wo-lab">Start</div><div class="wo-v">${shortTime(w.startTime)}</div></div>
        <div><div class="wo-lab">Minutes</div><div class="wo-v">${fmt(w.minutes)}</div></div>
        <div><div class="wo-lab">Avg effort</div><div class="wo-v">${fmt(w.avgEffort)}<small>%</small></div></div>
        <div><div class="wo-lab">Calories</div><div class="wo-v">${fmt(w.calories)}</div></div>
      </div>
    </div>`).join('');

  wrap.querySelectorAll('.wo-name').forEach(inp => {
    inp.addEventListener('blur', () => saveWorkoutName(Number(inp.dataset.wid), inp.value.trim()));
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') inp.blur(); });
  });
}
