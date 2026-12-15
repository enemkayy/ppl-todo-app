/** Read backend settings from the environment (docs/ARCHITECTURE.md). */

/**
 * Resolve local defaults without reading files or opening connections.
 * @param {NodeJS.ProcessEnv} [source] Environment values to read.
 * @returns {{port: number, frontendOrigin: string, appTimezone: string, mongodbUri: string | undefined}}
 * @throws {RangeError} If the port or timezone is invalid.
 * @throws {TypeError} If the CORS setting is not a single HTTP(S) origin.
 */
export function readEnv(source = process.env) {
  const port = Number(source.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError('PORT must be an integer from 1 to 65535');
  }

  const origin = new URL(source.FRONTEND_ORIGIN ?? 'http://localhost:5173');
  if (!['http:', 'https:'].includes(origin.protocol) ||
      origin.pathname !== '/' || origin.search || origin.hash ||
      origin.username || origin.password) {
    throw new TypeError('FRONTEND_ORIGIN must be a single HTTP or HTTPS origin');
  }

  const appTimezone = source.APP_TIMEZONE ?? 'Asia/Ho_Chi_Minh';
  new Intl.DateTimeFormat('en', { timeZone: appTimezone });

  return {
    port,
    frontendOrigin: origin.origin,
    appTimezone,
    mongodbUri: source.MONGODB_URI,
  };
}
