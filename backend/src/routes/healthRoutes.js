/** Provide the process-liveness endpoint specified in docs/API_SPEC.md. */
import { Router } from 'express';

/** @returns {import('express').Router} Router mounted under the /api prefix. */
export function healthRoutes() {
  const router = Router();
  router.get('/health', (_request, response) => {
    response.json({ ok: true, data: { status: 'ok' } });
  });
  return router;
}
