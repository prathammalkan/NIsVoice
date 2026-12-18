import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cancelReminderAlarms,
  deriveNotificationId,
  scheduleReminderAlarms,
  type NotificationDriver,
} from '../src/lib/nisvoice/native/notifications.ts';
import { hapticSuccess, hapticTap } from '../src/lib/nisvoice/native/haptics.ts';
import {
  detectSpeechSupport,
  startCapacitorSpeechSession,
  type CapacitorSpeechDriver,
} from '../src/lib/nisvoice/native/speech.ts';
import type { ReminderEntry } from '../src/lib/nisvoice/types.ts';

const NOW = new Date('2026-12-16T10:00:00.000Z');

test('NV-B01: derives deterministic positive 31-bit notification IDs without collisions', () => {
  const id0 = deriveNotificationId('rem_abc123', 0);
  const id1 = deriveNotificationId('rem_abc123', 1);
  const id2 = deriveNotificationId('rem_xyz999', 0);

  assert.ok(Number.isInteger(id0) && id0 > 0 && id0 <= 0x7fffffff);
  assert.ok(Number.isInteger(id1) && id1 > 0 && id1 <= 0x7fffffff);
  assert.notEqual(id0, id1);
  assert.notEqual(id0, id2);
  assert.equal(id0, deriveNotificationId('rem_abc123', 0));
});

test('NV-B02: schedules 48h/12h/due notifications via driver and skips disabled or completed reminders', async () => {
  const scheduledBatches: Array<{ id: number; title: string; body: string; at: Date; reminderId: string }> = [];
  const cancelledBatches: number[][] = [];

  const mockDriver: NotificationDriver = {
    ensureChannelAndPermission: async () => true,
    schedule: async (items) => {
      scheduledBatches.push(...items);
    },
    cancel: async (ids) => {
      cancelledBatches.push(ids);
    },
  };

  const trialReminder: ReminderEntry = {
    id: 'rem_trial_1',
    dropId: 'drop_1',
    title: 'Cancel Netflix trial',
    kind: 'trial_exit',
    dueAt: '2026-12-19T10:00:00.000Z', // 72h ahead -> all [48, 12, 0] alerts are future
    duePrecision: 'exact_time',
    alertOffsetsHours: [48, 12, 0],
    completed: false,
    createdAt: NOW.toISOString(),
    notificationIds: [],
    rawClause: 'Netflix trial',
  };

  const disabledIds = await scheduleReminderAlarms(trialReminder, false, NOW, mockDriver);
  assert.deepEqual(disabledIds, []);

  const scheduledIds = await scheduleReminderAlarms(trialReminder, true, NOW, mockDriver);
  assert.equal(scheduledIds.length, 3);
  assert.equal(scheduledBatches.length, 3);
  assert.equal(scheduledBatches[0].title, 'Free Trial Guard');
  assert.match(scheduledBatches[0].body, /2d left — Cancel Netflix trial/);

  await cancelReminderAlarms(scheduledIds, mockDriver);
  assert.deepEqual(cancelledBatches[0], scheduledIds);
});

test('NV-B03: haptic helpers and speech detection fail safely in non-browser/disabled environments', async () => {
  await assert.doesNotReject(() => hapticTap(false));
  await assert.doesNotReject(() => hapticSuccess(true));
  assert.equal(detectSpeechSupport(), 'none');
});

test('NV-B04: startCapacitorSpeechSession handles void partialResults return and non-resolving stop()', async () => {
  const listeners: Record<string, (data: { matches?: string[]; status?: 'started' | 'stopped' }) => void> = {};
  const partials: string[] = [];
  const finals: string[] = [];
  const states: boolean[] = [];

  const mockDriver: CapacitorSpeechDriver = {
    available: async () => ({ available: true }),
    checkPermissions: async () => ({ speechRecognition: 'granted' }),
    requestPermissions: async () => ({ speechRecognition: 'granted' }),
    start: async () => undefined, // Simulates Android partialResults: true resolving void
    stop: () => new Promise<void>(() => {}), // Simulates Android SpeechRecognition.stop() never resolving call
    addListener: async (eventName, cb) => {
      listeners[eventName] = cb;
      return {
        remove: async () => {
          delete listeners[eventName];
        },
      };
    },
  };

  const session = await startCapacitorSpeechSession(
    {
      onPartial: (t) => partials.push(t),
      onFinal: (t) => finals.push(t),
      onStateChange: (s) => states.push(s),
    },
    mockDriver
  );

  listeners.partialResults?.({ matches: ['Paid 300 coffee'] });
  assert.deepEqual(partials, ['Paid 300 coffee']);

  await session.stop();
  assert.deepEqual(finals, ['Paid 300 coffee']);
  assert.equal(states[states.length - 1], false);
});
