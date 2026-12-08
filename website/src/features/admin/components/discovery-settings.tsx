'use client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/messages';
import { useAdminMutation } from '../hooks/use-admin-mutation';
import { adminUi } from '../ui-messages';
export function DiscoverySettings({ locale, initial }: {
    locale: Locale;
    initial: {
        enabled: boolean;
        intervalDays: 7 | 14;
    };
}) { const t = adminUi[locale], write = useAdminMutation(); return <Card className="gap-4 p-6"><h2 className="text-xl font-semibold">{t.settings}</h2><form key={JSON.stringify(initial)} className="grid max-w-xl gap-4" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); write.mutate({ path: '/admin/integrations/discovery/settings', value: { enabled: data.has('enabled'), intervalDays: Number(data.get('intervalDays')) } }); }}><Label className="flex items-center gap-2"><Checkbox name="enabled" defaultChecked={initial.enabled}/>{t.enabled}</Label><Label className="grid gap-2">{t.schedule}<FormSelect name="intervalDays" defaultValue={String(initial.intervalDays)}><FormSelectOption value="7">{t.weekly}</FormSelectOption><FormSelectOption value="14">{t.fortnightly}</FormSelectOption></FormSelect></Label><Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button></form>{write.error && <p role="alert" className="text-destructive">{write.error.message}</p>}{write.isSuccess && <p role="status" className="text-primary">{t.saved}</p>}</Card>; }
