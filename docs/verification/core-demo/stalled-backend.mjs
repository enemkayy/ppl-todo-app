/** Simulate an owned backend writer that leaves its HTTP listener and database open after IPC disconnect. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { connectDatabase } from '../../../backend/src/config/database.js';

const { MONGODB_URI, PORT } = process.env;
assert.equal(process.connected, true);
assert.match(MONGODB_URI, /^mongodb:\/\/127\.0\.0\.1:27017\/todopp_test_[a-f0-9]{32}$/);
const port = Number(PORT);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);

const connection = await connectDatabase(MONGODB_URI);
const server = createServer((_request, response) => {
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify({ ok: true, data: { status: 'ok' } }));
});

/** Acknowledge IPC shutdown while deliberately keeping the owned resources open. */
function stallShutdown() {
  assert.equal(server.listening, true);
  assert.equal(connection.readyState, 1);
  console.error('Probe left its listener and writer open after IPC disconnect');
}

process.once('disconnect', stallShutdown);
await once(server.listen(port, 'localhost'), 'listening');
// Keep a broken supervisor from leaving this synthetic child running indefinitely.
setTimeout(() => process.exit(1), 15_000).unref();
console.log('Todo++ API listening at http://localhost:' + port);
