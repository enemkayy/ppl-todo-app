/** Share ACT-05 status feedback between the dashboard and its transient task rows. */
import { createContext } from 'react';

/** @typedef {{taskId: number, status: 'pending' | 'completed', error?: string} | null} StatusAttempt */

/**
 * The latest status attempt and its setter. An attempt without an error is pending.
 * Standalone action components use local feedback when there is no dashboard provider.
 * @type {import('react').Context<[StatusAttempt, import('react').Dispatch<import('react').SetStateAction<StatusAttempt>>] | null>}
 */
export const TaskStatusFeedbackContext = createContext(null);
