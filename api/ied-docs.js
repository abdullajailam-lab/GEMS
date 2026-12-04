// Reads the Key documents list on the Department of Inclusive Education website (ied.gov.mv)
// so the GEMS portal always shows the latest documents. Runs on Vercel, not in the phone.
//   GET /api/ied-docs            -> { docs: [{ title, url, date, page }], checked }
//   GET /api/ied-docs?file=URL   -> streams one file from ied.gov.mv (for "Save copy")
const BASE = 'https://ied.gov.mv';
const LIST = BASE + '/dv/documents/key-documents';
const UA = 'Mozilla/5.0 (compatible; GEMS-Portal/1.0; Milandhoo School)';
const FILE_RE = /\.(pdf|docx?|xlsx?|pptx?|zip)(\?|#|$)/i;

const decode = s => String(s || '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/\s+/g, ' ').trim();
const abs = (h, from) => { try { return new URL(h.replace(/&amp;/g, '&'), from).href; } catch (e) { return ''; } };

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html,*/*' }, redirect: 'follow' });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.text();
}

// every <a> on the page with its text
function anchors(html, from) {
  const out = [], re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi; let m;
  while ((m = re.exec(html))) {
    const h = (m[1].match(/href\s*=\s*["']([^"']+)["']/i) || [])[1]; if (!h) continue;
    const url = abs(h, from); if (!url) continue;
    const t = decode((m[1].match(/title\s*=\s*["']([^"']+)["']/i) || [])[1] || '') || decode(m[2]);
    out.push({ url, text: t, at: m.index });
  }
  return out;
}
const dateNear = (html, at) => { const s = html.slice(Math.max(0, at - 600), at + 600); const d = s.match(/\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}[\/.]\d{1,2}[\/.]\d{4})\b/i); return d ? d[1] : ''; };
const headingNear = (html, at) => { const s = html.slice(Math.max(0, at - 1500), at); const hs = [...s.matchAll(/<(h[1-6]|strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi)]; return hs.length ? decode(hs[hs.length - 1][2]) : ''; };
const weak = t => !t || t.length < 3 || /^(download|view|open|read more|more|pdf|ޑައުންލޯޑް|ބަލާ|ތަފްޞީލް)$/i.test(t);

module.exports = async (req, res) => {
  const q = req.query || {};
  // proxy one file (only from ied.gov.mv)
  if (q.file) {
    let u; try { u = new URL(q.file); } catch (e) { return res.status(400).send('Bad link'); }
    if (!/(^|\.)ied\.gov\.mv$/i.test(u.hostname)) return res.status(400).send('Only ied.gov.mv files');
    try {
      const r = await fetch(u.href, { headers: { 'User-Agent': UA } });
      if (!r.ok) return res.status(r.status).send('Could not get the file');
      const buf = Buffer.from(await r.arrayBuffer());
      const name = decodeURIComponent(u.pathname.split('/').pop() || 'document');
      res.setHeader('Content-Type', r.headers.get('content-type') || 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment; filename="' + name.replace(/"/g, '') + '"');
      res.setHeader('Cache-Control', 's-maxage=86400');
      return res.status(200).send(buf);
    } catch (e) { return res.status(502).send('Could not reach ied.gov.mv'); }
  }
  const docs = [], seen = new Set(), detail = new Set(), errors = [];
  const add = (url, title, date, page) => { if (seen.has(url)) return; seen.add(url); docs.push({ title: title || decodeURIComponent(url.split('/').pop()), url, date: date || '', page }); };
  try {
    // list pages (stop when a page brings nothing new)
    for (let p = 1; p <= 15; p++) {
      const url = p === 1 ? LIST : LIST + '?page=' + p;
      let html; try { html = await get(url); } catch (e) { errors.push(String(e.message || e)); break; }
      const before = seen.size + detail.size;
      anchors(html, url).forEach(a => {
        const path = a.url.replace(BASE, '');
        if (FILE_RE.test(a.url) || /\/storage\//.test(path)) add(a.url, weak(a.text) ? headingNear(html, a.at) : a.text, dateNear(html, a.at), url);
        else if (a.url.startsWith(BASE) && /\/documents\/key-documents\/[^?#]+/.test(path)) detail.add(a.url);
      });
      if (seen.size + detail.size === before) break;
    }
    // detail pages: the file link and the page title
    for (const d of [...detail].slice(0, 80)) {
      try {
        const html = await get(d);
        const h = decode((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '');
        anchors(html, d).filter(a => FILE_RE.test(a.url) || /\/storage\//.test(a.url)).forEach(a => add(a.url, h || a.text, dateNear(html, a.at), d));
      } catch (e) { errors.push(String(e.message || e)); }
    }
  } catch (e) { errors.push(String(e.message || e)); }
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({ source: LIST, checked: new Date().toISOString(), count: docs.length, docs, errors: errors.slice(0, 5) });
};
