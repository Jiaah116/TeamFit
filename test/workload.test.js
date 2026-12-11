const assert = require('node:assert/strict');
const test = require('node:test');
const { createWorkloadStore } = require('../dist/workload.js');

const defaults = [
  { id: 1, name: 'Maya Chen', dailyCapacity: 6, committedHours: 18, lastConfirmed: '2026-11-29' },
  { id: 2, name: 'Jordan Lee', dailyCapacity: 7, committedHours: 26, lastConfirmed: '2026-11-27' }
];

test('workload overrides are saved per review without mutating shared defaults', () => {
  const store = createWorkloadStore(defaults);
  const slackReview = store.load('slack:one');
  slackReview[0].committedHours = 14;
  slackReview[0].lastConfirmed = '2026-12-02';
  store.save('slack:one', slackReview);

  assert.equal(store.load('slack:two')[0].committedHours, 18);
  assert.equal(store.load('slack:two')[0].lastConfirmed, '2026-11-29');
  assert.equal(store.load('slack:one')[0].committedHours, 14);
  assert.equal(defaults[0].committedHours, 18);
  assert.equal(defaults[0].lastConfirmed, '2026-11-29');
});

test('demo fixture workload starts from defaults and stays isolated by scenario', () => {
  const store = createWorkloadStore(defaults);
  const candidate = store.load('demo:candidate', { 1: 14 });
  assert.equal(candidate[0].committedHours, 14);

  const insufficient = store.load('demo:insufficient');
  assert.equal(insufficient[0].committedHours, 18);
  assert.equal(store.load('demo:candidate')[0].committedHours, 14);
  assert.equal(defaults[0].committedHours, 18);
});

test('workload store returns detached copies and rejects unknown preset members', () => {
  const store = createWorkloadStore(defaults);
  const first = store.load('slack:one');
  first[0].committedHours = 0;
  assert.equal(store.load('slack:one')[0].committedHours, 18);

  assert.throws(() => store.load('demo:bad', { 99: 1 }), /Unknown team member ID/);
});
