import 'server-only';

const configured = process.env.SITE_URL?.trim() || 'http://localhost:3000';
const parsed = new URL(configured);
if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('SITE_URL must be an HTTP(S) origin.');
export const siteOrigin = parsed.origin;
const email = process.env.SUPPORT_EMAIL?.trim() || '';
export const supportEmail = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? email : '';
export const operatorName = process.env.OPERATOR_NAME?.trim() || '';
const date = process.env.POLICY_EFFECTIVE_DATE?.trim() || '';
const instant = new Date(`${date}T00:00:00Z`);
export const policyEffectiveDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(instant.valueOf()) && instant.toISOString().slice(0, 10) === date ? date : '';
export const refundPolicy = ['unused-7-days', 'before-review'].includes(process.env.REFUND_POLICY || '') ? process.env.REFUND_POLICY! : 'pending';
export const policiesApproved = process.env.LEGAL_PAGES_APPROVED === 'true' && Boolean(supportEmail && operatorName && policyEffectiveDate && refundPolicy !== 'pending');
