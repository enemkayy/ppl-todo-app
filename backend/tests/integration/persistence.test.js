/** Verify task persistence against a dedicated local MongoDB server (docs/ARCHITECTURE.md#storage-and-concurrency). */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { connectDatabase } from '../../src/config/database.js';
import { createCounterRepository } from '../../src/repositories/counterRepository.js';
import { createTaskRepository } from '../../src/repositories/taskRepository.js';
import { createTaskService } from '../../src/services/taskService.js';
import { InfrastructureError, ValidationError } from '../../src/utils/errors.js';

const testUri = 'mongodb://127.0.0.1:27017/todopp_test';
const requestedUri = process.env.MONGODB_URI;
if (requestedUri !== undefined && requestedUri !== testUri) {
  throw new Error('Persistence tests require MONGODB_URI=mongodb://127.0.0.1:27017/todopp_test');
}

let fixtureConnection;
before(async () => {
  if (requestedUri === undefined) return;
  fixtureConnection = mongoose.createConnection();
  try {
    await fixtureConnection.openUri(testUri, { serverSelectionTimeoutMS: 5000 });
    await fixtureConnection.db.command({ ping: 1 });
  } catch (cause) {
    throw new Error('Could not reach the dedicated local MongoDB test instance', { cause });
  }
});

after(async () => {
  await fixtureConnection?.destroy();
});

function persistenceTest(name, run) {
  test(name, { skip: requestedUri === undefined && 'Set MONGODB_URI to the dedicated local test URI to run MongoDB checks' }, async t => {
    // Each case owns a fresh namespace under the designated test base name, even across separate test processes.
    const databaseName = 'todopp_test_' + randomUUID().replaceAll('-', '');
    const uri = testUri + databaseName.slice('todopp_test'.length);
    const db = fixtureConnection.getClient().db(databaseName);
    const connectionAttempts = [];

    function assertFixtureTarget() {
      assert.match(databaseName, /^todopp_test_[0-9a-f]{32}$/);
      assert.equal(db.databaseName, databaseName);
      assert.equal(fixtureConnection.host, '127.0.0.1');
      assert.equal(fixtureConnection.port, 27017);
    }

    assertFixtureTarget();
    assert.equal(await db.listCollections({}, { nameOnly: true }).hasNext(), false);
    t.after(async () => {
      const attempts = await Promise.allSettled(connectionAttempts);
      const closed = await Promise.allSettled(attempts
        .filter(attempt => attempt.status === 'fulfilled')
        .map(attempt => attempt.value.destroy()));
      assertFixtureTarget();
      await db.dropDatabase();
      const failure = closed.find(result => result.status === 'rejected');
      if (failure) throw failure.reason;
    });

    const tasks = db.collection('tasks');
    const counters = db.collection('counters');
    await run({
      tasks,
      counters,
      async snapshot() {
        return {
          tasks: await tasks.find().sort({ _id: 1 }).toArray(),
          counters: await counters.find().sort({ _id: 1 }).toArray(),
        };
      },
      async open() {
        const attempt = connectDatabase(uri);
        connectionAttempts.push(attempt);
        const connection = await attempt;
        const taskRepository = createTaskRepository(connection.models.Task);
        const counterRepository = createCounterRepository(connection.models.Counter);
        return {
          connection,
          taskRepository,
          service: createTaskService({ taskRepository, counterRepository }),
        };
      },
      db,
    });
  });
}

persistenceTest('creates the unique task ID index and seeds an empty database', async ({ tasks, counters, open }) => {
  const { service } = await open();
  assert.deepEqual(await service.getAllTasks(), []);
  assert.deepEqual(await counters.find().toArray(), [{ _id: 'taskId', sequence: 0 }]);
  const indexes = await tasks.indexes();
  assert.ok(indexes.some(index => index.unique === true && index.key.id === 1 &&
    Object.keys(index.key).length === 1 && !index.sparse && !index.partialFilterExpression));
  await service.createTask({ title: 'First' });
  await assert.rejects(tasks.insertOne({ id: 1 }), { code: 11000 });
});

persistenceTest('reuses a valid existing index and preserves counter sequences equal to or above the maximum ID', async ({ tasks, counters, open }) => {
  const indexName = await tasks.createIndex({ id: 1 }, { unique: true, name: 'existing_task_id' });
  await tasks.insertOne({ id: 4 });
  await counters.insertOne({ _id: 'taskId', sequence: 4 });
  await open();
  await counters.updateOne({ _id: 'taskId' }, { $set: { sequence: 9 } });
  await open();
  await open();
  assert.deepEqual(await counters.find().toArray(), [{ _id: 'taskId', sequence: 9 }]);
  assert.deepEqual((await tasks.indexes()).map(index => index.name).sort(), ['_id_', indexName].sort());
});

persistenceTest('concurrent readiness preserves a single valid counter and does not reset a live sequence', async ({ counters, open }) => {
  const connections = await Promise.allSettled(Array.from({ length: 6 }, () => open()));
  assert.deepEqual(connections.filter(result => result.status === 'rejected'), []);
  assert.deepEqual(await counters.find().toArray(), [{ _id: 'taskId', sequence: 0 }]);
  const { service } = connections[0].value;
  const [reopened, first] = await Promise.all([open(), service.createTask({ title: 'First' })]);
  assert.equal(first.id, 1);
  assert.equal((await reopened.service.createTask({ title: 'Second' })).id, 2);
  assert.deepEqual(await counters.find().toArray(), [{ _id: 'taskId', sequence: 2 }]);
});

for (const [description, existing] of [
  ['missing', null],
  ['below the highest ID', { sequence: 2 }],
  ['negative', { sequence: -1 }],
  ['fractional', { sequence: 3.5 }],
  ['unsafe', { sequence: Number.MAX_SAFE_INTEGER + 1 }],
  ['stored as text', { sequence: '5' }],
  ['lacking a sequence field', {}],
]) {
  persistenceTest('rejects readiness with a counter ' + description + ' and preserves existing data', async fixture => {
    const { tasks, counters, snapshot, open } = fixture;
    await tasks.insertOne({ id: 3, title: 'Existing' });
    if (existing !== null) await counters.insertOne({ _id: 'taskId', ...existing });
    const before = await snapshot();
    const connections = mongoose.connections.length;
    await assert.rejects(open(), InfrastructureError);
    assert.equal(mongoose.connections.length, connections);
    assert.deepEqual(await snapshot(), before);
  });
}

persistenceTest('does not repair duplicate task IDs or seed a counter when the unique index cannot be built', async fixture => {
  const { tasks, snapshot, open } = fixture;
  await tasks.insertMany([{ id: 5, title: 'Existing' }, { id: 5, title: 'Duplicate' }]);
  const before = await snapshot();
  await assert.rejects(open(), error => {
    assert.ok(error instanceof InfrastructureError);
    assert.equal(error.cause.code, 11000);
    assert.equal(error.publicMessage, 'An internal error occurred');
    return true;
  });
  assert.deepEqual(await snapshot(), before);
});

persistenceTest('treats a duplicate on a different counter index as a database failure', async ({ counters, open }) => {
  await counters.createIndex({ sequence: 1 }, { unique: true });
  await counters.insertOne({ _id: 'other', sequence: 0 });
  await assert.rejects(open(), error => {
    assert.ok(error instanceof InfrastructureError);
    assert.deepEqual(error.cause.keyPattern, { sequence: 1 });
    return true;
  });
  assert.deepEqual(await counters.find().toArray(), [{ _id: 'other', sequence: 0 }]);
});

persistenceTest('validates model creation and updates with the Unicode, enum, date, and tag rules', async ({ open }) => {
  const { connection, service, taskRepository } = await open();
  const model = connection.models.Task;
  const title = '😀'.repeat(200);
  const invalidTitle = title + '😀';
  const task = await service.createTask({ title: ' ' + title + ' ', dueDate: '2028-02-29', tags: ['PPL'] });

  for (const id of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(model.create({ id, title: 'Invalid ID' }), { name: 'ValidationError' });
  }
  for (const fields of [
    { title: ' ' + invalidTitle + ' ' },
    { status: 'open' },
    { priority: 'urgent' },
    { dueDate: '2026-02-29' },
    { tags: ['#school'] },
  ]) {
    await assert.rejects(model.create({ id: 2, title: 'Study', ...fields }), { name: 'ValidationError' });
    await assert.rejects(taskRepository.update(task.id, fields), { name: 'ValidationError' });
  }
  assert.equal(task.title, title);
  const direct = await model.create({ id: 2, title: ' ' + title + ' ', tags: ['School', 'school'] });
  assert.equal(direct.title, title);
  assert.deepEqual([...direct.tags], ['school']);
  const updated = await taskRepository.update(task.id, {
    title: ' ' + title.replace('😀', 'a') + ' ', dueDate: null, tags: [],
  });
  assert.equal(updated.title, title.replace('😀', 'a'));
  assert.equal(updated.dueDate, null);
  assert.deepEqual(updated.tags, []);

  await model.updateOne({ id: task.id }, { $set: { id: 99 } }, { runValidators: true });
  assert.equal((await service.getTaskById(task.id)).id, task.id);
  assert.equal(await service.getTaskById(99), null);
});

persistenceTest('stores the approved defaults and MongoDB dates and exposes exactly the eight DTO fields', async ({ tasks, open }) => {
  const { connection, service } = await open();
  const model = connection.models.Task;
  const storedTask = await model.create({ id: 40, title: ' Study ' });
  const stored = await tasks.findOne({ id: 40 });
  assert.equal(stored._id._bsontype, 'ObjectId');
  assert.ok(stored.createdAt instanceof Date);
  assert.ok(stored.updatedAt instanceof Date);
  assert.equal(stored.updatedAt.getTime(), stored.createdAt.getTime());
  assert.deepEqual(await service.getTaskById(storedTask.id), {
    id: 40, title: 'Study', status: 'pending', priority: 'medium', dueDate: null, tags: [],
    createdAt: stored.createdAt.toISOString(), updatedAt: stored.updatedAt.toISOString(),
  });
});

persistenceTest('persists ordered CRUD, combined filtering, partial patches, and actual zero-match writes', async ({ tasks, open }) => {
  const { service } = await open();
  const first = await service.createTask({ title: 'First', priority: 'high', dueDate: '2028-02-29', tags: ['PPL'] });
  const second = await service.createTask({ title: 'Second', priority: 'low' });
  const third = await service.createTask({ title: 'Third', priority: 'high' });
  assert.deepEqual(await service.getAllTasks(), [first, second, third]);
  assert.deepEqual(await service.getTaskById(first.id), first);
  assert.equal(await service.getTaskById(999), null);
  assert.deepEqual(await service.filterTasks({}), [first, second, third]);
  assert.deepEqual(await service.filterTasks({ priority: 'high' }), [first, third]);

  const priorTimestamp = new Date('2024-01-01T00:00:00Z');
  await tasks.updateOne({ id: first.id }, { $set: { updatedAt: priorTimestamp } });
  const patch = await service.updateTask(first.id, { status: 'completed', title: ' Updated ' });
  assert.deepEqual({ ...patch, updatedAt: first.updatedAt }, { ...first, status: 'completed', title: 'Updated' });
  assert.ok(Date.parse(patch.updatedAt) > priorTimestamp.getTime());
  assert.deepEqual(await service.filterTasks({ status: 'completed' }), [patch]);
  assert.deepEqual(await service.filterTasks({ status: 'completed', priority: 'high' }), [patch]);
  assert.deepEqual(await service.filterTasks({ status: 'completed', priority: 'low' }), []);
  assert.equal((await service.updateTaskStatus(first.id, 'completed')).status, 'completed');
  assert.equal((await service.updateTaskStatus(first.id, 'pending')).status, 'pending');
  assert.equal((await service.updateTaskStatus(first.id, 'pending')).status, 'pending');
  assert.deepEqual(await service.deleteTask(first.id), { id: first.id });
  assert.equal(await service.updateTask(first.id, { title: 'Gone' }), null);
  assert.equal(await service.updateTaskStatus(first.id, 'completed'), null);
  assert.equal(await service.deleteTask(first.id), null);
  assert.deepEqual(await service.getAllTasks(), [second, third]);
});

persistenceTest('invalid operations and read-only operations leave both collections unchanged', async ({ open, snapshot }) => {
  const { service } = await open();
  const task = await service.createTask({ title: 'Preserve' });
  const before = await snapshot();
  await assert.rejects(service.createTask({ title: 'Invalid', priority: 'urgent' }), ValidationError);
  await assert.rejects(service.updateTask(task.id, { title: 'Would change', dueDate: '2026-02-29' }), ValidationError);
  await assert.rejects(service.updateTaskStatus(task.id, 'open'), ValidationError);
  await assert.rejects(service.deleteTask(-1), ValidationError);
  await assert.rejects(service.filterTasks({ status: 'open' }), ValidationError);
  await service.getAllTasks();
  await service.getTaskById(task.id);
  await service.filterTasks({ status: 'pending' });
  assert.deepEqual(await snapshot(), before);
});

persistenceTest('allocates distinct IDs for concurrent creates across connections and never reuses deleted IDs', async ({ counters, open }) => {
  const first = await open();
  const second = await open();
  const services = [first.service, second.service];
  const results = await Promise.allSettled(Array.from({ length: 24 }, (_, index) =>
    services[index % services.length].createTask({ title: 'Task ' + index })));
  assert.deepEqual(results.filter(result => result.status === 'rejected'), []);
  const created = results.map(result => result.value);
  const expectedIds = Array.from({ length: created.length }, (_, index) => index + 1);
  assert.deepEqual(created.map(task => task.id).sort((a, b) => a - b), expectedIds);
  assert.deepEqual((await first.service.getAllTasks()).map(task => task.id), expectedIds);
  assert.equal((await counters.findOne({ _id: 'taskId' })).sequence, 24);
  await first.service.deleteTask(24);
  assert.equal((await second.service.createTask({ title: 'After highest deletion' })).id, 25);
  for (const task of await first.service.getAllTasks()) await first.service.deleteTask(task.id);
  assert.deepEqual(await second.service.getAllTasks(), []);
  assert.equal((await second.service.createTask({ title: 'After all deletions' })).id, 26);
});

persistenceTest('allocates the last safe ID and refuses further writes at exhaustion', async ({ counters, open, snapshot }) => {
  const { service } = await open();
  await counters.updateOne({ _id: 'taskId' }, { $set: { sequence: Number.MAX_SAFE_INTEGER - 1 } });
  assert.equal((await service.createTask({ title: 'Last ID' })).id, Number.MAX_SAFE_INTEGER);
  const before = await snapshot();
  assert.equal(before.counters[0].sequence, Number.MAX_SAFE_INTEGER);
  await assert.rejects(service.createTask({ title: 'Exhausted' }), InfrastructureError);
  assert.deepEqual(await snapshot(), before);
});

persistenceTest('does not upsert a counter when allocation finds it missing', async ({ counters, open, snapshot }) => {
  const { service } = await open();
  await counters.deleteOne({ _id: 'taskId' });
  await assert.rejects(service.createTask({ title: 'Cannot allocate' }), InfrastructureError);
  assert.deepEqual(await snapshot(), { tasks: [], counters: [] });
});

persistenceTest('preserves an allocation gap after an actual MongoDB insertion failure', async ({ db, open, snapshot }) => {
  const { service } = await open();
  await db.command({ collMod: 'tasks', validator: { title: { $ne: 'Blocked insert' } } });
  await assert.rejects(service.createTask({ title: 'Blocked insert' }), error => {
    assert.ok(error instanceof InfrastructureError);
    assert.equal(error.cause.code, 121);
    return true;
  });
  assert.deepEqual(await snapshot(), { tasks: [], counters: [{ _id: 'taskId', sequence: 1 }] });
  assert.equal((await service.createTask({ title: 'Next successful insert' })).id, 2);
});

persistenceTest('retains task state and allocation across disconnect and fresh readiness', async ({ counters, open }) => {
  const first = await open();
  const task = await first.service.createTask({ title: 'Saved' });
  const sequence = (await counters.findOne({ _id: 'taskId' })).sequence;
  await first.connection.destroy();

  const reopened = await open();
  assert.notEqual(reopened.connection, first.connection);
  assert.notEqual(reopened.service, first.service);
  assert.deepEqual(await reopened.service.getAllTasks(), [task]);
  assert.equal((await counters.findOne({ _id: 'taskId' })).sequence, sequence);
  assert.equal((await reopened.service.createTask({ title: 'Next' })).id, sequence + 1);
});
