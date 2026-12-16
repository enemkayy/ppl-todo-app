/** Define stored tasks and their public ID index (docs/ARCHITECTURE.md#storage-and-concurrency). */
import { Schema } from 'mongoose';
import { validateDueDate, validateTags, validateTaskId, validateTitle } from '../validators/taskValidator.js';

const taskSchema = new Schema({
  id: {
    type: Number,
    required: true,
    immutable: true,
    validate: value => validateTaskId(value) === value,
  },
  title: {
    type: String,
    required: true,
    trim: true,
    validate: value => validateTitle(value) === value,
  },
  status: { type: String, required: true, enum: ['pending', 'completed'], default: 'pending' },
  priority: { type: String, required: true, enum: ['low', 'medium', 'high'], default: 'medium' },
  dueDate: { type: String, default: null, validate: value => validateDueDate(value) === value },
  tags: { type: [String], required: true, default: [], set: validateTags },
}, { collection: 'tasks', timestamps: true, versionKey: false });

taskSchema.index({ id: 1 }, { unique: true });

/**
 * Register or retrieve the task model on the supplied connection.
 * @param {import('mongoose').Connection} connection Connection that owns the model.
 * @returns {import('mongoose').Model} Task model for the tasks collection.
 */
export function createTaskModel(connection) {
  return connection.models.Task ?? connection.model('Task', taskSchema);
}
