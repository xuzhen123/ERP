import type { AuditLog } from '../types';
import { db } from './db';

export const writeAuditLog = async (
  userId: string,
  module: string,
  action: string,
  target: string,
  detail = ''
): Promise<AuditLog> => {
  const log: AuditLog = {
    id: `audit-${crypto.randomUUID()}`,
    userId,
    module,
    action,
    target,
    detail,
    createdAt: new Date().toISOString()
  };
  await db.auditLogs.put(log);
  return log;
};
