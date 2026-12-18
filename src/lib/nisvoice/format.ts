export function formatDueLabel(dueAtIso: string, now: Date = new Date()): {
  label: string;
  isOverdue: boolean;
} {
  const due = new Date(dueAtIso);
  if (Number.isNaN(due.getTime())) {
    return { label: "Scheduled", isOverdue: false };
  }

  const diffMs = due.getTime() - now.getTime();
  const isOverdue = diffMs < 0;
  const absMins = Math.round(Math.abs(diffMs) / 60_000);

  if (absMins < 60) {
    const mins = Math.max(1, absMins);
    return {
      label: isOverdue ? `${mins}m overdue` : `In ${mins}m`,
      isOverdue,
    };
  }

  const absHours = Math.round(absMins / 60);
  if (absHours < 24 && due.toDateString() === now.toDateString()) {
    const timeStr = due.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return {
      label: isOverdue ? `Today · ${timeStr} (overdue)` : `Today · ${timeStr}`,
      isOverdue,
    };
  }

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (due.toDateString() === tomorrow.toDateString()) {
    const timeStr = due.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return { label: `Tomorrow · ${timeStr}`, isOverdue: false };
  }

  const days = Math.round(Math.abs(diffMs) / 86_400_000);
  if (isOverdue) {
    return { label: `${days}d overdue`, isOverdue: true };
  }

  const datePart = due.toLocaleDateString([], { month: "short", day: "numeric" });
  const timePart = due.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return {
    label: days <= 7 ? `In ${days}d · ${datePart}` : `${datePart} · ${timePart}`,
    isOverdue: false,
  };
}

export function formatShortTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}
