const PREFIX = '[APA Assistant]';

export const logger = {
  info: (message: string, ...args: any[]) => {
    console.log(`%c${PREFIX} [INFO]%c ${message}`, 'color: #6366f1; font-weight: bold;', 'color: inherit;', ...args);
  },
  warn: (message: string, ...args: any[]) => {
    console.warn(`%c${PREFIX} [WARN]%c ${message}`, 'color: #f59e0b; font-weight: bold;', 'color: inherit;', ...args);
  },
  error: (message: string, ...args: any[]) => {
    console.error(`%c${PREFIX} [ERROR]%c ${message}`, 'color: #ef4444; font-weight: bold;', 'color: inherit;', ...args);
  }
};
