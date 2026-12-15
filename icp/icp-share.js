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
  const KIND = { observation: 'Observation', recommendation: 'Recommendation', suggest_goal: 'Goals chosen', icp_info: 'ICP details', signature: 'Signed the ICP' };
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
    if (i.kind === 'suggest_goal') return (p.goals || []).map(g => `• ${g.subject || ''} · ${g.code || 'own indicator'}: ${g.text}`).join('\n') + (p.text ? '\n' + p.text : '');
    if (i.kind === 'signature') return `${p.name || ''}${p.des ? ' · ' + p.des : ''} · ${fmt(p.date || i.created_at)}`;
    if (i.kind === 'icp_info') return [...(p.med ? ['Medical (mainstream teacher): ' + msLines(p.med).join('; ')] : []), ...Object.entries(p.pres || {}).map(([k, v]) => `Present level · ${PRES_L[k] || ''}: ${v}`), ...Object.entries(p.presX || {}).map(([k, v]) => `Present level · ${k}: ${v}`), ...Object.entries(p.comp || {}).map(([k, v]) => `Skills · ${COMP_L[k] || ''}: ${v}`)].join('\n');
    return p.text || '';
  };
  const CSS = `.icks{border:1.5px solid var(--ln,#DCE3EF);border-radius:18px;background:#fff;padding:14px 16px;margin:14px 0}.icks h3{margin:0 0 4px;font-size:17px}.icks .mu{color:#5B6B85;font-size:13.5px}
.icks .sh{border:1px solid #E3E8F1;border-radius:14px;padding:10px 12px;margin-top:10px}.icks .sh b{display:block}.icks .st{text-decoration:none;display:inline-block;font-size:11.5px;font-weight:800;border-radius:99px;padding:2px 8px;background:#EEF2FA;color:#1E3A8A;margin-left:6px}.icks .st.active{background:#DCFCE7;color:#15803D}.icks .st.revoked,.icks .st.expired{background:#F1F5F9;color:#64748B}
.icks .new{border:2px solid #1E3A8A;border-radius:16px;padding:12px;margin-top:12px;background:#EEF3FF}.icks .big{font:800 26px/1.2 ui-monospace,Menlo,monospace;letter-spacing:.06em}
.icks .it{border-top:1px solid #EEF2F7;padding:10px 0}.icks .it .tx{white-space:pre-wrap;font-size:14px;margin:4px 0}.icks .btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}`;
  const css = () => { if (document.getElementById('icpshare-css')) return; const s = document.createElement('style'); s.id = 'icpshare-css'; s.textContent = CSS; document.head.appendChild(s); };

  /* ---------------- 1. the inclusive education teacher's panel, shown at the end of the ICP editor ---------------- */
  function teacherPanel(cfg) {
    css();
    const U = { list: [], items: [], err: '', busy: false, NEW: null, subj: '', arm: '', f: {} };
    let slot = null, api = null, putT = null;
    const auth = () => Promise.resolve(cfg.getToken());
    const st = () => { const o = api.get(); return { id: cfg.studentId, name: (o.info || {}).name || '', grade: (o.info || {}).grade || '' }; };
    const put = async o => { try { const s = st(); const sc = (api.options || {}).school, school = typeof sc === 'string' ? sc : (sc && sc.name) || ''; await rpc(cfg, 'icpkit_put', { student_id: s.id, student_name: s.name, grade: s.grade, data: Object.assign({}, o, { _school: school }) }, auth); } catch (e) { console.warn('ICP Kit share: cloud copy', e); } };
    async function load() {
      try {
        const [list, items] = await Promise.all([rpc(cfg, 'icpkit_share_list', { student_id: cfg.studentId }, auth), rpc(cfg, 'icpkit_share_items', { student_id: cfg.studentId }, auth)]);
        U.list = list || []; U.items = items || []; U.err = '';
        /* signatures go straight into ICP team participants */
        const sigs = U.items.filter(i => i.kind === 'signature' && i.status === 'new');
        if (sigs.length) { api.update(o => sigs.forEach(i => applyItem(o, i))); for (const i of sigs) { try { await rpc(cfg, 'icpkit_share_review', { item_id: i.id, status: 'reviewed', note: 'Added to ICP team participants' }, auth); i.status = 'reviewed'; i.review_note = 'Added to ICP team participants'; } catch (e) { } } }
      } catch (e) { U.err = e.message; }
      draw();
    }
    function draw() {
      if (!slot) return;
      const active = U.list.filter(s => s.status === 'active' || s.status === 'locked'), old = U.list.filter(s => !(s.status === 'active' || s.status === 'locked'));
      const waiting = U.items.filter(i => i.status === 'new');
      slot.innerHTML = `<div class="icks"><h3>Share with a class teacher</h3><div class="mu">They need no account. Give them the code and the PIN separately. They see only this student's ICP and only their own goals. Everything they send waits for you.</div>
        ${U.err ? `<div class="ick-note" style="background:#FDECEC;border-color:#F5C2C2;color:#991B1B">${E(U.err)}</div>` : ''}
        ${U.NEW ? `<div class="new"><b>Code for ${E(U.NEW.label)}</b><div class="big">${E(U.NEW.code)}</div><div>PIN: <span class="big" style="font-size:22px">${E(U.NEW.pin)}</span></div><div class="mu">Shown only now. Valid until ${E(fmt(U.NEW.expires_at))}.${cfg.classTeacherPage ? ` Link: ${E(cfg.classTeacherPage)}?code=${E(U.NEW.code)}` : ''}</div><div class="btns"><button class="ick-btn sm" data-s="share">Share code and link</button><button class="ick-btn sm" data-s="sharepin">Share PIN</button><button class="ick-btn g sm" data-s="copy">Copy code and link</button><button class="ick-btn g sm" data-s="done">Done</button></div></div>` : ''}
        <div class="ick-g2" style="grid-template-columns:1fr 1fr;margin-top:6px"><label class="ick-f"><span>Class teacher's name</span><input id="icksL" value="${E(U.f.icksL||'')}" placeholder="e.g. Ms Lamha"></label>
        <label class="ick-f"><span>Subject they teach</span><select id="icksS"><option value="">All subjects (class teacher)</option>${SUBJ.map(s => `<option ${U.subj === s ? 'selected' : ''}>${s}</option>`).join('')}<option value="_o">Other subject…</option></select></label></div>
        <div class="ick-g2"><label class="ick-f" id="icksOw" style="display:${U.subj === '_o' ? 'block' : 'none'}"><span>Subject name</span><input id="icksO" value="${E(U.f.icksO||'')}" placeholder="e.g. Social Studies"></label><label class="ick-f"><span>Days the code works</span><input id="icksD" type="number" min="1" max="180" value="${E(U.f.icksD||30)}"></label><label class="ick-f"><span>PIN (optional, 4–8 numbers)</span><input id="icksP" value="${E(U.f.icksP||'')}" inputmode="numeric" placeholder="made for you"></label></div>
        <button class="ick-btn w" style="margin-top:10px" data-s="create" ${U.busy ? 'disabled' : ''}>${U.busy ? 'Please wait…' : 'Make code and PIN'}</button>
        ${active.map(s => `<div class="sh"><b>${E(s.teacher_label || 'Class teacher')}<span class="st ${s.status}">${s.status === 'locked' ? 'Locked' : 'Active'}</span>${s.subject ? `<span class="st">${E(s.subject)}</span>` : ''}</b><div class="mu">Until ${E(fmt(s.expires_at))} · opened ${s.uses || 0} time${s.uses === 1 ? '' : 's'}${s.last_used_at ? ', last ' + E(fmt(s.last_used_at)) : ''}${s.new_items ? ` · <b style="display:inline;color:#1E3A8A">${s.new_items} new</b>` : ''}</div>${s.code ? (U.show === s.id ? `<div class="new" style="margin-top:8px"><div class="mu">Code</div><div class="big">${E(s.code)}</div><div>PIN: <span class="big" style="font-size:22px">${E(s.pin)}</span></div><div class="btns"><button class="ick-btn sm" data-s="share" data-v="${s.id}">Share code and link</button><button class="ick-btn sm" data-s="sharepin" data-v="${s.id}">Share PIN</button><button class="ick-btn g sm" data-s="hide" data-v="${s.id}">Hide</button></div></div>` : `<div class="btns"><button class="ick-btn sm" data-s="showcode" data-v="${s.id}">Show code and PIN</button></div>`) : `<div class="mu" style="margin-top:6px">This code was made before the update, so it cannot be shown again. Tap “New code and PIN” to share again (the old code will stop working).</div>`}<div class="btns"><button class="ick-btn g sm ${U.arm2 === s.id ? 'ick-arm' : ''}" data-s="renew" data-v="${s.id}">${U.arm2 === s.id ? 'Tap again for a new code' : 'New code and PIN'}</button><button class="ick-btn g sm ${U.arm === s.id ? 'ick-arm' : ''}" data-s="revoke" data-v="${s.id}">${U.arm === s.id ? 'Tap again to remove access' : 'Remove access'}</button><button class="ick-btn g sm" data-s="log" data-v="${s.id}">Log</button></div><div id="icksLog${s.id}"></div></div>`).join('')}
        ${old.length ? `<details style="margin-top:8px"><summary class="mu">Old codes (${old.length})</summary>${old.map(s => `<div class="sh"><b>${E(s.teacher_label || '')}<span class="st ${s.status}">${s.status === 'revoked' ? 'Removed' : 'Expired'}</span></b></div>`).join('')}</details>` : ''}
        <h3 style="margin-top:16px">From class teachers ${waiting.length ? `<span class="st">${waiting.length} new</span>` : ''}</h3>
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

  /* ---------------- 2. the class teacher's page (no sign-in) ---------------- */
  function classTeacherPage(el, cfg) {
    if (typeof el === 'string') el = document.querySelector(el);
    css(); if (K()._injectCss) K()._injectCss();
    const TK = 'icpkit-ct-token', NK = 'icpkit-ct-name';
    const M = { view: 'form', code: new URLSearchParams(location.search).get('code') || '', err: '', busy: false, d: null, tab: 'icp', msg: '', msgAt: '', fill: {}, pk: null };
    const tok = () => { try { return sessionStorage.getItem(TK); } catch (e) { return null; } };
    const myName = () => { try { return localStorage.getItem(NK) || ''; } catch (e) { return ''; } };
    const call = (fn, body) => rpc(cfg, fn, body);
    const K0 = K();
    async function refresh() { const r = await call('icpkit_share_get', { token: tok() }); if (!r || !r.ok) { if (r && r.expired) { try { sessionStorage.removeItem(TK); } catch (e) { } M.view = 'form'; } M.err = (r && r.error) || 'Could not open.'; } else { M.d = r; M.view = 'icp'; } draw(); }
    async function submit(kind, payload, author) {
      M.busy = true; M.err = ''; draw();
      try { const r = await call('icpkit_share_submit', { token: tok(), kind, author: author || myName() || M.d.teacher_label || 'Class teacher', payload }); if (!r || !r.ok) { M.err = (r && r.error) || 'Could not send.'; if (r && r.expired) M.view = 'form'; M.busy = false; draw(); return false; } await refresh(); M.busy = false; return true; }
      catch (e) { M.err = e.message; M.busy = false; draw(); return false; }
    }
    const sgrade = () => K0.gradeNum((M.d.student || {}).grade || (M.d.icp.info || {}).grade);
    function vForm() {
      return `<div class="icks" style="max-width:460px;margin:20px auto"><h3>Open a shared ICP</h3><div class="mu">No account is needed. Type the code and the PIN from the inclusive education teacher.</div>
        <label class="ick-f"><span>ICP code</span><input id="ctC" value="${E(M.code)}" placeholder="XXXXX-XXXXX" autocomplete="off" style="text-transform:uppercase;letter-spacing:.08em"></label>
        <label class="ick-f"><span>PIN</span><input id="ctP" type="password" inputmode="numeric" autocomplete="off"></label>
        ${M.err ? `<div class="ick-note" style="background:#FDECEC;border-color:#F5C2C2;color:#991B1B">${E(M.err)}</div>` : ''}
        <button class="ick-btn w" style="margin-top:12px" data-c="go" ${M.busy ? 'disabled' : ''}>${M.busy ? 'Checking…' : 'Open ICP'}</button>
        <div class="mu" style="margin-top:10px">The code and PIN only open this one student's ICP. After 5 wrong PINs the code is locked for 15 minutes.</div></div>`;
    }
    function vIcp() {
      const d = M.d, o = d.icp || {}, tabs = [['icp', 'ICP'], ['goals', 'My goals'], ['fill', 'Fill & sign'], ['note', 'Send a note'], ['sent', 'Sent']];
      let body = '';
      if (M.tab === 'icp') { const P = K0.pages(o, { school: d.school || o._school || '' }); body = `<style>${K0.css()}</style><div class="ick-pv">${P.map(p => `<div class="pg"><div>${p}</div></div>`).join('')}</div>`; }
      if (M.tab === 'goals') {
        if (M.pk) body = vPick();
        else { const mine = (o.outs || []); const wait = (d.items || []).filter(i => i.kind === 'suggest_goal' && i.status === 'new').reduce((a, i) => a + ((i.payload || {}).goals || []).length, 0);
          body = `<div class="icks"><h3>My goals in this ICP</h3><div class="mu">Goals where you are the responsible person.</div>${mine.length ? mine.map(b => `<div class="sh"><b>${E(b.subj || '')} · ${E(b.grade || '')}</b><div class="mu" style="white-space:pre-wrap" dir="auto">${E(b.o1 || '')}</div><div style="white-space:pre-wrap;margin-top:4px" dir="auto">${E(b.i1 || '')}${b.i2 ? '\n' + E(b.i2) : ''}</div></div>`).join('') : '<div class="mu" style="margin-top:8px">No goals for you yet. Choose indicators below; after the inclusive education teacher approves them, they appear here with the outcome, criteria and procedures filled in.</div>'}
          ${wait ? `<div class="ick-note">${wait} goal(s) waiting for approval.</div>` : ''}<button class="ick-btn w" style="margin-top:10px" data-c="pk">＋ Choose indicators from the curriculum</button></div>`; }
      }
      if (M.tab === 'fill') body = vFill();
      if (M.tab === 'note') body = `<div class="icks"><h3>Send a note</h3><div class="btns">${[['observation', 'Observation'], ['recommendation', 'Recommendation']].map(([k, l]) => `<button class="ick-btn ${M.fill.nk === k || (!M.fill.nk && k === 'observation') ? '' : 'g'} sm" data-c="nk" data-v="${k}">${l}</button>`).join('')}</div><label class="ick-f"><span>What did you see, or what do you suggest?</span><textarea id="ctN" dir="auto" rows="5"></textarea></label>${M.msgAt === 'note' && M.msg ? `<div class="ick-note">${E(M.msg)}</div>` : ''}<button class="ick-btn w" style="margin-top:10px" data-c="sendNote" ${M.busy ? 'disabled' : ''}>Send</button></div>`;
      if (M.tab === 'sent') body = `<div class="icks"><h3>Sent</h3>${(d.items || []).length ? d.items.map(i => `<div class="it"><b>${E(KIND[i.kind] || i.kind)}</b> <span class="mu">· ${E(fmt(i.created_at))}</span><span class="st">${E(i.status === 'new' ? 'Waiting' : i.status === 'approved' ? 'Approved' : i.status === 'rejected' ? 'Not accepted' : 'Seen')}</span><div class="tx" dir="auto">${E(itemText(i))}</div>${i.review_note ? `<div class="mu">Note: ${E(i.review_note)}</div>` : ''}</div>`).join('') : '<div class="mu">Nothing sent yet.</div>'}</div>`;
      return `<div class="ick"><div class="ick-hero"><div><small>Shared ICP · ${E(d.subject || 'all subjects')}</small><div class="nm">${E((d.student || {}).name || '')}</div><small>${E((d.student || {}).grade || '')} · shared by ${E(d.owner_name || 'the inclusive education teacher')} with ${E(d.teacher_label || '')} · until ${E(fmt(d.expires_at))}</small></div><div style="margin-left:auto;display:flex;gap:6px"><button class="ick-btn g sm" data-c="refresh">Refresh</button><button class="ick-btn g sm" data-c="out">Close</button></div></div>
        <div class="ick-seg" style="grid-template-columns:repeat(5,minmax(0,1fr));margin:12px 0">${tabs.map(([k, l]) => `<button class="${M.tab === k ? 'on' : ''}" data-c="tab" data-v="${k}">${l}</button>`).join('')}</div>
        ${M.err && M.view === 'icp' ? `<div class="ick-note" style="background:#FDECEC;border-color:#F5C2C2;color:#991B1B">${E(M.err)}</div>` : ''}${body}</div>`;
    }
    function vPick() {
      const P = M.pk, mx = sgrade(), lock = g => mx != null && (g === 'Foundation' ? 0 : +g) > mx, cur = K0.curriculum(), GR = ['Foundation', '1', '2', '3', '4', '5', '6'];
      if (lock(P.g)) P.g = mx === 0 ? 'Foundation' : String(Math.min(6, mx));
      const L = cur.filter(c => c.s === P.subj && c.g === P.g); let st = '';
      return `<div class="icks"><div class="ick-pk-top"><button class="ick-btn g sm" data-c="pkX">‹ Back</button><b>Choose indicators</b></div>
        <div class="ick-seg">${['English', 'Dhivehi', 'Mathematics', 'Science'].map(s => `<button class="${P.subj === s ? 'on' : ''}" data-c="pkS" data-v="${s}">${s === 'Mathematics' ? 'Maths' : s}</button>`).join('')}</div>
        <div class="ick-gr">${GR.map(g => `<button class="${P.g === g ? 'on' : ''} ${lock(g) ? 'lk' : ''}" data-c="pkG" data-v="${g}">${g === 'Foundation' ? 'KG' : 'G' + g}${lock(g) ? ' 🔒' : ''}</button>`).join('')}</div>
        ${L.map(c => { const head = c.st !== st ? `<div class="ick-st">${E(c.st)}</div>` : ''; st = c.st; const n = c.ind.filter((_, i) => P.sel.includes(c.id + '#' + i)).length, open = P.open[c.id] || n;
          return head + `<div class="ick-o ${n ? 'has' : ''}"><button class="ick-oh" data-c="pkO" data-v="${E(c.id)}" ${hasTh(c.o) ? 'dir="rtl"' : ''}><b>${E(c.c || '')}</b><span>${E(c.o)}</span><em>${n ? n + '/' : ''}${c.ind.length}</em></button>${open ? `<div class="ick-is">${c.ind.map((t, i) => { const k = c.id + '#' + i, on = P.sel.includes(k); return `<button class="ick-ind ${on ? 'on' : ''}" data-c="pkT" data-v="${E(k)}" ${hasTh(t) ? 'dir="rtl"' : ''}><i>${on ? '✓' : ''}</i><span>${E(t)}</span></button>`; }).join('')}</div>` : ''}</div>`; }).join('') || '<div class="ick-empty">No outcomes here.</div>'}
        <div class="ick-sub">＋ Add your own indicator</div><label class="ick-f"><span>Outcome (optional)</span><input id="ctOO" dir="auto"></label><label class="ick-f"><span>Indicator</span><input id="ctOT" dir="auto"></label><button class="ick-btn g w" style="margin-top:8px" data-c="pkOwn">Add to my selection</button>
        ${(P.own || []).map((x, i) => `<div class="ick-chip" style="margin-top:6px"><span>${E(x.subject)} · ${E(x.text)}</span><button data-c="pkOwnX" data-v="${i}">×</button></div>`).join('')}
        <div class="ick-bar"><span><b>${P.sel.length + (P.own || []).length}</b> selected</span><button class="ick-btn" data-c="pkSend" ${(P.sel.length || (P.own || []).length) && !M.busy ? '' : 'disabled'}>Send for approval</button></div></div>`;
    }
    const fv = (id, def) => M.fill[id] != null ? M.fill[id] : (def || '');
    function vFill() {
      const d = M.d, o = d.icp || {}, K = SUBJ.indexOf(d.subject || ''), CS = !!d.subject && K < 0, ALL = !d.subject, PI = K >= 0 ? [K] : CS ? [] : [0, 1, 2, 3, 4, 5];
      const had = msLines(msPart(o.medical)), PX = (o.presX || []).filter(x => x && x.n), ex = CS ? [PX.find(x => x.n.trim().toLowerCase() === d.subject.trim().toLowerCase()) || { n: d.subject, t: '' }] : ALL ? PX : [];
      const ta = (id, label, v, ph, extra) => `<label class="ick-f"><span>${E(label)}</span><textarea id="${id}" data-m="${id}" ${extra || ''} dir="auto" rows="3" placeholder="${E(ph || '')}">${E(fv(id, v))}</textarea></label>`;
      const team = (o.team || []).find(r => r && r.sig && String(r.n || '').trim().toLowerCase() === String(fv('ctSN', myName() || d.teacher_label || '')).trim().toLowerCase());
      return `<div class="icks"><h3>Medical alerts, background and history</h3><div class="mu">Your part: <b>According to the Mainstream teacher</b>. One point per line.</div>${had.length ? `<div class="mu" style="margin-top:8px">Already in the ICP:</div><ul style="margin:4px 0;padding-left:20px">${had.map(l => `<li dir="auto">${E(l)}</li>`).join('')}</ul>` : ''}${ta('ctMed', had.length ? 'Add your points' : 'According to the Mainstream teacher', '', 'e.g. Academic level not up to grade level.')}</div>
        <div class="icks"><h3>Present levels of educational performance</h3>${d.subject ? `<div class="mu">Your subject: <b>${E(K >= 0 ? PRES_L[K] : d.subject)}</b></div>` : ''}${PI.map(i => ta('ctPres' + i, PRES_L[i], (o.pres || {})[i], 'e.g. Can read CVC words with picture support.')).join('')}${ex.map((x, j) => ta('ctPx' + j, x.n, x.t, '', `data-px="${E(x.n)}"`)).join('')}
        <details style="margin-top:12px"><summary class="mu" style="cursor:pointer">Student skills, strengths & interest (optional)</summary>${COMP_L.map((l, i) => ta('ctComp' + i, l, (o.comp || {})[i])).join('')}</details>
        ${M.msgAt === 'fill' && M.msg ? `<div class="ick-note">${E(M.msg)}</div>` : ''}<button class="ick-btn w" style="margin-top:12px" data-c="sendFill" ${M.busy ? 'disabled' : ''}>Send to the inclusive education teacher</button></div>
        <div class="icks"><h3>Sign the ICP</h3><div class="mu">Your name, signature and today's date go into ICP team participants.</div>${team ? `<div class="ick-note">✓ Signed as ${E(team.n)}. You can sign again to replace it.</div>` : ''}
        <div class="ick-g2"><label class="ick-f"><span>Your name</span><input id="ctSN" data-m="ctSN" value="${E(fv('ctSN', myName() || d.teacher_label || ''))}"></label><label class="ick-f"><span>Designation</span><input id="ctSD" data-m="ctSD" value="${E(fv('ctSD', 'Mainstream teacher'))}"></label></div>
        <div class="mu" style="margin-top:8px">Date: ${E(fmt(new Date()))}</div><div style="position:relative;border:1.5px dashed #9DB2E0;border-radius:16px;margin-top:8px;touch-action:none"><canvas id="ctSig" style="display:block;width:100%;height:180px"></canvas></div>
        <div class="ick-g2" style="margin-top:8px"><button class="ick-btn g" data-c="sigClear">Clear</button><button class="ick-btn" data-c="sign" ${M.busy ? 'disabled' : ''}>Sign and send</button></div>${M.msgAt === 'sig' && M.msg ? `<div class="ick-note">${E(M.msg)}</div>` : ''}</div>`;
    }
    function sigInit() {
      const cv = el.querySelector('#ctSig'); if (!cv) return;
      const dpr = Math.max(1, window.devicePixelRatio || 1), bx = cv.getBoundingClientRect(); cv.width = Math.round(bx.width * dpr); cv.height = Math.round(bx.height * dpr);
      const g = cv.getContext('2d'); g.scale(dpr, dpr); g.lineCap = 'round'; g.strokeStyle = '#0B1F4D'; g.lineWidth = 2.4; let on = false, last = null; cv.__ink = false;
      const pt = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
      cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); on = true; last = pt(e); cv.__ink = true; });
      cv.addEventListener('pointermove', e => { if (!on) return; e.preventDefault(); const q = pt(e); g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(q.x, q.y); g.stroke(); last = q; cv.__ink = true; });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => cv.addEventListener(k, () => { on = false; }));
    }
    function draw() {
      el.innerHTML = M.view === 'form' ? `<div class="ick">${vForm()}</div>` : vIcp();
      el.querySelectorAll('[data-m]').forEach(i => i.oninput = () => { M.fill[i.dataset.m] = i.value; if (i.dataset.m === 'ctSN') { try { localStorage.setItem(NK, i.value.trim()); } catch (e) { } } });
      const pv = el.querySelector('.ick-pv'); if (pv) { const s = Math.min(1, (pv.getBoundingClientRect().width || 360) / 794); pv.querySelectorAll('.pg').forEach(p => { p.style.height = (1123 * s) + 'px'; p.firstElementChild.style.transform = `scale(${s})`; }); }
      sigInit();
    }
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-c]'); if (!b || !el.contains(b)) return; e.preventDefault();
      const c = b.dataset.c, v = b.dataset.v, val = id => ((el.querySelector('#' + id) || {}).value || '').trim();
      if (c === 'go') {
        const code = val('ctC'), pin = val('ctP'); if (!code || !pin) { M.err = 'Type the code and the PIN.'; return draw(); }
        M.busy = true; M.err = ''; M.code = code; draw();
        try { const r = await call('icpkit_share_open', { code, pin }); M.busy = false; if (!r || !r.ok) { M.err = (r && r.error) || 'The code or PIN is not correct.'; return draw(); } try { sessionStorage.setItem(TK, r.token); } catch (x) { } M.d = r; M.view = 'icp'; M.tab = 'icp'; draw(); }
        catch (x) { M.busy = false; M.err = x.message; draw(); }
        return;
      }
      if (c === 'out') { try { sessionStorage.removeItem(TK); } catch (x) { } M.view = 'form'; M.d = null; return draw(); }
      if (c === 'refresh') return refresh();
      if (c === 'tab') { M.tab = v; M.msg = ''; M.err = ''; M.pk = null; return draw(); }
      if (c === 'nk') { M.fill.nk = v; return draw(); }
      if (c === 'sendNote') { const t = val('ctN'); if (!t) return; if (await submit(M.fill.nk || 'observation', { text: t.slice(0, 4000) })) { M.msgAt = 'note'; M.msg = 'Sent.'; draw(); } return; }
      if (c === 'pk') { const mx = sgrade(); M.pk = { subj: 'English', g: mx == null ? '1' : mx === 0 ? 'Foundation' : String(Math.min(6, mx)), sel: [], open: {}, own: [] }; return draw(); }
      if (c === 'pkX') { M.pk = null; return draw(); }
      if (c === 'pkS') { M.pk.subj = v; M.pk.open = {}; return draw(); }
      if (c === 'pkG') { const mx = sgrade(); if (mx != null && (v === 'Foundation' ? 0 : +v) > mx) { M.err = 'Grades above the student\'s grade are locked.'; return draw(); } M.pk.g = v; M.pk.open = {}; return draw(); }
      if (c === 'pkO') { M.pk.open[v] = !M.pk.open[v]; return draw(); }
      if (c === 'pkT') { const s = M.pk.sel, i = s.indexOf(v); if (i >= 0) s.splice(i, 1); else s.push(v); return draw(); }
      if (c === 'pkOwn') { const t = val('ctOT'); if (t.length < 4) return; M.pk.own.push({ subject: M.pk.subj, grade: M.pk.g, outcome: val('ctOO'), text: t }); return draw(); }
      if (c === 'pkOwnX') { M.pk.own.splice(+v, 1); return draw(); }
      if (c === 'pkSend') {
        const goals = M.pk.sel.map(k => { const x = K0.indicator(k); return x ? { key: k, subject: x.subj, grade: x.g, code: x.code, outcome: x.out, text: x.text } : null; }).filter(Boolean).concat(M.pk.own.map(x => ({ custom: true, subject: x.subject, grade: x.grade, outcome: x.outcome, text: x.text })));
        if (await submit('suggest_goal', { goals })) { M.pk = null; M.msg = ''; draw(); } return;
      }
      if (c === 'sendFill') {
        const o = M.d.icp || {}, pres = {}, comp = {}, presX = {}; let n = 0;
        PRES_L.forEach((_, i) => { const t = el.querySelector('#ctPres' + i); if (t && t.value.trim() !== String((o.pres || {})[i] || '').trim()) { pres[i] = t.value.trim().slice(0, 1500); n++; } });
        COMP_L.forEach((_, i) => { const t = el.querySelector('#ctComp' + i); if (t && t.value.trim() !== String((o.comp || {})[i] || '').trim()) { comp[i] = t.value.trim().slice(0, 1500); n++; } });
        el.querySelectorAll('[data-px]').forEach(t => { const old = ((o.presX || []).find(x => x.n === t.dataset.px) || {}).t || ''; if (t.value.trim() !== String(old).trim()) { presX[t.dataset.px.slice(0, 40)] = t.value.trim().slice(0, 1500); n++; } });
        const had = msLines(msPart(o.medical)).map(x => x.toLowerCase()), med = msLines(val('ctMed')).filter(x => !had.includes(x.toLowerCase()));
        if (med.length) n++;
        M.msgAt = 'fill'; if (!n) { M.msg = 'Nothing changed yet. Write in a box first.'; return draw(); }
        if (await submit('icp_info', Object.assign({ pres }, Object.keys(comp).length ? { comp } : {}, Object.keys(presX).length ? { presX } : {}, med.length ? { med: med.join('\n') } : {}))) { M.fill = {}; M.msgAt = 'fill'; M.msg = 'Sent to the inclusive education teacher.'; draw(); }
        return;
      }
      if (c === 'sigClear') { const cv = el.querySelector('#ctSig'); if (cv) { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); cv.__ink = false; } return; }
      if (c === 'sign') {
        const cv = el.querySelector('#ctSig'), name = val('ctSN'), des = val('ctSD') || 'Mainstream teacher'; M.msgAt = 'sig';
        if (!name) { M.msg = 'Type your name.'; return draw(); }
        const sig = cv && cv.__ink ? K0._trimSig(cv) : null; if (!sig) { M.msg = 'Sign in the box first.'; return draw(); }
        try { localStorage.setItem(NK, name); } catch (x) { }
        if (await submit('signature', { name: name.slice(0, 120), des: des.slice(0, 120), date: ymd(), sig }, name)) { M.msgAt = 'sig'; M.msg = 'Signed. Your name, signature and date go into ICP team participants.'; draw(); }
      }
    });
    window.addEventListener('resize', () => { if (M.tab === 'icp') draw(); });
    if (tok()) refresh(); else draw();
    return { refresh };
  }
  root.IcpShare = { teacherPanel, classTeacherPage, applyItem, msPart, setMsPart, _rpc: rpc };
})(typeof window !== 'undefined' ? window : this);
