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
  const CSS_CT = `.ct-top{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#1E3A8A;color:#fff;border-radius:20px;padding:18px 20px}.ct-top small{opacity:.8;font-size:12.5px}.ct-top .nm{font-size:22px;font-weight:800;margin:2px 0}.ct-sj{background:#fff;color:#1E3A8A;font-weight:800;border-radius:99px;padding:6px 14px;font-size:14px;white-space:nowrap}.ct-help{background:#EEF4FF;border:1px solid #C9D8F5;border-radius:16px;padding:10px 14px;margin-top:10px;font-size:14px;color:#1E293B}.ct-help ul{margin:6px 0 0;padding-left:18px}.ct-help li{margin:3px 0}.ct-bar{position:sticky;top:6px;z-index:20;box-shadow:0 4px 14px rgba(15,23,42,.08);display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;background:#fff;border:1.5px solid #DCE3EF;border-radius:16px;padding:8px 12px;margin-top:10px}.ct-bar label{display:flex;align-items:center;gap:6px;font-size:13px;color:#475569;font-weight:600}.ct-bar input{border:1.5px solid #DCE3EF;border-radius:10px;padding:6px 8px;font:inherit;width:130px}.ct-st{flex:1;min-width:150px;font-size:13.5px;font-weight:700}.ct-st.ok{color:#15803D}.ct-st.wait{color:#B45309}.ct-st.busy{color:#1E40AF}.ct-st.bad{color:#B91C1C}`;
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
      const activeAll = U.list.filter(s => s.status === 'active' || s.status === 'locked'), old = U.list.filter(s => !(s.status === 'active' || s.status === 'locked') && s.teacher_label !== LINK_LABEL);
      const active = activeAll;
      const waiting = U.items.filter(i => i.status === 'new');
      const LK = active.find(s => s.teacher_label === LINK_LABEL && !s.subject && s.code && s.pin), lurl = LK ? linkOf(LK) : '';
      const linkBox = `<div class="icks" style="border:2px solid #1E3A8A"><h3>One link for all mainstream teachers</h3>
        <div class="mu">Send this one link to every mainstream teacher of ${E(st().name)}. They open it (no code, no PIN), type their name, choose their subject and fill part 7: assessment criteria, procedures and assessment method. The rest of the ICP they can only read.</div>
        ${LK ? `<input readonly value="${E(lurl)}" onclick="this.select()" style="width:100%;margin-top:8px;font-size:12px;padding:8px;border:1px solid #CBD5E1;border-radius:10px;box-sizing:border-box">
          <div class="mu" style="margin-top:4px">Valid until ${E(fmt(LK.expires_at))} · opened ${LK.uses || 0} times${LK.new_items ? ` · <b style="color:#1E3A8A">${LK.new_items} new</b>` : ''}</div>
          <div class="btns"><button class="ick-btn sm" data-s="lcopy" data-v="${LK.id}">Copy link</button><button class="ick-btn sm" data-s="ltg" data-v="${LK.id}" style="background:#229ED9;border-color:#229ED9;color:#fff">Telegram</button><button class="ick-btn sm" data-s="lvb" data-v="${LK.id}" style="background:#7360F2;border-color:#7360F2;color:#fff">Viber</button></div>
          <div class="btns"><button class="ick-btn g sm" data-s="renew" data-v="${LK.id}">${U.arm2 === LK.id ? 'Tap again: the old link stops working' : 'Make a new link'}</button><button class="ick-btn g sm" data-s="revoke" data-v="${LK.id}">${U.arm === LK.id ? 'Tap again to remove' : 'Remove link'}</button></div>`
        : `<button class="ick-btn w" style="margin-top:10px" data-s="mklink" ${U.busy ? 'disabled' : ''}>${U.busy ? 'Making…' : 'Make the link'}</button>`}</div>`;
      slot.innerHTML = linkBox + `<div class="icks"><h3>Or: a code and PIN for one class teacher</h3><div class="mu">They need no account. Give them the code and the PIN separately. They can fill in any part of this student's ICP, and choose or edit indicators for their subject only. They see only what they fill themselves. Their entries go straight into this ICP under their name, and you see a list of what they changed below.</div>
        ${U.err ? `<div class="ick-note" style="background:#FDECEC;border-color:#F5C2C2;color:#991B1B">${E(U.err)}</div>` : ''}
        ${U.NEW ? `<div class="new"><b>Code for ${E(U.NEW.label)}</b><div class="big">${E(U.NEW.code)}</div><div>PIN: <span class="big" style="font-size:22px">${E(U.NEW.pin)}</span></div><div class="mu">Shown only now. Valid until ${E(fmt(U.NEW.expires_at))}.${cfg.classTeacherPage ? ` Link: ${E(cfg.classTeacherPage)}?code=${E(U.NEW.code)}` : ''}</div><div class="btns"><button class="ick-btn sm" data-s="share">Share code and link</button><button class="ick-btn sm" data-s="sharepin">Share PIN</button></div><div class="btns"><span class="mu" style="align-self:center">Code and link:</span><button class="ick-btn sm" data-s="tg" style="background:#229ED9;border-color:#229ED9;color:#fff">Telegram</button><button class="ick-btn sm" data-s="vb" style="background:#7360F2;border-color:#7360F2;color:#fff">Viber</button></div><div class="btns"><span class="mu" style="align-self:center">PIN:</span><button class="ick-btn sm" data-s="tgpin" style="background:#229ED9;border-color:#229ED9;color:#fff">Telegram</button><button class="ick-btn sm" data-s="vbpin" style="background:#7360F2;border-color:#7360F2;color:#fff">Viber</button></div><div class="btns"><button class="ick-btn g sm" data-s="copy">Copy code and link</button><button class="ick-btn g sm" data-s="done">Done</button></div></div>` : ''}
        <div class="ick-g2" style="grid-template-columns:1fr 1fr;margin-top:6px"><label class="ick-f"><span>Class teacher's name</span><input id="icksL" value="${E(U.f.icksL||'')}" placeholder="e.g. Ms Lamha"></label>
        <label class="ick-f"><span>Subject they teach</span><select id="icksS"><option value="">All subjects (class teacher)</option>${SUBJ.map(s => `<option ${U.subj === s ? 'selected' : ''}>${s}</option>`).join('')}<option value="_o">Other subject…</option></select></label></div>
        <div class="ick-g2"><label class="ick-f" id="icksOw" style="display:${U.subj === '_o' ? 'block' : 'none'}"><span>Subject name</span><input id="icksO" value="${E(U.f.icksO||'')}" placeholder="e.g. Social Studies"></label><label class="ick-f"><span>Days the code works</span><input id="icksD" type="number" min="1" max="180" value="${E(U.f.icksD||30)}"></label><label class="ick-f"><span>PIN (optional, 4–8 numbers)</span><input id="icksP" value="${E(U.f.icksP||'')}" inputmode="numeric" placeholder="made for you"></label></div>
        <button class="ick-btn w" style="margin-top:10px" data-s="create" ${U.busy ? 'disabled' : ''}>${U.busy ? 'Please wait…' : 'Make code and PIN'}</button>
        ${active.map(s => `<div class="sh"><b>${E(s.teacher_label || 'Class teacher')}<span class="st ${s.status}">${s.status === 'locked' ? 'Locked' : 'Active'}</span>${s.subject ? `<span class="st">${E(s.subject)}</span>` : ''}</b><div class="mu">Until ${E(fmt(s.expires_at))} · opened ${s.uses || 0} time${s.uses === 1 ? '' : 's'}${s.last_used_at ? ', last ' + E(fmt(s.last_used_at)) : ''}${s.new_items ? ` · <b style="display:inline;color:#1E3A8A">${s.new_items} new</b>` : ''}</div>${s.code ? (U.show === s.id ? `<div class="new" style="margin-top:8px"><div class="mu">Code</div><div class="big">${E(s.code)}</div><div>PIN: <span class="big" style="font-size:22px">${E(s.pin)}</span></div><div class="btns"><button class="ick-btn sm" data-s="share" data-v="${s.id}">Share code and link</button><button class="ick-btn sm" data-s="sharepin" data-v="${s.id}">Share PIN</button></div><div class="btns"><span class="mu" style="align-self:center">Code and link:</span><button class="ick-btn sm" data-s="tg" data-v="${s.id}" style="background:#229ED9;border-color:#229ED9;color:#fff">Telegram</button><button class="ick-btn sm" data-s="vb" data-v="${s.id}" style="background:#7360F2;border-color:#7360F2;color:#fff">Viber</button></div><div class="btns"><span class="mu" style="align-self:center">PIN:</span><button class="ick-btn sm" data-s="tgpin" data-v="${s.id}" style="background:#229ED9;border-color:#229ED9;color:#fff">Telegram</button><button class="ick-btn sm" data-s="vbpin" data-v="${s.id}" style="background:#7360F2;border-color:#7360F2;color:#fff">Viber</button></div><div class="btns"><button class="ick-btn g sm" data-s="hide" data-v="${s.id}">Hide</button></div></div>` : `<div class="btns"><button class="ick-btn sm" data-s="showcode" data-v="${s.id}">Show code and PIN</button></div>`) : `<div class="mu" style="margin-top:6px">This code was made before the update, so it cannot be shown again. Tap “New code and PIN” to share again (the old code will stop working).</div>`}<div class="btns"><button class="ick-btn g sm ${U.arm2 === s.id ? 'ick-arm' : ''}" data-s="renew" data-v="${s.id}">${U.arm2 === s.id ? 'Tap again for a new code' : 'New code and PIN'}</button><button class="ick-btn g sm ${U.arm === s.id ? 'ick-arm' : ''}" data-s="revoke" data-v="${s.id}">${U.arm === s.id ? 'Tap again to remove access' : 'Remove access'}</button><button class="ick-btn g sm" data-s="log" data-v="${s.id}">Log</button></div><div id="icksLog${s.id}"></div></div>`).join('')}
        ${old.length ? `<details style="margin-top:8px"><summary class="mu">Old codes (${old.length})</summary>${old.map(s => `<div class="sh"><b>${E(s.teacher_label || '')}<span class="st ${s.status}">${s.status === 'revoked' ? 'Removed' : 'Expired'}</span></b></div>`).join('')}</details>` : ''}
        <h3 style="margin-top:16px">Changes from class teachers ${waiting.length ? `<span class="st">${waiting.length} new</span>` : ''}</h3>
        ${U.items.length ? U.items.slice(0, 40).map(i => `<div class="it"><b>${E(KIND[i.kind] || i.kind)}</b> <span class="mu">· ${E(i.author || i.teacher_label || '')} · ${E(fmt(i.created_at))}</span>${i.status !== 'new' ? `<span class="st">${E(i.status === 'approved' ? 'Added to ICP' : i.status === 'rejected' ? 'Not accepted' : 'Seen')}</span>` : ''}
          <div class="tx" dir="auto">${E(itemText(i))}</div>${i.kind === 'signature' && (i.payload || {}).sig ? `<img src="${E(i.payload.sig)}" alt="Signature" style="height:44px;border:1px solid #E3E8F1;border-radius:8px;background:#fff">` : ''}
          ${i.status === 'new' ? `<div class="btns">${['suggest_goal', 'icp_info'].includes(i.kind) ? `<button class="ick-btn sm" data-s="approve" data-v="${i.id}">Approve · add to ICP</button><button class="ick-btn g sm" data-s="reject" data-v="${i.id}">Reject</button>` : `<button class="ick-btn g sm" data-s="seen" data-v="${i.id}">Mark as seen</button>`}</div>` : ''}</div>`).join('') : '<div class="mu" style="margin-top:6px">Nothing yet.</div>'}
        <button class="ick-btn g w" style="margin-top:10px" data-s="reload">Refresh</button></div>`;
      slot.querySelectorAll('#icksL,#icksO,#icksP,#icksD').forEach(i => i.oninput = () => { U.f[i.id] = i.value; });
      const sel = slot.querySelector('#icksS'); if (sel) sel.onchange = () => { U.subj = sel.value; slot.querySelector('#icksOw').style.display = sel.value === '_o' ? 'block' : 'none'; };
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
        if (a === 'lcopy' || a === 'ltg' || a === 'lvb') {
          const X = U.list.find(z => z.id === v); if (!X) return; const url = linkOf(X), enc = encodeURIComponent;
          const txt = `ICP for ${st().name}: mainstream teachers, please open this link, type your name, choose your subject and fill part 7 (assessment criteria, procedures and assessment method).`;
          if (a === 'lcopy') { try { await navigator.clipboard.writeText(txt + '\n' + url); api.toast('Link copied'); } catch (x) { prompt('Copy this link:', url); } return; }
          try { navigator.clipboard && navigator.clipboard.writeText(txt + '\n' + url).catch(() => { }); } catch (x) { }
          if (a === 'ltg') { const u = 'https://t.me/share/url?url=' + enc(url) + '&text=' + enc(txt); if (!window.open(u, '_blank')) location.href = u; }
          else { location.href = 'viber://forward?text=' + enc(txt + '\n' + url); setTimeout(() => api.toast('If Viber did not open, the link is copied. Paste it in Viber.'), 1500); }
          return;
        }
        if (a === 'tg' || a === 'vb' || a === 'tgpin' || a === 'vbpin') {
          const X = (v && U.list.find(z => z.id === v)) || U.NEW; if (!X || !X.code) return api.toast('Make a new code first.');
          const link = cfg.classTeacherPage ? cfg.classTeacherPage + '?code=' + X.code : '', pin = /pin$/.test(a);
          const t = pin ? `PIN for the ICP code ${X.code}: ${X.pin}` : `ICP for ${st().name}\nCode: ${X.code}${link ? '\nOpen: ' + link : ''}\n(I will send the PIN separately.)`;
          const enc = encodeURIComponent;
          let url;
          if (a.startsWith('tg')) url = (!pin && link) ? 'https://t.me/share/url?url=' + enc(link) + '&text=' + enc(t.replace('\nOpen: ' + link, '')) : 'https://t.me/share/url?url=' + enc(t);
          else url = 'viber://forward?text=' + enc(t);
          try { navigator.clipboard && navigator.clipboard.writeText(t).catch(() => { }); } catch (x) { }
          const w = window.open(url, '_blank');
          if (!w && a.startsWith('tg')) location.href = url;
          if (a.startsWith('vb')) { location.href = url; setTimeout(() => api.toast('If Viber did not open, the text is copied. Paste it in Viber.'), 1500); }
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
    const TK = 'icpkit-ct-token', NK = 'icpkit-ct-name';
    rpc(cfg, 'icp_text_keys', {}).then(m => { if (m && K().setTextKeys) K().setTextKeys(m); }).catch(() => { });   // written texts for indicators
    const M = { view: 'form', code: new URLSearchParams(location.search).get('code') || '', err: '', busy: false, d: null, base: null, version: null, dirty: false, saving: false, savedAt: null, note: '' };
    const tok = () => { try { return sessionStorage.getItem(TK); } catch (e) { return null; } };
    const myName = () => { try { return localStorage.getItem(NK) || ''; } catch (e) { return ''; } };
    const call = (fn, body) => rpc(cfg, fn, body);
    let ed = null, saveT = null;
    const who = () => myName() || (M.d && M.d.teacher_label !== 'All mainstream teachers' && M.d.teacher_label) || 'Class teacher';
    const tm = d => { try { return new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
    function status() {
      const b = el.querySelector('#ctStatus'); if (!b) return;
      b.className = 'ct-st ' + (M.saving ? 'busy' : M.err ? 'bad' : M.dirty ? 'wait' : 'ok');
      b.textContent = M.saving ? 'Saving to GEMS…' : M.err ? M.err : M.dirty ? 'Changes not saved yet…' : M.savedAt ? '✓ Saved to GEMS at ' + tm(M.savedAt) : '✓ Up to date with GEMS';
    }
    function expired(r) { try { sessionStorage.removeItem(TK); } catch (e) { } if (/[#&]k=/.test(location.hash) && !M._re) { M._re = 1; try { sessionStorage.removeItem('icpkit-ct-link'); } catch (e) { } return location.reload(); } if (ed) { try { ed.destroy(); } catch (e) { } ed = null; } M.view = 'form'; M.err = (r && r.error) || 'Your access has ended. Enter the code and PIN again.'; draw(); }
    async function save(tries) {
      clearTimeout(saveT); if (!ed || M.saving) { if (M.saving) saveT = setTimeout(() => save(), 1500); return; }
      const data = clone(ed.get()); if (!M.dirty) { status(); return; }
      M.saving = true; M.err = ''; status();
      try {
        const r = await call('icpkit_share_save', { token: tok(), data, version: M.version, author: who(), summary: (data.outs || []).filter(x => { const b = ((M.base && M.base.outs) || []).find(y => y && y.subj === x.subj && y.o1 === x.o1 && y.o2 === x.o2) || {}; return ['crit', 'proc', 'meth'].some(f => String(b[f] || '') !== String(x[f] || '')); }).map(x => 'Part 7 · ' + (x.subj || '') + ': ' + String(x.o1 || '').split('\n').pop().slice(0, 120)) });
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
        if (r.icp) { M.base = clone(r.icp); M.d.icp = clone(r.icp); const typing = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.p7 != null; if (!typing && !M.dirty && !M.pk) mountEditor(); }
        status(); if (M.dirty) saveT = setTimeout(() => save(), 1500);
      } catch (e) { M.saving = false; M.err = e.message || 'Could not save.'; status(); }
    }
    /* the class teacher fills only part 7 (Assessment criteria, Procedures, Assessment method) of their subject's outcomes; the rest of the ICP is shown to read */
    const P7 = [['crit', 'Assessment criteria', 'ވަޒަންކުރާ މިންގަނޑު'], ['proc', 'Procedures / method / teaching strategy', 'ލަނޑުދަނޑި ހާސިލުކުރުމަށް ރޭވިފައިވާ ގޮތް'], ['meth', 'Assessment method & schedule', 'ވަޒަންކުރާ ގޮތް އަދި ތާވަލު']];
    const isDvT = t => /[ހ-޿]/.test(t || '');
    const isLink = () => M.d && M.d.teacher_label === 'All mainstream teachers' && !M.d.subject;
    const subjNow = () => M.d.subject || M.pick || null;
    const mineOut = o => !subjNow() || String(o.subj || '').toLowerCase() === String(subjNow()).toLowerCase();
    function vP7() {
      const ic = M.cur || {};
      if (!M.d.subject) {
        const subs = [...new Set(['English', 'Mathematics', 'Dhivehi'].concat((ic.outs || []).map(o => o && o.subj).filter(Boolean)))];
        const named = !isLink() || !!myName();
        const head = `<div class="icks"><h3>Before you start</h3>
          ${isLink() ? `<label class="ick-f"><span>Your name</span><input id="ctName" value="${E(myName())}" placeholder="e.g. Ms Lamha"></label>` : ''}
          <div class="mu" style="margin-top:8px">Your subject</div><div class="btns">${subs.map(x => `<button class="ick-btn sm ${M.pick === x ? '' : 'g'}" data-c="pick" data-v="${E(x)}">${E(x === 'Mathematics' ? 'Maths' : x)}</button>`).join('')}</div>
          ${!named ? '<div class="ick-note">Type your name first. It is saved with what you write.</div>' : !M.pick ? '<div class="ick-note">Choose your subject.</div>' : ''}</div>`;
        if (!named || !M.pick) return head;
        M.d._head = head;
      }
      const outs = (ic.outs || []).map((o, i) => [o, i]).filter(([o]) => o && mineOut(o));
      const pre = !M.d.subject ? (M.d._head || '') : '';
      const addBox = vAdd();
      if (!outs.length) return pre + `<div class="icks"><h3>Part 7 · ${E(subjNow() || 'your subject')}</h3><div class="mu">There are no ${E(subjNow() || '')} outcomes in this ICP yet. Add the outcomes and indicators you will work on, then fill the boxes.</div>${addBox}</div>`;
      return pre + `<div class="icks"><h3>Part 7 · fill for ${E(subjNow() || 'your outcomes')}</h3><div class="mu">For each outcome, write the assessment criteria, the procedures / teaching strategy and the assessment method. It saves to GEMS by itself.</div>
        ${outs.map(([o, i], n) => { const dv = isDvT((o.o1 || '') + (o.i1 || '')); return `<div style="border:1px solid #E2E8F0;border-radius:14px;padding:12px;margin-top:12px;background:#fff">
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><b style="background:#1E3A8A;color:#fff;border-radius:999px;padding:2px 10px;font-size:12px">${n + 1}</b><span class="mu" style="flex:1">${E(o.subj || '')}${o.grade ? ' · ' + E(o.grade) : ''}${o.person ? ' · ' + E(o.person) : ''}</span>${ownRow(o) ? `<button class="ick-btn g sm" data-c="rmRow" data-v="${i}">Remove</button>` : ''}</div>
          <div ${dv ? 'dir="rtl" class="dv"' : ''} style="white-space:pre-wrap;font-size:13.5px;line-height:1.5"><b>${E(o.o1 || '')}</b>${o.i1 ? '\n' + E(o.i1) : ''}${o.o2 ? '\n\n<b>' + E(o.o2) + '</b>' : ''}${o.i2 ? '\n' + E(o.i2) : ''}</div>
          ${P7.map(([f, en, dvL]) => `<label class="ick-f" style="margin-top:10px"><span>${en} · <span class="dv">${dvL}</span></span><textarea data-p7="${i}" data-f="${f}" rows="4" ${dv ? 'dir="rtl" class="dv"' : ''}>${E(o[f] || '')}</textarea></label>`).join('')}
        </div>`; }).join('')}${addBox}</div>`;
    }
    /* adding outcomes and indicators from the national curriculum (this teacher's subject only) */
    const ownRow = o => o && (o._add || (o._by && String(o.msBy || '').toLowerCase() === String(who()).toLowerCase()));
    const GRS = [['Foundation', 'KG'], ['1', 'G1'], ['2', 'G2'], ['3', 'G3'], ['4', 'G4'], ['5', 'G5'], ['6', 'G6']];
    const stuGrade = () => { const n = K().gradeNum(((M.cur || {}).info || {}).grade || (M.d.student || {}).grade || ''); return n == null ? '1' : n === 0 ? 'Foundation' : String(Math.min(6, n)); };
    function vAdd() {
      if (!M.pk) return `<button class="ick-btn w" style="margin-top:12px" data-c="pkOpen">+ Add outcomes and indicators (${E(subjNow() === 'Mathematics' ? 'Maths' : subjNow() || '')})</button>`;
      const g = M.pk.g || stuGrade(), sb = subjNow(), cur = (window.ICPKIT_CURRICULUM || []).filter(o => o.g === g && o.s === sb && (o.ind || []).length);
      const have = new Set((M.cur.goals || []));
      return `<div style="border:2px solid #1E3A8A;border-radius:14px;padding:12px;margin-top:12px;background:#F8FAFF">
        <b>Add ${E(sb)} outcomes and indicators</b><div class="mu">Tick the indicators you will work on, then tap Add.</div>
        <div class="btns">${GRS.map(([v, l]) => `<button class="ick-btn sm ${v === g ? '' : 'g'}" data-c="pkG" data-v="${v}">${l}${v === stuGrade() ? ' ★' : ''}</button>`).join('')}</div>
        <div style="max-height:60vh;overflow:auto;margin-top:8px">${cur.map(o => { const dv = isDvT(o.o); return `<div style="border:1px solid #E2E8F0;border-radius:10px;margin-bottom:8px;background:#fff">
          <div style="padding:8px 10px;background:#F1F5FB;font-size:13px;font-weight:600" ${dv ? 'dir="rtl" class="dv"' : ''}>${o.c ? E(o.c) + ' · ' : ''}${E(o.o)}</div>
          ${o.ind.map((t, i) => { const key = o.id + '#' + i, on = M.pk.sel.has(key), had = have.has(key); return `<label style="display:flex;gap:8px;align-items:flex-start;padding:6px 10px;font-size:13px;${dv ? 'flex-direction:row-reverse;text-align:right' : ''}"><input type="checkbox" data-pk="${E(key)}" ${on || had ? 'checked' : ''} ${had ? 'disabled' : ''}><span ${dv ? 'dir="rtl" class="dv"' : ''}>${E(t)}${had ? ' <i class="mu">(in the ICP)</i>' : ''}</span></label>`; }).join('')}</div>`; }).join('') || '<div class="mu">No outcomes for this grade.</div>'}</div>
        <div class="btns"><button class="ick-btn sm" data-c="pkAdd">Add ${M.pk.sel.size || ''} selected</button><button class="ick-btn g sm" data-c="pkClose">Cancel</button></div></div>`;
    }
    function vRead() {
      let P = []; try { P = K().pages(M.cur, { school: { name: M.d.school || (M.cur || {})._school || 'Milandhoo School' } }); } catch (e) { P = []; }
      return `<details class="icks" style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">Full ICP from the inclusive education teacher (read only)</summary>
        <style>${K().css ? K().css() : ''}</style><div class="ick-pv ct-pv" style="margin-top:10px">${P.map(p => `<div class="pg"><div>${p}</div></div>`).join('') || '<div class="mu">Nothing to show yet.</div>'}</div></details>`;
    }
    function fitRead() { const w = el.querySelector('.ct-pv'); if (!w) return; const s = Math.min(1, (w.getBoundingClientRect().width || 360) / 794); w.querySelectorAll('.pg').forEach(p => { p.style.height = (1123 * s) + 'px'; p.firstElementChild.style.transform = `scale(${s})`; }); }
    function redrawKeep() { const y = window.scrollY; M._keep = true; mountEditor(); M._keep = false; window.scrollTo(0, y); }
    function mountEditor() {
      const box0 = el.querySelector('#ctKit'); if (!box0) return;
      const box = box0.cloneNode(false); box0.parentNode.replaceChild(box, box0);   // fresh listeners each time
      if (!M._keep) { M.cur = clone(M.d.icp || {}); M.base = clone(M.cur); M.dirty = false; }
      box.innerHTML = `<div class="ick">${vP7()}${vRead()}</div>`;
      const det = box.querySelector('details'); if (det) det.addEventListener('toggle', fitRead);
      box.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.pk && M.pk) { if (t.checked) M.pk.sel.add(t.dataset.pk); else M.pk.sel.delete(t.dataset.pk); const a = box.querySelector('[data-c=pkAdd]'); if (a) a.textContent = 'Add ' + (M.pk.sel.size || '') + ' selected'; } });
      const nm = box.querySelector('#ctName'); if (nm) nm.addEventListener('change', () => { try { localStorage.setItem(NK, nm.value.trim()); } catch (e) { } const w = el.querySelector('#ctWho'); if (w) w.value = nm.value.trim(); mountEditor(); });
      box.addEventListener('input', e => {
        const t = e.target; if (!t.dataset || t.dataset.p7 == null) return;
        const o = (M.cur.outs || [])[+t.dataset.p7]; if (!o) return; o[t.dataset.f] = t.value;
        M.dirty = true; M.err = ''; status(); clearTimeout(saveT); saveT = setTimeout(() => save(), 3000);
      });
      ed = {
        get: () => { const sb = subjNow(), gs = M.cur.goalSubj || {};
          return { subj: sb, outs: (M.cur.outs || []).filter(mineOut).map(o => o._add ? { _add: true, subj: o.subj, grade: o.grade || '', o1: o.o1 || '', i1: o.i1 || '', o2: o.o2 || '', i2: o.i2 || '', no2: !!o.no2, crit: o.crit || '', proc: o.proc || '', meth: o.meth || '' } : ({ subj: o.subj, o1: o.o1, o2: o.o2, crit: o.crit || '', proc: o.proc || '', meth: o.meth || '' })),
            goals: (M.cur.goals || []).filter(x => String(gs[x] || '').toLowerCase() === String(sb || '').toLowerCase()) }; },
        set: icp => { const typing = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.p7 != null; M.d.icp = icp; if (!typing) mountEditor(); else { M.cur = clone(icp); } },
        toast: m => { try { K()._toast(m); } catch (e) { } }, destroy: () => { }
      };
      status();
    }
    window.addEventListener('resize', fitRead);
    function vForm() {
      return `<div class="icks" style="max-width:460px;margin:20px auto"><h3>Open a shared ICP</h3><div class="mu">No account is needed. Type the code and the PIN from the inclusive education teacher.</div>
        <label class="ick-f"><span>ICP code</span><input id="ctC" value="${E(M.code)}" placeholder="XXXXX-XXXXX" autocomplete="off" style="text-transform:uppercase;letter-spacing:.08em"></label>
        <label class="ick-f"><span>PIN</span><input id="ctP" type="password" inputmode="numeric" autocomplete="off"></label>
        ${M.err ? `<div class="ick-note" style="background:#FDECEC;border-color:#F5C2C2;color:#991B1B">${E(M.err)}</div>` : ''}
        <button class="ick-btn w" style="margin-top:12px" data-c="go" ${M.busy ? 'disabled' : ''}>${M.busy ? 'Checking…' : 'Open ICP'}</button>
        <div class="mu" style="margin-top:10px">The code and PIN only open this one student's ICP. After 5 wrong PINs the code is locked for 15 minutes.</div></div>`;
    }
    function vTop() {
      const d = M.d, sj = d.subject, ic = d.icp || {};
      return `<div class="ct-top"><div><small>Shared ICP · shared by ${E(d.owner_name || 'the inclusive education teacher')}</small><div class="nm">${E((d.student || {}).name || '')}</div><small>${E((d.student || {}).grade || '')}</small></div>
          <div class="ct-sj">${sj ? E(sj) : (M.pick ? E(M.pick) : 'Mainstream teachers')}</div></div>
        <div class="ct-help"><b>What you can do</b><ul>
          <li>In <b>part 7</b>, fill the <b>Assessment criteria</b>, <b>Procedures / teaching strategy</b> and <b>Assessment method</b> for each ${sj ? `<b>${E(sj)}</b> ` : ''}outcome.</li>
          <li>The rest of the ICP is filled by the inclusive education teacher. You can read it below.</li>
          <li>What you write <b>saves straight to GEMS</b> by itself, under your name.</li></ul></div>
        ${ic.lastBy ? `<div class="mu" style="margin:6px 2px 0">Last saved by ${E(ic.lastBy)}${ic.lastByAt ? ' · ' + E(fmt(ic.lastByAt)) + ' ' + E(tm(ic.lastByAt)) : ''}</div>` : ''}`;
    }
    function draw() {
      if (M.view === 'form') { if (ed) { try { ed.destroy(); } catch (e) { } ed = null; } el.innerHTML = `<div class="ick">${vForm()}</div>`; return; }
      el.innerHTML = `<div class="ick">${vTop()}</div><div class="ick ct-bar"><label>Saving as <input id="ctWho" value="${E(who())}" placeholder="Your name"></label><span id="ctStatus" class="ct-st ok"></span><button class="ick-btn sm" data-c="saveNow">Save now</button></div><div id="ctKit"></div>`;
      const w = el.querySelector('#ctWho'); if (w) w.oninput = () => { try { localStorage.setItem(NK, w.value.trim()); } catch (e) { } };
      mountEditor();
    }
    async function open(r) { M.d = r; M.version = r.version; M.view = 'icp'; M.err = ''; draw(); }
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-c]'); if (!b || !el.contains(b)) return; e.preventDefault();
      const c = b.dataset.c, val = id => ((el.querySelector('#' + id) || {}).value || '').trim();
      if (c === 'saveNow') { M.dirty = true; return save(); }
      if (c === 'pick') { if (M.dirty) await save(); M.pick = b.dataset.v; return mountEditor(); }
      if (c === 'pkOpen') { M.pk = { g: stuGrade(), sel: new Set() }; return redrawKeep(); }
      if (c === 'pkClose') { M.pk = null; return redrawKeep(); }
      if (c === 'pkG') { M.pk.g = b.dataset.v; return redrawKeep(); }
      if (c === 'pkAdd') {
        const keys = [...M.pk.sel]; if (!keys.length) return K()._toast('Tick at least one indicator.');
        const tmp = K().create({}); K().addIndicators(tmp, keys, { person: who() }); K().autoFill(tmp);
        const sb = subjNow();
        tmp.outs.forEach(r => { r.subj = sb; r._add = true; r.person = who(); r.crit = r.crit || ''; r.proc = r.proc || ''; r.meth = r.meth || ''; r._keys = keys.filter(x => { const ii = K().indicator(x); return ii && r.o1 && r.o1.includes(ii.code || '@@'); }); M.cur.outs = (M.cur.outs || []).concat([r]); });
        M.cur.goals = [...new Set((M.cur.goals || []).concat(keys))]; M.cur.goalSubj = Object.assign({}, M.cur.goalSubj || {}); keys.forEach(x => { M.cur.goalSubj[x] = sb; });
        M.pk = null; M.dirty = true; redrawKeep(); save(); return;
      }
      if (c === 'rmRow') {
        const i = +b.dataset.v, r = (M.cur.outs || [])[i]; if (!r || !ownRow(r)) return;
        if (!confirm('Remove this outcome and its indicators from the ICP?')) return;
        const mg = M.cur.msGoals || {}, drop = new Set((r._keys || []).concat(Object.keys(mg).filter(x => { const ii = K().indicator(x); return String((mg[x] || {}).who || '').toLowerCase() === who().toLowerCase() && ii && r.o1 && r.o1.includes(ii.code || '@@'); })));
        M.cur.outs.splice(i, 1); M.cur.goals = (M.cur.goals || []).filter(x => !drop.has(x));
        M.dirty = true; redrawKeep(); save(); return;
      }
      if (c === 'go') {
        const code = val('ctC'), pin = val('ctP'); if (!code || !pin) { M.err = 'Type the code and the PIN.'; return draw(); }
        M.busy = true; M.err = ''; M.code = code; draw();
        try { const r = await call('icpkit_share_open', { code, pin }); M.busy = false; if (!r || !r.ok) { M.err = (r && r.error) || 'The code or PIN is not correct.'; return draw(); } try { sessionStorage.setItem(TK, r.token); } catch (x) { } open(r); }
        catch (x) { M.busy = false; M.err = x.message; draw(); }
      }
    });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && M.view === 'form' && e.target.id === 'ctP') { const g = el.querySelector('[data-c=go]'); if (g) g.click(); } });
    window.addEventListener('beforeunload', e => { if (M.dirty || M.saving) { e.preventDefault(); e.returnValue = ''; } });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && M.dirty) save(); });
    const LK_KEY = 'icpkit-ct-link', hk = (/[#&]k=([A-Za-z0-9]+)\.(\d{4,8})/.exec(location.hash) || []);
    (async () => {
      let lastK = ''; try { lastK = sessionStorage.getItem(LK_KEY) || ''; } catch (e) { }
      if (hk[1] && lastK !== hk[1]) { try { sessionStorage.removeItem(TK); } catch (e) { } }
      if (tok()) { try { const r = await call('icpkit_share_get', { token: tok() }); if (r && r.ok) return open(r); } catch (e) { } try { sessionStorage.removeItem(TK); } catch (e) { } }
      if (hk[1]) {
        M.busy = true; el.innerHTML = '<div class="ick"><div class="icks" style="max-width:460px;margin:20px auto">Opening the ICP…</div></div>';
        try { const r = await call('icpkit_share_open', { code: hk[1], pin: hk[2] }); M.busy = false; if (r && r.ok) { try { sessionStorage.setItem(TK, r.token); sessionStorage.setItem(LK_KEY, hk[1]); } catch (x) { } return open(r); } M.err = (r && r.error) || 'This link does not work any more. Ask the inclusive education teacher for the new link.'; }
        catch (x) { M.busy = false; M.err = x.message; }
      }
      draw();
    })();
  }

  root.IcpShare = { teacherPanel, classTeacherPage, applyItem, msPart, setMsPart, merge3, mergeIcp, changeSummary, _rpc: rpc };
})(typeof window !== 'undefined' ? window : this);
