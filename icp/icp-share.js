/*!
 * ICP Kit · class teacher sharing (code + PIN, no account for the class teacher).
 * Needs icp-kit.js and the database functions in icp-share.sql (Supabase).
 *
 *   // inclusive education teacher (signed in to your app with Supabase Auth):
 *   const share = IcpShare.teacherPanel({ url, key, getToken: () => session.access_token, studentId: st.id, classTeacherPage: 'https://your.site/icp-class-teacher.html' });
 *   IcpKit.mount('#icp', { ..., share });
 *
 *   // class teacher page (no sign-in):
 *   IcpShare.classTeacherPage('#app', { url, key });
 */
(function (root) {
  'use strict';
  const K = () => root.IcpKit;
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const hasTh = s => /[ހ-޿]/.test(s || '');
  const fmt = d => { try { return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return d || ''; } };
  const ymd = () => new Date().toISOString().slice(0, 10);
  async function rpc(cfg, fn, body, auth) {
    const tok = auth ? await auth() : null;
    const r = await fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: cfg.key, Authorization: 'Bearer ' + (tok || cfg.key), 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
    if (!r.ok) throw new Error((j && (j.message || j.error)) || 'Could not reach the server. Check the internet.');
    return j;
  }
  const PRES_L = ['English Language', 'Dhivehi Language', 'Mathematics', 'Islam', 'Quran', 'Others'];
  const COMP_L = ['Practicing Islam', 'Understanding & Managing Self', 'Thinking Critically & Creatively', 'Relating to People', 'Making Meaning', 'Living a Healthy Life', 'Using Sustainable Practices', 'Using Technology & the Media', 'Others'];
  const SUBJ = ['English', 'Dhivehi', 'Mathematics', 'Islam', 'Quran', 'Others'];
  const KIND = { observation: 'Observation', recommendation: 'Recommendation', suggest_goal: 'Goals chosen', icp_info: 'ICP details', signature: 'Signed the ICP', edit: 'Changed the ICP' };
  /* ICP parts by data key, for the list of changes */
  const PARTS = { term: '1 Student details', year: '1 Student details', info: '1 Student details', medical: '2 Medical alerts and background', cats: '3 Categories', catOther: '3 Categories',
    delays: '4 Developmental delays', comp: '5 Skills, strengths & interest', pres: '6 Present levels', presX: '6 Present levels', outs: '7 Term outcomes', goals: '7 Indicators',
    links: '8 Checklist links', env: '9 Learning support', mat: '9 Learning support', adult: '9 Learning support', prog: '10 Program & services', serv: '10 Program & services',
    method: '9 Learning support', assess: '9 Learning support', exam: '9 Learning support', olevel: '9 Learning support', supp: '10 Program & services',
    dates: '11 Dates and comment', comment: '11 Dates and comment', team: '12 ICP team & signatures' };
  const emp = x => x == null || x === '' || (typeof x === 'object' && Object.values(x).every(emp));
  const partName = k => PARTS[k] || k;
  const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /* three-way merge: keep my changes (since base) and the other person's changes */
  function merge3(b, m, t) {
    const isO = x => x && typeof x === 'object' && !Array.isArray(x);
    if (same(m, b)) return clone(t);
    if (same(t, b) || t === undefined) return clone(m);
    if (isO(m) && isO(t)) { const r = {}; new Set([...Object.keys(isO(b) ? b : {}), ...Object.keys(m), ...Object.keys(t)]).forEach(k => { const v = merge3(isO(b) ? b[k] : undefined, m[k], t[k]); if (v !== undefined) r[k] = v; }); return r; }
    return clone(m);
  }
  function mergeIcp(b, m, t) {
    const r = merge3(b, m, t);
    const B = new Set((b && b.goals) || []), M = new Set((m && m.goals) || []), T = (t && t.goals) || [];
    r.goals = [...new Set(T.filter(k => !(B.has(k) && !M.has(k))).concat([...M].filter(k => !B.has(k))))];
    r.goalSubj = Object.assign({}, (t && t.goalSubj) || {}, (m && m.goalSubj) || {});
    if (K() && K().syncGoals && (!same(r.goals, (m && m.goals) || []))) { try { K().syncGoals(r); } catch (e) { } }
    return r;
  }
  /* what changed, in words, for the inclusive education teacher */
  function changeSummary(b, m) {
    const out = [], ks = new Set([...Object.keys(b || {}), ...Object.keys(m || {})]), seen = new Set();
    ks.forEach(k => { if (['gemsSaved', 'updated', 'lastBy', 'lastByAt', '_cur', 'goalSubj', '_school', 'goalPerson', 'goals', 'created', 'kit'].includes(k)) return; const x = (b || {})[k], y = (m || {})[k]; if (emp(x) && emp(y)) return; if (!same(x, y)) { const n = partName(k); if (!seen.has(n)) { seen.add(n); out.push('Changed ' + n); } } });
    const ind = k => { const x = K() && K().indicator ? K().indicator(k) : null; return x ? x.subj + ': ' + x.text : k; };
    const B = (b && b.goals) || [], M = (m && m.goals) || [];
    M.filter(k => !B.includes(k)).forEach(k => out.push('Added indicator · ' + ind(k)));
    B.filter(k => !M.includes(k)).forEach(k => out.push('Removed indicator · ' + ind(k)));
    return out.slice(0, 40);
  }
  /* "According to the Mainstream teacher:" part of Medical alerts, background and history */
  const MS_H = 'According to the Mainstream teacher:';
  const msHeadRe = /^\s*according to the mainstream teacher\s*:?\s*$/i, anyHeadRe = /^\s*according to\b.*:\s*$/i;
  const msLines = t => String(t || '').split('\n').map(l => l.replace(/^\s*[•●\-*]\s*/, '').trim()).filter(Boolean);
  function msPart(med) { const L = String(med || '').split('\n'); const i = L.findIndex(l => msHeadRe.test(l)); if (i < 0) return ''; const out = []; for (let k = i + 1; k < L.length && !anyHeadRe.test(L[k]); k++) out.push(L[k]); return msLines(out.join('\n')).join('\n'); }
  function setMsPart(med, text) {
    const L = String(med || '').split('\n'), body = msLines(text).map(l => '• ' + l), i = L.findIndex(l => msHeadRe.test(l));
    if (i < 0) { if (!body.length) return String(med || ''); const base = String(med || '').replace(/\s+$/, ''); return (base ? base + '\n\n' : '') + [MS_H, ...body].join('\n'); }
    let e = i + 1; while (e < L.length && !anyHeadRe.test(L[e])) e++;
    const tail = L.slice(e), mid = body.length ? [MS_H, ...body] : [];
    return [...L.slice(0, i), ...mid, ...(tail.length && mid.length ? [''] : []), ...tail].join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  /* apply what a class teacher sent to the ICP */
  function applyItem(o, it, who) {
    const p = it.payload || {};
    if (it.kind === 'suggest_goal') {
      const keys = (p.goals || []).filter(g => g && !g.custom && g.key).map(g => g.key);
      if (keys.length) K().addIndicators(o, keys, { person: who, reassign: true });
      (p.goals || []).filter(g => g && g.custom && g.text).forEach(g => o.outs.push({ subj: g.subject || 'English', grade: g.grade ? (g.grade === 'Foundation' ? 'Foundation' : 'Grade ' + g.grade) : '', person: who, o1: g.outcome || '', i1: '• ' + g.text, no2: true }));
      return keys.length + (p.goals || []).filter(g => g && g.custom).length;
    }
    if (it.kind === 'icp_info') {
      o.pres = o.pres || {}; o.comp = o.comp || {}; o.presX = Array.isArray(o.presX) ? o.presX : [];
      Object.entries(p.pres || {}).forEach(([k, v]) => { o.pres[k] = String(v || ''); });
      Object.entries(p.comp || {}).forEach(([k, v]) => { o.comp[k] = String(v || ''); });
      Object.entries(p.presX || {}).forEach(([k, v]) => { const r = o.presX.find(x => x && String(x.n || '').trim().toLowerCase() === k.trim().toLowerCase()); if (r) r.t = String(v || ''); else o.presX.push({ n: k.trim(), t: String(v || '') }); });
      if (p.med) { const ex = msLines(msPart(o.medical)), lo = ex.map(x => x.toLowerCase()), add = msLines(p.med).filter(l => !lo.includes(l.toLowerCase())); if (add.length) o.medical = setMsPart(o.medical, ex.concat(add).join('\n')); }
      return 1;
    }
    if (it.kind === 'signature' && p.sig && p.name) {
      o.team = Array.isArray(o.team) && o.team.length ? o.team : [{}, {}, {}, {}, {}];
      const nm = String(p.name).trim().toLowerCase(); let k = o.team.findIndex(r => r && String(r.n || '').trim().toLowerCase() === nm);
      if (k < 0) k = o.team.findIndex(r => !r || !String(r.n || '').trim()); if (k < 0) { o.team.push({}); k = o.team.length - 1; }
      o.team[k] = Object.assign({}, o.team[k] || {}, { n: p.name, des: p.des || 'Mainstream teacher', d: p.date || String(it.created_at || '').slice(0, 10), sig: p.sig, sigAt: it.created_at });
      return 1;
    }
    return 0;
  }
  const itemText = i => {
    const p = i.payload || {};
    if (i.kind === 'edit') { const L = (p.summary || []).length ? p.summary : (p.parts || []).map(k => 'Changed ' + partName(k)); return L.map(t => '• ' + t).join('\n') || 'Saved the ICP'; }
    if (i.kind === 'suggest_goal') return (p.goals || []).map(g => `• ${g.subject || ''} · ${g.code || 'own indicator'}: ${g.text}`).join('\n') + (p.text ? '\n' + p.text : '');
    if (i.kind === 'signature') return `${p.name || ''}${p.des ? ' · ' + p.des : ''} · ${fmt(p.date || i.created_at)}`;
    if (i.kind === 'icp_info') return [...(p.med ? ['Medical (mainstream teacher): ' + msLines(p.med).join('; ')] : []), ...Object.entries(p.pres || {}).map(([k, v]) => `Present level · ${PRES_L[k] || ''}: ${v}`), ...Object.entries(p.presX || {}).map(([k, v]) => `Present level · ${k}: ${v}`), ...Object.entries(p.comp || {}).map(([k, v]) => `Skills · ${COMP_L[k] || ''}: ${v}`)].join('\n');
    return p.text || '';
  };
  const CSS_CT = `.ct-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:10px 12px;margin-bottom:6px;cursor:pointer;font:inherit;color:#0F172A}.ct-row:hover{border-color:#C7D2FE;background:#FAFBFF}.ct-av{flex:0 0 auto;width:34px;height:34px;border-radius:10px;background:#EEF2FF;color:#3730A3;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12.5px}.ct-nm{flex:1;min-width:0;font-weight:600;font-size:14px;line-height:1.3}.ct-tag{flex:0 0 auto;white-space:nowrap;font-size:11.5px;font-weight:600;border-radius:99px;padding:4px 9px}.ct-chev{flex:0 0 auto;color:#94A3B8;font-size:18px}.ct-cls{margin:14px 2px 6px;font-size:11.5px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#64748B}.ct-cls:first-child{margin-top:2px}.ct-hd{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.97);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid #E2E8F0;border-radius:14px;padding:8px 10px 8px 12px;margin:2px 0 12px;box-shadow:0 2px 12px rgba(15,23,42,.06)}.ct-back{flex:0 0 auto;width:36px;height:36px;border-radius:10px;border:1px solid #E2E8F0;background:#F8FAFC;color:#1E3A8A;font-size:22px;line-height:1;cursor:pointer;padding:0 0 3px}.ct-t{flex:1;min-width:0}.ct-t b{display:block;font-size:15.5px;font-weight:700;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.1px}.ct-t span{display:block;font-size:12px;color:#64748B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}.ct-hd .ct-st{flex:0 0 auto;min-width:0;border:0;border-radius:99px;padding:6px 11px;font:600 12px/1.2 inherit;cursor:pointer;white-space:nowrap}.ct-hd .ct-st.ok{background:#ECFDF5;color:#15803D}.ct-hd .ct-st.wait{background:#FFFBEB;color:#B45309}.ct-hd .ct-st.busy{background:#EFF6FF;color:#1E40AF}.ct-hd .ct-st.bad{background:#FEF2F2;color:#B91C1C}.ct-top{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#1E3A8A;color:#fff;border-radius:20px;padding:18px 20px}.ct-top small{opacity:.8;font-size:12.5px}.ct-top .nm{font-size:22px;font-weight:800;margin:2px 0}.ct-sj{background:#fff;color:#1E3A8A;font-weight:800;border-radius:99px;padding:6px 14px;font-size:14px;white-space:nowrap}.ct-help{background:#EEF4FF;border:1px solid #C9D8F5;border-radius:16px;padding:10px 14px;margin-top:10px;font-size:14px;color:#1E293B}.ct-help ul{margin:6px 0 0;padding-left:18px}.ct-help li{margin:3px 0}.ct-bar{position:sticky;top:6px;z-index:20;box-shadow:0 4px 14px rgba(15,23,42,.08);display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;background:#fff;border:1.5px solid #DCE3EF;border-radius:16px;padding:8px 12px;margin-top:10px}.ct-bar label{display:flex;align-items:center;gap:6px;font-size:13px;color:#475569;font-weight:600}.ct-bar input{border:1.5px solid #DCE3EF;border-radius:10px;padding:6px 8px;font:inherit;width:130px}.ct-st{flex:1;min-width:150px;font-size:13.5px;font-weight:700}.ct-st.ok{color:#15803D}.ct-st.wait{color:#B45309}.ct-st.busy{color:#1E40AF}.ct-st.bad{color:#B91C1C}`;
  const CSS = CSS_CT + `.icks{border:1.5px solid var(--ln,#DCE3EF);border-radius:18px;background:#fff;padding:14px 16px;margin:14px 0}.icks h3{margin:0 0 4px;font-size:17px}.icks .mu{color:#5B6B85;font-size:13.5px}
.icks .sh{border:1px solid #E3E8F1;border-radius:14px;padding:10px 12px;margin-top:10px}.icks .sh b{display:block}.icks .st{text-decoration:none;display:inline-block;font-size:11.5px;font-weight:800;border-radius:99px;padding:2px 8px;background:#EEF2FA;color:#1E3A8A;margin-left:6px}.icks .st.active{background:#DCFCE7;color:#15803D}.icks .st.revoked,.icks .st.expired{background:#F1F5F9;color:#64748B}
.icks .new{border:2px solid #1E3A8A;border-radius:16px;padding:12px;margin-top:12px;background:#EEF3FF}.icks .big{font:800 26px/1.2 ui-monospace,Menlo,monospace;letter-spacing:.06em}
.icks .it{border-top:1px solid #EEF2F7;padding:10px 0}.icks .it .tx{white-space:pre-wrap;font-size:14px;margin:4px 0}.icks .btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}`;
  const css = () => { if (document.getElementById('icpshare-css')) return; const s = document.createElement('style'); s.id = 'icpshare-css'; s.textContent = CSS; document.head.appendChild(s); };

  /* ---------------- 1. the inclusive education teacher's panel, shown at the end of the ICP editor ---------------- */
  function teacherPanel(cfg) {
    css();
    const LINK_LABEL = 'All mainstream teachers';
    const linkOf = X => (cfg.classTeacherPage || (location.origin + '/icp/class-teacher.html')) + '#k=' + String(X.code || '').replace(/-/g, '') + '.' + (X.pin || '');
    const U = { list: [], items: [], err: '', busy: false, NEW: null, subj: '', arm: '', f: {} };
    let slot = null, api = null, putT = null;
    const auth = () => Promise.resolve(cfg.getToken());
    const st = () => { const o = api.get(); return { id: cfg.studentId, name: (o.info || {}).name || '', grade: (o.info || {}).grade || '' }; };
    const put = async o => { try { const s = st(); const sc = (api.options || {}).school, school = typeof sc === 'string' ? sc : (sc && sc.name) || ''; await rpc(cfg, 'icpkit_put', { student_id: s.id, student_name: s.name, grade: s.grade, data: Object.assign({}, o, { _school: school }) }, auth); } catch (e) { console.warn('ICP Kit share: cloud copy', e); } };
    async function load() {
      try {
        const [list, items] = await Promise.all([rpc(cfg, 'icpkit_share_list', { student_id: cfg.studentId }, auth), rpc(cfg, 'icpkit_share_items', { student_id: cfg.studentId }, auth)]);
        U.list = list || []; U.items = items || []; U.err = ''; if (cfg.onLoad && (U.items || []).some(i => i.kind === 'edit')) { try { cfg.onLoad(); } catch (e) { } }
        /* signatures go straight into ICP team participants */
        const sigs = U.items.filter(i => i.kind === 'signature' && i.status === 'new');
        if (sigs.length) { api.update(o => sigs.forEach(i => applyItem(o, i))); for (const i of sigs) { try { await rpc(cfg, 'icpkit_share_review', { item_id: i.id, status: 'reviewed', note: 'Added to ICP team participants' }, auth); i.status = 'reviewed'; i.review_note = 'Added to ICP team participants'; } catch (e) { } } }
      } catch (e) { U.err = e.message; }
      draw();
    }
    function draw() {
      if (!slot) return;
      const isAct = s => s.status === 'active' || s.status === 'locked';
      const LK = U.list.find(s => isAct(s) && !s.link_of && s.teacher_label === LINK_LABEL && !s.subject && s.code && s.pin);
      const teachers = U.list.filter(s => isAct(s) && LK && s.link_of === LK.id);
      const others = U.list.filter(s => isAct(s) && !s.link_of && s !== LK);
      const waiting = U.items.filter(i => i.status === 'new');
      const url = LK ? linkOf(LK) : '';
      const row = s => `<div class="sh"><b>${E(s.teacher_label || 'Teacher')}${s.subject ? `<span class="st">${E(s.subject)}</span>` : ''}</b><div class="mu">Opened ${s.uses || 0} time${s.uses === 1 ? '' : 's'}${s.last_used_at ? ', last ' + E(fmt(s.last_used_at)) : ''}${s.new_items ? ` · <b style="display:inline;color:#1E3A8A">${s.new_items} new</b>` : ''}</div>
        <div class="btns"><button class="ick-btn g sm ${U.arm === s.id ? 'ick-arm' : ''}" data-s="revoke" data-v="${s.id}">${U.arm === s.id ? 'Tap again to remove' : 'Remove'}</button><button class="ick-btn g sm" data-s="log" data-v="${s.id}">Log</button></div><div id="icksLog${s.id}"></div></div>`;
      const byLink = U.list.filter(s => isAct(s) && s.link_of);
      const KSN = { 0: 'Foundation stage (LKG & UKG)', 1: 'Key stage 1 (Grades 1–3)', 2: 'Key stage 2 (Grades 4–6)', 3: 'Key stage 3 (Grades 7–8)', 4: 'Key stage 4 (Grades 9–10)' };
      slot.innerHTML = `<div class="icks"><h3>Mainstream teachers</h3><div class="mu">${cfg.ks != null ? `Mainstream teachers open this ICP with the <b>${KSN[cfg.ks]}</b> link. Make and send the key stage links on the <b>ICP</b> page (More › ICP).` : 'This student is not in the Foundation stage or a key stage (Grades 1–10), so mainstream teachers cannot open this ICP with a key stage link. Check the class name.'} Their entries go straight into this ICP under their name.</div>
        ${U.err ? `<div class="ick-note" style="background:#FDECEC;border-color:#F5C2C2;color:#991B1B">${E(U.err)}</div>` : ''}
        <h3 style="margin-top:16px">Teachers who opened this ICP (${byLink.length})</h3>${byLink.length ? byLink.map(row).join('') : '<div class="mu">Nobody yet.</div>'}
        ${others.length || LK ? `<details style="margin-top:10px"><summary class="mu">Older codes and links (${others.length + (LK ? 1 : 0)})</summary>${(LK ? [LK] : []).concat(others).map(row).join('')}</details>` : ''}
        <h3 style="margin-top:16px">Changes from mainstream teachers ${waiting.length ? `<span class="st">${waiting.length} new</span>` : ''}</h3>
        ${U.items.length ? U.items.slice(0, 40).map(i => `<div class="it"><b>${E(KIND[i.kind] || i.kind)}</b> <span class="mu">· ${E(i.author || i.teacher_label || '')} · ${E(fmt(i.created_at))}</span>${i.status !== 'new' ? `<span class="st">${E(i.status === 'approved' ? 'Added to ICP' : i.status === 'rejected' ? 'Not accepted' : 'Seen')}</span>` : ''}
          <div class="tx" dir="auto">${E(itemText(i))}</div>${i.kind === 'signature' && (i.payload || {}).sig ? `<img src="${E(i.payload.sig)}" alt="Signature" style="height:44px;border:1px solid #E3E8F1;border-radius:8px;background:#fff">` : ''}
          ${i.status === 'new' ? `<div class="btns">${['suggest_goal', 'icp_info'].includes(i.kind) ? `<button class="ick-btn sm" data-s="approve" data-v="${i.id}">Approve · add to ICP</button><button class="ick-btn g sm" data-s="reject" data-v="${i.id}">Reject</button>` : `<button class="ick-btn g sm" data-s="seen" data-v="${i.id}">Mark as seen</button>`}</div>` : ''}</div>`).join('') : '<div class="mu" style="margin-top:6px">Nothing yet.</div>'}
        <button class="ick-btn g w" style="margin-top:10px" data-s="reload">Refresh</button></div>`;
    }

    async function click(e) {
      const b = e.target.closest('[data-s]'); if (!b || !slot.contains(b)) return; e.preventDefault(); e.stopPropagation();
      const v = b.dataset.v, a = b.dataset.s, val = id => ((slot.querySelector('#' + id) || {}).value || '').trim();
      try {
        if (a === 'reload') return load();
        if (a === 'done') { U.NEW = null; return draw(); }
        if (a === 'showcode') { U.show = v; return draw(); }
        if (a === 'hide') { U.show = null; return draw(); }
        if (a === 'renew') {
          if (U.arm2 !== v) { U.arm2 = v; draw(); setTimeout(() => { if (U.arm2 === v) { U.arm2 = null; draw(); } }, 4000); return; }
          U.arm2 = null; U.busy = true; draw();
          try { const r = await rpc(cfg, 'icpkit_share_renew', { share_id: v }, auth); U.show = v; api.toast('New code and PIN made. The old code no longer works.'); await load(); }
          finally { U.busy = false; draw(); }
          return;
        }
        if (a === 'mklink') {
          U.busy = true; draw(); await put(api.get());
          try { await rpc(cfg, 'icpkit_share_create', { student_id: cfg.studentId, student_name: st().name, teacher_label: LINK_LABEL, subject: null, days: 180, pin: null }, auth); api.toast('Link made. Send it to the mainstream teachers.'); }
          finally { U.busy = false; }
          return load();
        }
        if (a === 'lcopy' || a === 'lshare') {
          const X = U.list.find(z => !z.link_of && z.teacher_label === LINK_LABEL && !z.subject && z.code && (z.status === 'active' || z.status === 'locked')); if (!X) return;
          const url = linkOf(X), txt = `ICP for ${st().name}. Mainstream teachers: please open this link, type your name and subject, and fill the ICP.`;
          if (a === 'lshare' && navigator.share) { try { await navigator.share({ title: 'ICP · ' + st().name, text: txt, url }); return; } catch (x) { if (x && x.name === 'AbortError') return; } }
          try { await navigator.clipboard.writeText(txt + '\n' + url); api.toast('Link copied. Paste it in Viber or Telegram.'); } catch (x) { prompt('Copy this link:', url); }
          return;
        }
        if (a === 'share' || a === 'sharepin') {
          const X = (v && U.list.find(z => z.id === v)) || U.NEW; if (!X || !X.code) return api.toast('Make a new code first.');
          const link = cfg.classTeacherPage ? cfg.classTeacherPage + '?code=' + X.code : '';
          const t = a === 'share'
            ? `ICP for ${st().name}\nCode: ${X.code}${link ? '\nOpen: ' + link : ''}\n(I will send the PIN separately.)`
            : `PIN for the ICP code ${X.code}: ${X.pin}`;
          if (navigator.share) { try { await navigator.share({ text: t }); } catch (x) { if (x && x.name !== 'AbortError') { try { await navigator.clipboard.writeText(t); api.toast('Copied. Paste it in Viber or Telegram.'); } catch (y) { prompt('Copy this:', t); } } } }
          else { try { await navigator.clipboard.writeText(t); api.toast('Copied. Paste it in Viber or Telegram.'); } catch (y) { prompt('Copy this:', t); } }
          return;
        }
        if (a === 'copy') { const t = `ICP code: ${U.NEW.code}${cfg.classTeacherPage ? '\nOpen: ' + cfg.classTeacherPage + '?code=' + U.NEW.code : ''}\n(The PIN is sent separately.)`; try { await navigator.clipboard.writeText(t); api.toast('Copied. Send the PIN separately.'); } catch (x) { prompt('Copy this:', t); } return; }
        if (a === 'create') {
          const label = val('icksL'); let subj = val('icksS'); if (subj === '_o') subj = val('icksO');
          if (!label) return api.toast('Type the class teacher\'s name.');
          if (val('icksP') && !/^\d{4,8}$/.test(val('icksP'))) return api.toast('The PIN must be 4 to 8 numbers.');
          U.busy = true; draw(); await put(api.get());
          const r = await rpc(cfg, 'icpkit_share_create', { student_id: cfg.studentId, student_name: st().name, teacher_label: label, subject: subj || null, days: +val('icksD') || 30, pin: val('icksP') || null }, auth);
          U.NEW = Object.assign({ label }, r); U.busy = false; U.f = {}; U.subj = ''; return load();
        }
        if (a === 'revoke') { if (U.arm !== v) { U.arm = v; draw(); setTimeout(() => { if (U.arm === v) { U.arm = ''; draw(); } }, 3000); return; } U.arm = ''; await rpc(cfg, 'icpkit_share_revoke', { share_id: v }, auth); api.toast('Access removed'); return load(); }
        if (a === 'log') { const L = await rpc(cfg, 'icpkit_share_log', { share_id: v }, auth); const box = slot.querySelector('#icksLog' + v); if (box) box.innerHTML = `<div class="mu" style="margin-top:6px">${(L || []).slice(0, 30).map(x => `${E(fmt(x.at))} ${E(new Date(x.at).toTimeString().slice(0, 5))} · ${E(x.event)}${x.detail ? ' · ' + E(x.detail) : ''}`).join('<br>') || 'No entries.'}</div>`; return; }
        const it = U.items.find(x => String(x.id) === String(v)); if (!it) return;
        const who = it.teacher_label || it.author || 'Class teacher';
        if (a === 'approve') { let n = 0; api.update(o => { n = applyItem(o, it, who); }); await rpc(cfg, 'icpkit_share_review', { item_id: it.id, status: 'approved', note: 'Added to the ICP' }, auth); await put(api.get()); api.toast(n ? 'Added to the ICP' : 'Approved'); return load(); }
        if (a === 'reject') { const note = prompt('Reason (optional, the class teacher sees it):', '') || ''; await rpc(cfg, 'icpkit_share_review', { item_id: it.id, status: 'rejected', note }, auth); return load(); }
        if (a === 'seen') { await rpc(cfg, 'icpkit_share_review', { item_id: it.id, status: 'reviewed', note: null }, auth); return load(); }
      } catch (err) { U.busy = false; U.err = err.message; draw(); }
    }
    return {
      attach(el, kitApi) { if (!el) return; const first = !api; api = kitApi; slot = el; slot.onclick = click; draw(); if (first) { put(api.get()); load(); } },
      changed(o) { clearTimeout(putT); putT = setTimeout(() => put(o), 2500); },
      reload: load
    };
  }

  /* ---------------- 2. the class teacher's page (no sign-in): the full ICP editor, saved straight to GEMS ---------------- */
  function classTeacherPage(el, cfg) {
    if (typeof el === 'string') el = document.querySelector(el);
    css(); if (K()._injectCss) K()._injectCss();
    const hk = /[#&]k=([A-Za-z0-9]{10})\.(\d{4,8})/.exec(location.hash) || [];
    const kh = /[#&]ks=([A-Za-z0-9]{10})\.(\d{4,8})/.exec(location.hash) || [];
    const KST = kh[1] ? 'icpkit-ks-' + kh[1] : '';
    const ksTok = () => { try { return KST ? sessionStorage.getItem(KST) : null; } catch (e) { return null; } };
    const KSG = { 0: 'LKG & UKG', 1: 'Grades 1–3', 2: 'Grades 4–6', 3: 'Grades 7–8', 4: 'Grades 9–10' };
    const KSN2 = n => +n === 0 ? 'Foundation stage' : 'Key stage ' + n;
    const TK = kh[1] ? 'icpkit-ct-token-ks-' + kh[1] : hk[1] ? 'icpkit-ct-token-' + hk[1] : 'icpkit-ct-token', NK = 'icpkit-ct-name', SK = 'icpkit-ct-subj';
    const mySubj = () => { try { return localStorage.getItem(SK) || ''; } catch (e) { return ''; } };
    rpc(cfg, 'icp_text_keys', {}).then(m => { if (m && K().setTextKeys) K().setTextKeys(m); }).catch(() => { });   // written texts for indicators
    const M = { view: 'form', code: new URLSearchParams(location.search).get('code') || '', err: '', busy: false, d: null, base: null, version: null, dirty: false, saving: false, savedAt: null, note: '' };
    const tok = () => { try { return sessionStorage.getItem(TK); } catch (e) { return null; } };
    const myName = () => { try { return localStorage.getItem(NK) || ''; } catch (e) { return ''; } };
    const call = (fn, body) => rpc(cfg, fn, body);
    let ed = null, saveT = null;
    const who = () => myName() || (M.d && M.d.teacher_label) || 'Class teacher';
    const tm = d => { try { return new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
    function status() {
      const b = el.querySelector('#ctStatus'); if (!b) return;
      b.className = 'ct-st ' + (M.saving ? 'busy' : M.err ? 'bad' : M.dirty ? 'wait' : 'ok');
      b.textContent = M.saving ? 'Saving…' : M.err ? 'Not saved · retry' : M.dirty ? 'Unsaved' : M.savedAt ? '✓ Saved ' + tm(M.savedAt) : '✓ Saved';
      b.title = M.err ? M.err : M.saving ? 'Saving to GEMS' : M.dirty ? 'Tap to save now' : 'Saved to GEMS';
    }
    function expired(r) { try { sessionStorage.removeItem(TK); } catch (e) { } if (kh[1]) { M.view = 'form'; try { sessionStorage.removeItem(KST); } catch (e) { } M.err = ''; return draw(); } if (ed) { try { ed.destroy(); } catch (e) { } ed = null; } M.view = 'form'; M.err = hk[1] ? '' : ((r && r.error) || 'Your access has ended. Enter the code and PIN again.'); draw(); }
    async function save(tries) {
      clearTimeout(saveT); if (!ed || M.saving) { if (M.saving) saveT = setTimeout(() => save(), 1500); return; }
      const data = clone(ed.get()); if (!M.dirty && same(data, M.base)) { status(); return; }
      M.saving = true; M.err = ''; status();
      try {
        const r = await call('icpkit_share_save', { token: tok(), data, version: M.version, author: who(), summary: changeSummary(M.base, data) });
        M.saving = false;
        if (!r) throw new Error('Could not save. Check the internet and try again.');
        if (r.expired) return expired(r);
        if (r.conflict) {
          if ((tries || 0) >= 3) throw new Error('Could not save because the ICP keeps changing. Please try again.');
          const merged = mergeIcp(M.base, ed.get(), r.icp); M.base = clone(r.icp); M.version = r.version; ed.set(merged);
          ed.toast('Someone else also changed this ICP. Both changes are kept.');
          return save((tries || 0) + 1);
        }
        if (!r.ok) throw new Error(r.error || 'Could not save.');
        M.version = r.version; M.savedAt = new Date(); M.dirty = !same(clone(ed.get()), data);
        if (r.icp) { M.base = clone(r.icp); if (!same(r.icp.goals, data.goals) || !same(r.icp.outs, data.outs)) { ed.set(merge3(data, ed.get(), r.icp)); } }
        status(); if (M.dirty) saveT = setTimeout(() => save(), 1500);
      } catch (e) { M.saving = false; M.err = e.message || 'Could not save.'; status(); }
    }
    function mountEditor() {
      const d = M.d, box = el.querySelector('#ctKit'); if (!box) return;
      if (ed) { try { ed.destroy(); } catch (e) { } }
      ed = K().mount(box, {
        icp: clone(d.icp), school: { name: d.school || (d.icp || {})._school || 'Milandhoo School' }, teacher: { name: d.teacher_label || who(), role: 'Class teacher' },
        student: { name: (d.student || {}).name || '', grade: (d.student || {}).grade || '' }, subject: d.subject || null, hideParts: [3, 9], hidePick: true, rowPick: true, handText: true, medicalLabel: 'According to the class Teacher/s', medicalNote: 'Write your points here, one on each line. They are added in the ICP under <b>“According to the class Teacher/s”</b>.',
        onChange: () => { M.dirty = true; M.err = ''; status(); clearTimeout(saveT); saveT = setTimeout(() => save(), 3000); },
        onSave: () => { M.dirty = true; save(); }
      });
      M.base = clone(d.icp); M.dirty = false;
      setTimeout(() => { if (ed && !M.dirty) M.base = clone(ed.get()); }, 1200);
      status();
    }
    function vList() {
      const L = M.ks || {}, q = String(M.q || '').toLowerCase().trim(), all = L.students || [];
      const list = all.filter(s => !q || (s.name + ' ' + (s.cls || '')).toLowerCase().includes(q));
      let last = null;
      return `<div class="ct-hd"><div class="ct-t"><b>Choose a student</b><span>${E(L.ks != null ? KSN2(L.ks) + ' · ' + KSG[L.ks] : '')} · ${E(L.teacher_label || '')} · ${E(L.subject || '')}</span></div><button class="ct-st ok" data-c="ksOut" style="background:#F1F5F9;color:#1E3A8A">Change</button></div>
        ${M.err ? `<div class="ick-note" style="background:#FDECEC;border-color:#F5C2C2;color:#991B1B">${E(M.err)}</div>` : ''}
        <div class="icks">${all.length > 6 ? `<input id="ksQ" placeholder="Search student or class" value="${E(M.q || '')}" autocomplete="off" style="width:100%;margin-bottom:10px;padding:11px 12px;border:1px solid #CBD5E1;border-radius:12px;font:inherit;box-sizing:border-box">` : ''}
        ${M.busy ? '<div class="mu">Loading…</div>' : list.length ? list.map(s => { const h = s.cls !== last ? `<div class="ct-cls">${E(s.cls || 'No class')}</div>` : ''; last = s.cls;
          const ini = String(s.name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
          const tag = s.mine ? ['✓ Filled', '#ECFDF5', '#15803D'] : s.icp ? ['Open', '#EFF6FF', '#1E40AF'] : ['Start ICP', '#FFF7ED', '#C2410C'];
          return h + `<button class="ct-row" data-c="ksOpen" data-v="${E(s.id)}"><span class="ct-av">${E(ini)}</span><span class="ct-nm">${E(s.name)}</span><span class="ct-tag" style="background:${tag[1]};color:${tag[2]}">${tag[0]}</span><span class="ct-chev">›</span></button>`; }).join('')
          : `<div class="mu">${all.length ? 'No student matches.' : 'No students in this key stage.'}</div>`}</div>`;
    }
    async function loadList() {
      M.busy = true; M.view = 'list'; draw();
      try { const r = await call('icpkit_ks_students', { token: ksTok() }); M.busy = false;
        if (!r || !r.ok) { try { sessionStorage.removeItem(KST); } catch (e) { } M.view = 'form'; M.err = ''; return draw(); }
        M.ks = r; M.err = ''; draw(); }
      catch (e) { M.busy = false; M.err = e.message; draw(); }
    }
    function vJoin() {
      const S3 = [['English', 'English'], ['Mathematics', 'Maths'], ['Dhivehi', 'Dhivehi'], ['Islam', 'Islam'], ['Quran', 'Quran'], ['Others', 'Other subject'], ['', 'Class teacher (all subjects)']];
      return `<div class="icks" style="max-width:460px;margin:20px auto"><h3>${kh[1] ? 'Open ICPs' : 'Open the ICP'}</h3><div class="mu">Type your name and choose your subject.${kh[1] ? ' Then choose a student.' : ''} Next time, use the same name and subject to continue your work.</div>
        <label class="ick-f"><span>Your name</span><input id="ctN" value="${E(myName())}" placeholder="e.g. Ms Lamha" autocomplete="name"></label>
        <label class="ick-f"><span>Your subject</span><input id="ctS" list="ctSL" value="${E(mySubj())}" placeholder="Type or choose, e.g. English" autocomplete="off"><datalist id="ctSL">${S3.filter(([v]) => v).map(([v]) => `<option value="${v}">`).join('')}</datalist></label>
        <div class="mu" style="margin-top:4px">English, Mathematics and Dhivehi have the national curriculum to choose indicators from. For another subject, type its name.</div>
        ${M.err ? `<div class="ick-note" style="background:#FDECEC;border-color:#F5C2C2;color:#991B1B">${E(M.err)}</div>` : ''}
        <button class="ick-btn w" style="margin-top:12px" data-c="join" ${M.busy ? 'disabled' : ''}>${M.busy ? 'Opening…' : 'Open ICP'}</button></div>`;
    }
    function vForm() {
      return `<div class="icks" style="max-width:460px;margin:20px auto"><h3>Open a shared ICP</h3><div class="mu">No account is needed. Type the code and the PIN from the inclusive education teacher.</div>
        <label class="ick-f"><span>ICP code</span><input id="ctC" value="${E(M.code)}" placeholder="XXXXX-XXXXX" autocomplete="off" style="text-transform:uppercase;letter-spacing:.08em"></label>
        <label class="ick-f"><span>PIN</span><input id="ctP" type="password" inputmode="numeric" autocomplete="off"></label>
        ${M.err ? `<div class="ick-note" style="background:#FDECEC;border-color:#F5C2C2;color:#991B1B">${E(M.err)}</div>` : ''}
        <button class="ick-btn w" style="margin-top:12px" data-c="go" ${M.busy ? 'disabled' : ''}>${M.busy ? 'Checking…' : 'Open ICP'}</button>
        <div class="mu" style="margin-top:10px">The code and PIN only open this one student's ICP. After 5 wrong PINs the code is locked for 15 minutes.</div></div>`;
    }
    function vTop() {
      const d = M.d, st = d.student || {}, sub = [st.grade, d.subject, who()].filter(Boolean).map(E).join(' · ');
      return `<div class="ct-hd">${kh[1] ? '<button class="ct-back" data-c="ksBack" title="All students" aria-label="All students">‹</button>' : ''}
        <div class="ct-t"><b>${E(st.name || '')}</b><span>${sub}</span></div>
        <button id="ctStatus" class="ct-st ok" data-c="saveNow" title="Save now"></button></div>`;
    }
    function draw() {
      if (M.view === 'list') { if (ed) { try { ed.destroy(); } catch (e) { } ed = null; } el.innerHTML = `<div class="ick">${vList()}</div>`; const qi = el.querySelector('#ksQ'); if (qi) qi.oninput = () => { M.q = qi.value; const p = qi.selectionStart; draw(); const n = el.querySelector('#ksQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } }; return; }
      if (M.view === 'form') { if (ed) { try { ed.destroy(); } catch (e) { } ed = null; } el.innerHTML = `<div class="ick">${hk[1] || kh[1] ? vJoin() : vForm()}</div>`; return; }
      el.innerHTML = `<div class="ick">${vTop()}</div><div id="ctKit"></div>`;
      mountEditor();
    }
    async function open(r) { M.d = r; M.version = r.version; M.view = 'icp'; M.err = ''; draw(); }
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-c]'); if (!b || !el.contains(b)) return; e.preventDefault();
      const c = b.dataset.c, val = id => ((el.querySelector('#' + id) || {}).value || '').trim();
      if (c === 'saveNow') { M.dirty = true; return save(); }
      if (c === 'ksOut') { try { sessionStorage.removeItem(KST); } catch (x) { } M.ks = null; M.view = 'form'; return draw(); }
      if (c === 'ksBack') { if (M.dirty) { clearTimeout(saveT); await save(); } return loadList(); }
      if (c === 'ksOpen') {
        M.busy = true; draw();
        try { const r = await call('icpkit_ks_open', { token: ksTok(), student_id: b.dataset.v }); M.busy = false;
          if (!r || !r.ok) { if (r && r.expired) { try { sessionStorage.removeItem(KST); } catch (x) { } M.view = 'form'; } M.err = (r && r.error) || 'Could not open the ICP.'; return draw(); }
          try { sessionStorage.setItem(TK, r.token); } catch (x) { } window.scrollTo(0, 0); open(r); }
        catch (x) { M.busy = false; M.err = x.message; draw(); }
        return;
      }
      if (c === 'join') {
        const nm = val('ctN'); let sj = val('ctS').replace(/\s+/g, ' ');
        const known = { english: 'English', maths: 'Mathematics', math: 'Mathematics', mathematics: 'Mathematics', dhivehi: 'Dhivehi', islam: 'Islam', quran: 'Quran', "qur'an": 'Quran' };
        sj = known[sj.toLowerCase()] || sj;
        if (!sj) { M.err = 'Type or choose your subject.'; return draw(); }
        if (nm.length < 2) { M.err = 'Type your name.'; return draw(); }
        try { localStorage.setItem(NK, nm); localStorage.setItem(SK, sj); } catch (x) { }
        M.busy = true; M.err = ''; draw();
        if (kh[1]) {
          try { const r = await call('icpkit_ks_join', { code: kh[1], pin: kh[2], name: nm, subject: sj }); M.busy = false; if (!r || !r.ok) { M.err = (r && r.error) || 'Could not open.'; return draw(); } try { sessionStorage.setItem(KST, r.token); } catch (x) { } return loadList(); }
          catch (x) { M.busy = false; M.err = x.message; return draw(); }
        }
        try { const r = await call('icpkit_link_join', { code: hk[1], pin: hk[2], name: nm, subject: sj || null }); M.busy = false; if (!r || !r.ok) { M.err = (r && r.error) || 'Could not open the ICP.'; return draw(); } try { sessionStorage.setItem(TK, r.token); } catch (x) { } open(r); }
        catch (x) { M.busy = false; M.err = x.message; draw(); }
        return;
      }
      if (c === 'go') {
        const code = val('ctC'), pin = val('ctP'); if (!code || !pin) { M.err = 'Type the code and the PIN.'; return draw(); }
        M.busy = true; M.err = ''; M.code = code; draw();
        try { const r = await call('icpkit_share_open', { code, pin }); M.busy = false; if (!r || !r.ok) { M.err = (r && r.error) || 'The code or PIN is not correct.'; return draw(); } try { sessionStorage.setItem(TK, r.token); } catch (x) { } open(r); }
        catch (x) { M.busy = false; M.err = x.message; draw(); }
      }
    });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && M.view === 'form' && (e.target.id === 'ctP' || e.target.id === 'ctN')) { const g = el.querySelector('[data-c=go],[data-c=join]'); if (g) g.click(); } });
    window.addEventListener('beforeunload', e => { if (M.dirty || M.saving) { e.preventDefault(); e.returnValue = ''; } });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && M.dirty) save(); });
    (async () => {
      if (kh[1]) { if (ksTok()) return loadList(); return draw(); }
      if (tok()) { try { const r = await call('icpkit_share_get', { token: tok() }); if (r && r.ok) return open(r); } catch (e) { } try { sessionStorage.removeItem(TK); } catch (e) { } } draw();
    })();
  }

  root.IcpShare = { teacherPanel, classTeacherPage, applyItem, msPart, setMsPart, merge3, mergeIcp, changeSummary, _rpc: rpc };
})(typeof window !== 'undefined' ? window : this);
