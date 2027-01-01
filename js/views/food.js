// Food — the day's planned meals (from the camp plan) ticked off as they're eaten,
// plus anything unplanned. Every tick and add is a food_log row, as before.

import { state } from '../state.js';
import { el, todayISO } from '../util.js';
import { plannedMeals } from '../camp-plan.js';
import { targetsOn, CAMP } from '../day.js';
import { esc, n0, dayName, addDays, openSheet, closeSheet, toast } from '../ui.js';
import { loadDiary, addDiaryItem, removeDiaryItem, restoreItems, loadFoodHistory } from '../data.js';

let date = null;
let busy = false;

export function renderFood(){
  const t = todayISO();
  if (!date) date = t;
  const ready = state.diaryDate === date;
  const tg = targetsOn(date);
  const plan = plannedMeals(date);
  const diary = ready ? state.diary : [];

  // A planned meal is ticked when the day holds a plan row with its name.
  const planRows = new Map();
  diary.filter(d => d.source === 'plan').forEach(d => { if (!planRows.has(d.name)) planRows.set(d.name, d); });
  const planNames = new Set(plan.map(m => m.name));
  const extras = diary.filter(d => !(d.source === 'plan' && planNames.has(d.name) && planRows.get(d.name) === d));

  const kcal = diary.reduce((a, d) => a + (Number(d.kcal) || 0), 0);
  const prot = diary.reduce((a, d) => a + (Number(d.protein) || 0), 0);
  const exK = extras.reduce((a, d) => a + (Number(d.kcal) || 0), 0);
  const planK = plan.reduce((a, m) => a + m.kcal, 0), planP = plan.reduce((a, m) => a + m.protein, 0);
  const target = tg ? tg.kcal : null, ptarget = tg ? tg.protein : null;
  const left = target != null ? target - kcal : null;

  let msg = '';
  if (plan.length) {
    const landing = planK + exK;
    msg = exK ? `Unplanned so far: <b class="down">${n0(exK)} kcal</b>. Eat the rest of the plan and you land at <b>${n0(landing)}</b>${landing > target ? `, ${n0(landing - target)} over` : ''}.`
      : kcal ? 'On plan so far. Nothing unplanned.' : 'Tick each meal as you eat it.';
  } else msg = date < CAMP.startDate ? `The camp plan's meals start ${dayName(CAMP.startDate)}. Add what you eat below.` : 'No meals planned for this day. Add what you eat below.';

  el('view-food').innerHTML = `
    <header class="top"><div><div class="when">${tg ? `${n0(tg.kcal)} kcal · ${tg.protein} g protein` : 'Food diary'}</div><h1>Food</h1></div>
      ${left != null ? `<span class="chip">${left >= 0 ? n0(left) + ' left' : n0(-left) + ' over'}</span>` : ''}</header>
    <div class="daynav"><button data-d="-1" aria-label="Previous day">‹</button><b>${date === t ? 'Today · ' : ''}${dayName(date)}</b><button data-d="1" aria-label="Next day">›</button></div>
    <div class="card">
      <div class="totals">
        <div><span class="lab">Calories</span>
          <div class="v" style="margin-top:4px">${n0(kcal)}<small>${plan.length ? 'of ' + n0(planK) + ' planned' : target ? 'of ' + n0(target) : ''}</small></div>
          ${target ? `<div class="bar"><i class="${kcal > target ? 'over' : ''}" style="width:${Math.min(100, kcal / target * 100)}%"></i>${plan.length ? `<span class="tick" style="left:${Math.min(100, planK / target * 100)}%"></span>` : ''}</div>` : ''}</div>
        <div><span class="lab">Protein</span>
          <div class="v" style="margin-top:4px">${n0(prot)}<small>${plan.length ? 'of ' + planP : ptarget ? 'of ' + ptarget : ''} g</small></div>
          ${ptarget ? `<div class="bar"><i style="width:${Math.min(100, prot / ptarget * 100)}%"></i></div>` : ''}</div>
      </div>
      <div class="note">${ready ? msg : 'Loading…'}</div>
    </div>
    ${plan.length ? `<div class="card">
      <div class="row"><span class="lab">Planned · from the camp plan</span><span class="sub">Tick when eaten</span></div>
      <div style="margin-top:4px">${plan.map(m => { const r = planRows.get(m.name); return `
        <div class="meal ${r ? 'done' : ''}"><button class="chk" data-tick="${esc(m.key)}" aria-label="${r ? 'Untick' : 'Eaten'} ${esc(m.name)}"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></button>
          <div class="mt"><div class="mn">${esc(m.name)}</div><div class="ms">${esc(m.detail)}</div></div>
          <div class="mk">${m.kcal}<small>${m.protein} g</small></div></div>`; }).join('')}</div></div>` : ''}
    <div class="card">
      <div class="row"><span class="lab">${plan.length ? 'Unplanned' : 'Eaten'}</span><button class="linkish" data-act="add">+ Add</button></div>
      <div>${extras.length ? extras.map(d => `
        <div class="meal done"><div class="mt"><div class="mn">${esc(d.name)}</div>${d.qty && d.unit && d.unit !== 'serving' ? `<div class="ms">${esc(d.qty + ' ' + d.unit)}</div>` : ''}</div>
          <div class="mk">${n0(d.kcal)}<small>${d.protein != null ? n0(d.protein) + ' g' : ''}</small></div>
          <button class="x" data-rm="${d.id}" aria-label="Remove ${esc(d.name)}">×</button></div>`).join('')
        : `<div class="sub" style="margin-top:8px">${plan.length ? 'Nothing extra.' : 'Nothing logged.'}</div>`}</div>
      ${(state.recentFoods || []).length ? `<div class="quick">${state.recentFoods.map((q, i) => `<button data-q="${i}">+ ${esc(q.name)} · ${n0(q.kcal)}</button>`).join('')}</div>` : ''}
    </div>`;
}

async function go(d){
  date = d; renderFood();
  await loadDiary(date); renderFood();
}

async function toggle(key){
  if (busy) return; busy = true;
  try {
    const m = plannedMeals(date).find(x => x.key === key); if (!m) return;
    const row = state.diary.find(d => d.source === 'plan' && d.name === m.name);
    if (row) await removeDiaryItem(row.id, date);
    else if (!(await addDiaryItem({ date, meal: m.meal, name: m.name, qty: 1, unit: 'serving',
                              kcal: m.kcal, protein: m.protein, fat: 0, carb: 0, source: 'plan' }))) toast("Couldn't save. Check your connection and try again.");
    loadFoodHistory();
  } finally { busy = false; }
}

function openAdd(){
  openSheet(`<h2>Add food</h2><div class="sub">${dayName(date)}. Counts toward the day, kept apart from the plan.</div>
    <label class="f">What was it?</label><input id="fa_n" placeholder="e.g. Protein bar" autocomplete="off">
    <div class="f2"><div><label class="f">Calories</label><input id="fa_k" type="number" inputmode="numeric" placeholder="200"></div>
      <div><label class="f">Protein (g)</label><input id="fa_p" type="number" inputmode="numeric" placeholder="20"></div></div>
    <div class="gap"></div><button class="btn" id="fa_save">Add</button>`, body => {
    const q = id => body.querySelector(id);
    setTimeout(() => q('#fa_n').focus(), 250);
    q('#fa_save').onclick = async () => {
      const name = q('#fa_n').value.trim(), k = parseFloat(q('#fa_k').value), p = parseFloat(q('#fa_p').value);
      if (!name || isNaN(k)) { toast('Add a name and calories'); return; }
      closeSheet();
      await add({ name, kcal: k, protein: isNaN(p) ? null : p });
    };
  });
}

async function add(f){
  const ok = await addDiaryItem({ date, meal:'extra', name:f.name, qty:1, unit:'serving',
                                  kcal:f.kcal, protein:f.protein ?? 0, fat:0, carb:0, source:'manual' });
  if (ok) { toast(`Added ${f.name}, ${n0(f.kcal)} kcal`); loadFoodHistory(); }
  else toast('Could not save. Check your connection.');
}

export function wireFood(){
  el('view-food').addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.d) go(addDays(date, Number(b.dataset.d)));
    else if (b.dataset.tick) toggle(b.dataset.tick);
    else if (b.dataset.act === 'add') openAdd();
    else if (b.dataset.q) add(state.recentFoods[Number(b.dataset.q)]);
    else if (b.dataset.rm) {
      const row = state.diary.find(d => String(d.id) === b.dataset.rm); if (!row) return;
      await removeDiaryItem(row.id, date);
      toast(`Removed ${row.name}`, { label:'Undo', run: () => restoreItems([row]) });
      loadFoodHistory();
    }
  });
}

// Called when the Food tab opens: make sure the shown day's diary is loaded.
export function enterFood(){
  if (!date) date = todayISO();
  if (state.diaryDate !== date) go(date);
}
