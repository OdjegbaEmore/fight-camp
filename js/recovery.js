// Recovery — turns the Oura rows (oura_daily, newest first) into one call for
// today: push, as planned, or go easy. A fixed rule, no AI, so it works with
// nothing but the database behind it.
//
//   go easy     readiness under 70, under 6 h of sleep, HRV more than 15% under
//               your 7-day normal, or temperature 0.5 °C or more above baseline
//   push        readiness 85+, 7 h+ of sleep, and HRV not more than 5% under normal
//   as planned  everything else
//
// "Normal" HRV is the mean of the 7 nights before the one being judged, and
// needs at least 3 of them; without it the HRV parts of the rule are skipped.

export const RULE = { easyReady: 70, easySleep: 360, easyHrv: 0.85, easyTemp: 0.5,
                      pushReady: 85, pushSleep: 420, pushHrv: 0.95 };

function addDays(iso, n){
  const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function hrvNormal(rows, day){
  const from = addDays(day, -7);
  const vals = rows.filter(r => r.day < day && r.day >= from && r.avg_hrv != null).map(r => Number(r.avg_hrv));
  return vals.length >= 3 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

export function sleepText(min){
  if (min == null) return null;
  return `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`;
}

// Returns null when there is no row at all, else
// { row, stale, normal, hrvPct, call:'push'|'plan'|'easy', label, why }
export function recoveryFor(rows, today){
  if (!rows || !rows.length) return null;
  const row = rows.find(r => r.day <= today) || null;
  if (!row) return null;
  const stale = row.day !== today;
  const normal = hrvNormal(rows, row.day);
  const hrv = row.avg_hrv != null ? Number(row.avg_hrv) : null;
  const hrvPct = normal && hrv != null ? Math.round((hrv / normal - 1) * 100) : null;
  const ready = row.readiness_score, sleep = row.total_sleep_min, temp = row.temp_deviation;

  const easy = [];
  if (ready != null && ready < RULE.easyReady) easy.push(`readiness ${ready}`);
  if (sleep != null && sleep < RULE.easySleep) easy.push(`only ${sleepText(sleep)} of sleep`);
  if (hrvPct != null && hrv < normal * RULE.easyHrv) easy.push(`HRV ${-hrvPct}% under your normal`);
  if (temp != null && Number(temp) >= RULE.easyTemp) easy.push(`temperature up ${Number(temp).toFixed(1)}°`);

  let call, label, why;
  if (easy.length){
    call = 'easy'; label = 'Go easy';
    why = cap(joinAnd(easy)) + '. Technique, light pads or mobility today; save the hard rounds.';
  } else if (ready != null && ready >= RULE.pushReady && sleep != null && sleep >= RULE.pushSleep
             && (hrvPct == null || hrv >= normal * RULE.pushHrv)){
    call = 'push'; label = 'Push it';
    why = `Readiness ${ready} and a full night. A good day for hard sparring or conditioning.`;
  } else if (ready == null && sleep == null && hrv == null){
    call = 'plan'; label = 'No score';
    why = 'Oura has no readiness or sleep for this night yet.';
  } else {
    call = 'plan'; label = 'As planned';
    why = 'Nothing flagged. Train the session you had planned.';
  }
  if (stale) why = `Latest night synced is ${row.day}. ` + why;
  return { row, stale, normal, hrvPct, call, label, why };
}

function joinAnd(a){ return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
function cap(s){ return s.charAt(0).toUpperCase() + s.slice(1); }
