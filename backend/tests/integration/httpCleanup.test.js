/** Verify HTTP deadlines and MongoDB fixture teardown for stalled integration requests. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { request } from '../fixtures/http.js';
import { mongoTest } from '../fixtures/mongoHttp.js';

const runNode = promisify(execFile);
const probe = fileURLToPath(new URL('../fixtures/httpCleanupProbe.js', import.meta.url));

test('HTTP deadline also cancels a response that stalls after sending headers', { timeout: 5000 }, async t => {
  let sentBody = false;
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.write('{"unfinished":');
    sentBody = true;
  }).listen(0, '127.0.0.1');
  t.after(async () => {
    if (server.listening) {
      const closed = once(server, 'close');
      server.close();
      // A regression in request cancellation must not keep this test-only listener open.
      server.closeAllConnections();
      await closed;
    }
  });
  await once(server, 'listening');
  const baseUrl = 'http://127.0.0.1:' + server.address().port;
  await assert.rejects(request(baseUrl, '/stall', { timeoutMs: 750, signal: t.signal }), { name: 'TimeoutError' });
  assert.ok(sentBody);
});

for (const [mode, expectedOutcome, expectedClientError] of [
  ['request-timeout', /failureType: 'testCodeFailure'.*name: 'TimeoutError'/s, 'TimeoutError'],
  ['test-timeout', /failureType: 'testTimeoutFailure'.*test timed out after 3000ms/s, 'AbortError'],
  ['assertion-failure', /failureType: 'testCodeFailure'.*deliberate assertion failure/s, 'AbortError'],
]) {
  mongoTest('stalled HTTP fixture cleans up after ' + mode, async (_t, fixture) => {
    // Run the probe as a standalone test runner with TAP output.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = await runNode(process.execPath, ['--test-reporter=tap', probe, mode], {
      env, timeout: 15000,
      windowsHide: true,
    }).then(() => assert.fail('The cleanup probe must fail as intended'), error => error);

    // Require a normal child exit with the intended failure before inspecting its resources.
    assert.equal(result.code, 1, result.message);
    assert.equal(result.signal, null);
    assert.equal(result.killed, false);
    assert.match(result.stdout, /^REQUEST STALLED\s*$/m);
    assert.match(result.stdout, new RegExp('^CLIENT ' + expectedClientError + '\\s*$', 'm'));
    assert.match(result.stdout, expectedOutcome);

    const line = result.stdout.match(/^FIXTURE (.+)$/m);
    assert.ok(line, result.stdout);
    const { database, baseUrl } = JSON.parse(line[1]);
    assert.match(database, /^todopp_test_[0-9a-f]{32}$/);
    assert.match(baseUrl, /^http:\/\/127\.0\.0\.1:\d+$/);
    const { databases } = await fixture.db.admin().listDatabases({ nameOnly: true, filter: { name: database } });
    assert.deepEqual(databases, []);
    await assert.rejects(request(baseUrl, '/tasks'), error => error.cause?.code === 'ECONNREFUSED');
  });
}
