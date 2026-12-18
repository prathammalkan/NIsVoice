import {
  CURRENCY_META,
  type GroupDebtSummary,
  type GroupExpenseEntry,
  type IouEntry,
  type PersonBalanceSummary,
  type ReminderBuckets,
  type ReminderEntry,
  type ReminderKind,
  type SimplifiedTransfer,
  type SpendCategory,
  type SpendEntry,
  type SpendSummary,
  type SupportedCurrency,
} from './types.ts';

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizePersonKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function formatMoney(
  amount: number,
  currency: SupportedCurrency = 'INR'
): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.INR;
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat(meta.locale, {
    maximumFractionDigits: abs % 1 === 0 ? 0 : 2,
  }).format(abs);
  return `${amount < 0 ? '-' : ''}${meta.symbol}${formatted}`;
}

export function formatInr(amount: number): string {
  return formatMoney(amount, 'INR');
}

export function summarizeSpends(spends: SpendEntry[], now: Date = new Date()): SpendSummary {
  const todayStart = startOfLocalDay(now).getTime();
  const tomorrowStart = todayStart + MS_PER_DAY;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();

  let todayExpense = 0;
  let monthExpense = 0;
  let monthIncome = 0;
  let totalExpenseCount = 0;
  const categoryTotals = new Map<SpendCategory, number>();

  for (const entry of spends) {
    const ts = new Date(entry.occurredAt).getTime();
    if (!Number.isFinite(ts)) continue;

    if (entry.direction === 'expense') {
      totalExpenseCount += 1;
      if (ts >= todayStart && ts < tomorrowStart) {
        todayExpense += entry.amount;
      }
      if (ts >= monthStart && ts < nextMonthStart) {
        monthExpense += entry.amount;
        categoryTotals.set(
          entry.category,
          (categoryTotals.get(entry.category) ?? 0) + entry.amount
        );
      }
    } else if (ts >= monthStart && ts < nextMonthStart) {
      monthIncome += entry.amount;
    }
  }

  const cleanMonthExpense = roundMoney(monthExpense);
  const byCategory = Array.from(categoryTotals.entries())
    .map(([category, amount]) => ({
      category,
      amount: roundMoney(amount),
      sharePercent:
        cleanMonthExpense > 0 ? Math.round((amount / cleanMonthExpense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    todayExpense: roundMoney(todayExpense),
    monthExpense: cleanMonthExpense,
    monthIncome: roundMoney(monthIncome),
    netMonthFlow: roundMoney(monthIncome - monthExpense),
    totalExpenseCount,
    byCategory,
  };
}

export function aggregatePeopleBalances(ious: IouEntry[]): {
  people: PersonBalanceSummary[];
  totalOwedToMe: number;
  totalIOwe: number;
  netBalance: number;
} {
  const map = new Map<string, PersonBalanceSummary>();

  for (const iou of ious) {
    if (iou.settled) continue;
    const key = iou.personKey || normalizePersonKey(iou.person);
    if (!key) continue;

    let current = map.get(key);
    if (!current) {
      current = {
        personKey: key,
        person: iou.person,
        netAmount: 0,
        owedToMeTotal: 0,
        iOweTotal: 0,
        openCount: 0,
        entries: [],
      };
      map.set(key, current);
    }

    if (iou.direction === 'owed_to_me') {
      current.owedToMeTotal = roundMoney(current.owedToMeTotal + iou.amount);
      current.netAmount = roundMoney(current.netAmount + iou.amount);
    } else {
      current.iOweTotal = roundMoney(current.iOweTotal + iou.amount);
      current.netAmount = roundMoney(current.netAmount - iou.amount);
    }
    current.openCount += 1;
    current.entries.push(iou);
  }

  const people = Array.from(map.values())
    .filter((summary) => Math.abs(summary.netAmount) >= 0.01)
    .sort((a, b) => Math.abs(b.netAmount) - Math.abs(a.netAmount));

  let totalOwedToMe = 0;
  let totalIOwe = 0;
  for (const person of people) {
    if (person.netAmount > 0) totalOwedToMe += person.netAmount;
    else totalIOwe += Math.abs(person.netAmount);
  }

  return {
    people,
    totalOwedToMe: roundMoney(totalOwedToMe),
    totalIOwe: roundMoney(totalIOwe),
    netBalance: roundMoney(totalOwedToMe - totalIOwe),
  };
}

export function formatSettleMessage(
  summary: PersonBalanceSummary,
  currency: SupportedCurrency = 'INR'
): string {
  const absFormatted = formatMoney(Math.abs(summary.netAmount), currency);
  const recentNotes = summary.entries
    .slice(0, 3)
    .map((e) => e.note)
    .filter(Boolean)
    .join(', ');

  if (summary.netAmount > 0) {
    return `Hey ${summary.person}, quick reminder from NisVoice — net balance is ${absFormatted} pending${recentNotes ? ` (${recentNotes})` : ''}. You can settle whenever free!`;
  }
  return `Hey ${summary.person}, I owe you ${absFormatted}${recentNotes ? ` (${recentNotes})` : ''}. Sending it over shortly!`;
}

export function bucketReminders(
  reminders: ReminderEntry[],
  now: Date = new Date()
): ReminderBuckets {
  const nowMs = now.getTime();
  const todayStart = startOfLocalDay(now).getTime();
  const tomorrowStart = todayStart + MS_PER_DAY;
  const sevenDaysEnd = todayStart + 7 * MS_PER_DAY;

  const overdue: ReminderEntry[] = [];
  const today: ReminderEntry[] = [];
  const next7Days: ReminderEntry[] = [];
  const later: ReminderEntry[] = [];
  const completed: ReminderEntry[] = [];

  let activeTrialsCount = 0;
  let activeWarrantiesCount = 0;

  for (const item of reminders) {
    if (item.completed) {
      completed.push(item);
      continue;
    }

    if (item.kind === 'trial_exit') activeTrialsCount += 1;
    if (item.kind === 'warranty_expiry') activeWarrantiesCount += 1;

    const dueMs = new Date(item.dueAt).getTime();
    if (!Number.isFinite(dueMs)) {
      later.push(item);
      continue;
    }

    if (dueMs < nowMs) {
      overdue.push(item);
    } else if (dueMs < tomorrowStart) {
      today.push(item);
    } else if (dueMs < sevenDaysEnd) {
      next7Days.push(item);
    } else {
      later.push(item);
    }
  }

  const byDueAsc = (a: ReminderEntry, b: ReminderEntry) =>
    new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();

  overdue.sort(byDueAsc);
  today.sort(byDueAsc);
  next7Days.sort(byDueAsc);
  later.sort(byDueAsc);
  completed.sort(
    (a, b) =>
      new Date(b.completedAt ?? b.dueAt).getTime() -
      new Date(a.completedAt ?? a.dueAt).getTime()
  );

  return {
    overdue,
    today,
    next7Days,
    later,
    completed,
    activeTrialsCount,
    activeWarrantiesCount,
  };
}

export function computeAlertSchedule(
  dueAtIso: string,
  offsetsHours: number[],
  now: Date = new Date(),
  kind?: ReminderKind
): Date[] {
  const dueMs = new Date(dueAtIso).getTime();
  if (!Number.isFinite(dueMs)) return [];

  const minFutureMs = now.getTime() + 5_000;
  const uniqueMs = new Set<number>();

  for (const hoursBefore of offsetsHours) {
    const triggerMs = dueMs - hoursBefore * MS_PER_HOUR;
    if (triggerMs > minFutureMs) {
      uniqueMs.add(triggerMs);
    }
  }

  // Ensure at least one immediate/due reminder if dueAt itself is still in the future
  if (uniqueMs.size === 0 && dueMs > minFutureMs) {
    uniqueMs.add(dueMs);
  } else if (uniqueMs.size === 0 && kind === 'trial_exit' && dueMs > now.getTime()) {
    uniqueMs.add(minFutureMs);
  }

  return Array.from(uniqueMs)
    .sort((a, b) => a - b)
    .map((ms) => new Date(ms));
}

export function formatIsoDateLocal(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface SevenDayMetricPoint {
  dateISO: string;
  day: string;
  num: string;
  amount: number;
}

export function buildSevenDayMetrics(
  spends: SpendEntry[],
  now: Date = new Date()
): SevenDayMetricPoint[] {
  const totalsByDay = new Map<string, number>();
  for (const s of spends) {
    if (s.direction !== 'expense') continue;
    const d = new Date(s.occurredAt);
    if (Number.isNaN(d.getTime())) continue;
    const key = formatIsoDateLocal(d);
    totalsByDay.set(key, roundMoney((totalsByDay.get(key) ?? 0) + s.amount));
  }

  const points: SevenDayMetricPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const dateISO = formatIsoDateLocal(dt);
    points.push({
      dateISO,
      day: dt.toLocaleDateString([], { weekday: 'short' }).slice(0, 3),
      num: String(dt.getDate()),
      amount: totalsByDay.get(dateISO) ?? 0,
    });
  }
  return points;
}

/**
 * Greedy minimum-transfer group debt simplification across trip/shared participants.
 */
export function simplifyGroupDebts(
  members: string[],
  expenses: GroupExpenseEntry[]
): GroupDebtSummary {
  const balances: Record<string, number> = {};
  for (const m of members) balances[m] = 0;

  let totalSpend = 0;
  for (const exp of expenses) {
    totalSpend += exp.amount;
    const share = exp.amount / Math.max(1, exp.participants.length);
    balances[exp.paidBy] = (balances[exp.paidBy] ?? 0) + exp.amount;
    for (const p of exp.participants) {
      balances[p] = (balances[p] ?? 0) - share;
    }
  }

  const debtors: Array<{ name: string; amt: number }> = [];
  const creditors: Array<{ name: string; amt: number }> = [];

  for (const [name, bal] of Object.entries(balances)) {
    const rounded = Math.round(bal);
    if (rounded < -1) debtors.push({ name, amt: -rounded });
    else if (rounded > 1) creditors.push({ name, amt: rounded });
  }

  debtors.sort((a, b) => b.amt - a.amt);
  creditors.sort((a, b) => b.amt - a.amt);

  const transfers: SimplifiedTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const transferAmt = Math.min(debtors[i].amt, creditors[j].amt);
    if (transferAmt > 0) {
      transfers.push({
        from: debtors[i].name,
        to: creditors[j].name,
        amount: transferAmt,
      });
    }
    debtors[i].amt -= transferAmt;
    creditors[j].amt -= transferAmt;
    if (debtors[i].amt === 0) i += 1;
    if (creditors[j].amt === 0) j += 1;
  }

  return {
    totalSpend: roundMoney(totalSpend),
    perHeadAvg: members.length > 0 ? Math.round(totalSpend / members.length) : 0,
    balances,
    transfers,
  };
}
