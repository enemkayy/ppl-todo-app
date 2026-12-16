/** Define the persisted task ID sequence (docs/ARCHITECTURE.md#storage-and-concurrency). */
import { Schema } from 'mongoose';

const counterSchema = new Schema({
  _id: { type: String, required: true, enum: ['taskId'] },
  sequence: {
    type: Number,
    required: true,
    validate: value => Number.isSafeInteger(value) && value >= 0,
  },
}, { collection: 'counters', versionKey: false });

/**
 * Register or retrieve the counter model on the supplied connection.
 * @param {import('mongoose').Connection} connection Connection that owns the model.
 * @returns {import('mongoose').Model} Counter model for the counters collection.
 */
export function createCounterModel(connection) {
  return connection.models.Counter ?? connection.model('Counter', counterSchema);
}
