'use client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/messages';
import { workspaceMessages } from '@/i18n/workspace';
import { useAdminMutation } from '../hooks/use-admin-mutation';
import { adminUi } from '../ui-messages';
export function ReviewAllowances({ locale, initial }: {
    locale: Locale;
    initial: {
        document: number;
        essay: number;
    };
}) { const t = adminUi[locale], w = workspaceMessages[locale], write = useAdminMutation(); return <section className="grid gap-4"><h1 className="text-3xl font-bold">{t.allowances}</h1><Card className="gap-4 p-6"><form key={JSON.stringify(initial)} className="grid max-w-xl gap-4" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); write.mutate({ path: '/admin/billing/allowances', value: { document: Number(data.get('document')), essay: Number(data.get('essay')) } }); }}>{(['document', 'essay'] as const).map(kind => <Label className="grid gap-2" key={kind}>{kind === 'document' ? w.documents : w.essays}<Input name={kind} type="number" required min={0} max={100} defaultValue={initial[kind]}/></Label>)}<Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button></form>{write.error && <p role="alert" className="text-destructive">{write.error.message}</p>}{write.isSuccess && <p role="status" className="text-primary">{t.saved}</p>}</Card></section>; }
