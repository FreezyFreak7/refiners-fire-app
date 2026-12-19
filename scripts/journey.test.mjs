import test from 'node:test';
import assert from 'node:assert/strict';
import { finishTask, flowersEarned, historyForDevice, journey, todayKey } from '../src/utils/journey.ts';

test('Word, practice and either review or race count once in any order', () => {
  const day = '2026-12-16';
  const store = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => store.get(key), setItem: (key, value) => store.set(key, value),
  } });
  try {
    for (const task of ['race', 'race', 'review']) finishTask(task, day);
    assert.equal(journey(day, historyForDevice()).count, 1);
    finishTask('word', day);
    finishTask('practice', day);
    assert.equal(journey(day, historyForDevice()).count, 3);
    assert.equal(journey('2026-12-17', historyForDevice()).count, 0);
    assert.equal(flowersEarned(historyForDevice()), 0);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('UTC weeks span the year boundary and each awards at most one flower', () => {
  const days = ['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-03', '2027-01-04', '2027-01-05'];
  const history = Object.fromEntries(days.map(day => [day, { word: true }]));
  assert.equal(todayKey(new Date('2027-01-04T06:59:59+07:00')), '2027-01-03');
  assert.equal(journey('2027-01-03', history).active, 4);
  assert.equal(journey('2027-01-04', history).active, 1);
  assert.equal(flowersEarned(history), 1);
  history['2027-01-10'] = { review: true };
  assert.equal(flowersEarned(history), 2);
});
