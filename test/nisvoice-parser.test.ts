import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractMoneyAmount,
  parseClause,
  parseDropInput,
  resolveDateTime,
  splitIntoClauses,
} from '../src/lib/nisvoice/parser.ts';

const FIXED_NOW = new Date('2026-12-16T10:00:00.000Z');

test('NV-P01: splits messy 4-pillar sentence cleanly without breaking decimals or split lists', () => {
  const input =
    'Paid 240.50 on petrol via UPI, Aman owes me 800 for dinner, remind me cancel Netflix trial Friday 6pm, gate code 4491';
  const result = parseDropInput(input, FIXED_NOW);

  assert.equal(result.clauses.length, 4);
  assert.equal(result.drafts.length, 4);

  const [spend, iou, reminder, note] = result.drafts;
  assert.equal(spend.kind, 'spend');
  if (spend.kind === 'spend') {
    assert.equal(spend.amount, 240.5);
    assert.equal(spend.direction, 'expense');
    assert.equal(spend.paymentMode, 'upi');
    assert.equal(spend.category, 'Transport & Fuel');
  }

  assert.equal(iou.kind, 'iou');
  if (iou.kind === 'iou') {
    assert.equal(iou.person, 'Aman');
    assert.equal(iou.direction, 'owed_to_me');
    assert.equal(iou.amount, 800);
    assert.equal(iou.note, 'dinner');
  }

  assert.equal(reminder.kind, 'reminder');
  if (reminder.kind === 'reminder') {
    assert.equal(reminder.reminderKind, 'trial_exit');
    assert.ok(reminder.alertOffsetsHours.includes(48));
    assert.ok(new Date(reminder.dueAt).getTime() > FIXED_NOW.getTime());
  }

  assert.equal(note.kind, 'note');
  if (note.kind === 'note') {
    assert.ok(note.tags.includes('code'));
    assert.match(note.content, /4491/);
  }
});

test('NV-P02: extracts Indian currency formats (₹, Rs., /-, k, lakh) and ignores codes/times', () => {
  assert.equal(extractMoneyAmount('₹1,250.50 groceries').amount, 1250.5);
  assert.equal(extractMoneyAmount('Rs. 450 lunch').amount, 450);
  assert.equal(extractMoneyAmount('240/- auto').amount, 240);
  assert.equal(extractMoneyAmount('Got 2.5k cashback').amount, 2500);
  assert.equal(extractMoneyAmount('Salary 1.2 lakh credited').amount, 120000);
  assert.equal(extractMoneyAmount('gate code 4491').amount, null);
  assert.equal(extractMoneyAmount('call dentist at 6pm tomorrow').amount, null);
});

test('NV-P03: handles multi-way group splits with comma-separated names cleanly', () => {
  const clauses = splitIntoClauses('Split 1200 dinner with Aman, Riya');
  assert.equal(clauses.length, 1);

  const result = parseDropInput('Split 1200 dinner with Aman, Riya', FIXED_NOW);
  assert.equal(result.drafts.length, 2);

  for (const draft of result.drafts) {
    assert.equal(draft.kind, 'iou');
    if (draft.kind === 'iou') {
      assert.equal(draft.amount, 400); // 1200 / 3 people (user + Aman + Riya)
      assert.equal(draft.direction, 'owed_to_me');
      assert.equal(draft.note, 'dinner');
    }
  }
});

test('NV-P04: distinguishes I-owe vs Owed-to-me IOU directions accurately', () => {
  const [oweDraft] = parseClause('I owe Riya 500 for movie tickets', FIXED_NOW);
  assert.equal(oweDraft.kind, 'iou');
  if (oweDraft.kind === 'iou') {
    assert.equal(oweDraft.direction, 'i_owe');
    assert.equal(oweDraft.person, 'Riya');
    assert.equal(oweDraft.amount, 500);
  }

  const [borrowDraft] = parseClause('Borrowed 300 from Vikram', FIXED_NOW);
  assert.equal(borrowDraft.kind, 'iou');
  if (borrowDraft.kind === 'iou') {
    assert.equal(borrowDraft.direction, 'i_owe');
    assert.equal(borrowDraft.person, 'Vikram');
    assert.equal(borrowDraft.amount, 300);
  }

  const [lentDraft] = parseClause('Lent 1500 to Kabir', FIXED_NOW);
  assert.equal(lentDraft.kind, 'iou');
  if (lentDraft.kind === 'iou') {
    assert.equal(lentDraft.direction, 'owed_to_me');
    assert.equal(lentDraft.person, 'Kabir');
    assert.equal(lentDraft.amount, 1500);
  }
});

test('NV-P05: creates dual spend + warranty reminder when buying item with warranty', () => {
  const drafts = parseClause('Bought Sony earbuds 3500 with 1 year warranty', FIXED_NOW);
  assert.equal(drafts.length, 2);
  assert.equal(drafts[0].kind, 'spend');
  assert.equal(drafts[1].kind, 'reminder');

  if (drafts[0].kind === 'spend') {
    assert.equal(drafts[0].amount, 3500);
    assert.equal(drafts[0].category, 'Shopping');
  }
  if (drafts[1].kind === 'reminder') {
    assert.equal(drafts[1].reminderKind, 'warranty_expiry');
    const dueYear = new Date(drafts[1].dueAt).getFullYear();
    assert.equal(dueYear, 2027);
  }
});

test('NV-P06: distinguishes future bill due reminders from already-paid bills', () => {
  const [futureBill] = parseClause('Pay electricity bill 1800 tomorrow 10am', FIXED_NOW);
  assert.equal(futureBill.kind, 'reminder');
  if (futureBill.kind === 'reminder') {
    assert.equal(futureBill.reminderKind, 'bill_due');
  }

  const [paidBill] = parseClause('Paid 1800 electricity bill via GPay', FIXED_NOW);
  assert.equal(paidBill.kind, 'spend');
  if (paidBill.kind === 'spend') {
    assert.equal(paidBill.amount, 1800);
    assert.equal(paidBill.paymentMode, 'upi');
    assert.equal(paidBill.category, 'Bills & Utilities');
  }
});

test('NV-P07: resolves natural relative times, durations, and dates reliably', () => {
  const in2Hrs = resolveDateTime('call plumber in 2 hours', FIXED_NOW);
  assert.equal(in2Hrs.precision, 'exact_time');
  assert.equal(
    new Date(in2Hrs.dueAt).getTime() - FIXED_NOW.getTime(),
    2 * 3_600_000
  );

  const trial7d = resolveDateTime('Spotify 7 day free trial', FIXED_NOW);
  assert.equal(trial7d.precision, 'duration_end');
  const diffDays = Math.round(
    (new Date(trial7d.dueAt).getTime() - FIXED_NOW.getTime()) / 86_400_000
  );
  assert.equal(diffDays, 7);
});

test('NV-P08: preserves food phrases with "and" while splitting independent actions with "and"', () => {
  const singleFood = splitIntoClauses('Tea and snacks 65 cash');
  assert.equal(singleFood.length, 1);

  const multiAction = splitIntoClauses('Tea and snacks 65 cash and remind me call mom at 8pm');
  assert.equal(multiAction.length, 2);
});
