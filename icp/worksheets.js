/* GEMS worksheets: for any indicator, 3 levels (Easy / Medium / Hard) × 30 worksheets, made from activity types.
   GemsWS.make(ind, level, n, opts) -> { html, kind }  — ind = { id, subj, text }, level 1..3, n 1..30
   opts: grade, outcome, code, student, cls, teacher, icp (label as ICP goal/indicator), acad (student's academic level 1..4)
   The same indicator, level and number always give the same worksheet. */
(function (root) {
  'use strict';
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TH = /[ހ-޿]/;
  function seedOf(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  let R = Math.random;
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = a => a[Math.floor(R() * a.length)];
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const take = (a, n) => shuf(a).slice(0, n);
  const rep = (s, n) => Array.from({ length: n }, () => s).join('');

  /* ---------- word and picture banks ---------- */
  const EN_W = [['cat', '🐱'], ['dog', '🐶'], ['sun', '☀️'], ['hat', '🎩'], ['bus', '🚌'], ['fish', '🐟'], ['cup', '☕'], ['bed', '🛏️'], ['egg', '🥚'], ['pig', '🐷'], ['box', '📦'], ['fox', '🦊'], ['car', '🚗'], ['star', '⭐'], ['tree', '🌳'], ['ball', '⚽'], ['apple', '🍎'], ['book', '📖'], ['moon', '🌙'], ['boat', '⛵'], ['cake', '🎂'], ['frog', '🐸'], ['duck', '🦆'], ['hen', '🐔'], ['ant', '🐜'], ['bag', '👜'], ['pen', '🖊️'], ['bat', '🦇'], ['cow', '🐄'], ['bee', '🐝'], ['kite', '🪁'], ['ship', '🚢'], ['milk', '🥛'], ['fan', '🪭'], ['nest', '🪺'], ['web', '🕸️']];
  const EN_CVC = ['cat', 'hat', 'bat', 'mat', 'sat', 'rat', 'can', 'fan', 'man', 'pan', 'van', 'dog', 'log', 'fog', 'hop', 'top', 'pot', 'hot', 'dot', 'sun', 'bun', 'run', 'fun', 'cup', 'pup', 'bus', 'pig', 'big', 'dig', 'wig', 'sit', 'hit', 'pin', 'bin', 'tin', 'bed', 'red', 'hen', 'pen', 'ten', 'net', 'wet', 'jet', 'leg', 'peg', 'mud', 'bug', 'rug', 'hug', 'jam'];
  const EN_SIGHT = ['the', 'and', 'is', 'it', 'in', 'he', 'she', 'we', 'me', 'my', 'to', 'a', 'I', 'you', 'can', 'see', 'go', 'up', 'look', 'like', 'play', 'said', 'was', 'are', 'here', 'come', 'big', 'little', 'yes', 'no', 'this', 'what', 'have', 'they', 'for', 'with'];
  const EN_SENT = ['I can see a cat.', 'The dog is big.', 'We play with a ball.', 'The sun is hot.', 'I like my red hat.', 'The fish can swim.', 'Mum has a cup.', 'The bus is yellow.', 'I have a new bag.', 'The hen is in the box.', 'We go to school.', 'The frog can jump.', 'My book is on the bed.', 'The cake is for you.', 'Look at the moon.', 'The boat is on the sea.', 'I like to read.', 'The bird is in the tree.'];
  const EN_RHYME = [['cat', 'hat'], ['dog', 'log'], ['sun', 'bun'], ['pig', 'wig'], ['bed', 'red'], ['hen', 'pen'], ['car', 'star'], ['cake', 'lake'], ['moon', 'spoon'], ['boat', 'coat'], ['fish', 'dish'], ['ball', 'wall'], ['bee', 'tree'], ['mouse', 'house']];
  const EN_PAS = [
    { t: 'The Cat', p: 'Sam has a cat. The cat is black. Its name is Tom. Tom likes milk. Tom sleeps on the bed.', q: [['What is the cat\'s name?', 'Tom'], ['What colour is the cat?', 'black'], ['What does Tom like?', 'milk'], ['Where does Tom sleep?', 'on the bed'], ['Who has a cat?', 'Sam']] },
    { t: 'At the Beach', p: 'On Friday, Lina went to the beach with Dad. She made a sand house. Dad gave her a coconut. Lina was very happy.', q: [['Where did Lina go?', 'the beach'], ['When did she go?', 'on Friday'], ['What did she make?', 'a sand house'], ['What did Dad give her?', 'a coconut'], ['How did Lina feel?', 'happy']] },
    { t: 'My School', p: 'Ali goes to school in the morning. His bag has a book and a pen. The teacher reads a story. Ali plays with his friends.', q: [['When does Ali go to school?', 'in the morning'], ['What is in his bag?', 'a book and a pen'], ['What does the teacher read?', 'a story'], ['Who does Ali play with?', 'his friends']] },
    { t: 'The Garden', p: 'Mira has a small garden. She has red flowers and a mango tree. She gives water to the plants every day. A bird sits in the tree.', q: [['What does Mira have?', 'a garden'], ['What colour are the flowers?', 'red'], ['What tree is in the garden?', 'a mango tree'], ['What sits in the tree?', 'a bird'], ['When does she water the plants?', 'every day']] }];
  const DV_W = [['މަސް', '🐟'], ['ގެ', '🏠'], ['ފޮތް', '📖'], ['ގަލަން', '✏️'], ['ކުކުޅު', '🐔'], ['ބުޅާ', '🐱'], ['ކުއްތާ', '🐶'], ['ދޯނި', '⛵'], ['އިރު', '☀️'], ['ހަނދު', '🌙'], ['ތަރި', '⭐'], ['ފެން', '💧'], ['ރުއް', '🌴'], ['ބޯޅަ', '⚽'], ['ކާށި', '🥥'], ['އަނބު', '🥭'], ['ދޫނި', '🐦'], ['ގަސް', '🌳'], ['މާ', '🌸'], ['ކަނޑު', '🌊'], ['ކާރު', '🚗'], ['ބަސް', '🚌'], ['ސައިކަލު', '🚲'], ['ދޮރު', '🚪'], ['އަތް', '✋'], ['ފައި', '🦶'], ['ކަންފަތް', '👂'], ['ނޭފަތް', '👃'], ['ބިސް', '🥚'], ['ބަކަރި', '🐐'], ['ލުނބޯ', '🍋'], ['ކެޔޮ', '🍌'], ['ފަތް', '🍃'], ['ފޮށި', '📦'], ['ތަށި', '🥣'], ['ބޮކި', '💡'], ['ގަޑި', '⏰'], ['ފޯނު', '📱'], ['ވިލާ', '☁️'], ['ކޭކު', '🎂']];
  const DV_AK = 'ހ ށ ނ ރ ބ ޅ ކ އ ވ މ ފ ދ ތ ލ ގ ޏ ސ ޑ ޒ ޓ ޔ ޕ ޖ ޗ'.split(' ');
  const DV_FILI = ['ަ', 'ާ', 'ި', 'ީ', 'ު', 'ޫ', 'ެ', 'ޭ', 'ޮ', 'ޯ'];
  const DV_FN = ['އަބަފިލި', 'އާބާފިލި', 'އިބިފިލި', 'އީބީފިލި', 'އުބުފިލި', 'އޫބޫފިލި', 'އެބެފިލި', 'އޭބޭފިލި', 'އޮބޮފިލި', 'އޯބޯފިލި'];
  const DV_SENT = ['ބުޅާ ނިދަނީ.', 'އަލީ ފޮތް ކިޔަނީ.', 'ކުކުޅު ބިސް އެޅީ.', 'ކުއްތާ ދުވަނީ.', 'އަހަރެން ސްކޫލަށް ދަނީ.', 'އިރު އަރަނީ.', 'ދޫނި އުދުހެނީ.', 'މަންމަ ބަތް ކައްކަނީ.', 'އަހަރެން ފެން ބޯނީ.', 'ކުދިން ކުޅެނީ.', 'ބައްޕަ މަސް ބާނަނީ.', 'ވާރޭ ވެހެނީ.', 'އަހަރެން ގެއަށް ދަނީ.', 'މާ ވަރަށް ރީތި.', 'ދޯނި ކަނޑުގައި ދަނީ.', 'ޓީޗަރު ވާހަކައެއް ކިޔައިދެނީ.'];
  const DV_SUK = ['ފޮތް', 'ގަސް', 'މަސް', 'ފެން', 'ގަލަން', 'ކަންފަތް', 'ބިސް', 'ފަތް', 'ރަތް', 'ހުދު', 'ބޮޑުތަށް', 'ނަން', 'ފަހަތް', 'ކުރަސް', 'ހަންޑި', 'ބޯންތި', 'ސްކޫލް', 'އަތް', 'ފަސް', 'ދޮންބެ'];
  const DV_PL = [['ފޮތް', 'ފޮތްތައް'], ['ގަސް', 'ގަސްތައް'], ['ދޫނި', 'ދޫނިތައް'], ['ގެ', 'ގެތައް'], ['ކުއްޖާ', 'ކުދިން'], ['ޓީޗަރު', 'ޓީޗަރުން'], ['ބުޅާ', 'ބުޅާތައް'], ['މާ', 'މާތައް'], ['ދޯނި', 'ދޯނިތައް'], ['ކާރު', 'ކާރުތައް'], ['ރަހުމަތްތެރިޔާ', 'ރަހުމަތްތެރިން'], ['ތަރި', 'ތަރިތައް']];
  const DV_PAS = [
    { t: 'ބުޅާ', p: 'އަލީގެ ގޭގައި ބުޅާއެއް ހުރި. ބުޅާގެ ނަމަކީ ނާނާ. ނާނާގެ ކުލައަކީ ހުދު. ނާނާ ކަނީ މަސް. ނާނާ ނިދަނީ އަލީގެ އެނދުގައި.', q: [['ބުޅާގެ ނަމަކީ ކޮބާ؟', 'ނާނާ'], ['ބުޅާގެ ކުލައަކީ ކޮބާ؟', 'ހުދު'], ['ނާނާ ކަނީ ކޮން އެއްޗެއް؟', 'މަސް'], ['ނާނާ ނިދަނީ ކޮންތާކު؟', 'އެނދުގައި'], ['ބުޅާ ހުރީ ކާކުގެ ގޭގައި؟', 'އަލީގެ']] },
    { t: 'ކަނޑުއައްސޭރި', p: 'ހުކުރު ދުވަހު ޒާހިރާ ކަނޑުއައްސޭރިއަށް ދިޔަ. ޒާހިރާ ވެލިން ގެއެއް ހެދި. ބައްޕަ ކާށި ކަޑައިދިނީ. ޒާހިރާ ވަރަށް އުފާވި.', q: [['ޒާހިރާ ދިޔައީ ކޮންތާކަށް؟', 'ކަނޑުއައްސޭރިއަށް'], ['ދިޔައީ ކޮން ދުވަހެއް؟', 'ހުކުރު ދުވަހު'], ['ވެލިން ހެދީ ކީކޭ؟', 'ގެއެއް'], ['ބައްޕަ ކަޑައިދިނީ ކީކޭ؟', 'ކާށި'], ['ޒާހިރާއަށް ހީވީ ކިހިނެއް؟', 'އުފާވި']] },
    { t: 'ސްކޫލް', p: 'މަރިޔަމް ހެނދުނު ސްކޫލަށް ދަނީ. ކޮތަޅުގައި ފޮތާއި ގަލަން ހުރި. ކުލާހުގައި ޓީޗަރު ވާހަކައެއް ކިޔައިދިނީ. މަރިޔަމް ރަހުމަތްތެރިންނާ އެކު ކުޅުނީ.', q: [['މަރިޔަމް ދަނީ ކޮންތާކަށް؟', 'ސްކޫލަށް'], ['ދަނީ ކޮން ވަގުތަކު؟', 'ހެނދުނު'], ['ކޮތަޅުގައި ހުރީ ކީކޭ؟', 'ފޮތާއި ގަލަން'], ['ޓީޗަރު ކިޔައިދިނީ ކީކޭ؟', 'ވާހަކައެއް'], ['މަރިޔަމް ކުޅުނީ ކާކާ އެކު؟', 'ރަހުމަތްތެރިންނާ']] },
    { t: 'ބަގީޗާ', p: 'ހަވާގެ ކުޑަ ބަގީޗާއެއް ހުރި. ބަގީޗާގައި ރަތް މާ އަދި އަނބުގަހެއް ހުރި. ހަވާ ކޮންމެ ދުވަހަކު ގަސްތަކަށް ފެން ދެއެވެ. ގަހުގައި ދޫންޏެއް އިންނަ.', q: [['ބަގީޗާއަކީ ކާކުގެ؟', 'ހަވާގެ'], ['މާގެ ކުލައަކީ ކޮބާ؟', 'ރަތް'], ['ބަގީޗާގައި ހުރީ ކޮން ގަހެއް؟', 'އަނބުގަހެއް'], ['ގަހުގައި އިންނަނީ ކީކޭ؟', 'ދޫންޏެއް'], ['ގަސްތަކަށް ފެން ދެނީ ކޮންއިރަކު؟', 'ކޮންމެ ދުވަހަކު']] }];
  const FACES = [['😀', 'happy', 'އުފާ'], ['😢', 'sad', 'ހިތާމަ'], ['😠', 'angry', 'ރުޅި'], ['😨', 'scared', 'ބިރު'], ['😮', 'surprised', 'ހައިރާން'], ['😌', 'calm', 'ހިތްހަމަޖެހުން']];

  /* ---------- small drawing helpers ---------- */
  const lines = (n, dv) => rep(`<div class="wl${dv ? ' dv' : ''}"></div>`, n);
  const box = (w) => `<span class="bx" style="min-width:${w || 44}px"></span>`;
  const trace = (t, dv) => `<span class="tr${dv ? ' dv' : ''}">${E(t)}</span>`;
  const objs = (em, n) => `<span class="ob">${rep(em, n)}</span>`;
  function clock(h, m, hands) {
    const a = (m / 60) * 360, b = ((h % 12) + m / 60) / 12 * 360, r = 46, cx = 55, cy = 55;
    const p = (ang, len) => [cx + len * Math.sin(ang * Math.PI / 180), cy - len * Math.cos(ang * Math.PI / 180)];
    let s = `<svg viewBox="0 0 110 110" width="110" height="110"><circle cx="55" cy="55" r="${r}" fill="#fff" stroke="#222" stroke-width="3"/>`;
    for (let i = 1; i <= 12; i++) { const [x, y] = p(i * 30, 37); s += `<text x="${x}" y="${y + 4}" font-size="11" text-anchor="middle" font-family="Arial">${i}</text>`; }
    if (hands) { const [x1, y1] = p(b, 24), [x2, y2] = p(a, 36); s += `<line x1="55" y1="55" x2="${x1}" y2="${y1}" stroke="#222" stroke-width="4" stroke-linecap="round"/><line x1="55" y1="55" x2="${x2}" y2="${y2}" stroke="#1B3A7A" stroke-width="3" stroke-linecap="round"/>`; }
    return s + '<circle cx="55" cy="55" r="3" fill="#222"/></svg>';
  }
  function fracShape(kind, parts, shade) {
    if (kind === 'c') { let s = '<svg viewBox="0 0 90 90" width="80" height="80">'; for (let i = 0; i < parts; i++) { const a1 = i / parts * 2 * Math.PI, a2 = (i + 1) / parts * 2 * Math.PI; const x1 = 45 + 40 * Math.sin(a1), y1 = 45 - 40 * Math.cos(a1), x2 = 45 + 40 * Math.sin(a2), y2 = 45 - 40 * Math.cos(a2); s += `<path d="M45 45 L${x1} ${y1} A40 40 0 ${parts === 1 ? 1 : 0} 1 ${x2} ${y2} Z" fill="${i < shade ? '#9DB4E8' : '#fff'}" stroke="#222" stroke-width="2"/>`; } return s + '</svg>'; }
    let s = '<svg viewBox="0 0 120 50" width="110" height="46">'; const w = 116 / parts; for (let i = 0; i < parts; i++) s += `<rect x="${2 + i * w}" y="2" width="${w}" height="44" fill="${i < shade ? '#9DB4E8' : '#fff'}" stroke="#222" stroke-width="2"/>`; return s + '</svg>';
  }
  const tens = n => `<span class="pv">${rep('<i class="ten"></i>', Math.floor(n / 10))}${rep('<i class="one"></i>', n % 10)}</span>`;
  const coin = v => `<span class="coin">${E(v)}</span>`;

  /* ---------- what kind of worksheet fits an indicator ---------- */
  const RULES = [
    ['m_time', /time|clock|o'?clock|half hour|days of the week|calendar|duration|ގަޑި|ވަގުތު/i],
    ['m_money', /money|coin|note|price|rufiyaa|laari|ފައިސާ|ރުފިޔާ/i],
    ['m_frac', /fraction|half|halves|quarter|ބައި/i],
    ['m_meas', /length|mass|weight|capacity|measure|longer|heavier|ދިގު|ބަރު/i],
    ['m_shape', /\b(2d|3d)\b|shape|cube|sphere|cylinder|triangle|circle|square|ބައްޓަން/i],
    ['m_pos', /position|direction|path|turn|movement/i],
    ['m_pattern', /pattern/i],
    ['m_oddeven', /odd|even/i],
    ['m_data', /collect|sort|organis|information|tally|pictogram|data/i],
    ['m_est', /estimat/i],
    ['m_mult', /multipl|times table|array/i],
    ['m_multiples', /multiples of/i],
    ['m_div', /divi|share|sharing/i],
    ['m_sub', /subtract|take away|difference|minus|borrow/i],
    ['m_add', /add|addition|sum|plus|combin|commutative|doubles|number facts|ޖަމާ/i],
    ['m_pv', /value of numbers|place value|tens and ones/i],
    ['m_count', /count|numeral|number|ގުނ|އަދަދު/i],
    ['m_problem', /problem|puzzle/i]];
  const RULES_EN = [
    ['e_trace', /pencil|grasp|posture|tilt|marks|scribble|holds/i],
    ['e_letters_w', /writes? (all )?(upper|lower|capital)|letters? .*(direction|form|size)|digits/i],
    ['e_letters', /letter|alphabet|upper ?case|lower ?case/i],
    ['e_phon', /phonem|blend|segment|syllable|sounds? |gpc|cvc|\bvc\b|phonic|decod/i],
    ['e_rhyme', /rhym|alliterat|similar sounds/i],
    ['e_sight', /high.frequency|sight/i],
    ['e_spell', /spell/i],
    ['e_order', /order(s)? words|word order|phrases and (simple )?sentences|structures and patterns/i],
    ['e_write', /write|writing|sentences on|compose|representing|create/i],
    ['e_comp', /comprehension|wh questions|answers|cloze|retell|purpose|information texts|literary|after reading|during reading|before reading|predict|explicit/i],
    ['e_read', /read|fluency|aloud|book|library|print/i],
    ['e_feel', /feeling|emotion|facial|gesture/i],
    ['e_social', /greet|polite|turn.taking|interact|instruction|listen|speak|conversation|classroom/i]];
  const RULES_DV = [
    ['d_islam', /ދުޢާ|ދުއާ|ބިސްމި|ޝަހާދަތު|އިންޝަ|ﷲ|ސަލާ/],
    ['d_feel', /އިޙްސާސ|އިހްސާސ|ރުޅި|ހިތާމަ|ނަފުސު|އަނިޔާ|ހިއްހަމަ|ހިތްހަމަ/],
    ['d_social', /ސަލާން|ހަތަރުކަޅި|ކުޅުން|ކުޅޭ|މުއާމަލާތ|މުޢާމަލާތ|އެހީ|ގެއްލުން|ރީތިކޮން|ރީތިކޮށް|ވާހަކަދެއް|ވާހަކަ ދެއް|އަޑުއެހު|އަޑު އެހު|ގޯލް/],
    ['d_color', /ކުލަ/],
    ['d_suk', /ސުކުނ|ސުކުން/],
    ['d_plural', /ގިނަކުރުމަށް|ގިނަ ކުރުމަށް|'ތައް'|'މެން'/],
    ['d_punct', /ތިކި|ސުވާލުމާކު|ސުވާލު މާކު|ހައިރާން|ޙައިރާން/],
    ['d_fili', /ފިލި/],
    ['d_firstlast', /ފެށޭ ލަފުޒާއި|ނިމޭ ލަފުޒު/],
    ['d_write_ak', /ހުރިހާ އަކުރު|އަކުރު ލިޔުން|އަކުރުއެޅުން|އަކުރު އެޅުން|ފަންސޫރު|ފަންސުރު|ފޮޅުވަތ|ބޮޑުކުޑަ|ހަވާސާ|ދުރުކޮށް|ދުރުކުރުން|ކަނާތުން|ފޮތް ބޭއްވުން|ބައްޓަމަށް/],
    ['d_read_ak', /މަޚުރަޖ|މަޚްރަޖ|އަކުރުތައް.*ކިޔުން|ތާނައިގެ އަކުރު/],
    ['d_word', /ލަފުޒު|ލަފްޒު|ބަސް/],
    ['d_sent', /ޖުމުލަ|ޖުމްލަ/],
    ['d_comp', /ވާހަކަ|ކިޔައި|ދޭހަ|ސުވާލ|ކިޔުމާއި|ކިޔުން|ބަލާ/],
    ['d_write', /ލިޔުން|ލިޔުމ/]];
  function kindOf(ind) {
    const t = String(ind.text || ''), subj = ind.subj || '', dv = TH.test(t);
    if (/math/i.test(subj) && !dv) { for (const [k, re] of RULES) if (re.test(t)) return k === 'm_mult' && /multiples of/i.test(t) ? 'm_multiples' : k; return 'm_count'; }
    if (/math/i.test(subj) && dv) return 'm_count';
    if (dv) { for (const [k, re] of RULES_DV) if (re.test(t)) return k; return 'd_write'; }
    for (const [k, re] of RULES_EN) if (re.test(t)) return k;
    return 'e_write';
  }

  /* ---------- the activity makers: (level L = 1..3) -> { ins, body } ---------- */
  const N = L => [6, 8, 10][L - 1];
  let CAP = 99, GR = 2;   // GR = grade (0 = KG/Foundation … 6); bigger numbers for higher grades
  const items = (n, f) => Array.from({ length: Math.min(n, CAP) }, (_, i) => f(i)).join('');
  const qn = (i, s, cls) => `<div class="q${cls ? ' ' + cls : ''}"><b class="qn">${i + 1}</b><div class="qb">${s}</div></div>`;
  const dig = (L) => GR <= 0 ? [1, 1, 2][L - 1] : GR <= 2 ? [1, 2, 3][L - 1] : GR <= 4 ? [2, 3, 4][L - 1] : [2, 4, 5][L - 1];   // number size by grade and level
  const nd = d => ri(Math.pow(10, d - 1), Math.pow(10, d) - 1);
  const colQ = (a, op, b) => `<span class="col">${a}<br>${op} ${b}<br><span class="ln">${box(Math.max(56, String(a).length * 14 + 8))}</span></span>`;
  const G = {
    m_count: L => { const em = pick(['🍎', '⭐', '🐟', '🌸', '⚽', '🐥', '🍌', '🚗']), mx = GR <= 0 ? [5, 10, 20][L - 1] : GR >= 3 ? [20, 100, 1000][L - 1] : [10, 20, 50][L - 1];
      if (L === 1) return { ins: 'Count and write the number. · ގުނައި އަދަދު ލިޔޭ.', body: `<div class="g2">${items(6, i => qn(i, objs(em, ri(1, GR <= 0 ? 5 : 10)) + ' = ' + box()))}</div>` };
      if (L === 2) return { ins: 'Fill in the missing numbers. · ދޫކޮށްފައިވާ އަދަދު ލިޔޭ.', body: items(8, i => { const s = ri(1, mx - 6), arr = Array.from({ length: 6 }, (_, k) => s + k), hide = take([0, 1, 2, 3, 4, 5], 2); return qn(i, arr.map((v, k) => hide.includes(k) ? box(40) : `<span class="nb">${v}</span>`).join(' ')); }) };
      return { ins: 'Count on or back, or skip-count. Fill in the missing numbers.', body: items(10, i => { const big = GR >= 3, st = big ? pick([2, 5, 10, 25, 50, 100]) : GR <= 0 ? 1 : pick([1, 1, 2, 5, 10]), top = big ? 1000 : GR <= 0 ? 20 : 100, back = GR > 0 && R() < .35, s = back ? ri(st * 6, top) : ri(1, top - st * 6), arr = Array.from({ length: 6 }, (_, k) => back ? s - k * st : s + k * st), hide = take([1, 2, 3, 4, 5], 3); return qn(i, `<small>${back ? 'back' : 'on'} in ${st}s:</small> ` + arr.map((v, k) => hide.includes(k) ? box(40) : `<span class="nb">${v}</span>`).join(' ')); }) }; },
    m_pv: L => ({ ins: L === 1 ? 'Count the tens (sticks) and ones (dots). Write the number.' : L === 2 ? 'Write how many tens and ones.' : 'Write the number in tens and ones, then compare with >, < or =.',
      body: L === 3 && GR >= 3 ? items(10, i => { const a = nd(GR >= 5 ? 5 : 4), b = nd(GR >= 5 ? 5 : 4); return qn(i, `<span class="nb">${a}</span> = ${box(110)} (expanded form) &nbsp;&nbsp; <span class="nb">${a}</span> ${box(30)} <span class="nb">${b}</span>`); }) : L === 3 ? items(10, i => { const a = ri(10, 99), b = ri(10, 99); return qn(i, `<span class="nb">${a}</span> = ${box(30)} tens ${box(30)} ones &nbsp;&nbsp; <span class="nb">${a}</span> ${box(30)} <span class="nb">${b}</span>`); }) :
        `<div class="g2">${items(N(L), i => { const n = ri(L === 1 ? 11 : 20, L === 1 ? 39 : 99); return qn(i, L === 1 ? tens(n) + ' = ' + box() : `<span class="nb">${n}</span> = ${box(30)} tens and ${box(30)} ones`); })}</div>` }),
    m_add: L => {
      if (L === 1) { const em = pick(['🍎', '⭐', '🐟', '🌸', '🎈']); return { ins: 'Add the pictures. Write the answer.', body: `<div class="g2">${items(6, i => { const a = ri(1, 5), b = ri(1, 5); return qn(i, `${objs(em, a)} + ${objs(em, b)} = ${box()}<br><small>${a} + ${b} = ____</small>`); })}</div>` }; }
      if (GR <= 0) return { ins: L === 2 ? 'Add. Use your fingers or counters.' : 'Add. Count on from the bigger number.', body: `<div class="g3">${items(12, i => { const a = ri(1, L === 2 ? 5 : 10), b = ri(1, L === 2 ? 5 : 10); return qn(i, `${a} + ${b} = ${box()}`); })}</div>` };
      if (L === 2 && GR <= 2) return { ins: 'Add. Use a number line or counters if you need.', body: `<div class="g3">${items(12, i => { const a = ri(10, 59), b = ri(1, 3) * 10 + ri(0, 9 - (a % 10)); return qn(i, colQ(a, '+', b)); })}</div>` };
      const d = dig(L); return { ins: 'Add. Remember to regroup (carry) when you need to.', body: `<div class="g3">${items(12, i => { const top = Math.pow(10, d) - 1, a = ri(Math.pow(10, d - 1), Math.floor(top * .7)), b = ri(Math.max(1, Math.pow(10, d - 2)), top - a); return qn(i, colQ(a, '+', b)); })}</div>` }; },
    m_sub: L => {
      if (L === 1) { const em = pick(['🍎', '⭐', '🐟', '🎈']); return { ins: 'Cross out and write how many are left.', body: `<div class="g2">${items(6, i => { const a = ri(4, 9), b = ri(1, a - 1); return qn(i, `${objs(em, a)}<br>${a} − ${b} = ${box()}`); })}</div>` }; }
      if (GR <= 0) return { ins: 'Take away. Write how many are left.', body: `<div class="g3">${items(12, i => { const a = ri(3, L === 2 ? 6 : 10), b = ri(1, a - 1); return qn(i, `${a} − ${b} = ${box()}`); })}</div>` };
      if (L === 2 && GR <= 2) return { ins: 'Subtract.', body: `<div class="g3">${items(12, i => { const a = ri(30, 99), bb = ri(10, a - 5); return qn(i, colQ(a, '−', bb)); })}</div>` };
      const d = dig(L); return { ins: 'Subtract. Borrow (regroup) when you need to.', body: `<div class="g3">${items(12, i => { const a = nd(d), b = ri(Math.pow(10, Math.max(0, d - 2)), a - 1); return qn(i, colQ(a, '−', b)); })}</div>` }; },
    m_mult: L => {
      if (L === 1) { const em = pick(['🍎', '⭐', '🐟', '🌸']); return { ins: 'Count the equal groups. Write the multiplication.', body: items(6, i => { const g = ri(2, 4), n = ri(2, 5); return qn(i, rep(`<span class="grp">${rep(em, n)}</span>`, g) + `<br>${g} groups of ${n} = ${box()} &nbsp; ${g} × ${n} = ${box()}`); }) }; }
      if (L === 2) return { ins: 'Multiply.', body: `<div class="g3">${items(15, i => { const a = ri(2, 10), b = ri(2, 10); return qn(i, `${a} × ${b} = ${box()}`); })}</div>` };
      return { ins: 'Multiply. Show your working.', body: `<div class="g3">${items(9, i => { const a = GR >= 5 ? ri(102, 999) : GR <= 2 ? ri(11, 49) : ri(12, 399), b = GR >= 5 ? ri(12, 49) : ri(2, 9); return qn(i, `<span class="col">${a}<br>× ${b}<br><span class="ln">${box(60)}</span></span>`); })}</div>` + `<div class="q"><b class="qn">10</b><div class="qb">A box has ${ri(12, 48)} pencils. How many pencils are in ${ri(2, 6)} boxes?<br>${lines(2)}</div></div>` }; },
    m_multiples: L => { const k = pick(L === 1 ? [2, 5, 10] : L === 2 ? [3, 4, 5, 6] : [6, 7, 8, 9]);
      let grid = '<table class="hg">'; for (let r = 0; r < 10; r++) { grid += '<tr>'; for (let c = 1; c <= 10; c++) grid += `<td>${r * 10 + c}</td>`; grid += '</tr>'; } grid += '</table>';
      return { ins: `Colour the multiples of ${k} on the 100 square. Then write the first 10 multiples of ${k}.`, body: grid + `<div class="q"><div class="qb">${items(10, () => box(40) + ' ')}</div></div>` + (L > 1 ? `<div class="q"><div class="qb">Is ${ri(20, 90)} a multiple of ${k}? ${box(60)}</div></div>` : '') }; },
    m_div: L => {
      if (L === 1) { const em = pick(['🍎', '🍪', '⭐', '🐟']); return { ins: 'Share equally. Draw the things in the boxes. Write how many each.', body: items(5, i => { const p = ri(2, 4), e = ri(2, 4); return qn(i, `${objs(em, p * e)} shared by ${p}<br>${rep('<span class="bx big"></span>', p)} each gets ${box()}`); }) }; }
      if (L === 2) return { ins: 'Divide.', body: `<div class="g3">${items(15, i => { const b = ri(2, 10), q = ri(1, 10); return qn(i, `${b * q} ÷ ${b} = ${box()}`); })}</div>` };
      return { ins: 'Divide. Check by multiplying.', body: `<div class="g2">${items(10, i => { const b = GR >= 5 ? ri(11, 25) : ri(2, 9), q = GR >= 4 ? ri(12, 99) : ri(3, 11); return qn(i, `${b * q} ÷ ${b} = ${box()} &nbsp; check: ${box(30)} × ${b} = ${b * q}`); })}</div>` }; },
    m_money: L => ({ ins: L === 1 ? 'Count the coins. Write the total.' : L === 2 ? 'How much do the two things cost together?' : 'Find the change.',
      body: L === 1 ? `<div class="g2">${items(6, i => { const c = Array.from({ length: ri(2, 4) }, () => pick([1, 2, 5])); return qn(i, c.map(v => coin('Rf' + v)).join(' ') + ` = Rf ${box()}`); })}</div>` :
        L === 2 ? items(8, i => { const a = pick(EN_W), b = pick(EN_W), pa = ri(2, 30), pb = ri(2, 30); return qn(i, `${a[1]} Rf ${pa} + ${b[1]} Rf ${pb} = Rf ${box()}`); }) :
        items(8, i => { const p = ri(12, 95), g = pick([50, 100, 100, 200]); return qn(i, `A ${pick(EN_W)[0]} costs Rf ${p}. You pay Rf ${g}. Change = Rf ${box()}`); }) }),
    m_frac: L => ({ ins: L === 1 ? 'Colour half (½) of each shape.' : L === 2 ? 'Write the fraction that is coloured.' : 'Colour the fraction. Then find the fraction of the number.',
      body: L === 1 ? `<div class="g3">${items(6, i => qn(i, fracShape(pick(['c', 'r']), 2, 0)))}</div>` :
        L === 2 ? `<div class="g3">${items(9, i => { const p = pick([2, 3, 4]), s = ri(1, p - 1); return qn(i, fracShape(pick(['c', 'r']), p, s) + '<br>' + box(30) + '/' + box(30)); })}</div>` :
        `<div class="g3">${items(6, i => { const p = pick([2, 4]); return qn(i, fracShape('r', p, 0) + `<br>colour ${1}/${p}`); })}</div>` + items(4, i => { const p = pick([2, 4]), n = p * ri(2, 6); return qn(i + 6, `1/${p} of ${n} = ${box()}`); }) }),
    m_meas: L => { const pairs = [['🐘', '🐭', 'heavier'], ['🦒', '🐱', 'taller'], ['🚌', '🚗', 'longer'], ['🪣', '☕', 'holds more'], ['🍉', '🍒', 'heavier'], ['🌳', '🌱', 'taller']];
      if (L < 3) return { ins: 'Circle the one that is …', body: items(N(L), i => { const p = pick(pairs); const [a, b] = R() < .5 ? [p[0], p[1]] : [p[1], p[0]]; return qn(i, `<b>${p[2]}</b> &nbsp; <span class="big">${a}</span> &nbsp; <span class="big">${b}</span>`); }) };
      return { ins: 'Estimate first, then measure with cubes or hand spans. Record.', body: '<table class="tb"><tr><th>Object</th><th>Estimate</th><th>Measure</th></tr>' + items(8, () => `<tr><td>${pick(['book', 'pencil', 'desk', 'bag', 'door', 'table', 'bottle', 'shoe'])}</td><td></td><td></td></tr>`) + '</table>' }; },
    m_time: L => ({ ins: L === 1 ? 'What time is it? (o\'clock)' : L === 2 ? 'What time is it? (o\'clock and half past)' : 'Draw the hands on the clock.',
      body: `<div class="g3">${items(6, i => { const h = ri(1, 12), m = L === 1 ? 0 : pick([0, 30]); return qn(i, clock(h, m, L < 3) + '<br>' + (L < 3 ? box(80) : `<b>${h}:${m ? '30' : '00'}</b>`)); })}</div>` + (L === 3 ? '<div class="q"><div class="qb">Write the days of the week in order:<br>' + lines(2) + '</div></div>' : '') }),
    m_shape: L => { const S = [['■', 'square', '4'], ['▲', 'triangle', '3'], ['●', 'circle', '0'], ['▬', 'rectangle', '4']];
      return { ins: L === 1 ? 'Colour the shapes. Write the name.' : L === 2 ? 'Write the name and the number of sides.' : 'Name the 3D object and its faces, edges and corners.',
        body: L === 3 ? '<table class="tb"><tr><th>Object</th><th>Name</th><th>Faces</th><th>Edges</th><th>Corners</th></tr>' + ['🎲', '⚽', '🥫', '📦', '🍦'].map(e => `<tr><td class="big">${e}</td><td></td><td></td><td></td><td></td></tr>`).join('') + '</table>' :
          `<div class="g3">${items(N(L), i => { const s = pick(S); return qn(i, `<span class="shp">${s[0]}</span><br>${box(80)}${L === 2 ? '<br>sides: ' + box(30) : ''}`); })}</div>` }; },
    m_pos: L => ({ ins: 'Look and write the position word: on, under, in, beside, between, behind.', body: items(L === 3 ? 5 : N(L), i => { const a = pick(['🐱', '⚽', '📖', '🧸']), w = pick(['on', 'under', 'in', 'beside', 'behind']); return qn(i, `The ${pick(['cat', 'ball', 'book', 'toy'])} is ${box(80)} the ${pick(['box', 'table', 'chair', 'bed'])}. <span class="big">${a}</span>` + (L === 3 ? '<br>Draw it: <span class="bx big"></span>' : '')); }) }),
    m_pattern: L => { const sets = [['🔴', '🔵'], ['⭐', '🌙'], ['▲', '■', '●'], ['🍎', '🍌', '🍇'], ['🐟', '🐟', '🐚']];
      return { ins: 'Continue the pattern.', body: items(N(L), i => { if (L === 3 && i % 2) { const st = ri(2, 10), s = ri(1, 20); return qn(i, Array.from({ length: 5 }, (_, k) => s + k * st).join(', ') + ', ' + box(40) + ', ' + box(40)); } const p = pick(sets), seq = Array.from({ length: L === 1 ? 6 : 7 }, (_, k) => p[k % p.length]); return qn(i, `<span class="big">${seq.join(' ')}</span> ${box(50)} ${box(50)}`); }) }; },
    m_oddeven: L => ({ ins: 'Circle the even numbers. Put a ✓ on the odd numbers.', body: `<div class="nums">${items(N(L) * 3, () => `<span class="nb">${ri(1, [20, 50, 100][L - 1])}</span>`)}</div>` }),
    m_data: L => { const em = take(['🍎', '🍌', '🥭', '🍇'], 3), list = Array.from({ length: [10, 15, 20][L - 1] }, () => pick(em));
      return { ins: 'Count each fruit. Make tally marks and answer.', body: `<div class="big">${list.join(' ')}</div><table class="tb"><tr><th>Fruit</th><th>Tally</th><th>Total</th></tr>${em.map(e => `<tr><td class="big">${e}</td><td></td><td></td></tr>`).join('')}</table><div class="q"><div class="qb">Which has the most? ${box(60)} &nbsp; Which has the least? ${box(60)}</div></div>` }; },
    m_est: L => ({ ins: 'Estimate first. Then count.', body: items(N(L) / 2 + 2, i => { const e = pick(['⭐', '🐟', '🌸', '🍎']), n = ri(5, [12, 20, 30][L - 1]); return qn(i, `${objs(e, n)}<br>Estimate: ${box()} &nbsp; Count: ${box()}`); }) }),
    m_problem: L => ({ ins: 'Read, draw and solve.', body: items(N(L) - 2, i => { const a = ri(2, [9, 30, 200][L - 1]), b = ri(1, a), nm = pick(['Ali', 'Aisha', 'Hawwa', 'Ibrahim', 'Mariyam']); const t = pick([`${nm} has ${a} sweets and gets ${b} more. How many sweets now?`, `${nm} has ${a} shells. ${b} are lost. How many are left?`, `There are ${a} fish in ${L === 3 ? 3 : 2} tanks each. How many fish?`]); return qn(i, t + '<br>' + lines(1)); }) }),

    e_trace: L => ({ ins: L === 1 ? 'Trace the lines from left to right. Hold the pencil with 3 fingers.' : L === 2 ? 'Trace the shapes and letters.' : 'Copy the words neatly. Sit straight and tilt your book.',
      body: L === 1 ? items(6, i => qn(i, `<span class="trl">${pick(['— — — — — — — — —', '〰〰〰〰〰〰', '/ / / / / / / / /', '◠◠◠◠◠◠◠', '⌒⌒⌒⌒⌒⌒', '| | | | | | | | |'])}</span>`)) :
        L === 2 ? items(8, i => qn(i, trace(pick(['○ ○ ○ ○', '△ △ △', 'a a a a', 'c c c c', 'o o o o', 'l l l l', 'e e e e', 's s s s'])))) : items(8, i => qn(i, `${pick(EN_W)[0]} &nbsp; ${pick(EN_W)[0]}<br>${lines(1)}`)) }),
    e_letters: L => { const up = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      if (L === 1) return { ins: 'Say the letter. Colour the picture that starts with it.', body: `<div class="g2">${items(6, i => { const w = pick(EN_W); return qn(i, `<span class="big">${w[0][0].toUpperCase()} ${w[0][0]}</span> &nbsp; <span class="big">${w[1]}</span> ${E(w[0])}`); })}</div>` };
      if (L === 2) return { ins: 'Match the capital letter to the small letter.', body: `<div class="match"><div>${take(up, 8).map(x => `<p>${x}</p>`).join('')}</div><div>${shuf(take(up, 8)).map(x => `<p>${x.toLowerCase()}</p>`).join('')}</div></div>` };
      return { ins: 'Write the missing capital and small letters.', body: items(10, i => { const k = ri(0, 22); return qn(i, `${up[k]} ${box(36)} ${up[k + 2]} &nbsp;&nbsp; ${up[k].toLowerCase()} ${up[k + 1].toLowerCase()} ${box(36)}`); }) }; },
    e_letters_w: L => { const lc = 'abcdefghijklmnopqrstuvwxyz'.split('');
      return { ins: L === 1 ? 'Trace the letters. Start at the dot.' : L === 2 ? 'Trace, then write the letters 3 times.' : 'Write the capital letter, small letter and digit.',
        body: items(N(L), i => { const k = pick(lc); return qn(i, L === 1 ? trace(`${k} ${k} ${k} ${k} ${k.toUpperCase()} ${k.toUpperCase()}`) : L === 2 ? trace(`${k} ${k.toUpperCase()}`) + '<br>' + lines(1) : `${k.toUpperCase()} ${k} ${ri(0, 9)} &nbsp; ${lines(1)}`); }) }; },
    e_phon: L => {
      if (L === 1) return { ins: 'Say the word. Write the first sound.', body: `<div class="g2">${items(6, i => { const w = pick(EN_W); return qn(i, `<span class="big">${w[1]}</span> ${box(36)}${E(w[0].slice(1))}`); })}</div>` };
      if (L === 2) return { ins: 'Write the missing middle sound. Then read the word.', body: `<div class="g2">${items(8, i => { const w = pick(EN_CVC); return qn(i, `${E(w[0])} ${box(34)} ${E(w[2])}`); })}</div>` };
      return { ins: 'Blend the sounds and write the word. Then split words into sounds.', body: items(10, i => { const w = pick(EN_CVC); return qn(i, i % 2 ? `${w.split('').join(' - ')} → ${box(80)}` : `${E(w)} → ${box(30)} ${box(30)} ${box(30)}`); }) }; },
    e_rhyme: L => ({ ins: 'Match the words that rhyme.', body: (() => { const p = take(EN_RHYME, N(L)); return `<div class="match"><div>${p.map(x => `<p>${x[0]}</p>`).join('')}</div><div>${shuf(p).map(x => `<p>${x[1]}</p>`).join('')}</div></div>` + (L === 3 ? `<div class="q"><div class="qb">Write a word that rhymes with <b>${pick(EN_CVC)}</b>: ${box(80)}</div></div>` : ''); })() }),
    e_sight: L => ({ ins: L === 1 ? 'Read the word. Circle it every time you see it.' : L === 2 ? 'Fill in the gap with a word from the box.' : 'Read the words fast. Then write a sentence with 3 of them.',
      body: L === 1 ? items(6, i => { const w = pick(EN_SIGHT); return qn(i, `<b>${E(w)}</b>: ` + shuf([w, w, pick(EN_SIGHT), pick(EN_SIGHT), w, pick(EN_SIGHT)]).join(' &nbsp; ')); }) :
        L === 2 ? (() => { const s = take(EN_SENT, 8), ws = s.map(x => x.split(' ').find(w => EN_SIGHT.includes(w.toLowerCase())) || x.split(' ')[0]); return `<div class="wbx">${shuf(ws).join(' · ')}</div>` + items(8, i => qn(i, E(s[i]).replace(new RegExp('\\b' + ws[i] + '\\b'), '______'))); })() :
        `<div class="wbx">${take(EN_SIGHT, 20).join(' · ')}</div>` + lines(4) }),
    e_spell: L => ({ ins: 'Look, say, cover, write, check.', body: '<table class="tb"><tr><th>Look</th><th>Write</th><th>Write</th><th>✓</th></tr>' + take(L === 1 ? EN_CVC : L === 2 ? EN_W.map(x => x[0]) : ['because', 'friend', 'school', 'little', 'jumped', 'playing', 'happy', 'water', 'people', 'small', 'family', 'animal'], Math.min(N(L), CAP)).map(w => `<tr><td><b>${E(w)}</b></td><td></td><td></td><td></td></tr>`).join('') + '</table>' }),
    e_order: L => ({ ins: 'Put the words in the right order. Write the sentence.', body: items(N(L), i => { const s = pick(L === 3 ? EN_SENT.filter(x => x.split(' ').length > 4) : EN_SENT), w = s.replace('.', '').split(' '); return qn(i, `<span class="chips">${shuf(w).map(x => `<i>${E(x)}</i>`).join('')}</span><br>${lines(1)}`); }) }),
    e_write: L => ({ ins: L === 1 ? 'Draw a picture. Copy the sentence.' : L === 2 ? 'Look at the picture. Write a sentence. Use a capital letter and a full stop.' : 'Write 3 sentences about the topic.',
      body: L === 1 ? items(3, i => { const s = pick(EN_SENT); return qn(i, `<span class="bx big"></span> &nbsp; ${E(s)}<br>${lines(1)}`); }) :
        L === 2 ? items(5, i => { const w = pick(EN_W); return qn(i, `<span class="big">${w[1]}</span> ${E(w[0])}<br>${lines(1)}`); }) :
        (() => { const t = pick(['My family', 'My best friend', 'My school', 'My favourite food', 'A day at the beach', 'My pet']); return `<div class="q"><div class="qb"><b>Topic: ${t}</b><br>Words to use: ${pick(['first, then, last', 'happy, big, fun', 'I like, because, and'])}<br>${lines(7)}</div></div>`; })() }),
    e_comp: L => { const P = pick(EN_PAS), q = take(P.q, [3, 4, 5][L - 1]);
      return { ins: 'Read the story. Answer the questions.', body: `<div class="pas"><b>${E(P.t)}</b><p>${E(P.p)}</p></div>` + items(q.length, i => qn(i, E(q[i][0]) + '<br>' + (L === 1 ? shuf([q[i][1], pick(P.q)[1], pick(P.q)[1]]).filter((x, k, a) => a.indexOf(x) === k).map(x => `◯ ${E(x)}`).join(' &nbsp; ') : lines(1)))) }; },
    e_read: L => { const P = pick(EN_PAS);
      return { ins: L === 1 ? 'Read the words with your teacher. Colour a star for each word you can read.' : L === 2 ? 'Read the sentences aloud 3 times. Tick each time.' : 'Read the story aloud. Answer the questions.',
        body: L === 1 ? `<div class="g3">${items(9, i => { const w = pick(EN_W); return qn(i, `<span class="big">${w[1]}</span> ${E(w[0])} ☆`); })}</div>` :
          L === 2 ? items(6, i => qn(i, `${E(pick(EN_SENT))} &nbsp; ☐ ☐ ☐`)) : `<div class="pas"><b>${E(P.t)}</b><p>${E(P.p)}</p></div>` + items(3, i => qn(i, E(P.q[i][0]) + '<br>' + lines(1))) + '<div class="q"><div class="qb">Reading log: book title ' + lines(1) + ' Minutes I read: ' + box(60) + '</div></div>' }; },
    e_feel: L => ({ ins: 'How does the child feel? Write or circle the feeling word.', body: `<div class="g3">${items(N(L), i => { const f = pick(FACES); return qn(i, `<span class="huge">${f[0]}</span><br>` + (L === 1 ? shuf([f[1], pick(FACES)[1]]).map(x => `◯ ${x}`).join(' ') : box(90))); })}</div>` }),
    e_social: L => ({ ins: L === 1 ? 'What do you say? Draw a line to the right words.' : L === 2 ? 'Write what you say.' : 'Read and write what you should do.',
      body: (() => { const S = [['You meet your teacher in the morning.', 'Good morning!'], ['Someone gives you a pencil.', 'Thank you.'], ['You want to borrow a book.', 'May I have the book, please?'], ['You bump into a friend.', 'Sorry.'], ['You want to go past someone.', 'Excuse me.'], ['You leave school.', 'Goodbye!']]; const s = take(S, N(L) > 6 ? 6 : N(L));
        return L === 1 ? `<div class="match"><div>${s.map(x => `<p>${x[0]}</p>`).join('')}</div><div>${shuf(s).map(x => `<p>${x[1]}</p>`).join('')}</div></div>` : items(s.length, i => qn(i, E(s[i][0]) + '<br>' + lines(1))); })() }),

    d_read_ak: L => ({ ins: L === 1 ? 'މުދައްރިސް ބުނާ އަކުރުގައި ވަށްކުރޭ.' : L === 2 ? 'އަކުރުތައް ތަރުތީބުން ލިޔޭ.' : 'އަކުރު ކިޔައި، އެ އަކުރުން ފެށޭ ލަފުޒެއް ލިޔޭ.',
      body: L === 1 ? items(6, i => qn(i, `<span class="dvb">${take(DV_AK, 6).join(' &nbsp; ')}</span>`, 'dv')) :
        L === 2 ? items(8, i => { const k = ri(0, 20); return qn(i, `<span class="dvb">${DV_AK[k]} &nbsp; ${box(40)} &nbsp; ${DV_AK[k + 2]} &nbsp; ${box(40)}</span>`, 'dv'); }) :
        items(10, i => qn(i, `<span class="dvb">${pick(DV_AK)}</span> ← ${lines(1, true)}`, 'dv')) }),
    d_write_ak: L => ({ ins: L === 1 ? 'ފޮޅުވަތުގައި ޖައްސައި، އަކުރުތަކުގެ މަތިން ލިޔޭ.' : L === 2 ? 'އަކުރުގެ މަތިން ލިޔެ، 3 ފަހަރު ލިޔޭ.' : 'ސާފުކޮށް، ހަމަ މިނުގައި ލަފުޒުތައް ލިޔޭ.',
      body: L === 3 ? items(8, i => { const w = pick(DV_W); return qn(i, `<span class="dvb">${w[0]}</span> ${w[1]}<br>${lines(1, true)}`, 'dv'); }) :
        items(N(L), i => { const k = take(DV_AK, L === 1 ? 4 : 2); return qn(i, trace(k.join(' '), true) + (L === 2 ? '<br>' + lines(1, true) : ''), 'dv'); }) }),
    d_fili: L => ({ ins: L === 1 ? 'އަކުރާއި ފިލި ގުޅުވައި ލިޔޭ.' : L === 2 ? 'ފިލި ޖަހައި ލަފުޒު ފުރިހަމަކުރޭ.' : 'ތަސްވީރު ބަލައި ފިލި ޖަހައިގެން ލަފުޒު ލިޔޭ.',
      body: L === 1 ? `<div class="g2">${items(8, i => { const a = pick(DV_AK), f = ri(0, 9); return qn(i, `<span class="dvb">${a} + ${DV_FN[f]} = ${box(50)}</span>`, 'dv'); })}</div>` :
        L === 2 ? `<div class="g2">${items(8, i => { const w = pick(DV_W.filter(x => x[0].length > 2)); const bare = w[0].replace(/[ަ-ް]/g, ''); return qn(i, `${w[1]} <span class="dvb">${bare.split('').join(' ')}</span> → ${box(80)}`, 'dv'); })}</div>` :
        `<div class="g2">${items(10, i => { const w = pick(DV_W); return qn(i, `<span class="big">${w[1]}</span> ${box(110)}`, 'dv'); })}</div>` }),
    d_firstlast: L => ({ ins: L === 1 ? 'ތަސްވީރުގެ ލަފުޒު ފެށޭ އަކުރު ލިޔޭ.' : L === 2 ? 'ފެށޭ އަކުރާއި ނިމޭ އަކުރު ލިޔޭ.' : 'އެއް އަކުރަކުން ފެށޭ 2 ލަފުޒު ލިޔޭ.',
      body: `<div class="g2">${items(N(L), i => { const w = pick(DV_W); return qn(i, L === 3 ? `<span class="dvb">${pick(DV_AK)}</span> ← ${box(70)} ${box(70)}` : `<span class="big">${w[1]}</span> ${E(w[0])} &nbsp; ${box(36)}${L === 2 ? ' … ' + box(36) : ''}`, 'dv'); })}</div>` }),
    d_word: L => ({ ins: L === 1 ? 'ތަސްވީރާއި ލަފުޒު ގުޅުވާ.' : L === 2 ? 'ލަފުޒު ކިޔައި ތަސްވީރު ކުރަހާ.' : 'ތަސްވީރަށް ބަލައި ލަފުޒު ލިޔޭ.',
      body: (() => { const w = take(DV_W, N(L)); return L === 1 ? `<div class="match dv"><div>${w.map(x => `<p class="big">${x[1]}</p>`).join('')}</div><div>${shuf(w).map(x => `<p class="dvb">${x[0]}</p>`).join('')}</div></div>` : L === 2 ? `<div class="g2">${items(w.length, i => qn(i, `<span class="dvb">${w[i][0]}</span> <span class="bx big"></span>`, 'dv'))}</div>` : `<div class="g2">${items(w.length, i => qn(i, `<span class="big">${w[i][1]}</span> ${box(110)}`, 'dv'))}</div>`; })() }),
    d_sent: L => ({ ins: L === 1 ? 'ޖުމްލަ ކިޔައި ކޮޕީކުރޭ.' : L === 2 ? 'ލަފުޒުތައް ތަރުތީބުކޮށް ޖުމްލަ ލިޔޭ.' : 'ތަސްވީރަށް ބަލައި ސާދާ ޖުމްލައެއް ލިޔޭ.',
      body: items(N(L), i => { const s = pick(DV_SENT); if (L === 1) return qn(i, `<span class="dvb">${s}</span><br>${lines(1, true)}`, 'dv'); if (L === 2) { const w = s.replace('.', '').split(' '); return qn(i, `<span class="chips dv">${shuf(w).map(x => `<i>${x}</i>`).join('')}</span><br>${lines(1, true)}`, 'dv'); } const w = pick(DV_W); return qn(i, `<span class="big">${w[1]}</span> ${lines(1, true)}`, 'dv'); }) }),
    d_suk: L => ({ ins: L === 1 ? 'ސުކުން ހިމެނޭ ލަފުޒުތައް ކިޔައި ކޮޕީކުރޭ.' : L === 2 ? 'ސުކުން ޖަހައި ލަފުޒު ފުރިހަމަކުރޭ.' : 'މުދައްރިސް ކިޔައިދޭ ލަފުޒުތައް ލިޔޭ.',
      body: `<div class="g2">${items(N(L), i => { const w = pick(DV_SUK); return qn(i, L === 1 ? `<span class="dvb">${w}</span> ${box(90)}` : L === 2 ? `<span class="dvb">${w.replace(/ް/, '◌')}</span> → ${box(90)}` : `${box(120)}`, 'dv'); })}</div>` }),
    d_plural: L => ({ ins: 'ގިނަކޮށް ލިޔޭ (ތައް / މެން / ން).', body: `<div class="g2">${items(N(L), i => { const p = pick(DV_PL); return qn(i, `<span class="dvb">${p[0]}</span> → ${L === 1 ? `<span class="tr dv">${p[1]}</span>` : box(110)}`, 'dv'); })}</div>` + (L === 3 ? `<div class="q dv"><div class="qb">ގިނަކުރި ލަފުޒެއް ބޭނުންކޮށް ޖުމްލައެއް ލިޔޭ:<br>${lines(1, true)}</div></div>` : '') }),
    d_punct: L => ({ ins: 'ޖުމްލަ ނިމޭ ތަނުގައި ރަނގަޅު ނިޝާން ( . ، ؟ ، ! ) ޖަހާ.', body: items(N(L), i => { const q = R() < .4; const s = q ? pick(['ކަލޭގެ ނަމަކީ ކޮބާ', 'ތިބާ ދަނީ ކޮންތާކަށް', 'މިއީ ކާކުގެ ފޮތެއް', 'ކިހިނެއް ތިބާ']) : pick(DV_SENT).replace('.', ''); return qn(i, `<span class="dvb">${s}</span> ${box(34)}`, 'dv'); }) }),
    d_comp: L => { const P = pick(DV_PAS), q = take(P.q, [3, 4, 5][L - 1]);
      return { ins: 'ވާހަކަ ކިޔައި ސުވާލުތަކަށް ޖަވާބު ދީ.', body: `<div class="pas dv"><b>${P.t}</b><p>${P.p}</p></div>` + items(q.length, i => qn(i, q[i][0] + '<br>' + (L === 1 ? shuf([q[i][1], pick(P.q)[1], pick(P.q)[1]]).filter((x, k, a) => a.indexOf(x) === k).map(x => `◯ ${x}`).join(' &nbsp; ') : lines(1, true)), 'dv')) }; },
    d_write: L => ({ ins: L === 1 ? 'ތަސްވީރު ކުރަހައި، ޖުމްލަ ކޮޕީކުރޭ.' : L === 2 ? 'ތަސްވީރަށް ބަލައި 2 ޖުމްލަ ލިޔޭ.' : 'މައުޟޫޢަށް 3-5 ޖުމްލަ ލިޔޭ.',
      body: L === 1 ? items(3, i => qn(i, `<span class="bx big"></span> <span class="dvb">${pick(DV_SENT)}</span><br>${lines(1, true)}`, 'dv')) :
        L === 2 ? items(4, i => { const w = pick(DV_W); return qn(i, `<span class="big">${w[1]}</span> <span class="dvb">${w[0]}</span><br>${lines(2, true)}`, 'dv'); }) :
        `<div class="q dv"><div class="qb"><b>މައުޟޫޢު: ${pick(['އަހަރެންގެ އާއިލާ', 'އަހަރެންގެ ސްކޫލް', 'އަހަރެން ކަމުދާ ކާނާ', 'ކަނޑުއައްސޭރީގައި ދުވަހެއް', 'އަހަރެންގެ ރަހުމަތްތެރިޔާ', 'ހުކުރު ދުވަސް'])}</b><br>ބޭނުންކުރެވޭނެ ލަފުޒު: ${pick(['ފުރަތަމަ، ދެން، ފަހުން', 'އުފާވި، ރީތި، ބޮޑު', 'އަހަރެން، ކަމުދޭ، އެހެންވެ'])}<br>${lines(7, true)}</div></div>` }),
    d_color: L => ({ ins: 'ކިޔާ ކުލައިން ކުލަ ޖައްސާ.', body: `<div class="g3">${items(N(L), i => { const c = pick([['ރަތް', '🔴'], ['ނޫ', '🔵'], ['ރީނދޫ', '🟡'], ['ފެހި', '🟢'], ['ކަޅު', '⚫']]); return qn(i, `<span class="dvb">${c[0]}</span><br><span class="huge" style="filter:grayscale(1);opacity:.25">${pick(['🍎', '⭐', '🌸', '⚽', '🐟'])}</span>`, 'dv'); })}</div>` }),
    d_feel: L => ({ ins: L === 1 ? 'މޫނުގެ އިޙްސާސް ގުޅުވާ.' : L === 2 ? 'މި ހާލަތުގައި ހީވާނީ ކިހިނެއް؟ ލިޔޭ.' : 'ރުޅިއައިސްފިނަމަ ކުރާނެ 3 ކަމެއް ލިޔޭ.',
      body: L === 1 ? `<div class="match dv"><div>${take(FACES, 5).map(f => `<p class="huge">${f[0]}</p>`).join('')}</div><div>${shuf(FACES.slice(0, 5)).map(f => `<p class="dvb">${f[2]}</p>`).join('')}</div></div>` :
        L === 2 ? items(6, i => qn(i, `<span class="dvb">${pick(['ރަހުމަތްތެރިޔާ ކުޅެން ނުދިން.', 'ހަދިޔާއެއް ލިބުނު.', 'ބޯޅަ ގެއްލުނު.', 'ޓީޗަރު ތައުރީފު ކުރި.', 'އަނގޮޓި ވެއްޓިގެން ބިނދުނު.', 'މަންމަ އަތުން ކޭކު ލިބުނު.'])}</span><br>${box(120)}`, 'dv')) :
        `<div class="q dv"><div class="qb">ފުންކޮށް ނޭވާލުން 🌬️ · 1-10 އަށް ގުނުން 🔢 · ޓީޗަރަށް ބުނުން 🙋 · ދުޢާ ކިޔުން 🤲<br>${lines(4, true)}</div></div>` }),
    d_social: L => ({ ins: L === 1 ? 'ރަނގަޅު ކަމުގައި ✓ އަދި ނުރަނގަޅު ކަމުގައި ✗ ޖަހާ.' : L === 2 ? 'މި ހާލަތުގައި ބުނާނީ ކީކޭ؟' : 'ރަނގަޅު އަޚުލާޤަކަށް ދުވަހު ބަލާ ޗާޓު.',
      body: L === 1 ? items(8, i => qn(i, `<span class="dvb">${pick(['ކުލާހަށް ވަންނައިރު ސަލާން ގޮވުން', 'ރަހުމަތްތެރިޔާއަށް ޖެހުން', 'ކުޅިވަރު ހިއްސާކުރުން', 'ފުރުޞަތަށް މަޑުކުރުން', 'ކުލާހުގެ ތަކެތި ހަލާކުކުރުން', 'ވާހަކަ ދައްކާ މީހާއަށް ބެލުން', 'ހަޑި ބަސް ބުނުން', 'ތަކެތި ރައްކާކުރުން'])}</span> ${box(34)}`, 'dv')) :
        L === 2 ? items(6, i => qn(i, `<span class="dvb">${pick(['ޓީޗަރާ ހެނދުނު ދިމާވުމުން', 'ރަހުމަތްތެރިއަކު ގަލަމެއް ދިނުމުން', 'ފޮތެއް ބޭނުންވުމުން', 'ރަހުމަތްތެރިއަކާ ޖެހިއްޖެނަމަ', 'ސްކޫލުން ދާއިރު', 'ކާން ފަށާއިރު'])}</span><br>${lines(1, true)}`, 'dv')) :
        '<table class="tb dv"><tr><th>ދުވަސް</th><th>ސަލާން</th><th>ހިއްސާކުރުން</th><th>ތަކެތި ރައްކާ</th></tr>' + ['އާދިއްތަ', 'ހޯމަ', 'އަންގާރަ', 'ބުދަ', 'ބުރާސްފަތި'].map(d => `<tr><td>${d}</td><td></td><td></td><td></td></tr>`).join('') + '</table>' }),
    d_islam: L => { const D = [['بِسْمِ اللَّهِ', 'ބިސްމި'], ['إِنْ شَاءَ اللَّهُ', 'އިން ޝާ ﷲ'], ['مَا شَاءَ اللَّهُ', 'މާ ޝާ ﷲ'], ['الْحَمْدُ لِلَّهِ', 'އަލްޙަމްދުލިﷲ'], ['اللَّهُمَّ بِاسْمِكَ أَمُوتُ وَأَحْيَا', 'ނިދުމުގެ ކުރިން'], ['السَّلَامُ عَلَيْكُمْ', 'ސަލާން']];
      return { ins: L === 1 ? 'ދުޢާގެ މަތިން ލިޔޭ.' : L === 2 ? 'ކިޔަންވީ ވަގުތާ ގުޅުވާ.' : 'ދުޢާ ހިތުން ލިޔޭ.', body: L === 2 ? `<div class="match dv"><div>${D.map(d => `<p class="ar">${d[0]}</p>`).join('')}</div><div>${shuf(D).map(d => `<p class="dvb">${d[1]}</p>`).join('')}</div></div>` : items(L === 1 ? 6 : 4, i => { const d = pick(D); return qn(i, (L === 1 ? `<span class="tr ar">${d[0]}</span>` : `<span class="dvb">${d[1]}</span>`) + '<br>' + lines(1, true), 'dv'); }) }; }
  };

  // a second, related activity on every worksheet, so each one is different and practises the skill another way
  const REL = { m_count: ['m_pattern', 'm_est', 'm_oddeven', 'm_add'], m_pv: ['m_count', 'm_oddeven', 'm_pattern'], m_add: ['m_problem', 'm_count', 'm_pattern'], m_sub: ['m_problem', 'm_add', 'm_count'], m_mult: ['m_problem', 'm_add', 'm_div'], m_multiples: ['m_mult', 'm_pattern'], m_div: ['m_mult', 'm_problem'], m_money: ['m_add', 'm_problem'], m_frac: ['m_shape', 'm_div'], m_meas: ['m_est', 'm_data', 'm_pattern'], m_time: ['m_pattern', 'm_problem'], m_shape: ['m_pattern', 'm_pos'], m_pos: ['m_shape', 'm_pattern'], m_pattern: ['m_count', 'm_shape', 'm_oddeven'], m_oddeven: ['m_count', 'm_pattern'], m_data: ['m_est', 'm_count'], m_est: ['m_count', 'm_data'], m_problem: ['m_add', 'm_sub', 'm_mult'],
    e_trace: ['e_letters_w', 'e_letters'], e_letters: ['e_letters_w', 'e_phon'], e_letters_w: ['e_letters', 'e_trace'], e_phon: ['e_rhyme', 'e_sight', 'e_letters'], e_rhyme: ['e_phon', 'e_sight'], e_sight: ['e_order', 'e_spell'], e_spell: ['e_phon', 'e_sight'], e_order: ['e_write', 'e_sight'], e_write: ['e_order', 'e_spell'], e_comp: ['e_order', 'e_sight', 'e_spell'], e_read: ['e_sight', 'e_order'], e_feel: ['e_social', 'e_write'], e_social: ['e_feel', 'e_order'],
    d_read_ak: ['d_write_ak', 'd_firstlast', 'd_word'], d_write_ak: ['d_read_ak', 'd_fili'], d_fili: ['d_word', 'd_read_ak'], d_firstlast: ['d_word', 'd_fili'], d_word: ['d_sent', 'd_firstlast', 'd_fili'], d_sent: ['d_punct', 'd_word'], d_suk: ['d_word', 'd_sent'], d_plural: ['d_sent', 'd_word'], d_punct: ['d_sent', 'd_word'], d_comp: ['d_sent', 'd_word', 'd_punct'], d_write: ['d_sent', 'd_punct'], d_color: ['d_word', 'd_feel'], d_feel: ['d_social', 'd_write'], d_social: ['d_feel', 'd_write'], d_islam: ['d_social', 'd_write_ak'] };

  const CSS = `@page{size:A4;margin:10mm}*{box-sizing:border-box}body{margin:0;font-family:"Segoe UI","Helvetica Neue",Arial,sans-serif;color:#111}
  .ws{width:190mm;min-height:268mm;margin:0 auto;padding:5mm 6mm;border:1.6px solid #111;display:flex;flex-direction:column;background:#fff}
  .hd{display:grid;grid-template-columns:64px 1fr 92px;align-items:center;gap:8px;border-bottom:2.5px double #111;padding-bottom:5px}
  .hd img{width:60px;height:60px;object-fit:contain}.hc{text-align:center;line-height:1.25}.sn{font-family:Georgia,"Times New Roman",serif;font-weight:700;font-size:17px;letter-spacing:.5px}
  .sd{font-family:Faruma,sans-serif;font-size:14px;direction:rtl}.dp{font-size:10.5px;color:#333}.tt{margin-top:3px;font-weight:700;font-size:13px;letter-spacing:1.5px;text-transform:uppercase}
  .hr{text-align:center}.lv{border:1.5px solid #111;border-radius:6px;padding:3px 0;font-weight:700;font-size:12px}.lv.l1{background:#eef6ee}.lv.l2{background:#fff6dd}.lv.l3{background:#fbe9e6}
  .wn{margin-top:4px;font-size:11px}.stars{font-size:12px;letter-spacing:1px}
  .info{width:100%;border-collapse:collapse;margin:6px 0 5px;font-size:11.5px}.info td{border:1px solid #111;padding:4px 6px;height:24px}.info td.l{background:#f2f2f2;font-weight:600;width:15%;white-space:nowrap}
  .lo{border:1px solid #111;border-left:5px solid #1B3A7A;padding:4px 8px;font-size:11.5px;margin-bottom:4px}.lo.ind{border-left-color:#777;background:#f7f7f7;font-weight:600;font-size:12px}.lo.dv{direction:rtl;text-align:right;font-family:Faruma,sans-serif}.ws.rtl .lo.ind{border-right-color:#777}.lo b{display:block;font-size:10px;letter-spacing:.8px;text-transform:uppercase;color:#1B3A7A}
  .sec{margin-top:6px}.sh{display:flex;align-items:center;gap:8px;border-bottom:1px solid #999;padding-bottom:2px;margin-bottom:2px}
  .sh .pt{background:#111;color:#fff;font-weight:700;font-size:11px;padding:2px 8px;border-radius:3px;white-space:nowrap}.sh .ins{font-weight:700;font-size:13.5px}
  .q{display:flex;gap:8px;margin:6px 0;align-items:flex-start;break-inside:avoid}.qn{border:1.3px solid #111;border-radius:50%;min-width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700}
  .qb{flex:1;font-size:15.5px;line-height:1.85}.g2{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}.g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 10px}
  .bx{display:inline-block;height:28px;border:1.6px solid #111;border-radius:4px;vertical-align:middle;margin:0 2px}.bx.big{width:90px;height:66px}.bx.huge{width:100%;height:80px;display:block}
  .wl{height:28px;border-bottom:1.3px solid #333;margin:1px 0;position:relative}.wl:before{content:"";position:absolute;left:0;right:0;top:50%;border-top:1px dashed #bbb}
  .tr{color:transparent;-webkit-text-stroke:1.1px #777;font-size:38px;letter-spacing:10px;line-height:1.45}.trl{font-size:24px;color:#999;letter-spacing:4px}
  .ob{font-size:21px;letter-spacing:2px}.big{font-size:28px}.huge{font-size:42px}.nb{display:inline-block;min-width:36px;text-align:center;border:1.2px solid #999;border-radius:4px;margin:0 2px}
  .col{display:inline-block;text-align:right;font-size:19px;line-height:1.45;font-family:Arial}.col .ln{display:block;border-top:2px solid #111;margin-top:2px}
  .pv{display:inline-flex;gap:3px;align-items:flex-end;flex-wrap:wrap;max-width:240px}.pv .ten{width:7px;height:42px;background:#cfd8ee;border:1px solid #111;display:inline-block}.pv .one{width:9px;height:9px;border-radius:50%;background:#555;display:inline-block}
  .coin{display:inline-flex;width:38px;height:38px;border-radius:50%;border:2px solid #555;background:#f3efe2;font-size:11px;align-items:center;justify-content:center}
  .grp{display:inline-block;border:1.6px dashed #555;border-radius:50%;padding:3px 8px;margin:2px;font-size:19px}
  .match{display:flex;justify-content:space-between;padding:0 30px}.match p{margin:8px 0;font-size:20px;border:1.3px solid #111;border-radius:6px;padding:3px 14px;min-width:80px;text-align:center}
  .chips i{font-style:normal;display:inline-block;border:1.3px solid #111;border-radius:5px;padding:0 8px;margin:2px}.wbx{border:1.6px solid #111;border-radius:6px;padding:5px 10px;margin:5px 0;font-weight:700}
  .pas{border:1.3px solid #111;border-radius:6px;padding:7px 12px;margin:5px 0;font-size:15.5px;line-height:1.7;background:#fafafa}.pas p{margin:4px 0}
  .tb{width:100%;border-collapse:collapse;margin:6px 0}.tb td,.tb th{border:1.3px solid #111;height:36px;padding:3px 8px;font-size:14.5px}.tb th{background:#f2f2f2}
  .hg{border-collapse:collapse;margin:4px auto}.hg td{border:1px solid #333;width:29px;height:24px;text-align:center;font-size:11.5px}
  .shp{font-size:52px;color:#555}.nums{font-size:21px;line-height:2.3}.ar{font-family:"Traditional Arabic","Amiri",serif;font-size:27px;direction:rtl}
  .dv,.dvb{direction:rtl;font-family:Faruma,"MV Boli",sans-serif}.q.dv{flex-direction:row-reverse;text-align:right}.dvb{font-size:21px}.tr.dv{letter-spacing:6px;font-size:42px}.wl.dv{direction:rtl}
  .match.dv{flex-direction:row-reverse}.ws.rtl .sh{flex-direction:row-reverse}.ws.rtl .sh .ins,.ws.rtl .lo{direction:rtl;text-align:right;font-family:Faruma,sans-serif}.ws.rtl .lo{border-left:1px solid #111;border-right:5px solid #1B3A7A}
  .ft{margin-top:auto;padding-top:6px}.ft table{width:100%;border-collapse:collapse;font-size:11px}.ft td{border:1px solid #111;padding:4px 6px;height:30px;vertical-align:top}.ft td.l{background:#f2f2f2;font-weight:600;width:14%}
  .gs{text-align:center;font-size:9.5px;color:#444;margin-top:3px;border-top:1px solid #111;padding-top:2px}`;

  function make(ind, level, n, o) {
    o = o || {}; level = Math.min(3, Math.max(1, +level || 1)); n = Math.min(30, Math.max(1, +n || 1));
    R = rng(seedOf((ind.id || ind.text) + '|' + level + '|' + n));
    const kind = o.kind || kindOf(ind), dv = kind[0] === 'd';
    const gt = String(o.grade || ind.grade || ''); GR = /found|kg/i.test(gt) ? 0 : (+gt || 2);
    CAP = 99; const A = (G[kind] || G.e_write)(level);
    const rel = REL[kind] || [], k2 = rel.length ? rel[(n - 1) % rel.length] : null;
    let B = null; if (k2 && G[k2]) { CAP = /comp|read|write|multiples|pos|sent|order/.test(kind) ? 2 : 3; try { B = G[k2](level); } catch (e) { B = null; } CAP = 99; }
    const LV = [['Easy', 'ފަސޭހަ'], ['Medium', 'މެދުމިން'], ['Hard', 'ދަތި']][level - 1];
    const logo = o.logo || (typeof RB_LOGO_B64 !== 'undefined' ? 'data:image/png;base64,' + RB_LOGO_B64 : '');
    const sec = (lab, g, k) => `<div class="sec"><div class="sh"><span class="pt">${lab}</span><span class="ins">${E(g.ins)}</span></div>${g.body}</div>`;
    const html = `<div class="ws${dv ? ' rtl' : ''}">
      <div class="hd">${logo ? `<img src="${logo}" alt="">` : '<span></span>'}<div class="hc"><div class="sn">MILANDHOO SCHOOL</div><div class="sd">މިލަންދޫ ސްކޫލް</div><div class="dp">Inclusive Education Department · GEMS · Sh. Milandhoo</div><div class="tt">${dv ? 'މަސައްކަތު ކަރުދާސް · ' : ''}Worksheet · ${E(ind.subj || '')}${gt ? ' · ' + (GR ? 'Grade ' + GR : 'KG') : ''}</div></div>
        <div class="hr"><div class="lv l${level}">${LV[0]}<br><span style="font-family:Faruma;font-weight:400">${LV[1]}</span></div><div class="wn">No. ${n} / 30</div></div></div>
      <table class="info"><tr><td class="l">Name · ނަން</td><td style="width:45%">${E(o.student || '')}</td><td class="l">Class · ކުލާސް</td><td>${E(o.cls || '')}</td></tr>
        <tr><td class="l">Date · ތާރީޚް</td><td></td><td class="l">Teacher</td><td>${E(o.teacher || '')}</td></tr></table>
      ${(o.outcome || ind.outcome) ? `<div class="lo${TH.test(o.outcome || ind.outcome) ? ' dv' : ''}"><b>${TH.test(o.outcome || ind.outcome) ? (o.icp ? 'އައި.ސީ.ޕީ ގޯލް' : 'ނަތީޖާ') : (o.icp ? 'ICP goal' : 'Learning outcome')}${(o.code || ind.code) ? ' · ' + E(o.code || ind.code) : ''}</b>${E(o.outcome || ind.outcome)}</div>` : ''}
      <div class="lo ind${TH.test(ind.text) ? ' dv' : ''}"><b>${TH.test(ind.text) ? 'އިންޑިކޭޓަރު' : (o.icp ? 'ICP indicator' : 'Indicator')}</b>${E(ind.text)}</div>
      <div class="bd">${sec(dv ? 'ބައި 1' : 'Part A', A)}${B ? sec(dv ? 'ބައި 2' : 'Part B', B) : ''}</div>
      <div class="ft"><table><tr><td class="l">Score</td><td style="width:16%">&nbsp;&nbsp;&nbsp;&nbsp;/</td><td class="l">Teacher's comment</td><td></td><td class="l">Sign</td><td style="width:14%"></td></tr></table>
        <div class="gs">GS69 · Milandhoo School · Inclusive Department · ${E(ind.subj || '')}${gt ? ' · ' + (GR ? 'Grade ' + GR : 'KG') : ''} · ${LV[0]}${o.acad ? ' · Academic level L' + o.acad : ''}${o.icp ? ' · ICP' : ''} · Worksheet ${n} of 30</div></div></div>`;
    return { html, kind, kind2: B ? k2 : null };
  }
  // shrink the questions of a worksheet that is longer than one A4 page, so every worksheet prints on one page
  const FIT = `(function(){function fit(){var mm=3.7795,max=268*mm;document.querySelectorAll('.ws').forEach(function(w){var b=w.querySelector('.bd');if(!b)return;b.style.zoom='';var over=w.scrollHeight-max;if(over<=2)return;var h=b.scrollHeight,z=Math.max(.55,(h-over-4)/h);b.style.zoom=z;});}
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);fit();window.addEventListener('load',fit);window.GEMS_FIT=fit;})();`;
  function page(sheets, title) {
    const font = root.ICPKIT_THAANA_FONT ? `@font-face{font-family:Faruma;src:url(${root.ICPKIT_THAANA_FONT})}` : '';
    return `<!doctype html><html><head><meta charset="utf-8"><title>${E(title || 'Worksheet')}</title><style>${font}${CSS}.pg{page-break-after:always}.pg:last-child{page-break-after:auto}</style></head><body>${sheets.map(s => `<div class="pg">${s}</div>`).join('')}<script>${FIT}<\/script></body></html>`;
  }
  root.GemsWS = { make, page, kindOf, CSS };
})(typeof window !== 'undefined' ? window : globalThis);
