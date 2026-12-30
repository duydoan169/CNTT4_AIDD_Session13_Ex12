import {afterEach, beforeEach, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {startServer} from './server-helper.js';

const valid = {roomId: 1, owner: 'Nam', title: 'Họp', date: '2030-06-01', startTime: '09:00', endTime: '10:00'};

// Chốt hành vi có sẵn của API trước khi tách file, kể cả chỗ trông chưa hợp lý.
describe('Booking API behavior kept by the refactor', () => {
  let server;
  beforeEach(async () => {
    server = await startServer();
  });
  afterEach(async () => {
    await server.stop();
  });

  const call = (method, path, body) => server.api(path, {method, body: JSON.stringify(body)});
  const list = async (query = '') => (await server.api(`/api/bookings${query}`)).body;

  it('sorts bookings of one owner by start time within a day', async () => {
    await call('POST', '/api/bookings', {...valid, startTime: '14:00', endTime: '15:00'});
    await call('POST', '/api/bookings', {...valid, startTime: '08:00', endTime: '09:00'});
    const times = (await list('?owner=Nam')).filter((b) => b.date === valid.date).map((b) => b.startTime);
    assert.deepEqual(times, ['08:00', '14:00']);
  });

  it('stores owner and title exactly as sent', async () => {
    assert.equal((await call('POST', '/api/bookings', {...valid, owner: ' Nam ', title: '  Họp  '})).status, 201);
    const created = (await list()).find((b) => b.date === valid.date);
    assert.equal(created.owner, ' Nam ');
    assert.equal(created.title, '  Họp  ');
  });

  it('accepts POST as well as PATCH to cancel', async () => {
    const result = await call('POST', '/api/bookings/1/cancel', {scope: 'single'});
    assert.deepEqual(result, {status: 200, body: {ok: true, id: 1, status: 'cancelled', cancelledIds: [1]}});
    assert.equal((await list()).find((b) => b.id === 1).status, 'cancelled');
  });

  it('answers 200 with no cancelled ids when cancelling twice', async () => {
    await call('PATCH', '/api/bookings/1/cancel', {scope: 'single'});
    const again = await call('PATCH', '/api/bookings/1/cancel', {scope: 'single'});
    assert.deepEqual(again, {status: 200, body: {ok: true, id: 1, status: 'cancelled', cancelledIds: []}});
  });

  it('cancels the following occurrences from one that is already cancelled', async () => {
    await call('POST', '/api/bookings', {...valid, repeatWeekly: true, weeks: 3});
    const [first, second, third] = (await list()).filter((b) => b.seriesId);
    await call('PATCH', `/api/bookings/${first.id}/cancel`, {scope: 'single'});
    const result = await call('PATCH', `/api/bookings/${first.id}/cancel`, {scope: 'following'});
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.cancelledIds, [second.id, third.id]);
    assert.ok((await list()).filter((b) => b.seriesId).every((b) => b.status === 'cancelled'));
  });
});
