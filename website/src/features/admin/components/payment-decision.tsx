'use client';
import { Button } from '@/components/ui/button';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { useState } from 'react';
export type PaymentClaim = {
    id: string;
    orderId: string;
    submittedRef: string | null;
    fileId: string | null;
    status: string;
    reason: string | null;
    fields: Record<string, unknown> | null;
    ref: string;
    amount: string;
    currency: string;
    customer: string;
    createdAt: string;
};
export function PaymentDecision({ item, locale, busy, onDecision }: {
    item: PaymentClaim;
    locale: Locale;
    busy: boolean;
    onDecision: (input: unknown) => void;
}) {
    const p = portal[locale], am = locale === 'am';
    const [decision, setDecision] = useState('request_new_proof');
    return <form className="mt-3 grid gap-3" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const evidence = decision === 'approve' ? {
                reference: String(data.get('reference')), amount: Math.round(Number(data.get('amount')) * 100),
                paidAt: new Date(String(data.get('paidAt'))).toISOString(), evidence: String(data.get('evidence'))
            } : undefined;
            onDecision({ decision, note: String(data.get('note')), evidence });
        }}>
   <Label className="label">{am ? 'ውሳኔ' : 'Decision'}<FormSelect className="field" value={decision} onValueChange={setDecision}>
    <FormSelectOption value="request_new_proof">{am ? 'አዲስ ደረሰኝ ጠይቅ' : 'Request another receipt'}</FormSelectOption>
    <FormSelectOption value="reject">{am ? 'ውድቅ አድርግ' : 'Reject'}</FormSelectOption><FormSelectOption value="approve">{am ? 'አጽድቅ' : 'Approve'}</FormSelectOption></FormSelect></Label>
   {decision === 'approve' && <fieldset className="grid gap-3 rounded-xl border border-transparent p-3 sm:grid-cols-2">
    <legend className="font-medium">{am ? 'የነጋዴ መዝገብ' : 'Merchant statement'}</legend>
    <Label className="label">{p.reference}<Input name="reference" className="field" required defaultValue={item.submittedRef ?? ''} minLength={5} maxLength={80}/></Label>
    <Label className="label">{am ? 'በብር' : 'Amount in ETB'}<Input name="amount" className="field" required type="number" min="0.01" step="0.01" defaultValue={Number(item.amount) / 100}/></Label>
    <Label className="label">{am ? 'የክፍያ ጊዜ' : 'Payment time (local)'}<Input name="paidAt" className="field" required type="datetime-local"/></Label>
    <Label className="label">{am ? 'የመዝገብ ማጣቀሻ' : 'Statement reference'}<Input name="evidence" className="field" required minLength={4} maxLength={180}/></Label>
   </fieldset>}
   <Label className="label">{p.note}<Textarea name="note" className="field" required minLength={3} maxLength={800} rows={2}/></Label>
   <Button className="w-fit" disabled={busy}>{p.submit}</Button>
 </form>;
}
