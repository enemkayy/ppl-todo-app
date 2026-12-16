/** Verify that shared failures are distinguishable and expose safe response messages. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ImplementationPendingError,
  InfrastructureError,
  SemanticError,
  TaskNotFoundError,
  ValidationError,
} from '../../src/utils/errors.js';

test('validation errors identify the rejected field and provide a display message', () => {
  const error = new ValidationError('title', 'A title is required');
  assert.ok(error instanceof Error);
  assert.equal(error.name, 'ValidationError');
  assert.equal(error.field, 'title');
  assert.equal(error.publicMessage, 'A title is required');
});

test('absent tasks have a distinct internal type', () => {
  const error = new TaskNotFoundError();
  assert.ok(error instanceof Error);
  assert.equal(error.name, 'TaskNotFoundError');
  assert.equal(error.publicMessage, 'Task not found');
});

test('semantic rejections retain ordered rule issues', () => {
  const issues = [
    { code: 'SEM-01', message: 'A title is required' },
    { code: 'SEM-02', message: 'Priority is unsupported' },
  ];
  const error = new SemanticError(issues);
  assert.ok(error instanceof Error);
  assert.equal(error.name, 'SemanticError');
  assert.deepEqual(error.issues, issues);
  assert.equal(error.publicMessage, 'TaskLang semantic validation failed');
});

test('infrastructure errors retain an internal cause and expose a generic public message', () => {
  const cause = new Error('Private database diagnostics');
  const error = new InfrastructureError('Task lookup failed', { cause });
  assert.ok(error instanceof Error);
  assert.equal(error.name, 'InfrastructureError');
  assert.equal(error.message, 'Task lookup failed');
  assert.equal(error.cause, cause);
  assert.equal(error.publicMessage, 'An internal error occurred');
});

test('unfinished modules can still throw the existing pending error', () => {
  const error = new ImplementationPendingError('createTask');
  assert.ok(error instanceof Error);
  assert.equal(error.name, 'ImplementationPendingError');
  assert.equal(error.message, 'createTask is pending implementation');
});
