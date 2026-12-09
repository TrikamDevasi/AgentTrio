type LogLevel = 'info' | 'warn' | 'error';

function formatMessage(level: LogLevel, scope: string, message: string): string {
  const ts = new Date().toISOString();
  return `[${ts}] [${level.toUpperCase()}] [${scope}] ${message}`;
}

export const logger = {
  info(scope: string, message: string) {
    console.log(formatMessage('info', scope, message));
  },
  warn(scope: string, message: string) {
    console.warn(formatMessage('warn', scope, message));
  },
  error(scope: string, message: string, err?: unknown) {
    console.error(formatMessage('error', scope, message), err instanceof Error ? err.message : '');
  },
};
