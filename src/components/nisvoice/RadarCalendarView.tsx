"use client";

import React, { useMemo, useState } from "react";
import {
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useNisVoice } from "@/components/nisvoice/NisVoiceProvider";
import { formatMoney } from "@/lib/nisvoice/ledger-math";
import {
  CURRENCY_META,
  type PaymentMode,
  type RecurringEvent,
  type RecurringEventType,
  type ReminderEntry,
} from "@/lib/nisvoice/types";

interface RadarCalendarViewProps {
  reminders: ReminderEntry[];
  recurringEvents: RecurringEvent[];
  onToggleReminder: (id: string) => Promise<void>;
  onEditReminder: (rem: ReminderEntry) => void;
  onDeleteReminder: (id: string) => Promise<void>;
  onAddRecurring: (
    event: Omit<RecurringEvent, "id" | "createdAt">
  ) => Promise<RecurringEvent>;
  onDeleteRecurring: (id: string) => Promise<void>;
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const RECURRING_TYPES: RecurringEventType[] = [
  "Trial Exit",
  "Subscription",
  "Warranty",
  "EMI / Bill",
];

export function RadarCalendarView({
  reminders,
  recurringEvents,
  onToggleReminder,
  onEditReminder,
  onDeleteReminder,
  onAddRecurring,
  onDeleteRecurring,
}: RadarCalendarViewProps) {
  const { snapshot } = useNisVoice();
  const activeCurrency = snapshot.settings.currency ?? "INR";
  const curSymbol = CURRENCY_META[activeCurrency]?.symbol ?? "₹";
  const now = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState(now.getDate());
  const [showAddForm, setShowAddForm] = useState(false);

  // Add recurring event form
  const [title, setTitle] = useState("");
  const [type, setType] = useState<RecurringEventType>("Trial Exit");
  const [dayOfMonth, setDayOfMonth] = useState(String(now.getDate()));
  const [amount, setAmount] = useState("");
  const [autopayMode, setAutopayMode] = useState<PaymentMode>("upi");

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth]);

  const daysInMonth = useMemo(
    () => new Date(viewYear, viewMonth + 1, 0).getDate(),
    [viewYear, viewMonth]
  );

  // Monday-first grid offset (0 = Mon ... 6 = Sun)
  const leadingEmptyCells = useMemo(() => {
    const jsDay = new Date(viewYear, viewMonth, 1).getDay();
    return (jsDay + 6) % 7;
  }, [viewYear, viewMonth]);

  // Group reminders belonging to viewed month
  const remindersByDay = useMemo(() => {
    const map = new Map<number, ReminderEntry[]>();
    for (const rem of reminders) {
      const d = new Date(rem.dueAt);
      if (Number.isNaN(d.getTime())) continue;
      if (d.getFullYear() === viewYear && d.getMonth() === viewMonth) {
        const day = d.getDate();
        const existing = map.get(day) ?? [];
        existing.push(rem);
        map.set(day, existing);
      }
    }
    return map;
  }, [reminders, viewYear, viewMonth]);

  const recurringByDay = useMemo(() => {
    const map = new Map<number, RecurringEvent[]>();
    for (const ev of recurringEvents) {
      const clampedDay = Math.min(ev.dayOfMonth, daysInMonth);
      const existing = map.get(clampedDay) ?? [];
      existing.push(ev);
      map.set(clampedDay, existing);
    }
    return map;
  }, [recurringEvents, daysInMonth]);

  const monthSummary = useMemo(() => {
    let scheduledCount = recurringEvents.length;
    let trialsCount = recurringEvents.filter((r) => r.type === "Trial Exit").length;
    remindersByDay.forEach((list) => {
      const pending = list.filter((r) => !r.completed);
      scheduledCount += pending.length;
      trialsCount += pending.filter((r) => r.kind === "trial_exit").length;
    });
    return { scheduledCount, trialsCount };
  }, [recurringEvents, remindersByDay]);

  const shiftMonth = (delta: number) => {
    const nextDate = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(nextDate.getFullYear());
    setViewMonth(nextDate.getMonth());
    setSelectedDay(1);
    setDayOfMonth("1");
  };

  const selectedDayReminders = remindersByDay.get(selectedDay) ?? [];
  const selectedDayRecurring = recurringByDay.get(selectedDay) ?? [];

  const handleSaveRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const parsedDay = Math.min(31, Math.max(1, Number(dayOfMonth) || selectedDay));
    const parsedAmt = Number(amount);
    await onAddRecurring({
      title: cleanTitle,
      type,
      dayOfMonth: parsedDay,
      amount: Number.isFinite(parsedAmt) && parsedAmt > 0 ? parsedAmt : undefined,
      autopayMode,
    });
    setTitle("");
    setAmount("");
    setShowAddForm(false);
    setSelectedDay(Math.min(parsedDay, daysInMonth));
  };

  return (
    <div className="space-y-3" data-testid="radar-calendar-view">
      {/* Month Summary Strip */}
      <div className="rounded-2xl border border-[#E4E6EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#16181D] p-3.5 chassis-shadow">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6C737E] dark:text-slate-400 whitespace-nowrap">
              {monthSummary.scheduledCount} scheduled
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E6EB] dark:border-white/10 text-[#111315] dark:text-[#F3F4F6] hover:bg-[#F4F5F6] dark:hover:bg-white/5"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[110px] text-center text-[13px] font-bold text-[#111315] dark:text-[#F3F4F6] whitespace-nowrap">
                {monthLabel}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E6EB] dark:border-white/10 text-[#111315] dark:text-[#F3F4F6] hover:bg-[#F4F5F6] dark:hover:bg-white/5"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 dark:bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap">
            <BellRing className="h-3 w-3 shrink-0" />
            <span>
              {monthSummary.trialsCount} trial{monthSummary.trialsCount === 1 ? "" : "s"} · 48h pre-alerts
            </span>
          </div>
        </div>

        {/* 7-column Calendar Matrix */}
        <div className="mt-3.5">
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#6C737E] dark:text-slate-500 pb-1.5">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: leadingEmptyCells }).map((_, i) => (
              <div key={`empty-${i}`} className="h-10" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dayRems = remindersByDay.get(day) ?? [];
              const dayRec = recurringByDay.get(day) ?? [];
              const isSelected = selectedDay === day;
              const isToday =
                now.getFullYear() === viewYear &&
                now.getMonth() === viewMonth &&
                now.getDate() === day;

              const hasTrialOrAmber =
                dayRems.some(
                  (r) => !r.completed && (r.kind === "trial_exit" || r.kind === "warranty_expiry")
                ) ||
                dayRec.some((ev) => ev.type === "Trial Exit" || ev.type === "Warranty");

              const hasCobaltEvent =
                dayRems.some(
                  (r) => !r.completed && r.kind !== "trial_exit" && r.kind !== "warranty_expiry"
                ) ||
                dayRec.some((ev) => ev.type !== "Trial Exit" && ev.type !== "Warranty");

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setSelectedDay(day);
                    setDayOfMonth(String(day));
                  }}
                  className={`relative flex h-10 flex-col items-center justify-center rounded-xl transition ${
                    isSelected
                      ? "bg-[#111315] dark:bg-[#4D78FF] text-white"
                      : isToday
                      ? "border border-[#1648F5] dark:border-[#4D78FF] text-[#1648F5] dark:text-[#4D78FF] font-bold"
                      : "hover:bg-[#F4F5F6] dark:hover:bg-white/[0.06] text-[#111315] dark:text-[#F3F4F6]"
                  }`}
                >
                  <span className="font-mono-num text-[12px] leading-none font-medium">
                    {day}
                  </span>
                  {(hasTrialOrAmber || hasCobaltEvent) && (
                    <span className="mt-1 flex items-center gap-0.5">
                      {hasTrialOrAmber && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? "bg-amber-300" : "bg-amber-500"
                          }`}
                        />
                      )}
                      {hasCobaltEvent && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? "bg-white" : "bg-[#1648F5] dark:bg-[#4D78FF]"
                          }`}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Day Agenda */}
      <div className="rounded-2xl border border-[#E4E6EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#16181D] p-3.5 chassis-shadow">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E4E6EB] dark:border-white/[0.08]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6C737E] dark:text-slate-400">
              Agenda · {selectedDay} {monthLabel.split(" ")[0]}
            </p>
            <p className="text-[12px] font-medium text-[#111315] dark:text-[#F3F4F6]">
              {selectedDayReminders.length + selectedDayRecurring.length} item(s)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full bg-[#1648F5]/10 dark:bg-[#4D78FF]/15 px-3 py-1.5 text-[11px] font-semibold text-[#1648F5] dark:text-[#4D78FF]"
          >
            {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{showAddForm ? "Cancel" : "Add Recurring"}</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={(e) => void handleSaveRecurring(e)}
            className="mt-3 space-y-2.5 rounded-xl border border-[#E4E6EB] dark:border-white/10 bg-[#F4F5F6] dark:bg-[#0D0E11] p-3"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., iCloud+ Auto-Renewal or Home Rent"
              className="w-full rounded-lg border border-[#E4E6EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#16181D] px-3 py-2 text-[13px] outline-none"
              required
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={type}
                onChange={(e) => setType(e.target.value as RecurringEventType)}
                className="rounded-lg border border-[#E4E6EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#16181D] px-2 py-2 text-[12px] outline-none"
              >
                {RECURRING_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={31}
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                placeholder="Day"
                className="font-mono-num rounded-lg border border-[#E4E6EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#16181D] px-2.5 py-2 text-[12px] outline-none"
              />
              <input
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`${curSymbol} Amt`}
                className="font-mono-num rounded-lg border border-[#E4E6EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#16181D] px-2.5 py-2 text-[12px] outline-none"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                value={autopayMode}
                onChange={(e) => setAutopayMode(e.target.value as PaymentMode)}
                className="rounded-lg border border-[#E4E6EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#16181D] px-2.5 py-1.5 text-[12px] outline-none"
              >
                <option value="upi">UPI Autopay</option>
                <option value="card">Card</option>
                <option value="bank">Bank Mandate</option>
                <option value="other">Manual</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-[#1648F5] dark:bg-[#4D78FF] px-3.5 py-1.5 text-[12px] font-semibold text-white"
              >
                Save Monthly Alert
              </button>
            </div>
          </form>
        )}

        <div className="mt-2.5 space-y-2">
          {selectedDayReminders.map((rem) => {
            const timeStr = new Date(rem.dueAt).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            });
            return (
              <div
                key={rem.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E6EB] dark:border-white/[0.08] bg-[#F4F5F6]/70 dark:bg-[#0D0E11] px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    aria-label={`Mark ${rem.title} complete`}
                    onClick={() => void onToggleReminder(rem.id)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      rem.completed
                        ? "border-[#15803D] bg-[#15803D] text-white"
                        : "border-[#9AA1AC] dark:border-white/30"
                    }`}
                  >
                    {rem.completed && <Check className="h-3 w-3" />}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`truncate text-[13px] font-semibold ${
                        rem.completed
                          ? "line-through text-[#6C737E]"
                          : "text-[#111315] dark:text-[#F3F4F6]"
                      }`}
                    >
                      {rem.title}
                    </p>
                    <p className="font-mono-num text-[11px] text-[#6C737E] dark:text-slate-400">
                      {timeStr} · {rem.kind === "trial_exit" ? "48h pre-alert" : rem.kind}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Edit ${rem.title}`}
                    onClick={() => onEditReminder(rem)}
                    className="rounded-lg p-1.5 text-[#6C737E] hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${rem.title}`}
                    onClick={() => void onDeleteReminder(rem.id)}
                    className="rounded-lg p-1.5 text-[#6C737E] hover:text-[#C81E1E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {selectedDayRecurring.map((ev) => (
            <div
              key={ev.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E6EB] dark:border-white/[0.08] bg-[#F4F5F6]/70 dark:bg-[#0D0E11] px-3 py-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#1648F5]/10 dark:bg-[#4D78FF]/15 text-[#1648F5] dark:text-[#4D78FF]">
                  <Clock className="h-3 w-3" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[#111315] dark:text-[#F3F4F6]">
                    {ev.title}
                  </p>
                  <p className="text-[11px] text-[#6C737E] dark:text-slate-400">
                    Monthly · {ev.type}
                    {ev.autopayMode ? ` · ${ev.autopayMode.toUpperCase()}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {ev.amount && (
                  <span className="font-mono-num text-[12px] font-semibold text-[#111315] dark:text-[#F3F4F6]">
                    {formatMoney(ev.amount, activeCurrency)}
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`Delete recurring ${ev.title}`}
                  onClick={() => void onDeleteRecurring(ev.id)}
                  className="rounded-lg p-1.5 text-[#6C737E] hover:text-[#C81E1E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {selectedDayReminders.length === 0 && selectedDayRecurring.length === 0 && (
            <p className="py-4 text-center text-[12px] text-[#6C737E] dark:text-slate-400">
              No scheduled trials, bills, or reminders on day {selectedDay}.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
