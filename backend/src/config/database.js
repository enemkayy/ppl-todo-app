/** Open a ready MongoDB connection for the shared persistence layer (docs/ARCHITECTURE.md#storage-and-concurrency). */
import mongoose from 'mongoose';
import { createCounterModel } from '../models/counterModel.js';
import { createTaskModel } from '../models/taskModel.js';
import { createCounterRepository } from '../repositories/counterRepository.js';
import { createTaskRepository } from '../repositories/taskRepository.js';
import { InfrastructureError } from '../utils/errors.js';

/**
 * Connect, verify the task ID index, and validate or initialize the counter.
 * @param {string} mongodbUri Private MongoDB URI.
 * @returns {Promise<import('mongoose').Connection>} Ready connection with Task and Counter registered. The caller owns shutdown.
 * @throws {InfrastructureError} If the connection or a readiness check fails. Failed connections are closed.
 */
export async function connectDatabase(mongodbUri) {
  if (typeof mongodbUri !== 'string' || mongodbUri.trim() === '') {
    throw new InfrastructureError('MongoDB URI is required');
  }

  const connection = mongoose.createConnection();
  try {
    await connection.openUri(mongodbUri, {
      autoCreate: false,
      autoIndex: false,
      serverSelectionTimeoutMS: 5000,
    });
    const taskRepository = createTaskRepository(createTaskModel(connection));
    const counterRepository = createCounterRepository(createCounterModel(connection));
    await taskRepository.ensureIdIndex();
    // Read the highest task ID first so a valid concurrent allocation cannot look stale.
    const highestTaskId = await taskRepository.getMaxId();
    await counterRepository.initialize(highestTaskId);
    return connection;
  } catch (error) {
    let cause = error;
    try {
      await connection.destroy();
    } catch (closeError) {
      cause = new AggregateError([error, closeError], 'Database initialization and cleanup failed');
    }
    if (cause instanceof InfrastructureError) throw cause;
    throw new InfrastructureError('MongoDB initialization failed', { cause });
  }
}
