// Fight Camp, the slim app — bootstrap, routing, auth.
// Four tabs: Vitals, Training, Food, Me. The old app lives on at classic.html
// (round timer, drills, planner) and shares this same data layer.

import { sb, state, hooks } from './state.js';
import { el, todayISO } from './util.js';
import { loadAll, ensureToday, setupRealtime, loadDiary, checkPhase10, loadFoodHistory } from './data.js';
import { wireSheet, sheetOpen } from './ui.js';
import { renderVitals, wireVitals } from './views/vitals.js';
import { renderTraining, wireTraining } from './views/training.js';
import { renderFood, wireFood, enterFood } from './views/food.js';
import { renderMe, wireMe } from './views/me.js';

const TABS = ['vitals', 'training', 'food', 'me'];
const RENDER = { vitals: renderVitals, training: renderTraining, food: renderFood, me: renderMe };
let booted = false;

function currentTab(){
  const h = (location.hash || '').replace(/^#\/?/, '');
  return TABS.includes(h) ? h : 'vitals';
}

function applyRoute(){
  const tab = currentTab();
  TABS.forEach(t => { el('view-' + t).hidden = t !== tab; });
  document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  window.scrollTo(0, 0);
  if (tab === 'food') enterFood();
  RENDER[tab]();
}
window.addEventListener('hashchange', applyRoute);

// Redraw only the tab on screen; the others draw when opened.
function render(){
  if (!booted) return;
  RENDER[currentTab()]();
}
hooks.render = render;

// ---- Auth ----
function showLogin(){ el('loginScreen').style.display = 'flex'; el('appRoot').style.display = 'none'; }
function showApp(){
  el('loginScreen').style.display = 'none'; el('appRoot').style.display = '';
  if (!booted) boot();
}
el('loginForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  el('loginError').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: el('l_email').value.trim(), password: el('l_password').value });
  if (error) el('loginError').textContent = error.message;
});
sb.auth.onAuthStateChange((event, session) => { state.user = session ? session.user : null; if (session) showApp(); else { booted = false; showLogin(); } });

// ---- Boot ----
let booting = false;
async function boot(){
  if (booting) return; booting = true;
  try {
    // A failed first load must not write anything (ensureToday) over data we never read.
    const ok = await loadAll();
    if (!ok) { el('view-vitals').innerHTML = '<div class="card"><div class="lab down">Could not load your data</div><div class="note">Check your connection, then reopen the app.</div></div>'; return; }
    await Promise.all([ensureToday(), loadDiary(todayISO()), checkPhase10(), loadFoodHistory()]);
    booted = true;
    applyRoute();
    setupRealtime();
  } finally { booting = false; }
}

// Coming back to the app after a while: reload, so a morning open shows the
// overnight syncs without a manual refresh.
let hiddenAt = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (booted && Date.now() - hiddenAt > 5 * 60 * 1000 && !sheetOpen()) {
    await loadAll(); await Promise.all([loadDiary(state.diaryDate || todayISO()), loadFoodHistory()]); render();
  }
});

wireSheet(); wireVitals(); wireTraining(); wireFood(); wireMe();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
sb.auth.getSession().then(({ data }) => { state.user = data.session ? data.session.user : null; if (data.session) showApp(); else showLogin(); });
