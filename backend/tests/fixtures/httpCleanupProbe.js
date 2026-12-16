/** Intentionally fail one child test after starting a stalled HTTP request and writing fixture data. */
import assert from 'node:assert/strict';
import { mongoTest } from './mongoHttp.js';

const mode = process.argv[2];
assert.ok(['request-timeout', 'test-timeout', 'assertion-failure'].includes(mode));

mongoTest('stalled HTTP cleanup probe', async (_t, fixture) => {
  const { service } = await fixture.open();
  await service.createTask({ title: 'Cleanup probe' });
  assert.equal(await fixture.tasks.countDocuments(), 1);
  assert.equal((await fixture.counters.findOne({ _id: 'taskId' })).sequence, 1);

  const entered = Promise.withResolvers();
  const baseUrl = await fixture.openHttp({
    taskService: {
      ...service,
      /** Hold the HTTP response open without starting any further database operation. */
      async getAllTasks() {
        entered.resolve();
        return new Promise(() => {});
      },
    },
  });
  console.log('FIXTURE ' + JSON.stringify({ database: fixture.db.databaseName, baseUrl }));
  const pending = fixture.request(baseUrl, '/tasks', { timeoutMs: mode === 'request-timeout' ? 750 : 12000 });
  void pending.catch(error => console.log('CLIENT ' + error.name));
  await entered.promise;
  console.log('REQUEST STALLED');

  if (mode === 'assertion-failure') assert.fail('deliberate assertion failure');
  await pending;
}, { timeout: mode === 'test-timeout' ? 3000 : 20000 });
