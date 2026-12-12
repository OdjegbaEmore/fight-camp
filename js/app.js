// Fight Camp — bootstrap, routing, auth.

import { sb, state, hooks } from './state.js';
import { el, todayISO, setSyncStatus } from './util.js';
import { loadAll, ensureToday, setupRealtime, maybeOfferImport, loadDiary, loadWeek } from './data.js';
import { renderToday, wireToday } from './views/today.js';
import { renderProgress, wireProgress, resizeCharts, startCampForm } from './views/progress.js';
import { renderTrain, wireTrain } from './views/train.js';
import { renderFuel, wireFuel, wireCookbook } from './views/fuel.js';
import { wirePlanner, mondayOf } from './views/planner.js';
import { renderMore, wireMore } from './views/more.js';
import { wireEntry, refreshEntryIfOpen, openEntry } from './views/entry.js';
import { renderFight, wireFight } from './views/fight.js';

let booted = false;

// ---- Routing ----
// Views, one per route. Progress and More share the Me tab.
const TABS = ['today','train','fight','fuel','progress','more'];
const TAB_OF = { progress:'me', more:'me' };

function currentTab(){
  const h = (location.hash || '').replace(/^#\/?/, '');
  if (h === 'me') return 'progress';
  return TABS.indexOf(h) >= 0 ? h : 'today';
}

function applyRoute(){
  const tab = currentTab();
  TABS.forEach(t => el('view-' + t).classList.toggle('on', t === tab));
  const lit = TAB_OF[tab] || tab;
  document.querySelectorAll('.tabbar a').forEach(a => {
    a.classList.toggle('on', a.getAttribute('data-tab') === lit);
  });
  window.scrollTo(0, 0);
  // Chart.js needs a resize nudge when its canvas becomes visible after having
  // been display:none at construction time.
  if (tab === 'progress') resizeCharts();
}
window.addEventListener('hashchange', applyRoute);

// ---- Render ----
function render(){
  renderToday();
  renderTrain();
  renderFight();
  renderFuel();
  renderProgress();
  renderMore();
  refreshEntryIfOpen();
}
hooks.render = render;

// ---- Auth ----
function showLogin(){
  el('loginScreen').style.display = 'flex';
  el('appRoot').style.display = 'none';
}
function showApp(){
  el('loginScreen').style.display = 'none';
  el('appRoot').style.display = '';
  if (!booted) { booted = true; boot(); }
}

el('loginForm').addEventListener('submit', async function(ev){
  ev.preventDefault();
  const email = el('l_email').value.trim();
  const password = el('l_password').value;
  el('loginError').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) el('loginError').textContent = error.message;
});

sb.auth.onAuthStateChange((event, session) => { if (session) showApp(); else showLogin(); });

// ---- Boot ----
async function boot(){
  // If the first load fails (offline, token refresh race, RLS hiccup), stop
  // before ensureToday() writes a bogus empty entry over data we never managed
  // to read — and clear `booted` so the next auth event or reload retries
  // instead of leaving the dashboard stuck on placeholder dashes.
  const loaded = await loadAll();
  if (!loaded) { booted = false; applyRoute(); render(); return; }
  await maybeOfferImport();
  await ensureToday();
  await loadDiary(todayISO());
  // This week's planner, so the diary's Fill day knows what is planned today.
  // Failure-tolerant: without the Phase 6 tables it simply leaves the planner null.
  await loadWeek(mondayOf(todayISO()));
  state.editDate = todayISO();
  applyRoute();
  render();
  setupRealtime();
}

// ---- Wiring ----
wireToday();
wireProgress();
wireMore();
wireEntry();
wireTrain();
wireFuel();
wireCookbook();
wirePlanner();
wireFight();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}

sb.auth.getSession().then(({ data }) => { if (data.session) showApp(); else showLogin(); });
