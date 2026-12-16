/** Isolate REST integration data using the dedicated MongoDB fixture convention. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { connectDatabase } from '../../src/config/database.js';
import { createCounterRepository } from '../../src/repositories/counterRepository.js';
import { createTaskRepository } from '../../src/repositories/taskRepository.js';
import { createTaskService } from '../../src/services/taskService.js';
import { commandRequest as sendCommand, openApp, request as sendRequest } from './http.js';

const testUri = 'mongodb://127.0.0.1:27017/todopp_test';
const connectionOptions = { serverSelectionTimeoutMS: 5000 };
const requestedUri = process.env.MONGODB_URI;
if (requestedUri !== undefined && requestedUri !== testUri) {
  throw new Error('REST integration tests require MONGODB_URI=' + testUri);
}

/**
 * Register one case with an independent MongoDB namespace and guarded cleanup.
 * @param {string} name Test case name.
 * @param {Function} run Case receiving the test context and database fixture.
 * @param {{timeout?: number}} [options] Test runner deadline override for cleanup probes.
 * @returns {void} Registers a skipped case only when the test URI is unset.
 */
export function mongoTest(name, run, { timeout = 20000 } = {}) {
  test(name, {
    skip: requestedUri === undefined && 'Set MONGODB_URI to the dedicated local test URI to run MongoDB checks',
    timeout,
  }, async t => {
    const databaseName = 'todopp_test_' + randomUUID().replaceAll('-', '');
    const uri = 'mongodb://127.0.0.1:27017/' + databaseName;
    const inspection = mongoose.createConnection();
    const connections = [];
    const cleanup = [];
    const endOfFixture = new AbortController();
    const httpSignal = AbortSignal.any([t.signal, endOfFixture.signal]);
    let db;

    /** Clean up HTTP and child resources before destroying database connections and data. */
    function defer(close) {
      cleanup.unshift(close);
    }

    /** Verify the exact host, port, and random namespace before touching fixture data. */
    function assertFixtureTarget(connection, target) {
      assert.match(databaseName, /^todopp_test_[0-9a-f]{32}$/);
      assert.equal(target.databaseName, databaseName);
      assert.equal(connection.host, '127.0.0.1');
      assert.equal(connection.port, 27017);
    }

    /** Open real application repositories against this test's ready connection. */
    async function open() {
      const attempt = connectDatabase(uri);
      connections.push(attempt);
      const connection = await attempt;
      const taskRepository = createTaskRepository(connection.models.Task);
      const counterRepository = createCounterRepository(connection.models.Counter);
      const service = createTaskService({ taskRepository, counterRepository });
      return { service, taskRepository, counterRepository };
    }

    try {
      await inspection.openUri(testUri, connectionOptions);
      await inspection.db.command({ ping: 1 });
      const candidate = inspection.getClient().db(databaseName);
      // Set the cleanup target only after establishing that this namespace is fresh.
      assert.equal(await candidate.listCollections({}, { nameOnly: true }).hasNext(), false);
      db = candidate;
      assertFixtureTarget(inspection, db);
      const tasks = db.collection('tasks');
      const counters = db.collection('counters');
      t.signal.throwIfAborted();
      await run(t, {
        uri, db, tasks, counters, open, defer,
        /** Bind an in-process HTTP listener for this database fixture. */
        openHttp(options) {
          return openApp(t, options, defer);
        },
        /** Send a request that aborts when the owning test times out or enters cleanup. */
        request(baseUrl, path, options) {
          return sendRequest(baseUrl, path, { ...options, signal: httpSignal });
        },
        /** Send a TaskLang command with the same fixture cancellation. */
        commandRequest(baseUrl, action, command) {
          return sendCommand(baseUrl, action, command, httpSignal);
        },
        /** Capture both collections for persistence and no-write assertions. */
        async snapshot() {
          return {
            tasks: await tasks.find().sort({ id: 1 }).toArray(),
            counters: await counters.find().sort({ _id: 1 }).toArray(),
          };
        },
      });
    } finally {
      // Cancel sibling HTTP requests even when an assertion or one of several requests fails first.
      endOfFixture.abort();
      const failures = [];
      for (const close of cleanup) {
        try {
          await close();
        } catch (error) {
          failures.push(error);
        }
      }
      const attempts = await Promise.allSettled(connections);
      const writers = attempts.flatMap(attempt => attempt.status === 'fulfilled' ? [attempt.value] : []);
      const closed = await Promise.allSettled([inspection, ...writers].map(connection => connection.destroy()));
      for (const result of closed) {
        if (result.status === 'rejected') failures.push(result.reason);
      }
      // Use a separate client for the drop after shutting down every client exposed by the fixture.
      if (db && failures.length === 0) {
        const cleanupConnection = mongoose.createConnection();
        try {
          await cleanupConnection.openUri(testUri, connectionOptions);
          const target = cleanupConnection.getClient().db(databaseName);
          assertFixtureTarget(cleanupConnection, target);
          await target.dropDatabase();
          assert.equal(await target.listCollections({}, { nameOnly: true }).hasNext(), false);
        } finally {
          await cleanupConnection.destroy();
        }
      }
      if (failures.length) throw new AggregateError(failures, 'Could not confirm writer shutdown for fixture ' + databaseName);
    }
  });
}
