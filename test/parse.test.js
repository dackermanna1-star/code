// Run with: node --test
const test = require('node:test'), assert = require('node:assert');
const Bank = require('../parse.js');
const lines = s => s.trim().split('\n').map((text, i) => ({ text: text.trim(), x: /^\s{4}/.test(text) ? 90 : 40, y: 700 - i * 12, page: 1 }));
const file = (name, parsed) => ({ name, ...parsed });

const CARD = `
Venture Card | Visa Signature ending in 1234
Dec 14, 2025 - Jan 13, 2026 | 31 days in Billing Cycle
Feb 07, 2026 $95.00 $25.00
Previous Balance $200.00
Payments - $200.00
Interest Charged + $5.00
New Balance = $95.00
JANE SAMPLE #1234: Payments, Credits and Adjustments
Jan 7 Jan 7 CAPITAL ONE AUTOPAY PYMT - $200.00
Jan 8 Jan 9 AMAZON MKTPLACE PMTS - $10.00
JANE SAMPLE #1234: Transactions
Dec 28 Dec 29 SAFEWAY #55 SEATTLE WA $60.00
Jan 2 Jan 3 STARBUCKS 123 $40.00
Total Transactions for This Period $100.00
Total Interest for This Period $5.00
Total Interest charged $77.00`;

const BANK = `
STATEMENT PERIOD Jan 1 - Jan 31, 2026
360 Checking - 36012344321
Jan 1 Opening Balance $1,000.00
Jan 5 Deposit from ACME PAYROLL Credit + $500.00 $1,500.00
Jan 7 Withdrawal from CAPITAL ONE CRCARDPMT Debit - $200.00 $1,300.00
Jan 9 Withdrawal to 360 Performance Debit - $100.00 $1,200.00
    Savings XXXXXXX9876
Jan 12 Zelle money sent to SAM Debit - $30.00 $1,170.00
Jan 31 Closing Balance $1,170.00`;

const months = files => {
  const t = Bank.combine(files);
  return Object.fromEntries(Bank.months(t, t.filter(x => x.counted)).map(m => [m.id, m.total]));
};

test('card statement: year rollover, refund, interest, and it adds up', () => {
  const p = Bank.parsePdf(lines(CARD));
  assert.deepEqual(p.check, { off: 0 });
  assert.equal(p.rows.length, 5);
  assert.deepEqual(months([file('a.pdf', p)]), { '2025-12': 6000, '2026-01': 4000 - 1000 + 500 });
});

test('a misread amount is reported, not hidden', () => {
  assert.equal(Bank.parsePdf(lines(CARD.replace('123 $40.00', '123 $4.00'))).check.off, 3600);
});

test('checking: card payment and own transfer are not spending when the card is loaded', () => {
  const bank = Bank.parsePdf(lines(BANK));
  assert.deepEqual(bank.check, { off: 0 });
  assert.ok(bank.rows.every(r => r.acct === '4321'), 'a wrapped line must not change the account');
  assert.equal(months([file('a.pdf', Bank.parsePdf(lines(CARD))), file('b.pdf', bank)])['2026-01'], 3500 + 3000);
});

test('checking alone: the card payment is the only trace of that spending, so it counts', () => {
  assert.equal(months([file('b.pdf', Bank.parsePdf(lines(BANK)))])['2026-01'], 20000 + 3000);
});

test('the same purchases in a PDF, a CSV and a second copy count once', () => {
  const csv = Bank.parseCsv('Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit\n' +
    '2025-12-28,2025-12-29,1234,"SAFEWAY #55",Grocery,60.00,\n2026-01-02,2026-01-03,1234,STARBUCKS 123,Dining,40.00,\n');
  const pdf = () => file('a.pdf', Bank.parsePdf(lines(CARD)));
  assert.deepEqual(months([pdf(), file('a.csv', csv), pdf()]), { '2025-12': 6000, '2026-01': 3500 });
});

test('CSV sign: banks that show purchases as minus and as plus both work', () => {
  const chase = Bank.parseCsv('Transaction Date,Post Date,Description,Category,Type,Amount\n01/02/2026,01/03/2026,LYFT,Travel,Sale,-20.00\n01/05/2026,01/06/2026,Payment Thank You,,Payment,500.00\n');
  const amex = Bank.parseCsv('Date,Description,Amount\n01/02/2026,TARGET,20.00\n01/05/2026,AUTOPAY PAYMENT - THANK YOU,-500.00\n');
  for (const p of [chase, amex]) assert.deepEqual(p.rows.map(r => r.amount), [2000, -50000]);
});

test('months at the ends with a card missing are partial and left out of the average', () => {
  const t = (date, acct, card) => ({ date, acct, card, amount: 1000, desc: 'X', counted: true });
  const all = [t('2026-01-02', '1', false), t('2026-01-15', '2', true), t('2026-02-10', '1', false), t('2026-03-13', '2', true), t('2026-04-29', '1', false)];
  assert.deepEqual(Bank.months(all, all).map(m => m.partial), [true, false, true, true]);
});

test('Capital One pads names with spaces: Uber Eats is food, a ride is travel', () => {
  const p = Bank.parseCsv('Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit\n' +
    '2026-01-02,2026-01-03,1234,UBER   *EATS,Dining,20.00,\n2026-01-03,2026-01-04,1234,UBER   *TRIP,Other Travel,9.00,\n');
  assert.deepEqual(Bank.combine([file('a.csv', p)]).map(t => [t.place, t.cat]), [['Uber', 'Travel'], ['Uber Eats', 'Eating out']]);
});
