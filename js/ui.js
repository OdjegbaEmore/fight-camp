// Sheet, toast and small formatting helpers for the slim app.

import { el } from './util.js';

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const n0 = v => (v == null || isNaN(v)) ? '—' : Math.round(Number(v)).toLocaleString('en-US');
export const n1 = v => (v == null || isNaN(v)) ? '—' : Number(v).toFixed(1);
export const signed = (v, d = 1) => (v == null || isNaN(v)) ? '—'
  : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);

export function dayName(iso, opts = { weekday:'short', month:'short', day:'numeric' }){
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', opts);
}
export function clock(t){
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}
export function addDays(iso, k){
  const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + k);
  return d.toISOString().slice(0, 10);
}
export function mondayOf(iso){
  const d = new Date(iso + 'T12:00:00'); const wd = (d.getDay() + 6) % 7;
  return addDays(iso, -wd);
}
export function daysBetween(a, b){
  return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
}
export const sleepHM = m => m == null ? '—' : `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m`;

// ---- sheet ----
let onClose = null;
export function openSheet(html, mount){
  el('sheetBody').innerHTML = html;
  el('scrim').classList.add('on'); el('sheet').classList.add('on');
  el('sheet').scrollTop = 0;
  onClose = null;
  if (mount) onClose = mount(el('sheetBody')) || null;
}
export function closeSheet(){
  el('scrim').classList.remove('on'); el('sheet').classList.remove('on');
  if (typeof onClose === 'function') onClose();
  onClose = null;
}
export function sheetOpen(){ return el('sheet').classList.contains('on'); }

// ---- toast, with an optional action (Undo) ----
let toastTimer = null;
export function toast(text, action){
  const t = el('toast');
  t.innerHTML = esc(text) + (action ? ` <button type="button">${esc(action.label)}</button>` : '');
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('on'); action.run(); };
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), action ? 5000 : 2000);
}

export function wireSheet(){
  el('scrim').addEventListener('click', closeSheet);
}

// Two-tap confirm on a button: the first tap arms it, the second within 3 s acts.
export function confirmTap(btn, label, run){
  if (btn.dataset.armed) { delete btn.dataset.armed; run(); return; }
  const was = btn.textContent;
  btn.dataset.armed = '1'; btn.textContent = label;
  setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = was; } }, 3000);
}
