const test = require('node:test');
const assert = require('node:assert/strict');
const { reservationState, serverUsageState } = require('../src/server-presentation.cjs');
const { normalizeServer } = require('../src/domain.cjs');
const { currentWorkSummary } = require('../src/rental-tracking.cjs');

const node = { id: 2, status: 'AVAILABLE', observedStatus: 'AVAILABLE', reservationAllowed: true };
const now = Date.parse('2026-12-01T05:00:00Z');
const returning = jobs => ({ status: 'RETURNING', desiredRevision: 1, jobs });
const job = (extra = {}) => ({ id: 20, type: 'RETURN', status: 'PENDING', desiredRevision: 1, nextRunAt: '2026-12-01T04:59:00Z', ...extra });

test('pve06 unknown observation keeps the button closed and never says booking is available', () => {
  const server = normalizeServer({ ...node, observedStatus: 'UNKNOWN', reservationAllowed: false });
  const state = reservationState(server);
  assert.equal(state.allowed, false);
  assert.equal(state.badgeStatus, 'RESERVATION_PAUSED');
  assert.match(state.reason, /정상 상태/);
  assert.equal(server.observedStatus, 'UNKNOWN');
});

test('backend denial, missing flags and blocked node statuses cannot be overridden by presentation', () => {
  for (const status of ['MAINTENANCE', 'QUARANTINED', 'UNKNOWN', undefined]) {
    assert.equal(reservationState({ ...node, status }).allowed, false);
    assert.ok(reservationState({ ...node, status }).reason);
  }
  for (const reservationAllowed of [false, undefined, null, 'true']) assert.equal(reservationState({ ...node, reservationAllowed }).allowed, false);
  assert.deepEqual(reservationState(node), { allowed: true, badgeStatus: 'RESERVABLE', reason: '' });
});

test('admin distinguishes a booking, an active VM and a returning rental without changing backend state', () => {
  const rental = status => [{ serverId: 2, status }];
  assert.equal(serverUsageState(node, rental('RESERVED')), 'BOOKED');
  assert.equal(serverUsageState(node, rental('ACTIVE')), 'ACTIVE');
  assert.equal(serverUsageState(node, rental('PROVISIONING')), 'PROVISIONING');
  assert.equal(serverUsageState(node, rental('RETURNING')), 'RETURNING');
  assert.equal(serverUsageState(node, rental('RETURNED')), 'RESERVABLE');
  assert.equal(serverUsageState(node, [{ serverId: 3, status: 'ACTIVE' }]), 'RESERVABLE');
  assert.equal(serverUsageState({ ...node, status: 'MAINTENANCE' }, rental('ACTIVE')), 'MAINTENANCE');
});

test('pending return detects old-revision RUNNING work as a blocker, not ongoing deletion', () => {
  const rental = returning([job(), job({ id: 19, type: 'START', status: 'RUNNING', desiredRevision: 0 })]);
  const summary = currentWorkSummary(rental, now);
  assert.equal(summary.running, false);
  assert.equal(summary.blocked, true);
  assert.equal(summary.badgeStatus, 'RETURN_WAITING');
  assert.match(summary.text, /VM 시작.*대기/);
  assert.equal(rental.jobs[1].status, 'RUNNING');
});

test('return queue, execution, delayed work and failure have distinct presentations', () => {
  assert.equal(currentWorkSummary(returning([job()]), now).badgeStatus, 'RETURN_WAITING');
  assert.equal(currentWorkSummary(returning([job({ status: 'RUNNING' })]), now).badgeStatus, 'RETURN_RUNNING');
  for (const status of ['PENDING', 'RUNNING']) {
    const summary = currentWorkSummary(returning([job({ status, nextRunAt: '2026-11-25T09:05:00Z' })]), now);
    assert.equal(summary.badgeStatus, 'RETURN_ATTENTION');
    assert.equal(summary.error, undefined);
    assert.equal(summary.running, false);
    assert.match(summary.text, /실패로 확정된 것은 아니지만/);
  }
  assert.equal(currentWorkSummary(returning([job({ status: 'FAILED' })]), now).error, true);
  assert.equal(currentWorkSummary(returning([]), now).running, false);
});

test('only current return failure is shown and successful jobs alone never mark a rental returned', () => {
  const oldFailure = job({ id: 19, status: 'FAILED', desiredRevision: 0 });
  assert.equal(currentWorkSummary(returning([job(), oldFailure]), now).error, undefined);
  assert.equal(currentWorkSummary(returning([job({ status: 'SUCCEEDED' })]), now).badgeStatus, undefined);
  assert.equal(currentWorkSummary({ status: 'RETURNED', jobs: [oldFailure] }, now).text, '반납이 완료되었습니다.');
  const missingTime = currentWorkSummary(returning([job({ nextRunAt: null })]), now);
  assert.equal(missingTime.badgeStatus, 'RETURN_WAITING');
});
