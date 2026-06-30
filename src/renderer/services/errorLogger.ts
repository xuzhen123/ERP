import { writeAuditLog } from './audit';

let installed = false;
let activeUserId = 'system';

export const describeUnknownError = (error: unknown): string => {
  if (error instanceof Error) {
    return [error.message, error.stack].filter(Boolean).join('\n');
  }
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
};

const logClientError = (action: string, target: string, detail: string) => {
  writeAuditLog(activeUserId, '系统错误', action, target, detail.slice(0, 2000)).catch((error) => {
    console.warn('Failed to write client error audit log:', error);
  });
};

export const installGlobalErrorLogger = (userId = 'system'): void => {
  activeUserId = userId;
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener('error', (event) => {
    logClientError('前端异常', event.filename || 'window.error', `${event.message}\n${describeUnknownError(event.error)}`);
  });

  window.addEventListener('unhandledrejection', (event) => {
    logClientError('未处理 Promise', 'unhandledrejection', describeUnknownError(event.reason));
  });
};
