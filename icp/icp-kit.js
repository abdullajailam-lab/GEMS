/*!
 * ICP Kit — Individualized Curriculum Plan (Maldives inclusive education) for any web app.
 * From IncluMV. Plain JavaScript, no libraries.
 *
 * Load in this order:
 *   icp-curriculum.js      national curriculum outcomes and indicators (English, Dhivehi, Maths, Science · KG–Grade 6)
 *   icp-word-template.js   the official ICP Word form (for "Download Word")
 *   icp-thaana-font.js     optional: Faruma font so Dhivehi prints the same on every device
 *   icp-kit.js             this file
 *   icp-share.js           optional: class teacher sharing (code + PIN), needs Supabase
 */
(function (root) {
  'use strict';
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const h = v => { const t = JSON.stringify(v == null ? null : v); let x = 0; for (let i = 0; i < t.length; i++) x = (x * 31 + t.charCodeAt(i)) | 0; return x; };
  const hasTh = s => /[ހ-޿]/.test(s || '');
  const filled = x => x && (typeof x === 'string' ? x.trim() : Object.values(x).some(filled));
  const ymdNow = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const clone = o => JSON.parse(JSON.stringify(o));
  const GR = ['Foundation', '1', '2', '3', '4', '5', '6'];
  const SUBJ4 = ['English', 'Dhivehi', 'Mathematics', 'Science'];
  function gradeNum(txt) { const s = String(txt || '').toLowerCase(); if (/lkg|ukg|\bkg\b|foundation|nursery|pre/.test(s)) return 0; const m = s.match(/(\d{1,2})/); return m ? +m[1] : null; }
  const gNum = g => g === 'Foundation' ? 0 : +g;

  /* ---------------- form labels (English and Dhivehi) ---------------- */
  const CATS = [['Learning disabilities (LD)', 'އުނގެނުމުގައި ދިމާވާ ތަފާތު މައްސަލަތައް'], ['Gifts and talents (G&T)', 'އާދަޔާހިލާފަށް ތޫނުފިލި އަދި ހުނަރުވެރި'], ['Attention Deficit Hyperactivity Disorder (ADHD)', ''], ['Physical impairments (PI)', 'ޖިސްމާނީ ނުކުޅެދުންތެރިކަން'], ['Hearing impairments (HI) / Fully Deaf', 'އަޑުއިވުމުގެ ނުކުޅެދުންތެރިކަން'], ['Visual impairments (VI) / Partial Blind / Fully Blind', 'ފެނުމުގެ ނުކުޅެދުންތެރިކަން'], ['Intellectual Impairment (II)', 'ސިކުނޑީގެ ނުކުޅެދުންތެރިކަން'], ['Autism Spectrum Disorder (ASD)', ''], ['Down Syndrome (DS)', ''], ['Others', 'އެހެނިހެން']];
  const DELAYS = [['Cognitive', 'ވިސްނުމުގެ'], ['Social / emotional', 'އިޖްތިމާއީ/ޖަޒުބާތީ'], ['Physical', 'ޖިސްމާނީ'], ['Language', 'ބަސްމޮށުންތެރިކަން'], ['Others', 'އެހެނިހެން']];
  const COMP = [['Practicing Islam', 'އިސްލާމް ދީނާއި އެއްގޮތައް އަމަލުކުރުން'], ['Understanding & Managing Self', 'ނަފްސު ދެނެގަތުމާއި ތަންޒީމު ކުރުން'], ['Thinking Critically & Creatively', 'ބިނާކުރަނިވި އަދި އުފެއްދުންތެރި ގޮތެއްގައި ވިސްނުން'], ['Relating to People', 'އެހެންމީހުންނާ ގުޅިގެން އުޅުން'], ['Making Meaning', 'ދޭހަވުމާއި ދޭހަކޮށްދިނުން'], ['Living a Healthy Life', 'ދުޅަހެޔޮ ދިރިއުޅުމެއް އުޅުން'], ['Using Sustainable Practices', 'ދެމެހެއްޓެނިވި ތަރައްޤީއަށް ޢަމަލުކުރުން'], ['Using Technology & the Media', 'ޓެކްނޮލޮޖީއާއި މީޑިއާ ބޭނުންކުރުން'], ['Others', 'އެހެނިހެން']];
  const PRES = [['English Language', 'އިނގިރޭސި'], ['Dhivehi Language', 'ދިވެހި'], ['Mathematics', 'ހިސާބު'], ['Islam', 'އިސްލާމް'], ['Quran', 'ޤުރުއާން'], ['Others', 'އެހެނިހެން']];
  const LINKS = ['Islam', 'Quran', 'Dhivehi', 'Mathematics', 'English', 'Others'];
  /* part 2: medical text = sections "According to the parent / inclusive educator/s / class Teacher/s" with bullet points */
  const MED = [['parent', 'According to the parent:', /^according to (the )?parents?\b/i], ['edu', 'According to the inclusive educator/s:', /^according to (the )?inclusive (educators?|teachers?)/i], ['ct', 'According to the class Teacher/s:', /^according to (the )?class teachers?/i]];
  const medIsHead = l => /^\s*according to .{1,70}?:?\s*$/i.test(l || '') && !/^\s*[•●▪◦\-*·]/.test(l || '');
  const medBul = l => String(l || '').replace(/^[\s•●▪◦\-*·]+/, '').trim();
  function medParse(t) {
    const P = { pre: [], other: [] }; MED.forEach(([k]) => P[k] = []); let cur = P.pre;
    String(t || '').replace(/\r/g, '').split('\n').forEach(l => {
      if (medIsHead(l)) { const m = MED.find(x => x[2].test(l.trim())); if (m) { cur = P[m[0]]; return; } const sec = { head: l.trim(), lines: [] }; P.other.push(sec); cur = sec.lines; return; }
      cur.push(l);
    });
    return P;
  }
  function medCompose(P) {
    const out = [], trim = L => { L = L.slice(); while (L.length && !L[0].trim()) L.shift(); while (L.length && !L[L.length - 1].trim()) L.pop(); return L; };
    const pre = trim(P.pre); if (pre.length) out.push(pre.join('\n'));
    MED.forEach(([k, h]) => { const L = (P[k] || []).map(medBul).filter(Boolean); if (L.length) out.push(h + '\n' + L.map(x => '• ' + x).join('\n')); });
    (P.other || []).forEach(x => out.push(x.head + (trim(x.lines).length ? '\n' + trim(x.lines).join('\n') : '')));
    return out.join('\n\n');
  }
  const OSUBJ = ['English', 'Dhivehi', 'Mathematics', 'Islam', 'Quran', 'Others'];
  const PROGS = ['Mainstream Pullout', 'School Readiness', 'Early intervention', 'Home schooling'];
  const FREQ = ['Daily', 'Weekly', '2 times a week', '3 times a week', '4 times a week'];
  function icpScheme(o) {
    const items = [];
    (o.outs || []).forEach((b, gi) => { [['o1', 'i1'], ['o2', 'i2']].forEach(([ok, ik]) => { String(b[ik] || '').split('\n').map(s => s.replace(/^[•\-\s]+/, '').trim()).filter(Boolean).forEach(ind => items.push({ g: gi + 1, subj: b.subj || '', out: String(b[ok] || ''), ind })); }); });
    if (!items.length) return '<div class="icp-hint" style="margin-top:10px">The scheme is made automatically from the goals above. Add a goal to see it.</div>';
    const W = 12, N = items.length;
    const rows = items.map((x, k) => { const a = Math.floor(k * W / N) + 1, z = Math.max(a, Math.floor((k + 1) * W / N)); return `<div style="border-top:1px solid #E6EEEF;padding:8px 0"><b style="color:#0E7C86;font-size:12px">${a === z ? 'Week ' + a : 'Weeks ' + a + '–' + z}</b> <span class="tag">${E(x.subj)} · Goal ${x.g}</span><div dir="auto" style="font-size:14px;margin-top:3px">${E(x.ind)}</div></div>`; }).join('');
    return `<details class="icp-sch" style="margin-top:12px;border:1.5px solid #DCE8E9;border-radius:14px;padding:10px 12px"><summary style="font-weight:800;cursor:pointer">Scheme of work (made from the goals) · ${N} indicator${N === 1 ? '' : 's'} · ${W} weeks</summary><div class="icp-hint" style="margin:6px 0">Updates by itself when you add, change or remove a goal.</div>${rows}</details>`;
  }
  const OF = [['o1', 'Outcome 1', 'ލަނޑުދަނޑި 1'], ['i1', 'Indicators', 'ފާހަގަތައް'], ['o2', 'Outcome 2', 'ލަނޑުދަނޑި 2'], ['i2', 'Indicators', 'ފާހަގަތައް'], ['crit', 'Assessment criteria', 'ވަޒަންކުރާ މިންގަނޑު'], ['proc', 'Procedures / method / teaching strategy', 'ލަނޑުދަނޑި ހާސިލުކުރުމަށް ރޭވިފައިވާ ގޮތް'], ['meth', 'Assessment method & schedule', 'ވަޒަންކުރާ ގޮތް އަދި ތާވަލު']];


  /* ---------------- curriculum ---------------- */
  const CUSTOM_KEY = 'icpkit-custom-outcomes';
  let customList = null;
  const customs = () => { if (customList) return customList; try { customList = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); } catch (e) { customList = []; } return customList; };
  const saveCustoms = () => { try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(customs())); } catch (e) { } if (Kit.onCustomOutcomes) Kit.onCustomOutcomes(customs()); };
  const BASE = () => root.ICPKIT_CURRICULUM || [];
  let extra = [];
  const CURALL = () => BASE().concat(extra, customs().map(x => Object.assign({}, x, { own: true })));
  const curById = id => CURALL().find(c => c.id === id);
  const keyOf = (oid, i) => oid + '#' + i;
  const parseKey = k => { const m = /^(.*)#(\d+)$/.exec(k || ''); return m ? [m[1], +m[2]] : [null, -1]; };
  const indOf = k => { const [oid, i] = parseKey(k), c = curById(oid); return c && c.ind[i] != null ? { key: k, c, i, text: c.ind[i], subj: c.s, g: c.g, code: c.c, out: c.o } : null; };
  const baseIds = () => { const b = BASE(); if (!baseIds.s || baseIds.n !== b.length) { baseIds.s = new Set(b.map(c => c.id)); baseIds.n = b.length; } return baseIds.s; };
  /* keep an ICP readable on any device: the subject of every indicator (goalSubj) and a copy of outcomes that are not in the national curriculum (_cur) */
  function embed(o) {
    if (!o || !Array.isArray(o.goals)) return o;
    const gs = Object.assign({}, o.goalSubj || {}), cur = [], ids = new Set(o.goals.map(k => parseKey(k)[0]));
    o.goals.forEach(k => { const x = indOf(k); if (!x) return; gs[k] = x.subj; const id = parseKey(k)[0]; if (!baseIds().has(id) && !cur.some(c => c.id === id)) cur.push({ id, s: x.c.s, g: x.c.g, st: x.c.st || '', c: x.c.c || '', o: x.c.o, ind: x.c.ind.slice() }); });
    (o._cur || []).forEach(c => { if (c && c.id && ids.has(c.id) && !cur.some(x => x.id === c.id)) cur.push(c); });
    Object.keys(gs).forEach(k => { if (!o.goals.includes(k)) delete gs[k]; });
    o.goalSubj = gs; o._cur = cur; return o;
  }
  const learn = o => { (o && o._cur || []).forEach(c => { if (c && c.id && Array.isArray(c.ind) && !curById(c.id)) extra.push(c); }); };

  const STOPW = new Set('a an the and or of to in on for with by as at is are be using use uses from up its their his her them they it this that these those into onto than then simple'.split(' '));
  const toks = t => new Set((String(t).toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => w.length > 1 && !STOPW.has(w)));
  function outcomeFor(text, subj) {
    const all = CURALL(), t = String(text || '').replace(/^[•\-\s]*([a-zހ-ޥ][.)]\s*)?/i, '').trim(); if (!t) return null;
    const nz = s => String(s).replace(/^[•\-\s]*([a-zހ-ޥ][.)]\s*)?/i, '').replace(/\s+/g, ' ').trim().toLowerCase();
    for (const o of all) if ((!subj || o.s === subj) && o.ind.some(x => nz(x) === nz(t))) return { o, txt: (o.c ? o.c + ' ' : '') + o.o };
    if (hasTh(t)) return null;
    const tx = toks(t); let best = [0, null];
    all.forEach(o => { if (subj && o.s !== subj) return; [o.o].concat(o.ind).forEach(c => { const tc = toks(c); if (!tc.size || !tx.size) return; let n = 0; tx.forEach(w => { if (tc.has(w)) n++; }); const j = n === tx.size && n >= 2 ? Math.max(0.6, n / (tx.size + tc.size - n)) : n / (tx.size + tc.size - n); if (j > best[0]) best = [j, o]; }); });
    return best[0] >= 0.3 ? { o: best[1], txt: (best[1].c ? best[1].c + ' ' : '') + best[1].o } : null;
  }

  /* ---------------- automatic text: outcome with strand and code, lettered indicators, criteria, procedures, methods ---------------- */
  const OLD = { crit: ['Achieves the indicator independently in 4 out of 5 attempts.', 'ޖެހިޖެހިގެން 3 ސެސަންގައި ދަރިވަރު އަމިއްލައަށް ހަވާލުކުރެވޭ މަސައްކަތް ރަނގަޅަށް ކުރުން.'],
    proc: ['Modelling, visual supports, hands-on materials, small steps with repetition and praise.', '- މުދައްރިސް ނަމޫނާ ދެއްކުން.\n- ދަރިވަރު ލައްވާ މުދައްރިސްގެ އެހީތެރިކަމާއެކު ކުރުވުން.\n- ދަރިވަރު އަމިއްލައަށް ކުރުން. މަސައްކަތު ކަރުދާސް ހަވާލުކުރުން.'],
    meth: ['Observation, checklist and work samples; reviewed every 2 weeks.', 'ވަން އޮން ވަން\nކުލާސް ގަޑީގައި'] };
  const TH = /[ހ-޿]/, norm = t => String(t || '').replace(/\s+/g, ' ').trim();
  const isOld = (k, t) => OLD[k].some(x => norm(x) === norm(t));

  /* ---- English: specific teaching steps, success signs and checks, chosen by what the indicator is about ---- */
  const BANK = [
    [/greet|hello|goodbye|good morning|joins in|songs?|rhymes?/i, ['Model greetings and polite responses daily at arrival and dismissal.', 'Use songs, rhymes and action games so the student joins in with the group.', 'Role-play short greetings with puppets, then with classmates.'], ['Responds to greetings with words, signs or gestures.', 'Joins in with familiar songs and rhymes.'], ['Observation during morning routine and circle time']],
    [/listen|attentive|looks at the speaker|own name|instruction|follows|turn-taking|takes turns/i, ['Gain attention first (name, eye level, visual cue) before giving an instruction.', 'Give one-step instructions with a picture or gesture, then build to two steps.', 'Play listening games (Simon says, sound lotto, listen-and-do).', 'Praise good listening at once and show the “good listening” picture card.'], ['Looks at the speaker and responds when called by name.', 'Follows the instruction without repeating or extra prompts.'], ['Observation checklist of listening behaviour', 'Listen-and-do task (one-to-one)']],
    [/convers|discuss|talk|speak|speech|answer questions?|asks? questions?|share|retell|describe|express|oral|clearly|polite|non-verbal|audience|present/i, ['Model short sentences using a sentence starter (I can see…, I like…, I want…).', 'Use picture prompts and real objects to start conversations.', 'Give think time and accept answers in Dhivehi or English, then model the English sentence.', 'Practise in pairs and small groups before speaking in front of the class.', 'Role-play everyday situations (shop, clinic, asking for help).'], ['Speaks in clear words or short sentences that others understand.', 'Answers and asks simple questions on a familiar topic.', 'Uses polite words and suitable eye contact and gestures.'], ['Observation checklist during pair and group talk', 'Oral questioning (one-to-one)', 'Short audio or teacher notes of the student speaking']],
    [/sound|phonem|blend|segment|syllable|rhym|initial|onset|phonic/i, ['Teach one sound at a time with a picture and action (jolly phonics style).', 'Use letter tiles and sound buttons to blend and segment CVC words.', 'Clap syllables of names and familiar words.', 'Play rhyming and odd-one-out sound games.', 'Revise taught sounds daily with flash cards (5 minutes).'], ['Says the correct sound for each taught letter.', 'Blends and segments simple words orally and with letter tiles.'], ['Sound/letter recognition check with flash cards', 'Oral blending and segmenting task']],
    [/word class|noun|verb|adjective|naming word|doing word|describing word|plural|tense|prefix|suffix|word changes?|grammar|punctuat|capital|full stop|question mark/i, ['Sort word cards into groups (naming, doing, describing words) with pictures.', 'Highlight the target words or punctuation in a shared text.', 'Use colour-coded sentence strips to build and fix sentences.', 'Short daily practice with a worksheet of 5 items.'], ['Identifies the target word type or feature in a sentence.', 'Uses it correctly in own speaking or writing.'], ['Worksheet with 5–10 items', 'Sorting task with word cards']],
    [/vocabulary|key words?|new words?|meaning of words|word meaning/i, ['Pre-teach key words with pictures and real objects before the lesson.', 'Use a word wall and revisit the words daily.', 'Play matching games (word–picture, word–meaning).'], ['Says or matches the meaning of key words.', 'Uses the new words in a sentence.'], ['Word–picture matching task', 'Oral questions on word meaning']],
    [/sight words?|high[- ]frequency|recognis(e|ing) words|whole words?/i, ['Teach 3–5 sight words at a time with flash cards and actions.', 'Play sight-word games (bingo, fishing, slap the word).', 'Find the sight words in a shared big book.', 'Send the word list home for daily practice with parents.'], ['Reads the target sight words quickly (within 3 seconds each).'], ['Flash-card sight-word test (record words read correctly)']],
    [/decod|sound out|unfamiliar words/i, ['Model sounding out and blending words with finger pointing.', 'Use decodable books matched to the sounds taught.', 'Practise word families (cat, bat, hat) with letter tiles.'], ['Decodes unfamiliar simple words accurately using phonics.'], ['Decodable word list read aloud (one-to-one)']],
    [/fluen|expression|aloud|read(s|ing)? (short|familiar|simple)|shared reading|independent reading|read texts?/i, ['Use shared reading where the teacher models reading with fluency and expression.', 'Provide guided reading sessions with illustrated, levelled picture books.', 'Conduct echo reading where the student repeats phrases after the teacher.', 'Use flash cards to teach and review key sight words before reading.', 'Re-read the same short text over several days to build fluency.'], ['Reads familiar short texts aloud with steady fluency.', 'Uses proper expression while reading.', 'Focuses correctly on key vocabulary words.', 'Applies phonics knowledge to decode words accurately.'], ['One-to-one reading check (running record)', 'Oral reading fluency check with a familiar text']],
    [/comprehen|understand|meaning|predict|main idea|question|recall|sequence|events|characters?|setting|illustrat|pictures?/i, ['Do a picture walk before reading and ask the student to predict.', 'Ask who, what, where questions during and after reading.', 'Use picture cards to sequence the main events of the story.', 'Draw and label a favourite part of the story.'], ['Uses pictures and illustrations to understand the text.', 'Answers simple questions about the text correctly.', 'Retells or sequences the main events.'], ['Oral comprehension questions after reading', 'Picture sequencing task']],
    [/letter names?|alphabet|letters? of the/i, ['Sing the alphabet song with letter cards.', 'Match upper and lower case letter cards.', 'Play letter hunt games in the classroom.'], ['Names and matches the letters of the alphabet.'], ['Letter-name check with cards']],
    [/pencil|grip|grasp|hold|letter form|formation|handwriting|direction|spacing|neat|legib|trace|copy/i, ['Observe the student during handwriting activities to monitor pencil grip, sitting position and paper placement.', 'Check the notebook and worksheets for correct letter formation and spacing between words.', 'Give guided handwriting sheets with tracing lines, arrows and model letters.', 'Use lined and boxed writing templates to practise neat spacing and alignment.', 'Hold short daily handwriting sessions with feedback on letter size and habits.', 'Encourage the student to compare their writing with the teacher’s model.'], ['Sits correctly, holding a pencil easily and correctly (tripod grasp).', 'Tilts the page in front to make writing easier.', 'Writes letters in the correct direction, starting and finishing in the right place.', 'Leaves suitable spaces between letters and words.'], ['Observation of grip and posture during writing', 'Dated handwriting samples in the student file']],
    [/spell|spelling/i, ['Teach spelling with look–say–cover–write–check.', 'Group words by sound pattern (word families).', 'Use magnetic letters to build and change words.', 'Give a short weekly spelling check of 5 words.'], ['Spells the target words correctly in a spelling check and in own writing.'], ['Weekly spelling check (5–10 words)', 'Spelling in a dated writing sample']],
    [/sentence|write (simple|short)|writing|caption|label|lists?|story|stories|narrative|personal|imaginative|draw|recount|letter to/i, ['Model writing a short sentence and think aloud while writing.', 'Give sentence frames and a word bank with pictures.', 'Let the student draw first, then talk about the picture, then write.', 'Do shared writing as a group before independent writing.', 'Check for capital letter, finger spaces and full stop with a simple checklist.'], ['Writes a simple sentence that makes sense.', 'Uses a capital letter, spaces and a full stop.', 'Uses drawings and words to share ideas.'], ['Dated writing samples', 'Writing checklist (capital letter, spaces, full stop)']],
    [/count|number names?|numerals?|quantit|recogni[sz]e numbers|up to \d+|one-to-one/i, ['Count real objects daily, touching each one (one-to-one correspondence).', 'Match numeral cards to sets of objects.', 'Use number songs, number lines and ten frames.', 'Practise writing numerals with tracing sheets.', 'Count forwards and backwards in games (hopscotch, bead strings).'], ['Counts objects accurately, saying one number for each object.', 'Matches the numeral and number name to the quantity.', 'Writes the numerals correctly.'], ['Practical counting task with objects (one-to-one)', 'Numeral recognition and matching task']],
    [/place value|tens|ones|hundreds|digits?|value of numbers/i, ['Use bundles of sticks and base-ten blocks to show tens and ones.', 'Build numbers on a place value chart.', 'Show the same number in different ways (blocks, drawing, numeral).'], ['Shows and explains the value of each digit using materials.'], ['Place value task with base-ten blocks', 'Worksheet with 5–10 items']],
    [/compar|order|more than|less than|greater|smaller|bigger|before|after|between/i, ['Compare two groups of objects and use the words more, less and same.', 'Order number cards on a washing line or number line.', 'Play “What comes before/after?” games.'], ['Compares and orders numbers correctly using the right words.'], ['Ordering task with number cards', 'Oral questions using more/less']],
    [/add|subtract|sum|differen|take away|plus|minus|strateg|number facts?|bonds?/i, ['Act out addition and subtraction stories with real objects.', 'Use counters, ten frames and a number line to add and take away.', 'Move from objects to pictures to number sentences step by step.', 'Practise number bonds daily with short games.'], ['Solves addition and subtraction correctly using objects or a number line.', 'Writes the matching number sentence.', 'Explains how the answer was found.'], ['Practical task with counters', 'Worksheet of 5–10 sums', 'Oral question: “How did you get it?”']],
    [/multipl|divi|times|groups of|share equally|arrays?/i, ['Make equal groups with counters and count in 2s, 5s and 10s.', 'Use arrays to show multiplication.', 'Share real objects equally to show division.'], ['Makes equal groups and finds the total or share correctly.'], ['Practical grouping task', 'Worksheet of 5–10 items']],
    [/money|notes?|coins?|mvr|laari|rufiyaa|transaction|shop/i, ['Use real or play Maldivian notes and coins to sort and name them.', 'Set up a class shop to buy and give change.', 'Order notes and coins by value.'], ['Names and orders notes and coins correctly.', 'Pays and works out change in simple shop activities.'], ['Class shop role-play with checklist', 'Money worksheet']],
    [/fraction|half|halves|quarter|equal parts/i, ['Fold paper shapes and cut fruit into equal parts.', 'Share objects into halves and quarters.', 'Match fraction pictures to words and symbols.'], ['Shows halves and quarters of shapes and groups correctly.'], ['Practical folding/sharing task', 'Fraction picture worksheet']],
    [/length|mass|weight|capacity|measure|longer|shorter|heavier|lighter|holds more|ruler|scale|perimeter|area|volume/i, ['Compare real objects by length, mass or capacity (longer/shorter, heavier/lighter).', 'Measure with hand spans, cubes and then rulers or scales.', 'Do practical measuring activities around the classroom.', 'Record results in a simple table.'], ['Compares and measures objects correctly using the right words.', 'Uses the measuring tool correctly.'], ['Practical measuring task', 'Recording sheet / worksheet']],
    [/time|clock|o'clock|hour|half past|days? of the week|months?|calendar|sequence of events/i, ['Use a daily visual timetable and talk about first, next, then.', 'Use a large clock to show o’clock and half past times.', 'Link times to the school routine (break, home time).'], ['Reads and tells the time to the hour and half hour.', 'Uses time words correctly.'], ['Clock task (one-to-one)', 'Time worksheet']],
    [/shape|2d|3d|circle|square|triangle|rectangle|cube|sphere|cylinder|cone|faces|edges|corners|vertices|symmetr/i, ['Explore real 2D and 3D shapes (feel, sort, build).', 'Go on a shape hunt in the classroom and school.', 'Sort shapes by sides, corners and faces.', 'Draw and make shapes with sticks and clay.'], ['Names, sorts and describes shapes correctly.', 'Finds the shapes in the environment.'], ['Shape sorting task', 'Labelled shape worksheet']],
    [/position|direction|left|right|above|below|under|next to|behind|clockwise|turns?|angles?|movement/i, ['Play position and direction games (put the ball under the table).', 'Use the body to show turns: whole, half and quarter turns.', 'Give and follow simple direction instructions on a grid.'], ['Uses position and direction words correctly.', 'Shows turns and directions correctly.'], ['Practical position/direction task', 'Oral instructions to follow']],
    [/data|sort|tally|table|graph|chart|pictograph|survey|collect/i, ['Collect real data from the class (favourite fruit, colours).', 'Sort objects and make a tally and a picture graph.', 'Ask questions about the graph (Which has most?).'], ['Collects and sorts data and shows it in a tally or simple graph.', 'Answers questions about the data.'], ['Practical sorting/graphing task', 'Graph worksheet with questions']],
    [/chance|probab|likely|certain|impossible/i, ['Use spinners, dice and coin tosses to talk about chance.', 'Sort events as certain, likely, unlikely or impossible.'], ['Uses chance words correctly to describe events.'], ['Practical chance activity with questions']],
    [/pattern|sequence|repeat|extend|algebra|rule/i, ['Make and extend repeating patterns with beads, blocks and colours.', 'Find patterns on a hundred square.', 'Ask the student to explain the rule of the pattern.'], ['Copies, continues and explains the pattern rule.'], ['Pattern task with materials', 'Worksheet with patterns']],
    [/reason|explain|problem|solve|strateg|mathematical language|terms and symbols|connect|notice|describe situations|real life/i, ['Use the right maths words and symbols in every lesson and display them on a word wall.', 'Model a problem step by step and think aloud.', 'Use pictures and objects to show what is known and unknown.', 'Ask the student to explain how the answer was found.', 'Link problems to real life (shop, sharing food, school events).'], ['Uses the right terms and symbols for mathematical ideas.', 'Works out a solution and explains the process.', 'Shows how the answer was found.'], ['Problem-solving task with explanation (one-to-one)', 'Oral questioning on steps used']],
    [/living|plants?|animals?|body|organs?|senses|habitat|life cycle|grow|food|healthy|reef|beach/i, ['Observe real plants, animals or pictures and talk about their parts.', 'Use labelled diagrams and short videos.', 'Sort pictures of living and non-living things.', 'Grow a plant or visit the school garden or beach.'], ['Names and describes the parts and features correctly.', 'Sorts and explains in own words.'], ['Labelled diagram or worksheet', 'Oral questions to explain the idea']],
    [/earth|weather|rock|soil|sun|moon|day and night|season|water|island|resource/i, ['Use pictures, globes and short videos to explore the topic.', 'Observe and record the weather or sky each day.', 'Make a simple model and talk about it.'], ['Describes and explains the idea correctly with a picture or model.'], ['Labelled drawing', 'Oral questions']],
    [/material|propert|float|sink|dissolv|mixture|change|heat|melt|freez/i, ['Explore real materials and test them (float/sink, bend, dissolve).', 'Predict, test and record the result in a simple table.', 'Sort materials by their properties.'], ['Tests and describes the properties correctly.', 'Explains what happened using science words.'], ['Practical test with observation checklist', 'Recording sheet']],
    [/energy|light|sound|electric|circuit|magnet|force|push|pull|motion/i, ['Do simple hands-on experiments (magnets, circuits, push and pull).', 'Predict, observe and talk about what happened.', 'Draw and label the experiment.'], ['Carries out the activity and explains the result correctly.'], ['Practical activity with observation checklist', 'Labelled drawing']],
    [/observ|investigat|experiment|predict|evidence|record|scientif|safety|design/i, ['Model how to observe, predict, test and record.', 'Do short, safe investigations in small groups.', 'Use simple recording sheets with pictures.'], ['Observes, records and explains findings correctly.'], ['Investigation with recording sheet', 'Observation checklist']]
  ];
  const STRAND_EN = {
    listen: BANK[2], read: BANK[8], write: BANK[13], number: BANK[17], measure: BANK[21], data: BANK[25], process: BANK[28], sci: BANK[33]
  };

  /* ---- Dhivehi: steps and checks by what the indicator is about ---- */
  const BANK_DV = [
    [/އަކުރު/, ['މުދައްރިސް އަކުރު ލިޔާ ގޮތާއި ކިޔާ ގޮތް ނަމޫނާ ދެއްކުން.', 'އަކުރު ކާޑާއި ފޮޓޯ ބޭނުންކޮށް އަކުރު ދަސްކުރުވުން.', 'ވެލިގަނޑާއި ބުރުވާ ކަރުދާހުގައި ދަރިވަރު ލައްވާ އަކުރު ލިޔުއްވުން.', 'ކޮންމެ ދުވަހަކު ކުރު ވަގުތުކޮޅެއް (5 މިނެޓު) އަކުރު ތަކުރާރުކުރުވުން.'], ['ބޭނުންވާ އަކުރުތައް ރަނގަޅަށް ދެނެގަނެ ކިޔުން.', 'އަކުރު ރަނގަޅު ބައްޓަމަށް ލިޔުން.']],
    [/ފިލި/, ['ފިލި ކާޑާއި އަކުރު ކާޑު ގުޅުވައިގެން ކިޔަން ދަސްކުރުވުން.', 'އަކުރާއި ފިލި ޖައްސައިގެން އަޑު ނެރެން ނަމޫނާ ދެއްކުން.', 'ފިލި ޖެހި އަކުރު ކިޔުމުގެ ކުޅިވަރު ކުޅުވުން.'], ['އަކުރާއި ފިލި ޖައްސައިގެން ރަނގަޅަށް ކިޔުން.', 'ފިލި ރަނގަޅު ތަނުގައި ލިޔުން.']],
    [/ބަސް/, ['ބަހާއި ފޮޓޯ ގުޅުވާ ކާޑު ބޭނުންކުރުން.', 'ބަސް ކާޑު ބޭނުންކޮށް ދުވަހުން ދުވަހަށް ތަކުރާރުކުރުވުން.', 'ބަސްތައް ބަސް ދިއްގަނޑުގައި ހަރުކޮށް ބަލަމުން ގެންދިއުން.'], ['ބަސްތައް ރަނގަޅަށް ކިޔައި މާނަ ބުނުން.', 'ބަސްތައް ރަނގަޅަށް ލިޔުން.']],
    [/ޖުމްލަ/, ['ޖުމްލައެއް ލިޔާ ގޮތް މުދައްރިސް ނަމޫނާ ދެއްކުން.', 'ޖުމްލައިގެ ފެށުން (މިއީ...، އަހަރެން...) ދީގެން ޖުމްލަ ހެދުވުން.', 'ބަސް ކާޑުތައް ތަރުތީބުކޮށް ޖުމްލަ ހެދުވުން.'], ['މާނަ ފުރިހަމަ ކުޑަ ޖުމްލަ ބުނުން ނުވަތަ ލިޔުން.', 'ފުލިސްޓޮޕް ފަދަ ނިޝާން ރަނގަޅަށް ބޭނުންކުރުން.']],
    [/ވާހަކަ|ފޮތް|ކިޔ/, ['މުދައްރިސް ފޮތް ކިޔައިދީ ފޮޓޯތައް ދައްކައި ވާހަކަ ދެއްކުން.', 'ދަރިވަރު ލައްވާ މުދައްރިސްއާއެކު ތަކުރާރުކޮށް ކިޔުވުން.', 'ކިޔުމަށްފަހު ކާކު، ކޮން އެއްޗެއް، ކޮންތާކު ފަދަ ސުވާލު ކުރުން.', 'ވާހަކައިގެ ހާދިސާތައް ފޮޓޯ ކާޑުން ތަރުތީބުކުރުވުން.'], ['ކުރު ލިޔުމެއް ރަނގަޅަށް ކިޔުން.', 'ކިޔި އެއްޗެއްގެ މައްޗަށް ކުރާ ސުވާލުތަކަށް ޖަވާބުދިނުން.']],
    [/ލިޔ/, ['ފަންސުރު ހިފާ ގޮތާއި އިށީންނަ ގޮތް ބަލައި ރަނގަޅުކޮށްދިނުން.', 'ބުރުވާ ކަރުދާހާއި ރޮނގު ކަރުދާސް ދީގެން ލިޔުއްވުން.', 'ދަރިވަރުގެ ފޮތާއި މަސައްކަތު ކަރުދާސް ބަލައި ފީޑްބެކް ދިނުން.', 'ކޮންމެ ދުވަހަކު ކުރު ލިޔުމުގެ ސެޝަނެއް ބޭއްވުން.'], ['ފަންސުރު ރަނގަޅަށް ހިފައިގެން ކިޔަން އެނގޭގޮތަށް ލިޔުން.', 'ބަސްތަކުގެ މެދުގައި ހަމަޖެހިފައިވާ ދުރުމިނެއް ދޫކޮށް ލިޔުން.']],
    [/އަޑުއަހ|ވާހަކަދައްކ|ބުނ|ސުވާލ|ޖަވާބ|ސަލާމ|އިރުޝާދ/, ['ދަރިވަރުގެ ސަމާލުކަން ހޯދުމަށްފަހު ކުރު އިރުޝާދެއް ދިނުން.', 'ފޮޓޯ ކާޑާއި ތަކެތި ބޭނުންކޮށް ވާހަކަ ދެއްކުން ފެށުން.', 'ރޯލްޕްލޭ އަދި ލަވަ ބޭނުންކޮށް ވާހަކަދެއްކުމުގެ ފުރުސަތު ދިނުން.', 'ދަރިވަރު ބުނާއިރު ވިސްނުމަށް ވަގުތު ދީ، ތައުރީފުކުރުން.'], ['ސުވާލުތަކާއި އިރުޝާދުތަކަށް ރަނގަޅަށް ޖަވާބުދިނުން.', 'ވިސްނޭގޮތަށް ސާފުކޮށް ބަސް ނުވަތަ ޖުމްލަ ބުނުން.']]
  ];

  const ENG_SUB = { C: 'Communicative purpose', CP: 'Communicative purpose', S: 'Skills and strategies', SS: 'Skills and strategies', L: 'Language structure and features', LSF: 'Language structure and features' };
  const MA_SUB = { NAN: 'Number', NAA: 'Addition and subtraction', NAM: 'Money', NAF: 'Fractions', MGL: 'Length, mass and capacity', MGT: 'Time', MGS: 'Shape', MGP: 'Position and direction', MGA: 'Movement and angles', CDH: 'Handling data' };
  const SCI_STRAND = { LL: 'Life and living', EB: 'Earth and beyond', MM: 'Matter and materials', EC: 'Energy and change', ST: 'Science and technology', WS: 'Working scientifically' };
  function strandInfo(c) {
    if (!c) return null;
    const code = String(c.c || ''), m = code.match(/^([A-Z]+)/), p = m ? m[1] : '';
    if (c.s === 'English') { const k = (code.match(/^(?:LS|RV|WR|SL)\.?(CP|SS|LSF|C|S|L)/) || [])[1]; return { strand: c.st, sub: ENG_SUB[k] || '' }; }
    if (c.s === 'Mathematics') return { strand: c.st, sub: MA_SUB[p] || '' };
    if (c.s === 'Science') return SCI_STRAND[p] && SCI_STRAND[p] !== c.st ? { strand: SCI_STRAND[p], sub: c.st } : { strand: c.st, sub: '' };
    return { strand: c.st, sub: '' };
  }
  const curList = () => CURALL();
  const stripB = x => String(x || '').replace(/^\s*([•\-]|[a-z]\)|[a-z]\.|[ހ-ޥ][.)])\s*/i, '').trim();
  const lines = t => String(t || '').split('\n').map(stripB).filter(Boolean);
  /* ---- written texts for known indicators (window.ICP_TEXTS, from icp-texts.js): criteria, procedures/method, assessment ---- */
  const tkey = s => String(s || '').toLowerCase()
    .replace(/^[\s\-•●*.]+/, '').replace(/^([a-z]|[ހ-ޥ])\s*[.)]\s*/, '').replace(/\s+[a-z]\.?\s*$/, '')
    .replace(/[.,،;:!?()"'“”\-–_/\\\[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
  const TK = {};
  function textIds(list) {   // [{id, text}] -> remember which written texts belong to these indicator texts
    const E = window.ICP_TEXTS || [], byId = {}, out = {};
    E.forEach((e, i) => e.ids.forEach(id => { byId[id] = i; }));
    (list || []).forEach(x => { if (x && byId[x.id] != null) { const k = tkey(x.text); if (k) out[k] = byId[x.id]; } });
    Object.assign(TK, out); return out;
  }
  // words of an indicator, cut short so that ލިޔުން / ލިޔުންތައް or read / reads count as the same word
  const STOP = new Set(('the and for with from that this into using their own some such have when what will able also more than then them they your about student students independently consecutive sessions session correctly teacher '
    + 'ޖހޖހ ސޝނ ސސނ ދރވރ އމއލ ރނގޅ ކމއ މސލ އދ ކރނ ހނދ ފހރ').split(' '));
  const wtoks = s => [...new Set(tkey(String(s || '').replace(/\([^)]*\)?/g, ' ')).replace(/[ަ-ް]/g, '').split(' ')
    .map(w => w.slice(0, /[ހ-ޥ]/.test(w) ? 4 : 5)).filter(w => (/[ހ-ޥ]/.test(w) ? w.length >= 2 : w.length > 2) && !STOP.has(w) && !/^\d+$/.test(w)))];
  let ET = null, ETn = -1, IDF = {};
  function entryToks() {   // words of each written entry: its criteria plus every indicator wording linked to it; rare words count more
    const E = window.ICP_TEXTS || [], n = Object.keys(TK).length;
    if (ET && ETn === n) return ET;
    ET = E.map(e => new Set(wtoks(e.c))); Object.entries(TK).forEach(([k, i]) => wtoks(k).forEach(w => ET[i] && ET[i].add(w))); ETn = n;
    const df = {}; ET.forEach(S => S.forEach(w => { df[w] = (df[w] || 0) + 1; }));
    IDF = {}; Object.keys(df).forEach(w => { IDF[w] = Math.log(1 + ET.length / df[w]); });
    return ET;
  }
  function nearest(line, dv) {
    const E = window.ICP_TEXTS || [], A = wtoks(line); if (A.length < 2) return -1;
    const T = entryToks(), wt = w => IDF[w] || Math.log(1 + T.length), wa = A.reduce((a, w) => a + wt(w), 0);
    let best = -1, bs = 0;
    E.forEach((e, i) => {
      if (!!e.dv !== dv) return;
      const B = T[i]; let sh = 0, n = 0, wb = 0; B.forEach(w => { wb += wt(w); }); A.forEach(w => { if (B.has(w)) { sh += wt(w); n++; } });
      const sc = sh / Math.sqrt(wa * Math.max(wb, 1)); if (n >= 2 && sc > bs) { bs = sc; best = i; }
    });
    return bs >= 0.18 ? best : -1;
  }
  const lcFirst = s => s ? s[0].toLowerCase() + s.slice(1) : s;
  function libGen(b) {
    const E = window.ICP_TEXTS; if (!E || !E.length) return null;
    const hits = [], crit = [], L = lines(b.i1).concat(lines(b.i2)), dvB = TH.test(L.join(' ') || b.o1 || '');
    // the outcome of this goal (without "Strand:" lines and its code, e.g. "ލ 2.1:") helps find the right texts
    const outs = [b.o1, b.o2].map(x => String(x || '').split('\n').filter(l => l.trim() && !/^\s*(Strand|Sub-strand|Topic|ދާއިރާ|ސަބް)/i.test(l)).map(l => l.replace(/^\s*[^:\s]{1,8}\s?[\d.]*\s*:\s*/, '').replace(/^[A-Z]{2,4}\d{2,4}\s+/, '')).join(' ')).filter(Boolean);
    const byOut = () => { for (const t of outs) { const k = TK[tkey(t)]; if (k != null) return k; } for (const t of outs) { const k = nearest(t, TH.test(t)); if (k >= 0) return k; } return -1; };
    L.forEach(l => {
      let i = TK[tkey(l)];
      if (i != null) { if (!hits.includes(i)) hits.push(i); crit.push(E[i].c); return; }
      i = byOut(); if (i < 0) i = nearest(l, TH.test(l));   // not in the list: use the written texts of its outcome (or the closest), criteria from the indicator itself
      if (i < 0) return;
      if (!hits.includes(i)) hits.push(i);
      const t = l.replace(/[.،]\s*$/, '');
      crit.push(TH.test(l) ? 'ޖެހިޖެހިގެން 3 ސެޝަންގައި، ދަރިވަރު އަމިއްލައަށް ' + t + '.' : 'The student ' + lcFirst(third(t)) + ' independently in 3 consecutive sessions.');
    });
    if (!hits.length) return null;
    const es = hits.map(i => E[i]), mk = dvB ? '- ' : '• ';
    const cr = [...new Set(crit)], proc = [...new Set(es.flatMap(e => e.p))].slice(0, 10);
    return { crit: cr.length === 1 ? cr[0] : cr.map(x => mk + x).join('\n'), proc: proc.map(x => mk + x).join('\n'), meth: es[0].m };
  }
  function findOut(otext, ind, subj) {
    const all = curList(), o = norm(otext).replace(/^(Strand:.*?)?(\s*Sub-strand:.*?)?/i, '');
    if (o) { const ot = norm(otext); const hit = all.find(c => norm((c.c ? c.c + ' ' : '') + c.o) === ot || norm(c.o) === ot || (c.c && ot.endsWith(norm(c.c + ': ' + c.o)))); if (hit) return hit; }
    const first = lines(ind)[0];
    try { const f = first && outcomeFor(first, ['English', 'Dhivehi', 'Mathematics', 'Science'].includes(subj) ? subj : undefined); if (f && f.o) return f.o; } catch (e) { }
    return null;
  }
  function fmtOutcome(otext, c, dv) {
    if (!c || !otext || /^\s*(Strand:|ދާއިރާ:)/.test(otext)) return otext;
    if (norm(otext) !== norm((c.c ? c.c + ' ' : '') + c.o) && norm(otext) !== norm(c.o)) return otext;
    const si = strandInfo(c), code = c.c ? c.c + ': ' : '';
    if (dv) return (si && si.strand ? 'ދާއިރާ: ' + si.strand + '\n' : '') + code + c.o;
    return (si && si.strand ? 'Strand: ' + si.strand + '\n' : '') + (si && si.sub ? 'Sub-strand: ' + si.sub + '\n' : '') + code + c.o;
  }
  function letterInd(t, dv) {
    const L = String(t || '').split('\n').filter(x => x.trim());
    if (!L.length || !L.every(x => /^\s*•\s*/.test(x))) return t;
    const AZ = dv ? 'ހށނރބޅކއވމފދތލގޏސޑޒޓޔޕޖޗ' : 'abcdefghijklmnopqrstuvwxyz';
    return L.map((x, i) => (AZ[i] || String(i + 1)) + ') ' + stripB(x)).join('\n');
  }
  const third = s => {
    const m = s.match(/^([A-Z][a-z]+)(\b.*)$/); if (!m) return s;
    const w = m[1], lw = w.toLowerCase();
    if (/s$/.test(lw) || ['a', 'an', 'the', 'can', 'will', 'with', 'by', 'in', 'on', 'when', 'if', 'for', 'using', 'through'].includes(lw)) return s;
    return (/(sh|ch|x|z|o)$/.test(lw) ? w + 'es' : /[^aeiou]y$/.test(lw) ? w.slice(0, -1) + 'ies' : w + 's') + m[2];
  };
  function genEN(b) {
    const lb = libGen(b); if (lb) return lb;
    const inds = lines(b.i1).concat(lines(b.i2)), txt = inds.join(' ') + ' ' + (b.o1 || '') + ' ' + (b.o2 || '');
    const subj = /math/i.test(b.subj || '') ? 'M' : /science/i.test(b.subj || '') ? 'S' : /english/i.test(b.subj || '') ? 'E' : '';
    const grp = i => i <= 13 ? 'E' : i <= 28 ? 'M' : 'S', sk = strandOf(b, false), home = STRAND_EN[sk];
    const scores = BANK.map((e, i) => { if (subj && grp(i) !== subj) return [0, i]; const n = inds.filter(x => e[0].test(x)).length; return [n * 3 + (e === home ? 2 : 0) + (e[0].test(b.o1 || '') ? 1 : 0), i]; })
      .filter(x => x[0] >= 3).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const ESG = { 0: 'listen', 1: 'listen', 2: 'listen', 3: 'read', 5: 'read', 6: 'read', 7: 'read', 8: 'read', 9: 'read', 10: 'read', 11: 'write', 12: 'write', 13: 'write' };
    const fits = i => !ESG[i] || !['listen', 'read', 'write'].includes(sk) || ESG[i] === sk;
    let picks = scores.filter((x, j) => j === 0 || (x[0] >= 4 && fits(x[1]))).slice(0, 2).map(x => BANK[x[1]]);
    if (!picks.length) picks = [home || BANK[2]];
    const uniq = a => [...new Set(a)];
    const key3 = x => x.toLowerCase().replace(/[^a-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).join(' ');
    const indS = inds.slice(0, 6).map(x => third(x.replace(/\.$/, '')) + '.'), seen = new Set(indS.map(key3));
    const crit = uniq(indS.concat(picks.flatMap(p => p[2]).filter(x => !seen.has(key3(x))))).slice(0, 8);
    const proc = uniq(picks.flatMap(p => p[1])).slice(0, 7);
    const meth = uniq(picks.flatMap(p => p[3])).slice(0, 3);
    return {
      crit: crit.map(x => '• ' + x).join('\n') + '\nAchieved when the student does this independently in at least 4 out of 5 attempts, on 3 different days.',
      proc: proc.map(x => '• ' + x).join('\n') + '\n• Give short sessions (10–15 minutes), break tasks into small steps and praise every success.',
      meth: 'Daily in class and one-to-one.\n' + meth.map(x => '• ' + x).join('\n') + '\nProgress recorded every 2 weeks and shared with parents at the end of the term.'
    };
  }
  function genDV(b) {
    const lb = libGen(b); if (lb) return lb;
    const inds = lines(b.i1).concat(lines(b.i2)), all = inds.join(' ') + ' ' + (b.o1 || '');
    let picks = BANK_DV.filter(e => inds.some(x => e[0].test(x))).slice(0, 2);
    if (!picks.length) picks = BANK_DV.filter(e => e[0].test(all)).slice(0, 1);
    if (!picks.length) picks = [BANK_DV[6]];
    const uniq = a => [...new Set(a)];
    const crit = uniq(inds.slice(0, 6).map(x => x.replace(/[.،]$/, '') + '.').concat(picks.flatMap(p => p[2]))).slice(0, 8);
    const proc = uniq(picks.flatMap(p => p[1])).slice(0, 7);
    return {
      crit: crit.map(x => '- ' + x).join('\n') + '\nޖެހިޖެހިގެން 3 ސެޝަންގައި، 5 ފަހަރުން 4 ފަހަރު ދަރިވަރު އަމިއްލައަށް ރަނގަޅަށް ކުރުމުން ޙާޞިލުކޮށްފިކަމަށް ބެލޭނެއެވެ.',
      proc: proc.map(x => '- ' + x).join('\n') + '\n- ކުރު ސެޝަންތައް (10–15 މިނެޓު)، ފެންނަ އެހީ (ފޮޓޯ، ކާޑު)، ތައުރީފާއި އިނާމު ދިނުން.',
      meth: 'ވަން އޮން ވަން\nކުލާސް ގަޑީގައި\nކޮންމެ 2 ހަފްތާއަކު ކުރިއެރުން ލިޔެ، ޓާމް ނިމުމުން ބެލެނިވެރިންނާ ހިއްސާކުރުން.'
    };
  }
  function strandOf(b, dv) {
    const c = findOut(b.o1, b.i1, b.subj), st = (c && c.st) || '', t = st + ' ' + (b.subj || '') + ' ' + (b.o1 || '') + ' ' + (b.i1 || '');
    if (/^Listening/i.test(st)) return 'listen';
    if (/^Reading/i.test(st)) return 'read';
    if (/^Writing/i.test(st)) return 'write';
    if (/Process/i.test(st)) return 'process';
    if (/Chance|Data/i.test(st)) return 'data';
    if (/Measure|Shape|Geometry/i.test(st)) return 'measure';
    if (/Number|Algebra|Pattern/i.test(st)) return 'number';
    if (/science/i.test(b.subj || '')) return 'sci';
    if (/math/i.test(b.subj || '')) return 'number';
    return /writ|spell/i.test(t) ? 'write' : /read|phonic/i.test(t) ? 'read' : 'listen';
  }

  function autoFill(o) {
    try { embed(o); } catch (e) { }
    try {
      (o && o.outs || []).forEach(b => {
        if (!b) return;
        const raw = [b.i1, b.o1, b.i2, b.o2].map(x => String(x || '')).join('\n'); if (!raw.trim()) return;
        const dv = TH.test(b.i1 || b.o1 || b.i2 || b.o2 || '');
        if (b._ind === (dv ? 'dv:' : 'en:') + h(raw) && b._autoV === 4) return;
        const c1 = findOut(b.o1, b.i1, b.subj), c2 = b.o2 ? findOut(b.o2, b.i2, b.subj) : null;
        b.o1 = fmtOutcome(b.o1, c1, dv); if (b.o2) b.o2 = fmtOutcome(b.o2, c2, dv);
        b.i1 = letterInd(b.i1, dv); if (b.i2) b.i2 = letterInd(b.i2, dv);
        const ind = [b.i1, b.o1, b.i2, b.o2].map(x => String(x || '')).join('\n'), sig = (dv ? 'dv:' : 'en:') + h(ind);
        const fresh = b._ind !== sig && b._ind !== (dv ? 'dv:' : 'en:') + h(raw);
        if (!HAND) {
          const G = dv ? genDV(b) : genEN(b); b._auto = b._auto || {};
          ['crit', 'proc', 'meth'].forEach(k => {
            const t = String(b[k] || ''), wasAuto = b._auto[k] != null && b._auto[k] === h(t);
            if (!t.trim() || isOld(k, t) || wasAuto || (fresh && TH.test(t) !== dv)) { b[k] = G[k]; b._auto[k] = h(G[k]); }
          });
        }
        b._ind = sig; b._autoV = 4;
      });
    } catch (e) { console.warn('ICP Kit: automatic text', e); }
    return o;
  }

  /* ---------------- the ICP record ---------------- */
  function create(st, opt) {
    st = st || {}; opt = opt || {};
    const t = opt.teacher || {};
    const o = { kit: 1, term: 'Term 1', year: String(new Date().getFullYear()),
      info: { name: st.name || '', dob: st.dob || '', nid: st.nid || '', age: st.age || '', grade: st.grade || '', index: st.index || '', regProg: st.program || '', altProg: '', devDate: ymdNow() },
      medical: '', cats: {}, catOther: '', delays: {}, comp: {}, pres: {}, presX: [], outs: [], links: {}, env: '', mat: '', adult: '', method: '', assess: '', exam: '', olevel: '',
      prog: [{}, {}, {}], supp: [{}], dates: { ident: '', meet: '', impl: '', review: '' }, comment: '', team: [{ n: t.name || '', des: t.role || '', d: '' }, {}, {}, {}, {}],
      goals: [], goalPerson: {}, created: new Date().toISOString() };
    return o;
  }
  function norm0(o, opt) {
    o = o || create({}, opt);
    const D = create({}, opt);
    Object.keys(D).forEach(k => { if (o[k] == null) o[k] = D[k]; });
    ['cats', 'delays', 'comp', 'pres', 'links', 'dates', 'goalPerson', 'info'].forEach(k => { if (!o[k] || typeof o[k] !== 'object') o[k] = D[k]; });
    ['outs', 'presX', 'prog', 'supp', 'team', 'goals'].forEach(k => { if (!Array.isArray(o[k])) o[k] = D[k]; });
    if (!o.team.length) o.team = D.team; if (!o.prog.length) o.prog = [{}]; if (!o.supp.length) o.supp = [{}];
    return o;
  }

  /* chosen indicators → part 7 (measurable term outcomes). Blocks written by hand are kept. */
  const SYNC_DV = { crit: 'ޖެހިޖެހިގެން 3 ސެސަންގައި ދަރިވަރު އަމިއްލައަށް ހަވާލުކުރެވޭ މަސައްކަތް ރަނގަޅަށް ކުރުން.', proc: '- މުދައްރިސް ނަމޫނާ ދެއްކުން.\n- ދަރިވަރު ލައްވާ މުދައްރިސްގެ އެހީތެރިކަމާއެކު ކުރުވުން.\n- ދަރިވަރު އަމިއްލައަށް ކުރުން. މަސައްކަތު ކަރުދާސް ހަވާލުކުރުން.', meth: 'ވަން އޮން ވަން\nކުލާސް ގަޑީގައި' };
  const DEF = { crit: 'Achieves the indicator independently in 4 out of 5 attempts.', proc: 'Modelling, visual supports, hands-on materials, small steps with repetition and praise.', meth: 'Observation, checklist and work samples; reviewed every 2 weeks.' };
  const lines0 = v => String(v || '').split('\n').map(l => l.replace(/^[•\-\s]+/, '').replace(/^[a-zހ-ޥ][.)]\s*/i, '').trim()).filter(Boolean);
  function syncGoals(o, opt) {
    opt = opt || {};
    const person = opt.person || ((o.team || [])[0] || {}).n || '';
    const xs = [], seen = new Set();
    (o.goals || []).forEach(k => { const x = indOf(k); if (!x || seen.has(x.text)) return; seen.add(x.text); xs.push(x); });
    const goalTexts = new Set(xs.map(x => x.text.trim())), unk = (o.goals || []).some(k => !indOf(k));
    const oKey = t => String(t || '').replace(/^(Strand:[^\n]*\n)?(Sub-strand:[^\n]*\n)?(ދާއިރާ:[^\n]*\n)?/, '').replace(/^([^\s:]+): /, '$1 ').trim();
    const prev = {}; o.outs.forEach(b => { if (b.auto || b.o1) { const k = (b.subj || '') + '|' + oKey(b.o1); prev[k] = prev[k] || b; prev[k + '|' + (b.person || '')] = b; } });
    const keep = o.outs.filter(b => { if (b.auto) return unk && ![...lines0(b.i1), ...lines0(b.i2)].every(l => goalTexts.has(l)); const ls = [...lines0(b.i1), ...lines0(b.i2)]; const any = ls.length || String(b.o1 || '').trim() || String(b.o2 || '').trim(); if (!any) return false; return !(ls.length && ls.every(l => goalTexts.has(l))); });
    const blocks = [];
    SUBJ4.forEach(sj => {
      const mine = xs.filter(x => x.subj === sj), groups = [], gi = {};
      mine.forEach(x => {
        const otext = (x.code ? x.code + ' ' : '') + x.out, gl = x.g === 'Foundation' ? 'Foundation' : 'Grade ' + x.g, who = (o.goalPerson || {})[x.key] || '';
        const key = gl + '|' + otext + '|' + who;
        if (gi[key] == null) { gi[key] = groups.length; groups.push({ o: otext, gl, ind: [], who }); }
        groups[gi[key]].ind.push(x.text);
      });
      const per = (sj === 'Dhivehi' || HAND) ? 1 : 2;   // mainstream teacher page: one table per outcome
      groups.sort((a, b) => (a.who ? 1 : 0) - (b.who ? 1 : 0));
      for (let i = 0; i < groups.length; i += per) {
        const A = groups[i], B0 = per === 2 ? groups[i + 1] : null, B = B0 && B0.who === A.who ? B0 : null;
        if (per === 2 && B0 && !B) i--;
        const p = prev[sj + '|' + oKey(A.o) + '|' + (A.who || '')] || prev[sj + '|' + oKey(A.o)] || {}, dv = sj === 'Dhivehi';
        const b = { auto: 1, subj: sj, grade: A.gl, person: A.who || p.person || person, o1: A.o, i1: dv ? A.ind.join('\n') : A.ind.map(t => '• ' + t).join('\n'), o2: B ? B.o : '', i2: B ? B.ind.map(t => '• ' + t).join('\n') : '', no2: !B };
        ['crit', 'proc', 'meth'].forEach(k => { b[k] = (p[k] || '').trim() ? p[k] : HAND ? '' : (dv ? SYNC_DV[k] : DEF[k]); });
        if (p._auto) { b._auto = Object.assign({}, p._auto); b._autoV = p._autoV; }
        blocks.push(b);
      }
    });
    o.outs = keep.concat(blocks);
    o.updated = new Date().toISOString();
    return autoFill(o);
  }
  function addIndicators(o, keys, opt) {
    opt = opt || {}; o.goals = o.goals || []; o.goalPerson = o.goalPerson || {};
    (keys || []).forEach(k => { if (!indOf(k)) return; if (!o.goals.includes(k)) { o.goals.push(k); if (opt.person) o.goalPerson[k] = opt.person; } else if (opt.reassign && opt.person) o.goalPerson[k] = opt.person; });
    return syncGoals(o, opt);
  }
  function removeIndicator(o, key) { o.goals = (o.goals || []).filter(k => k !== key); if (o.goalPerson) delete o.goalPerson[key]; return syncGoals(o); }

  /* ---------------- Word file (official ICP form) ---------------- */
  let OPT = { school: '', logo: '' };
  let HAND = false;   // mainstream teacher page: criteria, procedures and method are typed by hand (no automatic text)
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
  const streamTo = async (bytes, S2) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S2)).arrayBuffer());
  async function unzip(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let e = u8.length - 22; while (e > 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {};
    for (let i = 0; i < n; i++) {
      const m = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u8.subarray(ds, ds + cs);
      out[name] = m === 0 ? raw.slice() : await streamTo(raw, new DecompressionStream('deflate-raw'));
    }
    return out;
  }
  async function zip(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const [name, data] of Object.entries(files)) {
      const nb = enc.encode(name), crc = CRC(data); let comp = data, m = 0;
      try { if (typeof CompressionStream === 'function') { comp = await streamTo(data, new CompressionStream('deflate-raw')); m = 8; } } catch (e) { comp = data; m = 0; }
      const h = new Uint8Array(30 + nb.length), hv = new DataView(h.buffer);
      hv.setUint32(0, 0x04034b50, true); hv.setUint16(4, 20, true); hv.setUint16(8, m, true); hv.setUint16(10, 0, true); hv.setUint16(12, 0x21, true); hv.setUint32(14, crc, true); hv.setUint32(18, comp.length, true); hv.setUint32(22, data.length, true); hv.setUint16(26, nb.length, true); h.set(nb, 30);
      const c = new Uint8Array(46 + nb.length), cv = new DataView(c.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(10, m, true); cv.setUint16(14, 0x21, true); cv.setUint32(16, crc, true); cv.setUint32(20, comp.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, nb.length, true); cv.setUint32(42, off, true); c.set(nb, 46);
      parts.push(h, comp); cen.push(c); off += h.length + comp.length;
    }
    const cl = cen.reduce((a, c) => a + c.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, cen.length, true); ev.setUint16(10, cen.length, true); ev.setUint32(12, cl, true); ev.setUint32(16, off, true);
    return new Blob([...parts, ...cen, end], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const kids = (el, ln) => [...el.childNodes].filter(n => n.nodeType === 1 && n.localName === ln);
  const fmtDate = v => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (v || ''); };
  function mkRun(doc, text, bold) {
    const r = doc.createElementNS(W, 'w:r'), rp = doc.createElementNS(W, 'w:rPr'), th = hasTh(text);
    const f = doc.createElementNS(W, 'w:rFonts'); ['ascii', 'hAnsi', 'cs'].forEach(a => f.setAttributeNS(W, 'w:' + a, th ? 'Faruma' : 'Arial')); rp.appendChild(f);
    if (bold) rp.appendChild(doc.createElementNS(W, 'w:b'));
    if (th) rp.appendChild(doc.createElementNS(W, 'w:rtl'));
    [['w:sz', th ? '22' : '20'], ['w:szCs', th ? '22' : '20']].forEach(([n, v]) => { const x = doc.createElementNS(W, n); x.setAttributeNS(W, 'w:val', v); rp.appendChild(x); });
    r.appendChild(rp); const t = doc.createElementNS(W, 'w:t'); t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve'); t.textContent = text; r.appendChild(t); return r;
  }
  function mkPara(doc, tmpl, text) {
    const p = doc.createElementNS(W, 'w:p'); const pp0 = tmpl && kids(tmpl, 'pPr')[0]; const pp = pp0 ? pp0.cloneNode(true) : doc.createElementNS(W, 'w:pPr');
    kids(pp, 'jc').forEach(x => x.remove()); kids(pp, 'bidi').forEach(x => x.remove());
    if (/^[^A-Za-z0-9]*[\u0780-\u07BF]/.test(text || '')) { const b = doc.createElementNS(W, 'w:bidi'); const anchor = kids(pp, 'spacing')[0] || kids(pp, 'ind')[0] || kids(pp, 'rPr')[0] || null; pp.insertBefore(b, kids(pp, 'pStyle')[0] ? kids(pp, 'pStyle')[0].nextSibling : pp.firstChild); void anchor; }
    p.appendChild(pp); if (text) (text.match(/[\u0780-\u07BF][\u0780-\u07BF\s،؟.,\-–]*|[^\u0780-\u07BF]+/g) || [text]).forEach(seg => p.appendChild(mkRun(doc, seg, medIsHead(text)))); return p;
  }
  function setCell(doc, tc, text, append) {
    if (text == null || String(text).trim() === '') return;
    const ps = kids(tc, 'p'), tmpl = ps[0] || null; const lines = String(text).replace(/\r/g, '').split('\n');
    if (!append) ps.forEach(p => p.remove());
    lines.forEach(l => tc.appendChild(mkPara(doc, tmpl, l)));
  }
  const cell = (tbl, r, c) => { const tr = kids(tbl, 'tr')[r]; return tr ? kids(tr, 'tc')[c] : null; };
  const fillRows = (doc, tbl, start, list, cols) => {
    let trs = kids(tbl, 'tr'); const need = start + list.length;
    while (trs.length < need) { const cp = trs[trs.length - 1].cloneNode(true); kids(cp, 'tc').forEach(tc => { kids(tc, 'p').forEach((p, i) => { if (i) p.remove(); else [...p.childNodes].filter(n => n.localName === 'r').forEach(n => n.remove()); }); }); tbl.appendChild(cp); trs = kids(tbl, 'tr'); }
    list.forEach((row, i) => cols.forEach((fn, c) => { const tc = cell(tbl, start + i, c); if (tc) setCell(doc, tc, fn(row)); }));
  };
  async function buildDocx(o) {
    const bin = Uint8Array.from(atob(root.ICPKIT_WORD_TEMPLATE), c => c.charCodeAt(0));
    const files = await unzip(bin), dec = new TextDecoder(), enc = new TextEncoder();
    let xml = dec.decode(files['word/document.xml']);
    const xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // header: term, school name, school logo
    xml = xml.replace('<w:t xml:space="preserve">TERM, </w:t>', `<w:t xml:space="preserve">${xe((o.term || 'Term 1').toUpperCase())}, </w:t>`).replace('<w:t>YEAR</w:t>', `<w:t>${xe(o.year || '')}</w:t>`);
    xml = xml.split('<w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US"/></w:rPr><w:t>School name</w:t>').join('<w:sz w:val="16"/><w:szCs w:val="16"/><w:lang w:val="en-US"/></w:rPr><w:t>School name</w:t>');
    xml = xml.split('<w:t>School name</w:t>').join(`<w:t xml:space="preserve">${xe(OPT.school || '')}</w:t>`);
    let logoOk = false;
    try {
      const LOGO = String(OPT.logo || '').replace(/^data:image\/png;base64,/, ''); if (!LOGO || /^data:/.test(LOGO)) throw new Error('no png logo');
      const lb = Uint8Array.from(atob(LOGO), c => c.charCodeAt(0));
      const dim = await new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth || 1, im.naturalHeight || 1]); im.onerror = () => res([1, 1]); im.src = 'data:image/png;base64,' + LOGO; });
      let cy = 520000, cx = Math.round(cy * dim[0] / dim[1]); if (cx > 800000) { cx = 800000; cy = Math.round(cx * dim[1] / dim[0]); }
      const drw = `<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="9001" name="School logo"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="9001" name="logo.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdIhsLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>`;
      const i1 = xml.indexOf('<w:t>School Logo</w:t>');
      if (i1 > 0) { xml = xml.slice(0, i1) + drw + xml.slice(i1 + 22); xml = xml.split('<w:t>School Logo</w:t>').join('<w:t></w:t>'); logoOk = true; }
      if (logoOk) {
        files['word/media/ihsaas_logo.png'] = lb;
        let rels = dec.decode(files['word/_rels/document.xml.rels']); rels = rels.replace('</Relationships>', '<Relationship Id="rIdIhsLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/ihsaas_logo.png"/></Relationships>'); files['word/_rels/document.xml.rels'] = enc.encode(rels);
        let ct = dec.decode(files['[Content_Types].xml']); if (!/Extension="png"/i.test(ct)) ct = ct.replace('<Default Extension="xml"', '<Default Extension="png" ContentType="image/png"/><Default Extension="xml"'); files['[Content_Types].xml'] = enc.encode(ct);
      }
    } catch (e) { }
    if (!logoOk) xml = xml.split('<w:t>School Logo</w:t>').join('<w:t></w:t>');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const body = doc.getElementsByTagNameNS(W, 'body')[0], T = kids(body, 'tbl');
    const I = o.info;
    [[0, 1, I.name], [0, 3, fmtDate(I.dob)], [1, 1, I.nid], [1, 3, I.age], [2, 1, I.grade], [2, 3, I.index]].forEach(([r, c, v]) => setCell(doc, cell(T[0], r, c), v));
    setCell(doc, cell(T[0], 3, 1), I.regProg); setCell(doc, cell(T[0], 4, 1), I.altProg); setCell(doc, cell(T[0], 5, 1), fmtDate(I.devDate));
    setCell(doc, cell(T[1], 0, 0), o.medical);
    CATS.forEach((_, i) => { const v = o.cats[i]; if (v === 'D') setCell(doc, cell(T[2], i + 1, 1), '✓'); if (v === 'S') setCell(doc, cell(T[2], i + 1, 2), '✓'); });
    setCell(doc, cell(T[2], 10, 0), o.catOther, true);
    DELAYS.forEach((_, i) => setCell(doc, cell(T[3], i + 1, 1), o.delays[i]));
    COMP.forEach((_, i) => setCell(doc, cell(T[4], i + 1, 1), o.comp[i]));
    PRES.forEach((_, i) => setCell(doc, cell(T[5], i + 1, 1), o.pres[i]));
    (o.presX || []).filter(x => x && ((x.n || '').trim() || (x.t || '').trim())).forEach(x => {
      const oth = kids(T[5], 'tr')[PRES.length]; if (!oth) return; const tr = oth.cloneNode(true);
      kids(tr, 'tc').forEach(tc => { kids(tc, 'p').forEach((pp, k) => { if (k) pp.remove(); else [...pp.childNodes].filter(n => n.localName === 'r').forEach(n => n.remove()); }); });
      T[5].insertBefore(tr, oth); const tcs = kids(tr, 'tc'); setCell(doc, tcs[0], x.n || 'Subject'); if (tcs[1]) setCell(doc, tcs[1], x.t || '');
    });
    const outs = o.outs.filter(x => x && [x.o1, x.i1, x.o2, x.i2, x.crit, x.proc, x.meth, x.grade].some(v => (v || '').trim()));
    const base = T[7], clean = base.cloneNode(true); let last = base;
    outs.forEach((x, i) => {
      const t = i === 0 ? base : clean.cloneNode(true);
      if (i) { const gap = doc.createElementNS(W, 'w:p'); last.parentNode.insertBefore(gap, last.nextSibling); gap.parentNode.insertBefore(t, gap.nextSibling); }
      setCell(doc, cell(t, 0, 0), x.subj, true); setCell(doc, cell(t, 0, 1), x.grade, true); setCell(doc, cell(t, 0, 2), x.person, true);
      ['o1', 'i1', 'o2', 'i2', 'crit', 'proc', 'meth'].forEach((k, r) => setCell(doc, cell(t, r + 1, 1), x[k]));
      last = t;
    });
    LINKS.forEach((_, i) => setCell(doc, cell(T[8], 1, i), o.links[i]));
    setCell(doc, cell(T[9], 0, 0), o.env); setCell(doc, cell(T[10], 1, 0), o.mat); setCell(doc, cell(T[10], 1, 1), o.adult);
    setCell(doc, cell(T[11], 0, 1), o.method); setCell(doc, cell(T[11], 1, 1), o.assess, true); setCell(doc, cell(T[11], 2, 1), o.exam, true); setCell(doc, cell(T[11], 3, 1), o.olevel, true);
    const pr = o.prog.filter(filled); if (pr.length) fillRows(doc, T[12], 1, pr, [r => r.p, r => r.s, r => r.w, r => r.t, r => r.l, r => fmtDate(r.d)]);
    const sp = o.supp.filter(filled); if (sp.length) fillRows(doc, T[13], 1, sp, [r => r.t, r => r.time, r => r.dur]);
    ['ident', 'meet', 'impl', 'review'].forEach((k, r) => setCell(doc, cell(T[14], r, 1), fmtDate(o.dates[k])));
    setCell(doc, cell(T[15], 0, 0), o.comment, true);
    const tm = o.team.filter(x => (x.n || '').trim()); if (tm.length) fillRows(doc, T[16], 2, tm, [r => r.n, r => r.des, () => '', r => fmtDate(r.d)]);
    /* signatures drawn in the app go into the Signature column */
    try {
      const sigs = tm.map((r, i) => [r, i]).filter(([r]) => r.sig && /^data:image\/png;base64,/.test(r.sig));
      if (sigs.length) {
        let rels = dec.decode(files['word/_rels/document.xml.rels']), ct = dec.decode(files['[Content_Types].xml']);
        if (!/Extension="png"/i.test(ct)) ct = ct.replace('<Default Extension="xml"', '<Default Extension="png" ContentType="image/png"/><Default Extension="xml"');
        for (const [r, i] of sigs) {
          const id = 'rIdIhsSig' + i, nm = 'media/ihs_sig' + i + '.png';
          files['word/' + nm] = Uint8Array.from(atob(r.sig.split(',')[1]), c => c.charCodeAt(0));
          rels = rels.replace('</Relationships>', `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${nm}"/></Relationships>`);
          const dim = await new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth || 3, im.naturalHeight || 1]); im.onerror = () => res([3, 1]); im.src = r.sig; });
          let cy = 330000, cx = Math.round(cy * dim[0] / dim[1]); if (cx > 1400000) { cx = 1400000; cy = Math.round(cx * dim[1] / dim[0]); }
          const xmlP = `<w:p xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${9100 + i}" name="Signature ${i + 1}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${9100 + i}" name="sig${i}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
          const frag = new DOMParser().parseFromString(xmlP, 'application/xml').documentElement;
          const tc = cell(T[16], 2 + i, 2); if (tc) { kids(tc, 'p').forEach(pp => pp.remove()); tc.appendChild(doc.importNode(frag, true)); }
        }
        files['word/_rels/document.xml.rels'] = enc.encode(rels); files['[Content_Types].xml'] = enc.encode(ct);
      }
    } catch (e) { console.warn('signature', e); }
    let out = new XMLSerializer().serializeToString(doc);
    if (!/^<\?xml/.test(out)) out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + out;
    files['word/document.xml'] = enc.encode(out);
    return zip(files);
  }

  /* ---------------- pages: preview, PDF, print ---------------- */
  const ICSS = `.ip{width:794px;height:1123px;box-sizing:border-box;padding:46px 48px 64px;position:relative;background:#fff;color:#111;font-family:Arial,Helvetica,sans-serif;font-size:11.5px;line-height:1.35;overflow:hidden}
.ip .dv,.ip [dir=rtl],.ip .dv *{font-family:IhsFaruma,Faruma,WSThaana,'MV Boli',sans-serif}
.ip .hd{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px}.ip .hd h1{margin:0;color:#215868;font-size:19px;font-weight:700}.ip .hd .t{color:#2E74B5;font-size:13px;margin-top:3px}
.ip .hd .sc{text-align:center;font-size:10px;max-width:150px}.ip .hd img{width:58px;height:58px;object-fit:contain;display:block;margin:0 auto 3px}
.ip .h2{text-align:center;font-weight:700;font-size:13px;margin:16px 0 1px}.ip .h2d{text-align:center;font-size:13.5px;direction:rtl}.ip .h2i{text-align:center;font-style:italic;font-size:10px;color:#333;margin-bottom:5px}
.ip .r{display:grid;border:1px solid #444;margin-top:-1px}.ip .r>div{padding:5px 6px;border-left:1px solid #444;min-height:18px;white-space:pre-wrap;word-break:break-word}.ip .r>div:first-child{border-left:0}
.ip .r .l{background:#EAF4F6;font-weight:700}.ip .r .l small{display:block;font-weight:400;font-size:11.5px;direction:rtl;text-align:left}
.ip .r.h>div{background:#EAF4F6;font-weight:700}.ip .v{font-size:11.5px}.ip .ck{text-align:center;font-size:15px;font-weight:700}
.ip .gap{height:12px}.ip .ft{position:absolute;left:48px;right:48px;bottom:26px;display:flex;justify-content:space-between;font-size:9.5px;color:#555;border-top:1px solid #ccc;padding-top:4px}`;
  const vv = t => { t = String(t == null ? '' : t); return `<div class="v" ${/^[^A-Za-z0-9]*[ހ-޿]/.test(t) ? 'dir="rtl" style="text-align:right"' : ''}>${E(t)}</div>`; };
  const lab = (en, dv) => `<div class="l">${E(en)}${dv ? `<small class="dv">${E(dv)}</small>` : ''}</div>`;
  const row = (cols, cells, cls) => `<div class="r ${cls || ''}" style="grid-template-columns:${cols}">${cells.join('')}</div>`;
  function icpBlocks(o) {
    const I = o.info, B = [];
    const H = (en, dv, it) => B.push({ h: 1, html: `<div class="h2">${E(en)}</div>${dv ? `<div class="h2d dv">${E(dv)}</div>` : ''}${it ? `<div class="h2i">${E(it)}</div>` : ''}` });
    const R = (cols, cells, cls) => B.push({ html: row(cols, cells, cls) });
    B.push({ html: `<div class="hd"><div><h1>INDIVIDUALIZED CURRICULUM PLAN</h1><div class="t">${E((o.term || '').toUpperCase())}, ${E(o.year || '')}</div></div><div class="sc">${OPT.logo ? `<img src="${E(OPT.logo)}" alt=""/>` : ''}${E(OPT.school || '')}</div></div>` });
    const c4 = '22% 28% 22% 28%';
    R(c4, [lab('Student name', 'ދަރިވަރުގެ ނަން'), vv(I.name), lab('Date of Birth', 'އުފަން ތާރީޚް'), vv(fmtDate(I.dob))]);
    R(c4, [lab('NID', 'އައިޑީ ނަންބަރު'), vv(I.nid), lab('Age', 'އުމުރު'), vv(I.age)]);
    R(c4, [lab('Present Grade', 'މިހާރު ހުރި ގްރޭޑް'), vv(I.grade), lab('Index', 'އިންޑެކްސް'), vv(I.index)]);
    R('72% 28%', [lab('Registered Inclusive Education Program'), vv(I.regProg)]);
    R('72% 28%', [lab('Alternative Inclusive Education Program / Inclusion Support Program'), vv(I.altProg)]);
    R('72% 28%', [lab('ICP Developed Date', 'އައިސީޕީ ހެދުނު ތާރީޚް'), vv(fmtDate(I.devDate))]);
    H('Medical alerts, background and history', 'ދަރިވަރާއި ގުޅޭގޮތުން ފާހަގަކުރެވޭ މުހިއްމު ކަންކަން', '(Any medical alerts/medications, family history or background information)');
    R('100%', [`<div style="min-height:70px">${String(o.medical || '').split('\n').map(l => medIsHead(l) ? `<div class="v" style="font-weight:700;margin-top:6px">${E(l.trim())}</div>` : /^\s*•/.test(l) ? `<div class="v" dir="auto" style="padding-left:14px;text-indent:-10px">${E(l.trim())}</div>` : vv(l)).join('')}</div>`]);
    H('Categories of Complex Learning Profile', 'ޝާމިލުކުރުމުގެ ގިންތިތައް', '(The areas identified through reports, assessments and observations)');
    R('56% 18% 26%', [lab('Details'), lab('Diagnosed'), lab('Suspected (through referral by inclusion committee)')]);
    CATS.forEach((c, i) => R('56% 18% 26%', [`<div>${E(c[0])}${c[1] ? `<small class="dv" style="display:block;font-size:10px">${E(c[1])}</small>` : ''}${i === 9 && o.catOther ? `<div>${E(o.catOther)}</div>` : ''}</div>`, `<div class="ck">${o.cats[i] === 'D' ? '✓' : ''}</div>`, `<div class="ck">${o.cats[i] === 'S' ? '✓' : ''}</div>`]));
    H('Identified developmental delays', 'ހެދިބޮޑުވުމުގައި ފާހަގަކުރެވިފައިވާ ލަސްކަން', '(Any delays related to development and learning)');
    R('24% 76%', [lab('Developmental Areas', 'ހެދިބޮޑުވުމުގެ ދާއިރާތައް'), lab('Describe the delays')]);
    DELAYS.forEach((d, i) => R('24% 76%', [lab(d[0], d[1]), `<div style="min-height:46px">${vv(o.delays[i])}</div>`]));
    H('Student skills, strengths & interest', 'ދަރިވަރުގެ ހުނަރާއި ގާބިލުކަން އަދި ޝައުޤު');
    R('34% 66%', [lab('Key Competencies', 'މައިގަނޑު ގާބިލިއްޔަތުތައް'), lab('Skills / Strength / Interest')]);
    COMP.forEach((d, i) => R('34% 66%', [lab(d[0], d[1]), `<div style="min-height:30px">${vv(o.comp[i])}</div>`]));
    H('Present levels of educational performance', 'ތަޢުލީމީ ފެންވަރު މިހާރު ހުރި މިންވަރު');
    R('24% 76%', [lab('Key learning areas', 'އުނގެނުމުގެ ދާއިރާތައް'), lab('Specify areas')]);
    const PXL = (o.presX || []).filter(x => x && ((x.n || '').trim() || (x.t || '').trim()));
    PRES.slice(0, 5).forEach((d, i) => R('24% 76%', [lab(d[0], d[1]), `<div style="min-height:46px">${vv(o.pres[i])}</div>`]));
    PXL.forEach(x => R('24% 76%', [lab(x.n || 'Subject'), `<div style="min-height:46px">${vv(x.t)}</div>`]));
    R('24% 76%', [lab(PRES[5][0], PRES[5][1]), `<div style="min-height:46px">${vv(o.pres[5])}</div>`]);
    H('Measurable term outcomes', 'ޓާމަށް ކަނޑައެޅޭ ލަނޑުދަނޑިތައް');
    const outs = o.outs.filter(x => x && [x.o1, x.i1, x.o2, x.i2].some(v => (v || '').trim()));
    (outs.length ? outs : [{}]).forEach((x, n) => {
      if (n) B.push({ html: '<div class="gap"></div>' });
      R('30% 38% 32%', [`<div class="l">Subject<small class="dv">މާއްދާ</small><div style="font-weight:400">${E(x.subj || '')}</div></div>`, `<div class="l">Outcome derived Grade<div style="font-weight:400">${E(x.grade || '')}</div></div>`, `<div class="l">Responsible person<div style="font-weight:400">${E(x.person || '')}</div></div>`]);
      // rows left empty are left out of the PDF (a blank form keeps every row for writing by hand)
      OF.forEach(([k, l, d]) => { if (outs.length && !String(x[k] == null ? '' : x[k]).trim()) return; R('30% 70%', [lab(l, d), `<div style="min-height:${/^i/.test(k) ? 40 : 26}px">${vv(x[k])}</div>`]); });
    });
    H('Links of checklists for grade level subjects');
    R('repeat(6,1fr)', LINKS.map(l => `<div class="l" style="text-align:center">${E(l)}</div>`), 'h');
    R('repeat(6,1fr)', LINKS.map((_, i) => `<div style="min-height:30px">${vv(o.links[i])}</div>`));
    H('Accessible Learning Support', 'އުނގެނުމަށް ބޭނުންވާ އިތުރު އެހީތެރިކަން');
    B.push({ html: '<div style="font-weight:700;margin:6px 0 3px">1. Accessible Learning Environment</div>' }); R('100%', [`<div style="min-height:40px">${vv(o.env)}</div>`]);
    B.push({ html: '<div style="font-weight:700;margin:8px 0 3px">2. Accessible Learning Resources</div>' }); R('50% 50%', [lab('Learning materials', 'އުނގެނުމަށް ބޭނުންވާނެ ތަކެތި'), lab('Adult support', 'ބޮޑުމީހެއްގެ އެހީ')]); R('50% 50%', [`<div style="min-height:40px">${vv(o.mat)}</div>`, vv(o.adult)]);
    B.push({ html: '<div style="font-weight:700;margin:8px 0 3px">3. Specially Designed Instructions</div>' });
    R('28% 72%', [lab('Methodology / delivery of instruction'), `<div style="min-height:36px">${vv(o.method)}</div>`]);
    R('28% 72%', [lab('Assessment / Test Modification'), `<div><b>Assessments:</b> ${vv(o.assess)}<b>School Exam:</b> ${vv(o.exam)}<b>Exam / O’Level access arrangement:</b> ${vv(o.olevel)}</div>`]);
    H('Details of Inclusive Education Program');
    const c6 = '18% 16% 16% 14% 18% 18%'; R(c6, ['Program', 'Subject', 'Weekly/Daily', 'Time', 'Location', 'Initiation date'].map(x => `<div>${E(x)}</div>`), 'h');
    const pr = o.prog.filter(filled); (pr.length ? pr : [{}, {}]).forEach(r => R(c6, [vv(r.p), vv(r.s), vv(r.w), vv(r.t), vv(r.l), vv(fmtDate(r.d))]));
    H('Supplementary services'); R('50% 25% 25%', ['Type of Support & service provider', 'Time', 'Duration'].map(x => `<div>${E(x)}</div>`), 'h');
    const sp = o.supp.filter(filled); (sp.length ? sp : [{}]).forEach(r => R('50% 25% 25%', [vv(r.t), vv(r.time), vv(r.dur)]));
    B.push({ html: '<div class="gap"></div>' });
    [['Student was identified on', 'ident'], ['Date of ICP meeting', 'meet'], ['Date of ICP to be implemented', 'impl'], ['Date to be review', 'review']].forEach(([l, k]) => R('40% 60%', [lab(l), vv(fmtDate(o.dates[k]))]));
    B.push({ html: '<div class="gap"></div>' }); R('100%', [`<div><b>Overall comment</b><div style="min-height:50px">${vv(o.comment)}</div></div>`]);
    H('ICP team participants', 'އައިސީޕީ ޓީމުގެ ބައިވެރިން');
    R('34% 26% 20% 20%', ['Name', 'Designation', 'Signature', 'Date'].map(x => `<div>${E(x)}</div>`), 'h');
    const tm = o.team.filter(x => (x.n || '').trim()); (tm.length ? tm : [{}, {}, {}]).concat([{}, {}, {}, {}, {}].slice(0, Math.max(0, 5 - tm.length))).forEach(r => R('34% 26% 20% 20%', [vv(r.n), vv(r.des), r.sig && /^data:image\/png;base64,/.test(r.sig) ? `<div style="display:flex;align-items:center;justify-content:center"><img src="${r.sig}" alt="Signature" style="display:block;height:30px;max-width:100%;object-fit:contain"></div>` : '<div style="height:22px"></div>', vv(fmtDate(r.d))]));
    return B;
  }
  function icpPages(o) {
    const B = icpBlocks(o);
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:-9999px;top:0;width:794px;visibility:hidden';
    box.innerHTML = `<style>${ICSS}</style><div class="ip" style="height:auto;padding-top:0;padding-bottom:0">${B.map(b => `<div class="blk">${b.html}</div>`).join('')}</div>`; document.body.appendChild(box);
    const hs = [...box.querySelectorAll('.blk')].map(el => el.getBoundingClientRect().height); box.remove();
    const MAX = 1123 - 46 - 70, pages = [[]]; let used = 0;
    B.forEach((b, i) => { const h = hs[i] - (B[i - 1] && !b.h && !B[i - 1].h ? 1 : 0); const need = b.h ? h + (hs[i + 1] || 0) + (B[i + 2] && !B[i + 2].h ? hs[i + 2] : 0) : h; if (used + need > MAX && pages[pages.length - 1].length) { pages.push([]); used = 0; } pages[pages.length - 1].push(b.html); used += h; });
    return pages.map((p, i) => `<div class="ip">${p.join('')}<div class="ft"><span>Individualized Curriculum Plan · ${E((o.info || {}).name || '')}</span><span>${i + 1} | Page</span></div></div>`);
  }

  const xhtml = s => { try { const d = new DOMParser().parseFromString('<div>' + s + '</div>', 'text/html'); return new XMLSerializer().serializeToString(d.body.firstChild).replace(/^<div[^>]*>/, '').replace(/<\/div>$/, ''); } catch (e) { return s; } };
  function wsJpeg(html) {
    return new Promise((resolve, reject) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="794" height="1123"><foreignObject x="0" y="0" width="794" height="1123"><div xmlns="http://www.w3.org/1999/xhtml"><style>${FONT_CSS()}</style>${xhtml(html)}</div></foreignObject></svg>`;
      const img = new Image();
      const slow = () => reject(new Error('This browser cannot draw the page for the PDF.'));
      img.onload = () => { try { const cv = document.createElement('canvas'); cv.width = 1588; cv.height = 2246; const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height); ctx.getImageData(0, 0, 1, 1); cv.toBlob(async b => { if (!b) return slow(); resolve({ bytes: new Uint8Array(await b.arrayBuffer()), w: cv.width, h: cv.height }); }, 'image/jpeg', 0.9); } catch (e) { slow(); } };
      img.onerror = () => slow();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  function a4Pdf(images) {
    const enc = new TextEncoder(), parts = [], offsets = []; let pos = 0;
    const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; };
    const obj = (n, body) => { offsets[n] = pos; push(`${n} 0 obj\n`); push(body); push('\nendobj\n'); };
    const n = images.length, total = 3 + 3 * n;
    push('%PDF-1.4\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${images.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] /Count ${n} >>`);
    images.forEach((im, i) => {
      const pN = 3 + 3 * i, cN = 4 + 3 * i, iN = 5 + 3 * i;
      obj(pN, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im${i} ${iN} 0 R >> >> /Contents ${cN} 0 R >>`);
      const c = `q 595.28 0 0 841.89 0 0 cm /Im${i} Do Q`; obj(cN, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
      offsets[iN] = pos; push(`${iN} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`); push(im.bytes); push('\nendstream\nendobj\n');
    });
    const xp = pos; let xr = `xref\n0 ${total}\n0000000000 65535 f \n`; for (let k = 1; k < total; k++) xr += String(offsets[k]).padStart(10, '0') + ' 00000 n \n';
    push(xr + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xp}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  const FONT_CSS = () => root.ICPKIT_THAANA_FONT ? `@font-face{font-family:'IhsFaruma';src:url(${root.ICPKIT_THAANA_FONT}) format('woff');font-weight:400}` : '';
  const schName = opt => { const s = opt && opt.school; return typeof s === 'string' ? s : (s && s.name) || ''; };
  const withOpt = (opt, fn) => { const keep = OPT; OPT = { school: schName(opt), logo: (opt && opt.school && opt.school.logo) || (opt && opt.logo) || '' }; try { return fn(); } finally { OPT = keep; } };
  const fileName = o => ('ICP ' + String((o.info || {}).name || 'student').replace(/[^\w\s.-]/g, '').trim() + ' ' + (o.term || '') + ' ' + (o.year || '')).trim();
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  async function toWord(o, opt) { if (!root.ICPKIT_WORD_TEMPLATE) throw new Error('Load icp-word-template.js to make Word files.'); o = norm0(o); const keep = OPT; OPT = { school: schName(opt), logo: (opt && opt.school && opt.school.logo) || '' }; try { return await buildDocx(o); } finally { OPT = keep; } }
  function pages(o, opt) { o = norm0(o); return withOpt(opt, () => icpPages(o)); }
  async function toPdf(o, opt) { const P = pages(o, opt), imgs = []; for (const p of P) imgs.push(await wsJpeg(`<style>${ICSS}</style>${p}`.replace(/<br>/g, '<br/>'))); return a4Pdf(imgs); }
  function print(o, opt) {
    const P = pages(o, opt), w = window.open('', '_blank'); if (!w) { alert('Allow pop-ups to print, or use Download PDF.'); return; }
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${E(fileName(o))}</title><style>@page{size:A4;margin:0}body{margin:0}${FONT_CSS()}${ICSS}.ip{page-break-after:always}</style></head><body>${P.join('')}<script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close();
  }

  /* ---------------- the editor ---------------- */
  const CSS = `
.ick{--n:#1E3A8A;--n2:#2D4FB0;--bg:#F3F6FB;--ln:#DCE3EF;--mu:#5B6B85;--ok:#16A34A;--rd:#DC2626;font-family:Inter,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;font-size:15px;line-height:1.45;max-width:880px;margin:0 auto}
.ick *{box-sizing:border-box}.ick button{font:inherit;cursor:pointer}
.ick .dv,.ick [dir=rtl]{font-family:IhsFaruma,Faruma,'Noto Sans Thaana','MV Boli',sans-serif}
.ick i.dv{display:block;font-style:normal;font-size:13px;color:var(--mu);direction:rtl;text-align:left;line-height:1.8}
.ick-hero{background:linear-gradient(135deg,var(--n),var(--n2));color:#fff;border-radius:22px;padding:18px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.ick-hero .nm{font-size:20px;font-weight:800;line-height:1.2}.ick-hero small{opacity:.85}.ick-ring{margin-left:auto;width:72px;height:72px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#fff calc(var(--v)*1%),rgba(255,255,255,.22) 0);position:relative}.ick-ring>div{width:58px;height:58px;border-radius:50%;background:var(--n);display:grid;place-items:center;text-align:center;line-height:1}.ick-ring b{font-size:17px}.ick-ring small{font-size:10px;display:block}
.ick-act{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;width:100%;margin-top:6px}.ick-act button{border:0;border-radius:14px;background:rgba(255,255,255,.14);color:#fff;padding:9px 4px;font-size:12.5px;font-weight:700}.ick-act button b{display:block;font-size:15px}
.ick-btn{border:0;border-radius:14px;background:var(--n);color:#fff;font-weight:700;padding:12px 16px;min-height:46px}.ick-btn.g{background:#fff;color:var(--n);border:1.5px solid var(--ln)}.ick-btn.sm{min-height:34px;padding:6px 12px;font-size:13.5px;border-radius:11px}.ick-btn.w{width:100%}.ick-btn[disabled]{opacity:.45;cursor:default}
.ick-note{background:#EEF3FF;border:1px solid #CFDBF7;color:#1E3A8A;border-radius:14px;padding:11px 13px;font-size:13.5px;margin:12px 0}
.ick-s{background:#fff;border:1px solid var(--ln);border-radius:18px;margin:10px 0;overflow:hidden}.ick-s>summary{list-style:none;display:flex;align-items:center;gap:12px;padding:14px 16px;cursor:pointer}.ick-s>summary::-webkit-details-marker{display:none}
.ick-s .n{width:30px;height:30px;border-radius:10px;background:#EEF2FA;color:var(--n);display:grid;place-items:center;font-weight:800;flex:none}.ick-s .n.ok{background:#DCFCE7;color:var(--ok)}.ick-s summary b{display:block}.ick-s .ch{margin-left:auto;color:var(--mu);transition:transform .2s}.ick-s[open] .ch{transform:rotate(90deg)}
.ick-b{padding:2px 16px 16px}
.ick-f{display:block;margin-top:10px}.ick-f>span{display:block;font-size:13px;font-weight:700;color:#334155;margin-bottom:4px}.ick-f i.dv{font-weight:400}
.ick input,.ick select,.ick textarea{width:100%;border:1.5px solid var(--ln);border-radius:12px;padding:10px 12px;font:inherit;font-size:16px;background:#fff;color:#0F172A}.ick textarea{min-height:84px;resize:vertical}.ick input:focus,.ick textarea:focus,.ick select:focus{outline:0;border-color:var(--n2);box-shadow:0 0 0 3px rgba(45,79,176,.15)}
.ick-g2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px;align-items:end}.ick-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 10px;align-items:end}@media(max-width:560px){.ick-g3{grid-template-columns:minmax(0,1fr)}}@media(max-width:480px){.ick-g2{grid-template-columns:minmax(0,1fr)}}.ick input,.ick select,.ick textarea{box-sizing:border-box;min-width:0;max-width:100%}.ick input[type=date]{-webkit-appearance:none;appearance:none;display:block;min-height:46px;line-height:1.3;text-align:left}.ick input[type=date]::-webkit-date-and-time-value{text-align:left}.ick-f{min-width:0}
.ick-cats{display:grid;gap:8px;margin-top:10px}.ick-cat{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;border:1.5px solid var(--ln);border-radius:14px;background:#fff;padding:10px 12px}.ick-cat em{font-style:normal;font-size:12.5px;font-weight:800;color:var(--mu)}.ick-cat.D{border-color:var(--n);background:#EEF3FF}.ick-cat.D em{color:var(--n)}.ick-cat.S{border-color:#D97706;background:#FFF7E6}.ick-cat.S em{color:#B45309}
.ick-out{border:1.5px solid var(--ln);border-radius:16px;padding:12px;margin:12px 0;background:#FBFCFE}.ick-out .hd{display:flex;gap:8px;align-items:flex-start}.ick-out .hd b{flex:1}.ick-out .hd small{display:block;font-weight:400;color:var(--mu);font-size:12.5px}
.ick-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.ick-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid #C7D2EA;background:#EEF3FF;color:#1E3A8A;border-radius:99px;padding:4px 6px 4px 10px;font-size:12.5px;max-width:100%}.ick-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px}.ick-chip button{border:0;background:#FDECEC;color:var(--rd);border-radius:50%;width:22px;height:22px;line-height:1;padding:0}
.ick-pick{display:flex;gap:12px;align-items:center;width:100%;text-align:left;border:1.5px dashed #9DB2E0;background:#F5F8FF;border-radius:16px;padding:12px;margin:10px 0}.ick-pick>b{width:36px;height:36px;border-radius:12px;background:var(--n);color:#fff;display:grid;place-items:center;font-size:20px;flex:none}.ick-pick small{display:block;color:var(--mu);font-size:12.5px}
.ick-row{position:relative;border:1px solid var(--ln);border-radius:14px;padding:4px 10px 10px;margin:8px 0}.ick-x{position:absolute;top:6px;right:6px;border:0;background:#FDECEC;color:var(--rd);width:28px;height:28px;border-radius:9px}
.ick-sub{font-weight:800;margin:14px 0 4px}.ick-arm{background:var(--rd)!important;color:#fff!important;border-color:var(--rd)!important}
.ick-sg{border:1px solid var(--ln);border-radius:14px;padding:10px 12px;margin-top:12px}.ick-sg h4{margin:0 0 6px}.ick-sg .r{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #EEF2F7}.ick-sg .r:first-of-type{border-top:0}.ick-sg .who{flex:1}.ick-sg .who small{display:block;color:var(--mu);font-size:12px}.ick-sg img{height:40px;max-width:160px;object-fit:contain;background:#fff;border:1px solid var(--ln);border-radius:8px}
.ick-pad{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.5);display:flex;align-items:flex-end;justify-content:center}.ick-pad .bx{background:#fff;width:100%;max-width:560px;border-radius:22px 22px 0 0;padding:16px}.ick-pad .cv{position:relative;border:1.5px dashed #9DB2E0;border-radius:16px;margin:10px 0;touch-action:none}.ick-pad canvas{display:block;width:100%;height:200px}.ick-pad .ln{position:absolute;left:18px;right:18px;bottom:44px;border-bottom:1.5px solid #CBD5E1;pointer-events:none}.ick-pad .bt{display:grid;grid-template-columns:1fr 1fr 2fr;gap:8px}
.ick-pk-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}.ick-seg{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.ick-seg button,.ick-gr button,.ick-tabs button{border:1.5px solid var(--ln);background:#fff;border-radius:12px;padding:9px 4px;font-weight:700;color:#334155}.ick-seg button.on,.ick-gr button.on,.ick-tabs button.on{background:var(--n);border-color:var(--n);color:#fff}
.ick-gr{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:8px}.ick-gr .lk{opacity:.45;background:#F1F5F9}.ick-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}
.ick-lockn{font-size:12.5px;color:var(--mu);margin-top:6px}.ick-q{margin-top:10px}
.ick-st{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--mu);margin:16px 2px 6px}
.ick-o{border:1px solid var(--ln);border-radius:14px;background:#fff;margin:6px 0;overflow:hidden}.ick-o.has{border-color:#93A9DE}.ick-oh{display:flex;gap:10px;width:100%;text-align:left;border:0;background:none;padding:11px 12px;align-items:flex-start}.ick-oh b{color:var(--n);font-size:12.5px;flex:none;min-width:54px}.ick-oh span{flex:1;font-size:14px}.ick-oh em{font-style:normal;font-size:12px;color:var(--mu);font-weight:700}
.ick-is{padding:0 10px 10px;display:grid;gap:6px}.ick-ind{display:flex;gap:10px;text-align:left;border:1.5px solid var(--ln);background:#fff;border-radius:12px;padding:9px 10px;align-items:flex-start;font-size:14px}.ick-ind i{width:22px;height:22px;border-radius:7px;border:1.5px solid #9DB2E0;flex:none;display:grid;place-items:center;font-style:normal;color:#fff;font-size:13px}.ick-ind.on{border-color:var(--n);background:#EEF3FF}.ick-ind.on i{background:var(--n);border-color:var(--n)}.ick-ind.lk{opacity:.5}
.ick-bar{position:sticky;bottom:10px;margin-top:14px;background:#0F172A;color:#fff;border-radius:16px;padding:10px 10px 10px 16px;display:flex;align-items:center;gap:10px;box-shadow:0 10px 30px rgba(15,23,42,.3)}.ick-bar span{flex:1}.ick-bar .ick-btn{background:#fff;color:#0F172A}
.ick-pv-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.ick-pv-bar span{flex:1;color:var(--mu)}.ick-pv{display:grid;gap:12px}.ick-pv .pg{overflow:hidden;box-shadow:0 2px 12px rgba(15,23,42,.12);background:#fff}.ick-pv .pg>div{transform-origin:0 0;width:794px}
.ick-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0F172A;color:#fff;padding:10px 16px;border-radius:12px;z-index:2147483600;font:600 14px/1.3 Inter,-apple-system,sans-serif;max-width:90vw}
.ick-empty{color:var(--mu);padding:14px;text-align:center}`;
  function injectCss() { if (document.getElementById('icpkit-css')) return; const s = document.createElement('style'); s.id = 'icpkit-css'; s.textContent = FONT_CSS() + CSS; document.head.appendChild(s); }
  function toast(m) { document.querySelectorAll('.ick-toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'ick-toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
  const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? '' : a[k], o);
  const setP = (o, p, v) => { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach((k, i) => { if (a[k] == null) a[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; a = a[k]; }); a[ks[ks.length - 1]] = v; };

  function mount(el, opt) {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) throw new Error('ICP Kit: element not found');
    opt = Object.assign({ school: {}, teacher: {}, student: {} }, opt || {});
    injectCss(); HAND = !!opt.handText;
    learn(opt.icp); let o = norm0(opt.icp || create(opt.student, opt), opt);
    if (o.goals.length && !o.outs.some(b => b.auto)) syncGoals(o, { person: opt.teacher.name });
    autoFill(o);
    const U = { view: 'form', pk: null, arm: '', open: {}, typed: {} };
    let chT = null;
    const changed = () => { clearTimeout(chT); chT = setTimeout(() => { autoFill(o); if (opt.onChange) opt.onChange(o); if (opt.share && opt.share.changed) opt.share.changed(o); }, 400); };
    const school = () => ({ name: opt.school.name || '', logo: opt.school.logo || '' });

    const F = (path, label, dv, kind) => { const v = getP(o, path) || ''; const lab = `<span>${E(label)}${dv ? `<i class="dv">${E(dv)}</i>` : ''}</span>`;
      if (Array.isArray(kind)) {   // choose from a list, or type your own
        if (U.typed[path] || (v && !kind.includes(v))) return `<label class="ick-f">${lab}<span style="display:flex;gap:6px"><input data-f="${path}" dir="auto" value="${E(v)}" placeholder="Type here" style="flex:1;min-width:0"><button class="ick-btn g sm" data-k="pickList" data-v="${path}" title="Choose from the list">☰ List</button></span></label>`;
        return `<label class="ick-f">${lab}<select data-f="${path}"><option value="">— Choose —</option>${kind.map(x => `<option ${v === x ? 'selected' : ''}>${E(x)}</option>`).join('')}<option value="__type">✎ Type another…</option></select></label>`;
      }
      if (kind === 'ta') return `<label class="ick-f">${lab}<textarea data-f="${path}" dir="auto" rows="3">${E(v)}</textarea></label>`;
      if (kind === 'date') return `<label class="ick-f">${lab}<input type="date" data-f="${path}" value="${E(v)}"></label>`;
      return `<label class="ick-f">${lab}<input data-f="${path}" dir="auto" value="${E(v)}"></label>`; };
    const SEC = (n, title, dv, done, inner) => `<details class="ick-s" data-sec="${n}" ${U.open[n] ? 'open' : ''}><summary><span class="n ${done ? 'ok' : ''}">${done ? '✓' : n}</span><span><b>${E(title)}</b><i class="dv">${E(dv)}</i></span><span class="ch">›</span></summary><div class="ick-b">${inner}</div></details>`;
    const rows = (key, cols, min) => { const L = o[key]; return L.map((r, i) => `<div class="ick-row"><div class="ick-g${cols.length > 3 ? 3 : cols.length}">${cols.map(([k, l, kind]) => F(`${key}.${i}.${k}`, l, '', kind)).join('')}</div>${L.length > min ? `<button class="ick-x" data-k="rowDel" data-v="${key}|${i}" aria-label="Remove">×</button>` : ''}</div>`).join('') + `<button class="ick-btn g w" data-k="rowAdd" data-v="${key}">+ Add a row</button>`; };
    const chips = (b, k) => {
      if (!b.auto) return '';
      const L = lines0(b[k]), keys = L.map(t => (o.goals || []).find(g => { const x = indOf(g); return x && x.text.trim() === t; })).filter(Boolean);
      return keys.length ? `<div class="ick-chips">${keys.map(g => `<span class="ick-chip" ${hasTh(indOf(g).text) ? 'dir="rtl"' : ''}><span>${E(indOf(g).text)}</span><button data-k="indDel" data-v="${E(g)}" aria-label="Remove indicator">×</button></span>`).join('')}</div>` : '';
    };
    function medBoxes() {
      const P = medParse(o.medical), box = (k, lab, v, hint) => `<label class="ick-f"><span>${E(lab)}</span><textarea data-med="${k}" dir="auto" rows="4" placeholder="${E(hint || 'One point on each line')}">${E(v)}</textarea></label>`;
      const rest = medCompose({ pre: P.pre, other: P.other });
      return `<div class="ick-note" style="margin-top:4px">Any medical alerts / medications, family history or background information. Write one point on each line. In the ICP each box comes under its own heading with bullet points.</div>`
        + MED.map(([k, h]) => box(k, h.replace(/:$/, ''), (P[k] || []).map(medBul).filter(Boolean).join('\n'), k === 'ct' ? 'Class teachers can also add here from their link' : '')).join('')
        + box('rest', 'Other notes (optional)', rest, 'Medical alerts, medicines, family history…');
    }
    function vForm() {
      const parts = [filled(o.info), filled(o.medical), filled(o.cats) || filled(o.catOther), filled(o.delays), filled(o.comp), filled(o.pres) || filled(o.presX), o.outs.some(x => filled({ a: x.o1, b: x.i1 })), filled(o.links), filled([o.env, o.mat, o.adult, o.method, o.assess, o.exam, o.olevel].join('')), o.prog.some(filled) || o.supp.some(filled), filled(o.dates) || filled(o.comment), o.team.some(x => filled(x.n || ''))];
      const done = parts.filter(Boolean).length;
      const sec1 = `<div class="ick-g2"><label class="ick-f"><span>Term</span><select data-f="term">${['Term 1', 'Term 2'].map(t => `<option ${o.term === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${F('year', 'Year')}</div>
        ${F('info.name', 'Student name', 'ދަރިވަރުގެ ނަން')}<div class="ick-g2">${F('info.dob', 'Date of birth', 'އުފަން ތާރީޚް', 'date')}${F('info.age', 'Age', 'އުމުރު')}</div>
        <div class="ick-g2">${F('info.nid', 'NID', 'އައިޑީ ނަންބަރު')}${F('info.index', 'Index', 'އިންޑެކްސް')}</div>${F('info.grade', 'Present grade', 'މިހާރު ހުރި ގްރޭޑް')}
        ${F('info.regProg', 'Registered Inclusive Education Program', 'ރަޖިސްޓްރީ ކުރެވިފައިވާ އިންކްލޫސިވް އެޑިޔުކޭޝަން ޕްރޮގްރާމް')}${F('info.altProg', 'Alternative Inclusive Education Program / Inclusion Support Program')}${F('info.devDate', 'ICP developed date', 'އައިސީޕީ ހެދުނު ތާރީޚް', 'date')}`;
      const sec3 = `<div class="ick-note" style="margin-top:4px">Tap once for <b>Diagnosed</b>, again for <b>Suspected</b> (referral by inclusion committee), again to clear.</div><div class="ick-cats">${CATS.map((c, i) => { const v = o.cats[i] || ''; return `<button class="ick-cat ${v}" data-k="cat" data-v="${i}"><span><b>${E(c[0])}</b>${c[1] ? `<i class="dv">${E(c[1])}</i>` : ''}</span><em>${v === 'D' ? 'Diagnosed' : v === 'S' ? 'Suspected' : '—'}</em></button>`; }).join('')}</div>${F('catOther', 'Others (describe)', 'އެހެނިހެން')}`;
      const lockS = opt.subject ? String(opt.subject).toLowerCase() : '', mineOut = x => !lockS || String(x.subj || '').toLowerCase() === lockS, nOut = o.outs.filter(mineOut).length, nOther = o.outs.length - nOut;
      U.fold = U.fold || {};
      const fdK = (x, i) => { const t = String(x.o1 || '').trim(); return t ? (x.subj || '') + '|' + t.split('\n').pop().slice(0, 80) : 'i' + i; };
      const fdN = x => [x.i1, x.i2].map(t => String(t || '').split('\n').filter(l => l.trim()).length).reduce((a, b) => a + b, 0);
      const fdOk = x => ['crit', 'proc', 'meth'].every(f => String(x[f] || '').trim());
      const foldAll = nOut > 1 ? `<div style="display:flex;justify-content:flex-end;margin:0 0 8px"><button class="ick-btn g sm" data-k="outFoldAll">${o.outs.filter(mineOut).every((x, i) => U.fold[fdK(x, o.outs.indexOf(x))]) ? 'Open all goals' : 'Minimize all goals'}</button></div>` : '';
      const outs = foldAll + o.outs.map((x, i) => !mineOut(x) ? '' : U.fold[fdK(x, i)] ? `<div class="ick-out" style="padding-bottom:10px"><div class="hd" data-k="outFold" data-v="${i}" style="cursor:pointer"><b>Goal ${i + 1} · ${E(x.subj || '')}<small>${E(String(x.o1 || 'No outcome yet').split('\n').pop().slice(0, 90))}</small><small style="color:${fdOk(x) ? '#15803D' : '#B45309'}">${fdN(x)} indicator${fdN(x) === 1 ? '' : 's'} · ${fdOk(x) ? '✓ criteria, procedures and method filled' : 'criteria, procedures or method still to fill'}</small></b><button class="ick-btn sm" data-k="outFold" data-v="${i}">Open ▾</button></div></div>` : `<div class="ick-out"><div class="hd"><b>Goal ${i + 1} · ${E(x.subj || '')}<small>${E(String(x.o1 || 'No outcome yet').split('\n').pop().slice(0, 90))}</small></b><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button class="ick-btn g sm" data-k="outFold" data-v="${i}">Minimize ▴</button><button class="ick-btn g sm ${U.arm === 'o' + i ? 'ick-arm' : ''}" data-k="outDel" data-v="${i}">${U.arm === 'o' + i ? 'Tap again to remove' : 'Remove goal'}</button></span></div>${opt.rowPick && (!x.subj || SUBJ4.includes(x.subj)) ? `<button class="ick-btn w" style="margin:4px 0 10px" data-k="pkRow" data-v="${i}">${String(x.i1 || '').trim() ? '＋ Choose more indicators' : '＋ Choose indicators'}</button>` : ''}
        <div class="ick-g3"><label class="ick-f"><span>Subject <i class="dv" style="display:inline">މާއްދާ</i></span><select data-f="outs.${i}.subj">${(lockS ? [opt.subject] : OSUBJ.concat(OSUBJ.includes(x.subj) || !x.subj ? [] : [x.subj])).map(s => `<option ${x.subj === s ? 'selected' : ''}>${E(s)}</option>`).join('')}</select></label>${F(`outs.${i}.grade`, 'Outcome derived grade')}${F(`outs.${i}.person`, 'Responsible person')}</div>
        ${OF.filter(([k]) => !(x.no2 && (k === 'o2' || k === 'i2'))).map(([k, l, d]) => F(`outs.${i}.${k}`, l, d, 'ta') + ((k === 'i1' || k === 'i2') ? chips(x, k) : '') + (k === 'i1' && !x.auto ? (x.no2 ? `<button class="ick-btn g w" style="margin:8px 0" data-k="o2Add" data-v="${i}">+ Add outcome 2 and indicators</button>` : '') : '')).join('')}</div>`).join('');
      const canPick = !opt.subject || SUBJ4.includes(opt.subject);
      const hideP = n => Array.isArray(opt.hideParts) && opt.hideParts.includes(n);
      const pick = (!canPick || opt.hidePick) ? '' : `<button class="ick-pick" data-k="pk"><b>＋</b><span><b>Choose outcomes and indicators</b><small>From the national curriculum · the outcome, criteria, procedures and methods fill in by themselves</small></span></button>`;
      const pIdx = !lockS ? -1 : ['english', 'dhivehi', 'mathematics', 'islam', 'quran', 'others'].indexOf(lockS);
      const presMine = (x, i) => !lockS || (pIdx < 0 && String(x.n || '').trim().toLowerCase() === lockS);
      const hasMineX = (o.presX || []).some(presMine);
      const presX = (o.presX || []).map((x, i) => !presMine(x, i) ? '' : lockS ? `<div class="ick-row"><div class="ick-g2" style="grid-template-columns:1fr">${F('presX.' + i + '.t', E(opt.subject) + ' · present level', '', 'ta')}</div><button class="ick-x" data-k="presDel" data-v="${i}" aria-label="Remove subject">×</button></div>` : `<div class="ick-row"><div class="ick-g2" style="grid-template-columns:1fr">${F('presX.' + i + '.n', 'Subject')}${F('presX.' + i + '.t', 'Present level', '', 'ta')}</div><button class="ick-x" data-k="presDel" data-v="${i}" aria-label="Remove subject">×</button></div>`).join('');
      const tm = (o.team || []).map((r, i) => [r, i]).filter(([r]) => String(r.n || '').trim());
      const sig = `<div class="ick-sg"><h4>Signatures</h4>${tm.length ? tm.map(([r, i]) => `<div class="r"><div class="who"><b>${E(r.n)}</b><small>${E(r.des || '')}${r.sigAt ? ' · signed ' + E(new Date(r.sigAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })) : ''}</small></div>${r.sig ? `<img src="${r.sig}" alt="Signature"><button class="ick-btn g sm" data-k="sigDel" data-v="${i}">×</button>` : `<button class="ick-btn sm" data-k="sign" data-v="${i}">✍ Sign</button>`}</div>`).join('') : '<div style="color:var(--mu);font-size:13.5px">Type a name above, then a Sign button appears for that person.</div>'}</div>`;
      const act = `<div class="ick-act"><button data-k="prev"><b>👁</b>Preview</button><button data-k="pdf"><b>PDF</b>Download</button><button data-k="word"><b>W</b>Word</button><button data-k="print"><b>⎙</b>Print</button></div>`;
      return `<div class="ick-hero"><div><small>Individualized Curriculum Plan · ${E(o.term)}, ${E(o.year)}</small><div class="nm">${E(o.info.name || 'New student')}</div><small>${E(school().name)}</small></div><div class="ick-ring" style="--v:${Math.round(done / 12 * 100)}"><div><b>${done}/12</b><small>parts</small></div></div>${act}</div>
      ${opt.onSave ? '<button class="ick-btn w" style="margin-top:12px" data-k="save">Save</button>' : ''}
      ${pick}
      ${opt.hidePick ? '' : `<div class="ick-note">For the ICP you only choose indicators (part 7). The outcome with its strand and code, assessment criteria, procedures and methods fill in by themselves, in English or Dhivehi. You can edit every box.</div>`}
      ${SEC(1, 'Student details', 'ދަރިވަރުގެ މަޢުލޫމާތު', parts[0], sec1)}
      ${hideP(2) ? '' : SEC(2, 'Medical alerts, background and history', 'ދަރިވަރާއި ގުޅޭގޮތުން ފާހަގަކުރެވޭ މުހިއްމު ކަންކަން', parts[1], (opt.medicalLabel ? (opt.medicalNote ? `<div class="ick-note" style="margin-top:4px">${opt.medicalNote}</div>` : '') + F('medical', opt.medicalLabel, '', 'ta') : medBoxes()))}
      ${hideP(3) ? '' : SEC(3, 'Categories of complex learning profile', 'ޝާމިލުކުރުމުގެ ގިންތިތައް', parts[2], sec3)}
      ${SEC(4, 'Identified developmental delays', 'ހެދިބޮޑުވުމުގައި ފާހަގަކުރެވިފައިވާ ލަސްކަން', parts[3], DELAYS.map((d, i) => F('delays.' + i, d[0], d[1], 'ta')).join(''))}
      ${SEC(5, 'Student skills, strengths & interest', 'ދަރިވަރުގެ ހުނަރާއި ގާބިލުކަން އަދި ޝައުޤު', parts[4], COMP.map((d, i) => F('comp.' + i, d[0], d[1], 'ta')).join(''))}
      ${SEC(6, 'Present levels of educational performance', 'ތަޢުލީމީ ފެންވަރު މިހާރު ހުރި މިންވަރު', parts[5], lockS ? (pIdx >= 0 ? F('pres.' + pIdx, PRES[pIdx][0], PRES[pIdx][1], 'ta') : presX + (hasMineX ? '' : `<button class="ick-btn g w" style="margin-top:10px" data-k="presAdd">＋ Add ${E(opt.subject)}</button>`)) : PRES.slice(0, 5).map((d, i) => F('pres.' + i, d[0], d[1], 'ta')).join('') + presX + `<button class="ick-btn g w" style="margin-top:10px" data-k="presAdd">＋ Add a subject</button>` + F('pres.5', PRES[5][0], PRES[5][1], 'ta'))}
      ${SEC(7, 'Measurable term outcomes', 'ޓާމަށް ކަނޑައެޅޭ ލަނޑުދަނޑިތައް', parts[6], pick + (opt.rowPick && canPick ? `<button class="ick-btn w" style="margin:4px 0 12px" data-k="pk">＋ Choose indicators${opt.subject ? ' · ' + E(opt.subject === 'Mathematics' ? 'Maths' : opt.subject) : ''}</button>` : '') + (nOut ? outs : `<div class="ick-empty">No ${lockS ? E(opt.subject) + ' ' : ''}goals yet.${canPick ? (opt.rowPick ? ' Tap Choose indicators.' : ' Tap Choose outcomes and indicators.') : ' Tap Add a goal by hand.'}</div>`) + (lockS && nOther ? `<div class="ick-note">${nOther} goal${nOther === 1 ? '' : 's'} for other subjects ${nOther === 1 ? 'is' : 'are'} kept as they are. You can change ${E(opt.subject)} goals only.</div>` : '') + `<button class="ick-btn g w" style="margin-top:8px" data-k="outAdd">+ Add a goal by hand</button>`)}
      ${SEC(8, 'Links of checklists for grade level subjects', 'ގްރޭޑް ލެވެލް މާއްދާތަކުގެ ޗެކްލިސްޓްތަކުގެ ލިންކުތައް', parts[7], `<div class="ick-g2">${LINKS.map((l, i) => F('links.' + i, l)).join('')}</div>`)}
      ${hideP(9) ? '' : SEC(9, 'Accessible learning support', 'އުނގެނުމަށް ބޭނުންވާ އިތުރު އެހީތެރިކަން', parts[8], F('env', '1. Accessible learning environment', 'އުނގެނުމަށް ފަހި މާހައުލު', 'ta') + `<div class="ick-g2">${F('mat', '2. Learning materials', 'އުނގެނުމަށް ބޭނުންވާނެ ތަކެތި', 'ta')}${F('adult', 'Adult support', 'ބޮޑުމީހެއްގެ އެހީ', 'ta')}</div>` + F('method', '3. Methodology / delivery of instruction', 'ކިޔަވައިދިނުމުގެ ވައްޓަފާޅި', 'ta') + F('assess', 'Assessment / test modification', 'ވަޒަން ކުރުމުގައި ގެންނަންޖެހޭ ބަދަލުތައް', 'ta') + F('exam', 'School exam', '', 'ta') + F('olevel', 'Exam / O’Level access arrangement', '', 'ta'))}
      ${SEC(10, 'Inclusive education program & services', 'އިންކްލޫސިވް އެޑިޔުކޭޝަން ޕްރޮގްރާމް', parts[9], `<div class="ick-sub">Details of Inclusive Education Program</div>` + rows('prog', [['p', 'Program', PROGS], ['s', 'Subject', OSUBJ.concat(['Science'])], ['w', 'Weekly / daily', FREQ], ['t', 'Time'], ['l', 'Location'], ['d', 'Initiation date', 'date']], 1) + `<div class="ick-sub">Supplementary services</div>` + rows('supp', [['t', 'Type of support & service provider'], ['time', 'Time'], ['dur', 'Duration']], 1))}
      ${SEC(11, 'Dates and overall comment', 'ތާރީޚްތައް', parts[10], `<div class="ick-g2">${F('dates.ident', 'Student was identified on', 'ދަރިވަރު ފުރަތަމަ ފާހަގަ ކުރެވުނު ތާރީޚް', 'date')}${F('dates.meet', 'Date of ICP meeting', 'އައިސީޕީ ބައްދަލުވުން ބޭއްވުނު ތާރީޚް', 'date')}${F('dates.impl', 'Date of ICP to be implemented', 'އައިސީޕީ ތަންފީޒުކުރާ ތާރީޚް', 'date')}${F('dates.review', 'Date to be reviewed', 'ދެން ރިވިއުކުރާނެ ތާރީޚް', 'date')}</div>` + F('comment', 'Overall comment', '', 'ta'))}
      ${SEC(12, 'ICP team participants', 'އައިސީޕީ ޓީމުގެ ބައިވެރިން', parts[11], rows('team', [['n', 'Name'], ['des', 'Designation'], ['d', 'Date', 'date']], 5) + sig)}
      ${opt.share ? `<div id="ick-share-slot"></div>` : ''}
      ${opt.onSave ? '<button class="ick-btn w" style="margin-top:10px" data-k="save">Save</button>' : ''}`;
    }
    /* indicator picker */
    const maxG = () => gradeNum(o.info.grade);
    function vPicker() {
      const p = U.pk, mx = maxG(), lockG = g => mx != null && gNum(g) > mx;
      if (lockG(p.g)) p.g = mx === 0 ? 'Foundation' : String(Math.min(6, mx));
      let body;
      if (p.tab === 'new') body = `<div class="ick-s" style="padding:6px 14px 14px"><div class="ick-sub">Add an outcome from your syllabus</div><div style="color:var(--mu);font-size:13px">${E(p.subj)} · ${p.g === 'Foundation' ? 'Foundation' : 'Grade ' + p.g}. It is saved for every ICP on this device.</div>
          <label class="ick-f"><span>Outcome code (optional)</span><input id="ickPkC" placeholder="e.g. RVC111"></label><label class="ick-f"><span>Strand (optional)</span><input id="ickPkS" dir="auto"></label>
          <label class="ick-f"><span>Outcome</span><textarea id="ickPkO" dir="auto" rows="2"></textarea></label><label class="ick-f"><span>Indicators (one on each line)</span><textarea id="ickPkI" dir="auto" rows="5"></textarea></label>
          <div class="ick-g2" style="margin-top:12px"><button class="ick-btn g" data-k="pkTab" data-v="cur">Cancel</button><button class="ick-btn" data-k="pkSaveNew">Save outcome</button></div></div>`;
      else {
        const q = (p.q || '').toLowerCase().trim();
        let L = CURALL().filter(x => x.s === p.subj && x.g === p.g); let st = '';
        if (q) L = L.filter(x => (x.c + ' ' + x.o + ' ' + x.ind.join(' ')).toLowerCase().includes(q));
        body = `<input class="ick-q" id="ickPkQ" placeholder="Search outcomes and indicators" value="${E(p.q || '')}" autocomplete="off">` + (L.length ? L.map(x => {
          const head = x.st !== st ? `<div class="ick-st">${E(x.st || '')}</div>` : ''; st = x.st;
          const n = x.ind.filter((_, i) => p.sel.includes(keyOf(x.id, i))).length, open = p.open[x.id] || n || !!q, dv = hasTh(x.o);
          return head + `<div class="ick-o ${n ? 'has' : ''}"><button class="ick-oh" data-k="pkOpen" data-v="${E(x.id)}" ${dv ? 'dir="rtl"' : ''}><b>${E(x.c || '')}</b><span>${E(x.o)}</span><em>${n ? n + '/' : ''}${x.ind.length}</em></button>
            ${open ? `<div class="ick-is">${x.ind.map((t, i) => { const k = keyOf(x.id, i), on = p.sel.includes(k), had = o.goals.includes(k); return `<button class="ick-ind ${on || had ? 'on' : ''}" data-k="pkTog" data-v="${E(k)}" ${hasTh(t) ? 'dir="rtl"' : ''}><i>${on || had ? '✓' : ''}</i><span>${(dv ? 'ހށނރބޅކއވމ' : 'abcdefghij')[i] || i + 1}) ${E(t)}${had ? ' <small style="color:var(--mu)">(already in the ICP)</small>' : ''}</span></button>`; }).join('')}
            <div style="display:flex;gap:8px"><button class="ick-btn g sm" data-k="pkAll" data-v="${E(x.id)}">${n === x.ind.length ? 'Clear all' : 'Select all'}</button>${x.own ? `<button class="ick-btn g sm" style="color:var(--rd)" data-k="pkDelOwn" data-v="${E(x.id)}">Delete</button>` : ''}</div></div>` : ''}</div>`;
        }).join('') : `<div class="ick-empty">No outcomes for ${E(p.subj)} ${p.g === 'Foundation' ? 'Foundation' : 'Grade ' + p.g} yet. Tap <b>+ Add outcome</b> to add one from your syllabus.</div>`);
      }
      return `<div class="ick-pk-top"><button class="ick-btn g sm" data-k="pkClose">‹ Back to ICP</button><b>Choose outcomes and indicators</b></div>
        <div class="ick-seg">${(opt.subject ? SUBJ4.filter(s => s === opt.subject) : SUBJ4).map(s => `<button class="${p.subj === s ? 'on' : ''}" data-k="pkSubj" data-v="${s}">${s === 'Mathematics' ? 'Maths' : s}</button>`).join('')}</div>
        <div class="ick-gr">${GR.map(g => `<button class="${p.g === g ? 'on' : ''} ${lockG(g) ? 'lk' : ''}" data-k="pkG" data-v="${g}">${g === 'Foundation' ? 'KG' : 'G' + g}${lockG(g) ? ' 🔒' : ''}</button>`).join('')}</div>
        ${mx != null ? `<div class="ick-lockn">Grades above ${mx === 0 ? 'KG' : 'Grade ' + mx} (the student's grade) are locked. Lower grades can be added.</div>` : '<div class="ick-lockn">Type the student\'s grade in part 1 to lock the grades above it.</div>'}
        <div class="ick-tabs"><button class="${p.tab !== 'new' ? 'on' : ''}" data-k="pkTab" data-v="cur">Curriculum</button><button class="${p.tab === 'new' ? 'on' : ''}" data-k="pkTab" data-v="new">+ Add outcome</button></div>
        ${body}<div class="ick-bar"><span><b>${p.sel.length}</b> selected</span><button class="ick-btn" data-k="pkUse" ${p.sel.length ? '' : 'disabled'}>Add to ICP</button></div>`;
    }
    function vPrev() {
      const P = pages(o, { school: school() });
      return `<div class="ick-pv-bar"><button class="ick-btn g sm" data-k="back">‹ Edit</button><span>${P.length} pages</span><button class="ick-btn sm" data-k="pdf">PDF</button><button class="ick-btn sm" data-k="word">Word</button><button class="ick-btn g sm" data-k="print">Print</button></div><style>${ICSS}</style><div class="ick-pv">${P.map(p => `<div class="pg"><div>${p}</div></div>`).join('')}</div>`;
    }
    function fitPrev() { const w = el.querySelector('.ick-pv'); if (!w) return; const s = Math.min(1, (w.getBoundingClientRect().width || 360) / 794); w.querySelectorAll('.pg').forEach(p => { p.style.height = (1123 * s) + 'px'; p.firstElementChild.style.transform = `scale(${s})`; }); }

    function draw() {
      const y = window.scrollY;
      [...el.querySelectorAll('.ick-s')].forEach(d => { U.open[d.dataset.sec] = d.open; });
      el.innerHTML = `<div class="ick">${U.view === 'picker' ? vPicker() : U.view === 'preview' ? vPrev() : vForm()}</div>`;
      if (U.view === 'preview') fitPrev();
      if (U.view === 'form' && opt.share && opt.share.attach) opt.share.attach(el.querySelector('#ick-share-slot'), api);
      window.scrollTo(0, y);
    }
    const topOf = () => { const r = el.getBoundingClientRect(); window.scrollTo(0, Math.max(0, r.top + window.scrollY - 10)); };
    function sign(i) {
      const r = o.team[i]; if (!r) return;
      const pad = document.createElement('div'); pad.className = 'ick-pad';
      pad.innerHTML = `<div class="bx"><b style="font-size:17px">Signature · ${E(r.n)}</b><div style="color:var(--mu,#5B6B85);font-size:13.5px">${E(r.des || 'ICP team participant')}. Sign with your finger, a pen or the mouse.</div><div class="cv"><canvas></canvas><div class="ln"></div></div><div class="bt"><button class="ick-btn g" data-p="cancel">Cancel</button><button class="ick-btn g" data-p="clear">Clear</button><button class="ick-btn" data-p="ok">Save signature</button></div></div>`;
      pad.classList.add('ick'); document.body.appendChild(pad);
      const cv = pad.querySelector('canvas'), dpr = Math.max(1, window.devicePixelRatio || 1), bx = cv.getBoundingClientRect();
      cv.width = Math.round(bx.width * dpr); cv.height = Math.round(bx.height * dpr);
      const g = cv.getContext('2d'); g.scale(dpr, dpr); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0B1F4D';
      let drawing = false, last = null, inked = false;
      const pt = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, p: e.pressure || .5 }; };
      cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = true; last = pt(e); g.beginPath(); g.arc(last.x, last.y, 1.2, 0, Math.PI * 2); g.fillStyle = '#0B1F4D'; g.fill(); inked = true; });
      cv.addEventListener('pointermove', e => { if (!drawing) return; e.preventDefault(); const p = pt(e); g.lineWidth = 1.6 + (e.pointerType === 'pen' ? p.p * 2.2 : 1.1); g.beginPath(); g.moveTo(last.x, last.y); g.quadraticCurveTo(last.x, last.y, (last.x + p.x) / 2, (last.y + p.y) / 2); g.lineTo(p.x, p.y); g.stroke(); last = p; inked = true; });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => cv.addEventListener(k, () => { drawing = false; }));
      pad.addEventListener('click', e => {
        const k = e.target.closest('[data-p]'); if (!k) { if (e.target === pad) pad.remove(); return; }
        if (k.dataset.p === 'cancel') return pad.remove();
        if (k.dataset.p === 'clear') { g.clearRect(0, 0, cv.width, cv.height); inked = false; return; }
        const url = inked && trimSig(cv); if (!url) return toast('Sign in the box first.');
        pad.remove(); r.sig = url; r.sigAt = new Date().toISOString(); if (!r.d) r.d = ymdNow(); changed(); draw(); toast('Signature saved');
      });
    }
    async function doPdf() { try { toast('Making the PDF…'); download(await toPdf(o, { school: school() }), fileName(o) + '.pdf'); } catch (e) { console.error(e); toast('PDF is not possible on this browser. Opening print instead.'); print(o, { school: school() }); } }
    async function doWord() { try { toast('Making the Word file…'); download(await toWord(o, { school: school() }), fileName(o) + '.docx'); } catch (e) { console.error(e); toast(e.message || 'Could not make the Word file on this browser.'); } }
    const A = {
      save: () => { autoFill(o); opt.onSave && opt.onSave(o); toast('ICP saved'); },
      prev: () => { U.view = 'preview'; draw(); topOf(); }, back: () => { U.view = 'form'; draw(); },
      pdf: doPdf, word: doWord, print: () => print(o, { school: school() }),
      cat: d => { const v = o.cats[d.v] || ''; o.cats[d.v] = v === '' ? 'D' : v === 'D' ? 'S' : ''; changed(); draw(); },
      pickList: d => { delete U.typed[d.v]; if (!PROGS.includes(getP(o, d.v) || '') && !OSUBJ.includes(getP(o, d.v) || '') && !FREQ.includes(getP(o, d.v) || '')) setP(o, d.v, ''); changed(); draw(); },
      rowAdd: d => { o[d.v].push({}); changed(); draw(); },
      rowDel: d => { const [k, i] = d.v.split('|'); o[k].splice(+i, 1); changed(); draw(); },
      presAdd: () => { o.presX.push({ n: opt.subject || '', t: '' }); changed(); draw(); },
      presDel: d => { if (!confirm('Remove this subject?')) return; o.presX.splice(+d.v, 1); changed(); draw(); },
      outAdd: () => { o.outs.push({ subj: opt.subject || 'English', grade: '', person: opt.teacher.name || '', no2: true }); changed(); draw(); },
      o2Add: d => { o.outs[+d.v].no2 = false; draw(); },
      outFold: d => { const i = +d.v, x = o.outs[i]; if (!x) return; const t = String(x.o1 || '').trim(), key = t ? (x.subj || '') + '|' + t.split('\n').pop().slice(0, 80) : 'i' + i; U.fold = U.fold || {}; U.fold[key] = !U.fold[key]; draw(); },
      outFoldAll: () => { U.fold = U.fold || {}; const lockS = opt.subject ? String(opt.subject).toLowerCase() : ''; const mine = o.outs.map((x, i) => [x, i]).filter(([x]) => !lockS || String(x.subj || '').toLowerCase() === lockS); const keyOf2 = (x, i) => { const t = String(x.o1 || '').trim(); return t ? (x.subj || '') + '|' + t.split('\n').pop().slice(0, 80) : 'i' + i; }; const all = mine.every(([x, i]) => U.fold[keyOf2(x, i)]); mine.forEach(([x, i]) => { U.fold[keyOf2(x, i)] = !all; }); draw(); },
      outDel: d => {
        const i = +d.v; if (U.arm !== 'o' + i) { U.arm = 'o' + i; draw(); setTimeout(() => { if (U.arm === 'o' + i) { U.arm = ''; draw(); } }, 3000); return; }
        U.arm = ''; const b = o.outs[i];
        if (b && b.auto) {
          // remove the indicators of this goal too (compare wording loosely: "ހ." / "a)" marks, spaces and full stops do not matter), or it comes back
          const nk = t => tkey(String(t || '').replace(/^\s*[a-zހ-ޥ][.)]\s*/i, ''));
          const ts = [...lines0(b.i1), ...lines0(b.i2)].map(nk).filter(Boolean), all = ts.join(' | ');
          const gone = k => { const x = indOf(k); if (!x) return false; const t = nk(x.text); return !!t && (ts.includes(t) || all.includes(t) || ts.some(l => l.length > 12 && t.includes(l))); };
          const drop = o.goals.filter(gone);
          o.goals = o.goals.filter(k => !drop.includes(k));
          drop.forEach(k => { if (o.goalPerson) delete o.goalPerson[k]; if (o.goalSubj) delete o.goalSubj[k]; });
          o.outs.splice(i, 1); syncGoals(o);
          if (o.outs.some(x => x.auto && x.subj === b.subj && String(x.o1 || '') === String(b.o1 || '') && String(x.i1 || '') === String(b.i1 || ''))) { o.outs = o.outs.filter(x => !(x.auto && x.subj === b.subj && String(x.o1 || '') === String(b.o1 || '') && String(x.i1 || '') === String(b.i1 || ''))); }
        }
        else o.outs.splice(i, 1);
        changed(); draw();
      },
      indDel: d => { removeIndicator(o, d.v); changed(); draw(); },
      sign: d => sign(+d.v),
      sigDel: d => { if (!confirm('Remove this signature?')) return; delete o.team[+d.v].sig; delete o.team[+d.v].sigAt; changed(); draw(); },
      pkRow: d => { const x = o.outs[+d.v] || {}; A.pk(); if (U.pk && SUBJ4.includes(x.subj) && (!opt.subject || x.subj === opt.subject)) { U.pk.subj = x.subj; draw(); } },
      pk: () => { if (opt.subject && !SUBJ4.includes(opt.subject)) return toast('There is no curriculum list for ' + opt.subject + '. Tap Add goal in part 7.'); const mx = maxG(); U.pk = { subj: opt.subject || 'English', g: mx == null ? '1' : mx === 0 ? 'Foundation' : String(Math.min(6, mx)), q: '', sel: [], open: {}, tab: 'cur' }; U.view = 'picker'; draw(); topOf(); },
      pkClose: () => { U.view = 'form'; U.pk = null; draw(); },
      pkSubj: d => { if (opt.subject && d.v !== opt.subject) return; U.pk.subj = d.v; U.pk.open = {}; draw(); }, pkTab: d => { U.pk.tab = d.v; draw(); },
      pkG: d => { const mx = maxG(); if (mx != null && gNum(d.v) > mx) return toast((d.v === 'Foundation' ? 'KG' : 'Grade ' + d.v) + ' is above this student\'s grade. Only ' + (mx === 0 ? 'KG' : 'Grade ' + mx + ' and lower') + ' can be added.'); U.pk.g = d.v; U.pk.open = {}; draw(); },
      pkOpen: d => { U.pk.open[d.v] = !U.pk.open[d.v]; draw(); },
      pkTog: d => { if (o.goals.includes(d.v)) return toast('Already in the ICP. Remove it in part 7.'); const s = U.pk.sel, i = s.indexOf(d.v); if (i >= 0) s.splice(i, 1); else s.push(d.v); draw(); },
      pkAll: d => { const x = curById(d.v); if (!x) return; const ks = x.ind.map((_, i) => keyOf(x.id, i)).filter(k => !o.goals.includes(k)), all = ks.every(k => U.pk.sel.includes(k)); U.pk.sel = U.pk.sel.filter(k => !ks.includes(k)); if (!all) U.pk.sel.push(...ks); draw(); },
      pkUse: () => { const n = U.pk.sel.length; addIndicators(o, U.pk.sel, { person: opt.teacher.name }); U.view = 'form'; U.pk = null; U.open[7] = true; changed(); draw(); toast(n + ' indicator' + (n === 1 ? '' : 's') + ' added to the ICP'); },
      pkSaveNew: () => {
        const v = id => ((el.querySelector('#' + id) || {}).value || '').trim(), ind = v('ickPkI').split('\n').map(x => x.replace(/^[•\-\s]+/, '').trim()).filter(Boolean);
        if (!v('ickPkO') || !ind.length) return toast('Type the outcome and at least one indicator.');
        customs().push({ id: 'own' + Date.now().toString(36), s: U.pk.subj, g: U.pk.g, st: v('ickPkS') || 'My outcomes', c: v('ickPkC'), o: v('ickPkO'), ind }); saveCustoms();
        U.pk.tab = 'cur'; draw(); toast('Outcome saved');
      },
      pkDelOwn: d => { if (!confirm('Delete this outcome you added?')) return; customList = customs().filter(x => x.id !== d.v); saveCustoms(); draw(); }
    };
    const onClick = e => { const b = e.target.closest('[data-k]'); if (!b || !el.contains(b)) return; e.preventDefault(); const f = A[b.dataset.k]; if (f) f(b.dataset); };
    const onInput = e => {
      const t = e.target;
      if (t.id === 'ickPkQ') { U.pk.q = t.value; const p = t.selectionStart; draw(); const n = el.querySelector('#ickPkQ'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (x) { } } return; }
      if (t.dataset && t.dataset.med) { const P = medParse(o.medical); if (t.dataset.med === 'rest') { const R = medParse(t.value); P.pre = R.pre.concat(MED.flatMap(([k, h]) => R[k].length ? [h, ...R[k]] : [])); P.other = R.other; } else P[t.dataset.med] = t.value.split('\n'); o.medical = medCompose(P); changed(); return; }
      if (!t.dataset || !t.dataset.f) return; if (t.value === '__type') return; setP(o, t.dataset.f, t.value); changed();
    };
    const onChange = e => { const t = e.target; if (!t.dataset || !t.dataset.f) return;
      if (t.value === '__type') { const f = t.dataset.f; U.typed[f] = 1; setP(o, f, ''); changed(); draw(); const n = el.querySelector(`input[data-f="${f}"]`); if (n) n.focus(); return; }
      if (t.tagName === 'SELECT' || /^team\.\d+\.n$/.test(t.dataset.f) || /^info\.(name|grade)$/.test(t.dataset.f)) { autoFill(o); draw(); } };
    el.addEventListener('click', onClick); el.addEventListener('input', onInput); el.addEventListener('change', onChange);
    window.addEventListener('resize', fitPrev);
    const api = {
      get: () => o, set: x => { learn(x); o = norm0(x, opt); autoFill(o); draw(); },
      refresh: () => draw(), openPicker: () => A.pk(), preview: () => A.prev(),
      update: fn => { fn(o); autoFill(o); changed(); draw(); },
      addIndicators: (keys, person) => { addIndicators(o, keys, { person: person || opt.teacher.name }); changed(); draw(); },
      destroy: () => { el.removeEventListener('click', onClick); el.removeEventListener('input', onInput); el.removeEventListener('change', onChange); window.removeEventListener('resize', fitPrev); el.innerHTML = ''; },
      options: opt, toast
    };
    draw();
    return api;
  }
  function trimSig(cv) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, px = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (px[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) return null;
    const m = 12; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W, x1 + m); y1 = Math.min(H, y1 + m);
    const sw = x1 - x0, sh = y1 - y0, k = Math.min(1, 360 / sw, 120 / sh), out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(sw * k)); out.height = Math.max(1, Math.round(sh * k)); const og = out.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(cv, x0, y0, sw, sh, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }

  const Kit = root.IcpKit = {
    version: '1.0.0',
    mount, create, addIndicators, removeIndicator, syncGoals, autoFill,
    pages, toWord, toPdf, print, download, fileName,
    curriculum: () => CURALL(), indicator: indOf, outcomeFor, gradeNum,
    addCurriculum: list => { extra = extra.concat(list || []); },
    textIds, setTextKeys: m => { Object.assign(TK, m || {}); }, textKey: tkey,
    customOutcomes: () => customs(), setCustomOutcomes: list => { customList = list || []; try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(customList)); } catch (e) { } },
    onCustomOutcomes: null,
    labels: { CATS, DELAYS, COMP, PRES, LINKS, OSUBJ, OF },
    css: () => ICSS, fontCss: FONT_CSS, _E: E, _hasTh: hasTh, _trimSig: trimSig, _injectCss: injectCss, _toast: toast
  };
})(typeof window !== 'undefined' ? window : this);
