import { z } from 'zod';
export const jobId = z.uuid();
export const taskKind = z.enum([
  'roadmap_coverage','roadmap_media',
  'roadmap_sources',
  'roadmap_draft',
  'help_index',
  'discovery_scan',
  'receipt_ocr',
  'payment_notice',
  'deadline_update',
  'cleanup',
  'reconciliation',
  'account_retention',
  'discovery_retry',
]);
