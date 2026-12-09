'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bookmark, ListChecks } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAccount } from '@/features/account/hooks/use-account';
import { scholarshipActivityKey,useScholarshipActivity } from '@/features/applications/hooks/use-workspace';
import { messages, type Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';

export function ListingActions({ id, locale }: { id: string; locale: Locale }) {
  const m = messages[locale];
  const client = useQueryClient();
  const router = useRouter();
  const account = useAccount();
  const activityKey = scholarshipActivityKey(account.data?.id,id);
  const activity = useScholarshipActivity(account.data?.id,id);
  const isSaved = activity.data?.saved ?? false;
  const existing = activity.data?.applicationId;
  const save = useMutation({
    mutationFn: (value: boolean) => api(`/saved/${id}`, { method: 'PUT', body: JSON.stringify({ saved: value }) }),
    onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ['saved', account.data?.id] }),client.invalidateQueries({queryKey:activityKey})]); router.refresh(); },
  });
  const start = useMutation({
    mutationFn: () => api<{ id: string }>('/applications', { method: 'POST', body: JSON.stringify({ cycleId: id }) }),
    onSuccess: async (application) => {
      await client.invalidateQueries({ queryKey: ['applications', account.data?.id] });
      await client.invalidateQueries({queryKey:activityKey});
      router.push(`/${locale}/applications?application=${application.id}#${application.id}`);
    },
  });

  if (account.isPending) return <p className="hint">{m.loading}</p>;
  if (account.isError) return <p role="alert" className="hint">{m.genericError}</p>;
  if (!account.data) return <div className="grid gap-2">
    <p className="hint">{m.needLogin}</p>
    <Button asChild><Link href={`/${locale}/sign-in?next=${encodeURIComponent(`/${locale}/scholarships/${id}`)}`}>{m.signIn}</Link></Button>
  </div>;
  return <div className="grid gap-2">
    {existing ? <Button asChild><Link href={`/${locale}/applications?application=${existing}#${existing}`}><ListChecks size={17} />{m.viewChecklist}</Link></Button>
      : <Button type="button" disabled={start.isPending || activity.isPending || activity.isError} onClick={() => start.mutate()}><ListChecks size={17} />{start.isPending ? m.working : m.start}</Button>}
    <Button type="button" variant="outline" aria-pressed={isSaved} disabled={save.isPending || activity.isPending || activity.isError} onClick={() => save.mutate(!isSaved)}>
      <Bookmark size={17} fill={isSaved ? 'currentColor' : 'none'} />{isSaved ? m.unsave : m.save}
    </Button>
    {(save.isError || start.isError || activity.isError) && <p role="alert" className="text-sm text-destructive">{m.genericError}</p>}
  </div>;
}
