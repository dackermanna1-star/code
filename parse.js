// Turns bank files into a list of transactions, then decides which ones are spending.
// No page code in here, so it can be tested with plain Node.
//
// Every amount is in cents. Positive = money out, negative = money in.
(function (root) {
'use strict';

/* ---------- small helpers ---------- */

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = n => String(n).padStart(2, '0');
const DAY = 864e5;
const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);

const DATE = String.raw`(?:[A-Za-z]{3,9}\.? \d{1,2}(?:, ?\d{4}| 20\d\d)?|\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)`;
const MONEY = String.raw`(?:[-–−+(]\s*)?\$?\s?(?:[-–−]\s?)?(?:\d{1,3}(?:,\d{3})+|\d*)\.\d{2}(?!\d)\)?(?:\s?CR\b|-(?=\s|$))?`;

function cents(s) {
  if (s == null) return null;
  const digits = String(s).replace(/[^\d.]/g, '');
  if (!/\d/.test(digits)) return null;
  const n = Math.round(parseFloat(digits) * 100);
  return /[-–−(]|CR/i.test(s) ? -n : n;
}

// "Jan 5", "01/05", "1/5/26", "2026-01-05". `end` is the last day of the statement: it supplies
// the year when the row has none, so a Dec 28 row on a statement ending Jan 13 lands in the old year.
function toDate(s, end) {
  let y, m, d, x;
  s = String(s || '').trim();
  if ((x = s.match(/^(\d{4})-(\d\d)-(\d\d)/))) [, y, m, d] = x;
  else if ((x = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/))) [, m, d, y] = x;
  else if ((x = s.match(/^([A-Za-z]{3,9})\.? (\d{1,2})(?:,? ?(\d{4}))?/))) {
    m = MONTHS.indexOf(x[1].slice(0, 3).toLowerCase()) + 1; d = x[2]; y = x[3];
  } else return null;
  m = +m; d = +d;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  if (y) y = +y < 100 ? 2000 + +y : +y;
  else {
    if (!end) return null;
    y = +end.slice(0, 4);
    if (`${y}-${pad(m)}-${pad(d)}` > addDays(end, 10)) y--;
  }
  return `${y}-${pad(m)}-${pad(d)}`;
}

const ISSUERS = [
  ['capitalone', /capital ?one/i, /capital ?one.*(crcardpmt|card|pmt|pymt|payment)/i],
  ['chase', /\bchase\b/i, /chase.*(credit crd|card|epay|autopay)/i],
  ['amex', /american express|\bamex\b/i, /(american express|amex).*(pmt|pymt|payment|epay)/i],
  ['discover', /\bdiscover\b/i, /discover.*(e-?pay|payment|pmt)/i],
  ['citi', /\bciti(bank)?\b/i, /citi.*(card|autopay|payment)/i],
  ['bofa', /bank of america|bk of amer/i, /(bank of america|bk of amer).*(visa|mc|card|credit)/i],
  ['wells', /wells fargo/i, /wells fargo.*card/i],
  ['apple', /apple ?card|gsbank/i, /apple ?card/i],
  ['other', /$^/, /credit card (payment|pmt)|cardmember serv|crcardpmt|barclaycard/i],
];
const issuerOf = text => (ISSUERS.find(i => i[1].test(text)) || [null])[0];

/* ---------- PDF statements ---------- */

const PERIOD = new RegExp(`(${DATE})\\s*(?:-|–|—|to|through)\\s*(${DATE})`, 'i');
const CARD_ROW = new RegExp(`^(${DATE})(?:\\s+(${DATE}))?\\s+(.*?)\\s*(${MONEY})$`);
const BANK_ROW = new RegExp(`^(${DATE})(?:\\s+(${DATE}))?\\s+(.*?)\\s*(${MONEY})(?:\\s+(${MONEY}))?$`);
const OPEN = new RegExp(`(?:opening|beginning|previous|starting) balance.{0,40}?(${MONEY})`, 'i');
const CLOSE = new RegExp(`(?:closing|ending|new) balance.{0,40}?(${MONEY})`, 'i');
const IN_HEAD = /payments, credits|payments and (other )?credits|^(electronic |other )?(deposits|credits|additions)\b/i;
const OUT_HEAD = /withdrawals|transactions|purchases|\bdebits\b|^checks|^fees|electronic payments|subtractions/i;

// lines: [{text, x, y, page}] in reading order, one per printed line.
function parsePdf(lines, name) {
  const text = lines.map(l => l.text).join('\n');
  const card = /days in billing cycle|minimum payment|trans(action)? date\s+post/i.test(text);
  const issuer = issuerOf(text) || issuerOf(name || '');

  let end = null;
  for (const l of lines) {
    const p = l.text.match(PERIOD);
    if (p && /\d{4}|\/\d\d$/.test(p[2]) && (end = toDate(p[2]))) break;
  }
  if (!end) {
    const p = text.match(new RegExp(`(?:closing|statement|ending) date:?\\s*(${DATE})`, 'i'));
    end = p && toDate(p[1]);
  }

  let acct = (text.match(/(?:ending in|account number:?|account #)\D{0,12}(?:[\dxX*•. -]*?)(\d{4})\b/i) || [])[1] || '';
  const rows = [], blocks = [];
  let section = null, balance = null, block = null, open = null, close = null;

  for (const l of lines) {
    const t = l.text;

    const o = t.match(OPEN), c = t.match(CLOSE);
    if (o || c) {
      if (o) {
        if (card) open ??= cents(o[1]);
        else { balance = cents(o[1]); blocks.push(block = { open: balance, close: null, sum: 0 }); }
      }
      if (c) {
        if (card) close ??= cents(c[1]);
        else if (block) { block.close = cents(c[1]); block = null; balance = null; }
      }
      continue;
    }

    const m = t.match(card ? CARD_ROW : BANK_ROW);
    const date = m && toDate(m[1], end);
    if (!date) {
      // An account heading comes before its opening balance. Once inside, "360 Performance Savings
      // XXX9876" is just the rest of a wrapped transfer description.
      const who = card ? t.match(/#(\d{4}):/) : !block && t.match(/^(?:360|.*\b(?:checking|savings|money market)\b).*?\d*(\d{4})$/i);
      if (who && !/\.\d\d/.test(t)) acct = who[1];
      if (t.length < 90) section = IN_HEAD.test(t) ? 'in' : OUT_HEAD.test(t) ? (/^fees/i.test(t) ? 'fee' : 'out') : section;
      continue;
    }

    // "Feb 07, 2026  $567.89  $25.00" is the due-date box, not a purchase.
    if (card && ((end && date > end) || !/[a-z]/i.test(m[3]))) continue;

    let desc = m[3].trim(), amt = Math.abs(cents(m[4])), out;
    const minus = cents(m[4]) < 0, after = m[5] ? cents(m[5]) : null;
    const word = card ? null : desc.match(/(?:^|\s)(credit|debit)$/i);
    if (word) desc = desc.slice(0, word.index).trim();
    if (card) out = !(minus || section === 'in');
    else if (after != null && balance != null && Math.abs(after - balance) === amt) out = after < balance;
    else if (minus) out = true;
    else if (/^\s*\+/.test(m[4])) out = false;
    else if (word) out = /debit/i.test(word[1]);
    else if (section) out = section !== 'in';
    else out = !/deposit|payroll|received|interest paid/i.test(desc);
    if (after != null) balance = after;

    const row = { date, desc, amount: out ? amt : -amt, acct, card, issuer, fee: section === 'fee', line: l };
    if (block) block.sum -= row.amount;
    rows.push(row);
  }

  // Long descriptions wrap onto lines with no date or amount: give each to the nearest row.
  for (const l of lines) {
    if (/\.\d\d\b|exchange rate|^[A-Z]{3}$/i.test(l.text) || new RegExp(`^${DATE}\\s`).test(l.text) && toDate(l.text, end)) continue;
    let best = null, gap = 14;
    for (const r of rows) {
      if (r.line.page !== l.page || l.x < r.line.x + 20) continue;
      const g = Math.abs(r.line.y - l.y);
      if (g > 0 && g < gap) { gap = g; best = r; }
    }
    if (best) best.desc = (l.y > best.line.y ? `${l.text} ${best.desc}` : `${best.desc} ${l.text}`).trim();
  }

  // Card fees and interest are often printed only as totals.
  if (card) {
    const total = (a, b) => cents((text.match(new RegExp(`${a}\\s*(${MONEY})`, 'i')) || text.match(new RegExp(`${b}\\s*(\\+\\s*${MONEY})`, 'i')) || [])[1]) || 0;
    const have = f => rows.filter(f).reduce((s, r) => s + r.amount, 0);
    const date = end || (rows.length ? rows[rows.length - 1].date : null);
    const fees = total('total fees for this period', 'fees charged') - have(r => r.fee);
    const interest = total('total interest for this period', 'interest charged') - have(r => /^interest charge/i.test(r.desc));
    if (date && fees > 0) rows.push({ date, desc: 'Card fees', amount: fees, acct, card, issuer, fee: true });
    if (date && interest > 0) rows.push({ date, desc: 'Interest charge', amount: interest, acct, card, issuer, fee: true });
  }

  // Compare with what the statement itself says. This is what catches a misread page.
  let check = null;
  const sum = rows.reduce((s, r) => s + r.amount, 0);
  if (card) {
    const t = text.match(new RegExp(`total transactions for this period\\s*(${MONEY})`, 'i'));
    if (open != null && close != null) check = { off: close - open - sum };
    else if (t) check = { off: cents(t[1]) - rows.filter(r => r.amount > 0 && !r.fee).reduce((s, r) => s + r.amount, 0) };
  } else {
    // Many banks print the balances in a summary box and again beside the rows: keep the best fit.
    const best = {}, done = blocks.filter(b => b.close != null);
    for (const b of done) {
      const k = `${b.open}|${b.close}`, off = Math.abs(b.close - b.open - b.sum);
      best[k] = Math.min(best[k] ?? Infinity, off);
    }
    const offs = Object.values(best);
    if (offs.length === 1) offs[0] = Math.min(offs[0], Math.abs(done[0].close - done[0].open + sum));
    if (offs.length) check = { off: offs.reduce((a, b) => a + b, 0) };
  }
  for (const r of rows) delete r.line;
  return { kind: 'pdf', rows, check, end, issuer, card };
}

/* ---------- CSV downloads ---------- */

function csvRows(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  const sep = (text.split('\n', 1)[0].match(/\t/g) || []).length > 1 ? '\t' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) { rows[rows.length - 1].push(cell); cell = ''; }
    else if (c === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows[rows.length - 1].push(cell);
  return rows.filter(r => r.some(c => c.trim()));
}

const PAID = /\b(pymt|pmt|payment|autopay|thank you)\b/i;

function parseCsv(text, name) {
  const all = csvRows(text);
  const h = all.findIndex(r => r.some(c => /date/i.test(c)) && r.some(c => /amount|debit|credit|withdrawal/i.test(c)));
  if (h < 0 || h > 20) return { kind: 'csv', rows: [], check: null };
  const head = all[h].map(c => c.trim());
  const col = (...res) => { for (const re of res) { const i = head.findIndex(c => re.test(c)); if (i >= 0) return i; } return -1; };
  const at = {
    date: col(/^trans.*date/i, /^date/i, /date/i), desc: col(/description/i, /payee|merchant|^name/i, /details|memo/i),
    cat: col(/^category/i), out: col(/^debit|withdrawal|money out/i), in: col(/^credit|deposit|money in/i),
    amount: col(/amount/i), type: col(/type|^details$/i), acct: col(/card no|account (number|no)|^card/i),
  };
  const capOne = head.includes('Card No.') || (at.acct >= 0 && head.includes('Transaction Amount'));
  const body = all.slice(h + 1);
  const card = /^card/i.test(head[at.acct] || '') || (head.some(c => /^post/i.test(c)) && at.cat >= 0) ||
    body.some(r => /payment.*thank you|autopay payment/i.test(r[at.desc] || ''));
  const issuer = capOne ? 'capitalone' : issuerOf(name || '');

  // One signed column: banks disagree on whether a purchase is + or -. A payment row settles it.
  let flip = 1;
  if (at.out < 0 || at.in < 0) {
    const n = body.map(r => cents(r[at.amount])).map((v, i) => [v, body[i][at.desc] || '']).filter(v => v[0]);
    if (card) {
      const pay = n.find(v => PAID.test(v[1]));
      flip = pay ? (pay[0] < 0 ? 1 : -1) : (n.filter(v => v[0] < 0).length > n.length / 2 ? -1 : 1);
    } else flip = n.some(v => v[0] < 0) ? -1 : 1;
  }

  const rows = [];
  for (const r of body) {
    const date = toDate(r[at.date]);
    let amount;
    if (at.out >= 0 && at.in >= 0) amount = Math.abs(cents(r[at.out]) || 0) - Math.abs(cents(r[at.in]) || 0);
    else {
      amount = cents(r[at.amount]);
      const type = (r[at.type] || '').trim();
      if (amount != null) amount = /^(debit|dr)$/i.test(type) ? Math.abs(amount) : /^(credit|cr)$/i.test(type) ? -Math.abs(amount) : amount * flip;
    }
    if (!date || !amount) continue;
    rows.push({
      date, amount, card, issuer, desc: (r[at.desc] || '').replace(/\s+/g, ' ').trim(), bankCat: (r[at.cat] || '').trim(),
      acct: ((r[at.acct] || '').match(/(\d{4})\s*$/) || [])[1] || '',
    });
  }
  return { kind: 'csv', rows, check: null, issuer, card };
}

/* ---------- Quicken / QuickBooks downloads (.qfx .ofx .qbo) ---------- */

function parseOfx(text) {
  const tag = (s, t) => ((s.match(new RegExp(`<${t}>([^<\\r\\n]*)`, 'i')) || [])[1] || '').trim()
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const card = /<CREDITCARDMSGSRS/i.test(text), issuer = issuerOf(tag(text, 'ORG'));
  const acct = tag(text, 'ACCTID').slice(-4);
  const rows = text.split(/<STMTTRN>/i).slice(1).map(s => {
    const d = tag(s, 'DTUSER') || tag(s, 'DTPOSTED');
    return {
      date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, amount: -cents(tag(s, 'TRNAMT')),
      desc: tag(s, 'NAME') || tag(s, 'MEMO'), acct, card, issuer,
    };
  }).filter(r => r.amount && /^\d{4}-\d\d-\d\d$/.test(r.date));
  return { kind: 'ofx', rows, check: null, issuer, card };
}

/* ---------- names and categories ---------- */

const BRANDS = [
  ['Groceries', /safeway|trader joe|whole ?foods|kroger|publix|aldi|wegmans|h-e-b|\bheb\b|albertsons|food lion|giant food|stop & shop|shoprite|sprouts|instacart|costco(?! gas)|sam'?s ?club|meijer|harris teeter|winco|lidl|ralphs|vons|fred meyer|piggly wiggly|grocery|supermarket/i],
  ['Eating out', /^tst\s?\*|uber ?\*? ?eats|doordash|grubhub|postmates|starbucks|mcdonald|chipotle|chick-?fil-?a|taco bell|wendy'?s|burger king|subway|dunkin|panera|domino'?s|pizza hut|five guys|popeyes|panda express|dutch bros|sweetgreen|shake shack|sonic drive|\bkfc\b|restaurant|pizza|\bcafe\b|coffee|\bgrill\b|sushi|taqueria|bakery|\bdiner\b/i],
  ['Gas and car', /costco gas|shell (oil|service)|chevron|exxon|mobil\b|\bbp\b|sunoco|arco\b|speedway|marathon petro|valero|circle k|7-eleven|wawa|quiktrip|sheetz|phillips 66|jiffy lube|autozone|o'?reilly auto|parking|parkmobile|e-?zpass|carpay|auto (loan|finance)|car wash|\bdmv\b/i],
  ['Travel', /\buber\b|\blyft\b|airbnb|vrbo|expedia|priceline|priceln|super\.com|booking\.com|hotels?\.com|marriott|hilton|hyatt|delta air|united air|american air|southwes|jetblue|alaska air|spirit air|frontier air|amtrak|hertz|enterprise rent|avis\b|turo\b|\bmta\b|\btransit\b/i],
  ['Subscriptions and fun', /netflix|hulu|spotify|disney ?plus|\bhbo\b|max\.com|paramount\+?|peacock|youtube|apple\.com\/bill|audible|kindle|patreon|openai|chatgpt|claude\.ai|anthropic|adobe|dropbox|google \*|playstation|xbox|nintendo|steam(games| purchase)|ticketmaster|\bamc\b|cinema|regal\b|theat(er|re)|planet fitness|\bgym\b/i],
  ['Bills and phone', /verizon|at&t|\batt\b|t-?mobile|comcast|xfinity|spectrum|cox ?(comm|res)|google fi|mint mobile|electric|\bpower\b|\bwater\b|\bgas co|pg&?e|con ?ed|duke energy|national grid|utilit|insurance|geico|progressive|state farm|allstate|lemonade/i],
  ['Rent and home', /\brent\b|mortgage|apartments?|property m|\bhoa\b|home depot|lowe'?s|ikea|ace hardware|wayfair/i],
  ['Health', /\bcvs\b|walgreens|rite aid|pharmacy|kaiser|dental|dentist|medical|hospital|\bclinic\b|optometr|labcorp|quest diag/i],
  ['Shopping', /amazon|amzn|walmart|wal-?mart|target\b|best ?buy|ebay|etsy|apple store|macy'?s|nordstrom|t\.?j\.? ?maxx|marshall'?s|ross stores|old navy|\bgap\b|uniqlo|h&m|zara|nike|sephora|ulta\b|dollar (tree|general)|temu|shein|petsmart|petco|chewy|rei\b/i],
  ['Sent to people', /zelle|venmo|cash app/i],
  ['Cash and checks', /\batm\b|cash withdrawal|^check\b(?! ?card)/i],
];
const BANK_CATS = [
  [/grocer|supermarket/i, 'Groceries'], [/dining|restaurant|food/i, 'Eating out'], [/gas|automotive/i, 'Gas and car'],
  [/travel|airfare|lodging|car rental/i, 'Travel'], [/entertainment/i, 'Subscriptions and fun'],
  [/phone|cable|internet|utilit|insurance|bills/i, 'Bills and phone'], [/health|medical/i, 'Health'],
  [/merchandise|shopping/i, 'Shopping'], [/home/i, 'Rent and home'], [/fee|interest/i, 'Fees and interest'],
];
const OTHER = 'Everything else';

const NICE = { AMZN: 'Amazon', ATM: 'ATM cash', 'TRADER JOE': "Trader Joe's", MCDONALD: "McDonald's", WENDYS: "Wendy's", "MARSHALL'S": 'Marshalls',
  BESTBUY: 'Best Buy', PRICELN: 'Priceline', COXRES: 'Cox', 'COX COMM': 'Cox', TJMAXX: 'TJ Maxx', 'T.J.MAXX': 'TJ Maxx', 'WAL-MART': 'Walmart', 'WAL MART': 'Walmart' };
const title = s => s.toLowerCase().replace(/(^|[\s&/-])([a-z])/g, (_, a, b) => a + b.toUpperCase());

function tidy(desc) {
  let s = desc.replace(/^(debit card|digital card|card|pos|recurring|checkcard)\s*(purchase|debit)?\s*[-:]?\s*/i, '')
    .replace(/^(withdrawal (from|to)|deposit from|preauthorized|ach debit)\s+/i, '')
    .replace(/^(sq|tst|sp|py|paypal|pp)\s?\*\s?/i, '')
    .replace(/\s+((web|ppd|ach|ccd)\s+(id|pmts?|online|payment)\b.*|online pmt)$/i, '');
  s = s.split(/\s*[*#]|\s+\d{3,}|\d{5,}/)[0].replace(/\s+[A-Z]{2}(\s+US)?$/, '').replace(/[\s\-.,]+$/, '');
  return title(s || desc) || 'No description';
}

function describe(t) {
  if (t.fee || /^interest charge|annual fee|late fee|foreign transaction fee|overdraft|service (fee|charge)|maintenance fee/i.test(t.desc)) {
    return ['Fees and interest', /interest/i.test(t.desc) ? 'Interest' : 'Fees'];
  }
  const text = t.desc.replace(/^(debit card|digital card|card) purchase\s*-?\s*/i, '');
  for (const [cat, re] of BRANDS) {
    const m = text.match(re);
    // A brand gives a clean name; a generic word like "pizza" only gives the category.
    if (m) return [cat, /^(grocery|supermarket|restaurant|pizza|cafe|coffee|grill|sushi|taqueria|bakery|diner|parking|car wash|transit|cinema|theat(er|re)|gym|electric|power|water|utilit|insurance|rent|mortgage|apartments?|pharmacy|dental|dentist|medical|hospital|clinic|optometr|property m|hoa|auto (loan|finance)|tst\s?\*|zelle|venmo|cash app|check)$/i.test(m[0])
      ? tidy(t.desc) : NICE[m[0].toUpperCase()] || title(m[0].replace(/\s*\*\s*/, ' '))];
  }
  const b = t.bankCat && BANK_CATS.find(c => c[0].test(t.bankCat));
  return [b ? b[1] : OTHER, tidy(t.desc)];
}

/* ---------- what counts as spending ---------- */

const OWN = /(withdrawal to|deposit from|transfer (to|from)|xfer (to|from)).*(\b360\b|savings|checking|money market|\bsav\b|\bchk\b)|online (banking )?transfer (to|from)/i;
const INVEST = /robinhood|vanguard|fidelity|schwab|coinbase|wealthfront|betterment|acorns|e\*?trade/i;

// files: [{name, kind, rows, ...}] -> every transaction once, each marked counted or not (and why).
function combine(files) {
  // The same purchase can sit in a PDF and in a CSV, or in two CSVs that overlap. Statement PDFs
  // never overlap each other, so they count as one source and the fullest source wins.
  const seen = new Map(), added = new Set();
  files.forEach((f, i) => {
    f.repeats = 0;
    const print = f.rows.map(r => [r.acct, r.date, r.amount, r.desc].join('|')).join('\n');
    f.duplicate = !!print && added.has(print);
    if (f.duplicate) return;
    added.add(print);
    for (const r of f.rows) {
      const key = [r.acct || r.desc.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6), r.date, r.amount].join('|');
      const src = f.kind === 'pdf' ? 'pdf' : i;
      if (!seen.has(key)) seen.set(key, new Map());
      const by = seen.get(key);
      by.set(src, [...(by.get(src) || []), { ...r, file: f }]);
    }
  });
  const txns = [];
  for (const [key, by] of seen) {
    const lists = [...by.values()].sort((a, b) => b.length - a.length || !!b[0].bankCat - !!a[0].bankCat);
    lists[0].forEach((t, n) => txns.push({ ...t, id: `${key}|${n}` }));
    lists.slice(1).flat().forEach(t => t.file.repeats++);
  }
  txns.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.amount - a.amount));

  // Which stretch of time do we have card statements for, per card company?
  const span = {};
  for (const t of txns) if (t.card) {
    const s = span[t.issuer] ||= { from: t.date, to: t.date };
    if (t.date < s.from) s.from = t.date;
    if (t.date > s.to) s.to = t.date;
  }
  const paidIn = txns.filter(t => t.card && t.amount < 0 && PAID.test(t.desc));

  // PDFs carry no categories. If a CSV has the bank's category for the same place, borrow it.
  const learned = new Map();
  for (const t of txns) { [t.cat, t.place] = describe(t); if (t.cat !== OTHER) learned.set(t.place, t.cat); }

  for (const t of txns) {
    if (t.cat === OTHER) t.cat = learned.get(t.place) || OTHER;
    t.counted = true;
    const skip = why => { t.counted = false; t.why = why; };
    if (t.card) {
      if (t.amount < 0) {
        if (PAID.test(t.desc)) skip('Payment to your card');
        else if (/cash ?back|reward/i.test(t.desc)) skip('Cash back');
      }
      continue;
    }
    if (OWN.test(t.desc) && !/zelle/i.test(t.desc)) { skip('Moved between your accounts'); continue; }
    if (t.amount < 0) {
      if (!/purchase return|card (credit|refund|return|reversal)/i.test(t.desc)) skip('Money in');
      continue;
    }
    if (INVEST.test(t.desc)) { skip('Investing'); continue; }
    const pay = !/carpay|auto (loan|finance)|^(debit|digital) card/i.test(t.desc) && ISSUERS.find(i => i[2].test(t.desc));
    if (pay) {
      // Paying a card is only double counting if that card's purchases are here too.
      const match = paidIn.findIndex(p => p.amount === -t.amount && Math.abs(Date.parse(p.date) - Date.parse(t.date)) <= 7 * DAY);
      const s = span[pay[0]];
      if (match >= 0) paidIn.splice(match, 1);
      if (match >= 0 || (s && t.date >= s.from && t.date <= addDays(s.to, 35))) skip('Card payment, purchases already counted');
      else { t.cat = 'Card payments, no statement'; t.place = 'Card payment'; }
    }
  }
  return txns;
}

/* ---------- totals ---------- */

const sum = list => list.reduce((s, t) => s + t.amount, 0);

function byKey(list, key) {
  const m = new Map();
  for (const t of list) { const k = t[key]; const e = m.get(k) || { name: k, total: 0, n: 0 }; e.total += t.amount; e.n++; m.set(k, e); }
  return [...m.values()].sort((a, b) => (a.name === OTHER) - (b.name === OTHER) || b.total - a.total);
}

// Every month from first to last, including empty ones, so a missing statement shows as a hole.
// Card statements run mid-month to mid-month, so at either end of the range one account can stop
// weeks before another. Those months look cheap only because purchases are missing: mark them partial.
function months(all, counted) {
  if (!all.length) return [];
  const dates = all.map(t => t.date).sort(), first = dates[0], last = dates[dates.length - 1];
  const totals = {}, has = new Set(all.map(t => t.date.slice(0, 7)));
  for (const t of counted) totals[t.date.slice(0, 7)] = (totals[t.date.slice(0, 7)] || 0) + t.amount;
  const spans = {}, spends = new Set(counted.map(t => `${t.card}|${t.acct}`));
  for (const t of all) {
    const k = `${t.card}|${t.acct}`;
    if (!spends.has(k)) continue;
    const s = spans[k] ||= { from: t.date, to: t.date };
    if (t.date < s.from) s.from = t.date;
    if (t.date > s.to) s.to = t.date;
  }
  const monthEnd = d => new Date(+d.slice(0, 4), +d.slice(5, 7), 0).getDate();
  let wholeFrom = '', wholeTo = '9999';
  for (const s of Object.values(spans)) {
    // Only near the ends: an account opened or closed in the middle of the range is not a gap.
    if (s.from < addDays(first, 62)) {
      const from = +s.from.slice(8) > 7 ? addDays(s.from.slice(0, 8) + '01', 32).slice(0, 7) : s.from.slice(0, 7);
      if (from > wholeFrom) wholeFrom = from;
    }
    if (s.to > addDays(last, -62)) {
      const to = +s.to.slice(8) < monthEnd(s.to) - 6 ? addDays(s.to.slice(0, 8) + '01', -1).slice(0, 7) : s.to.slice(0, 7);
      if (to < wholeTo) wholeTo = to;
    }
  }
  const out = [];
  for (let y = +first.slice(0, 4), m = +first.slice(5, 7); ;) {
    const id = `${y}-${pad(m)}`;
    if (id > last.slice(0, 7)) break;
    out.push({
      id, year: String(y), month: m, total: totals[id] || 0, empty: !has.has(id),
      partial: id < wholeFrom || id > wholeTo,
    });
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

// Average over whole months only: half a month would drag it down.
function average(list) {
  const real = list.filter(m => !m.empty), whole = real.filter(m => !m.partial), use = whole.length ? whole : real;
  return { value: use.length ? Math.round(use.reduce((s, m) => s + m.total, 0) / use.length) : 0, n: use.length, whole: whole.length > 0 };
}

const api = { cents, toDate, parsePdf, parseCsv, parseOfx, combine, byKey, months, average, sum, OTHER };
if (typeof module !== 'undefined') module.exports = api; else root.Bank = api;
})(typeof self !== 'undefined' ? self : this);
