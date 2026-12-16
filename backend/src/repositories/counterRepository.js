/** Verify and allocate the task ID sequence (docs/ARCHITECTURE.md#storage-and-concurrency). */
import { InfrastructureError } from '../utils/errors.js';

const counterKey = { _id: 'taskId' };

function validateSequence(counter, highestTaskId) {
  if (!counter || !Number.isSafeInteger(counter.sequence) || counter.sequence < 0) {
    throw new InfrastructureError('Task ID counter is missing or invalid');
  }
  if (counter.sequence < highestTaskId) {
    throw new InfrastructureError('Task ID counter is below the highest stored task ID');
  }
}

/**
 * @param {import('mongoose').Model} counterModel Counter model bound to the active connection.
 * @returns {{initialize(highestTaskId: number | null): Promise<void>, allocateId(): Promise<number>}}
 */
export function createCounterRepository(counterModel) {
  return {
    /**
     * Validate the stored sequence, or seed an empty database using an insert.
     * @param {number | null} highestTaskId Highest task ID observed before reading the counter.
     * @throws {InfrastructureError} If the stored sequence is inconsistent with the task collection.
     */
    async initialize(highestTaskId) {
      if (highestTaskId !== null && (!Number.isSafeInteger(highestTaskId) || highestTaskId <= 0)) {
        throw new InfrastructureError('Highest stored task ID is invalid');
      }

      // Read the stored BSON value without Mongoose defaults or numeric casting.
      const existing = await counterModel.collection.findOne(counterKey, { readPreference: 'primary' });
      if (existing || highestTaskId !== null) {
        validateSequence(existing, highestTaskId ?? 0);
        return;
      }

      try {
        await counterModel.create({ ...counterKey, sequence: 0 });
      } catch (error) {
        // Only a collision on this counter key means another initializer won the insert race.
        if (error.code !== 11000 || error.keyPattern?._id !== 1 || error.keyValue?._id !== counterKey._id) {
          throw error;
        }
        const inserted = await counterModel.collection.findOne(counterKey, { readPreference: 'primary' });
        validateSequence(inserted, 0);
      }
    },

    /**
     * Reserve the next ID in one atomic write. A later task insert failure leaves a gap.
     * @returns {Promise<number>} Allocated positive safe integer.
     * @throws {InfrastructureError} If the guarded increment matches no counter.
     */
    async allocateId() {
      const counter = await counterModel.collection.findOneAndUpdate(
        { ...counterKey, sequence: { $gte: 0, $lt: Number.MAX_SAFE_INTEGER } },
        { $inc: { sequence: 1 } },
        { returnDocument: 'after', upsert: false },
      );
      if (!counter) throw new InfrastructureError('Task ID counter is missing or exhausted');
      return counter.sequence;
    },
  };
}
