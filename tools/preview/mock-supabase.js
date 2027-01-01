// A stand-in for supabase-js, for previews only: the real app with sample data,
// no login and no network. tools/preview/build.py swaps it in for the real client.
// Writes go to memory and vanish on reload. It also pins "today" to PREVIEW_NOW.
(function(){
  const NOW = window.PREVIEW_NOW || '2027-01-14T08:40:00';
  const RealDate = Date;
  const offset = new RealDate(NOW).getTime() - RealDate.now();
  class FakeDate extends RealDate {
    constructor(...a){ super(...(a.length ? a : [RealDate.now() + offset])); }
    static now(){ return RealDate.now() + offset; }
  }
  window.Date = FakeDate;

  const DB = window.PREVIEW_DB || {};
  let nextId = 100000;

  function builder(table){
    let rows = () => (DB[table] = DB[table] || []);
    const filters = [], orders = []; let lim = null, op = 'select', payload = null, single = false, conflict = null;
    let cols = '*';
    const q = {
      select(c){ if (c) cols = c; return q; }, single(){ single = true; return q; },
      eq(k, v){ filters.push(r => String(r[k]) === String(v)); return q; },
      neq(k, v){ filters.push(r => String(r[k]) !== String(v)); return q; },
      gte(k, v){ filters.push(r => r[k] >= v); return q; },
      lte(k, v){ filters.push(r => r[k] <= v); return q; },
      order(k, o = {}){ orders.push([k, o.ascending !== false]); return q; },
      limit(n){ lim = n; return q; },
      insert(p){ op = 'insert'; payload = p; return q; },
      update(p){ op = 'update'; payload = p; return q; },
      upsert(p, o = {}){ op = 'upsert'; payload = p; conflict = o.onConflict; return q; },
      delete(){ op = 'delete'; return q; },
      then(res, rej){ return Promise.resolve(run()).then(res, rej); }
    };
    function match(r){ return filters.every(f => f(r)); }
    function run(){
      if (window.PREVIEW_MISSING_P10 && op === 'select' && /avg_speed/.test(cols)) return { data:null, error:{ message:'column does not exist' } };
      // Mirror the real NOT NULL columns, so the preview fails where the real app would.
      const NN = { food_log: ['qty','unit','kcal','protein','fat','carb'] };
      if ((op === 'insert' || op === 'upsert') && NN[table]) {
        const bad = [].concat(payload).some(r => NN[table].some(c => c in r && r[c] == null));
        if (bad) return { data:null, error:{ message:'null value violates not-null constraint' } };
      }
      const all = rows();
      if (op === 'select') {
        let out = all.filter(match);
        orders.slice().reverse().forEach(([k, asc]) => out.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1)));
        if (lim) out = out.slice(0, lim);
        out = out.map(r => Object.assign({}, r));
        return { data: single ? out[0] || null : out, error: null };
      }
      if (op === 'insert') {
        const list = (Array.isArray(payload) ? payload : [payload]).map(p => Object.assign({ id: nextId++, created_at: new Date().toISOString(), logged_at: new Date().toISOString() }, p));
        all.push(...list);
        return { data: single ? Object.assign({}, list[0]) : list, error: null };
      }
      if (op === 'update') { all.filter(match).forEach(r => Object.assign(r, payload)); return { data: null, error: null }; }
      if (op === 'delete') { DB[table] = all.filter(r => !match(r)); return { data: null, error: null }; }
      if (op === 'upsert') {
        (Array.isArray(payload) ? payload : [payload]).forEach(p => {
          const keys = conflict ? conflict.split(',') : (table === 'entries' ? ['date'] : ['id']);
          const hit = all.find(r => keys.every(k => String(r[k]) === String(p[k])));
          if (hit) Object.assign(hit, p); else all.push(Object.assign({ id: nextId++ }, p));
        });
        return { data: null, error: null };
      }
    }
    return q;
  }

  const session = { user: { id: 'preview', email: 'preview@example.com' } };
  window.supabase = { createClient(){ return {
    from: builder,
    channel(){ const c = { on(){ return c; }, subscribe(){ return c; } }; return c; },
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange(){ return { data: { subscription: { unsubscribe(){} } } }; },
      signInWithPassword: async () => ({ error: null }),
      updateUser: async ({ data }) => { session.user.user_metadata = Object.assign({}, session.user.user_metadata, data); return { data: { user: session.user }, error: null }; },
      signOut: async () => { alert('Preview: sign out does nothing here.'); }
    }
  }; } };
})();
