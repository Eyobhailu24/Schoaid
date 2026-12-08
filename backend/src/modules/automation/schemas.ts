import { z } from 'zod';
export const jobId = z.uuid();
export const taskKind = z.enum(['help_index','discovery_scan','receipt_ocr','payment_notice','deadline_update','cleanup','reconciliation','account_retention','discovery_retry']);
