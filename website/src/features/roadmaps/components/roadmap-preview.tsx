'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAccount } from '@/features/account/hooks/use-account';
import { useScholarshipActivity } from '@/features/applications/hooks/use-workspace';
import { ApiError } from '@/lib/api/client';
import { roadmapMessages } from '@/i18n/roadmaps';
import type { Locale } from '@/i18n/messages';
import type { Preview } from '../types';
import {
  useRoadmapStart,
  useRoadmapAccess,
  useExistingJourney,
} from '../hooks/use-roadmaps';
export function RoadmapPreview({
  locale,
  cycle,
  items,
}: {
  locale: Locale;
  cycle: string;
  items: Preview[];
}) {
  const t = roadmapMessages[locale],
    account = useAccount(),
    activity = useScholarshipActivity(account.data?.id, cycle),
    access = useRoadmapAccess(account.data?.id),
    start = useRoadmapStart(cycle, locale),
    journey = useExistingJourney(
      account.data?.id,
      activity.data?.applicationId ?? undefined,
    );
  return (
    <div className="grid gap-5">
      <p className="max-w-3xl text-muted-foreground">{t.premiumCopy}</p>
      {!items.length && (
        <Card className="p-5">
          <p>{t.notReady}</p>
        </Card>
      )}
      {items.map((item) => (
        <Card className="gap-5 p-5 sm:p-7" key={item.id}>
          <h2 className="text-2xl font-semibold" lang={item.locale}>
            {item.title}
          </h2>
          {item.locale !== locale && (
            <p className="text-sm text-muted-foreground">{t.localeFallback}</p>
          )}
          <p
            className="max-w-3xl whitespace-pre-line leading-relaxed text-muted-foreground"
            lang={item.locale}
          >
            {item.summary}
          </p>
          <ol className="grid gap-3 md:grid-cols-2" lang={item.locale}>
            {item.stages.map((stage) => (
              <li
                key={stage.id}
                className="rounded-xl bg-secondary/50 p-4 font-medium"
              >
                {stage.title}
              </li>
            ))}
          </ol>
          {account.data ? (
            journey.data ? (
              <Button asChild className="w-fit">
                <Link
                  href={`/${locale}/applications/${journey.data.applicationId}/roadmap`}
                >
                  {t.view}
                </Link>
              </Button>
            ) : access.data?.active ? (
              <Button
                className="w-fit"
                disabled={
                  start.isPending || activity.isPending || journey.isFetching
                }
                onClick={() => start.mutate(item.id)}
              >
                {t.start}
              </Button>
            ) : (
              <Button asChild className="w-fit">
                <Link href={`/${locale}/pricing`}>{t.premium}</Link>
              </Button>
            )
          ) : (
            <Button asChild className="w-fit">
              <Link
                href={`/${locale}/sign-in?next=${encodeURIComponent(`/${locale}/scholarships/${cycle}/roadmap`)}`}
              >
                {t.signIn}
              </Link>
            </Button>
          )}
        </Card>
      ))}
      {(start.error || access.error) && (
        <p role="alert" className="text-sm text-destructive">
          {start.error instanceof ApiError && start.error.status === 403
            ? t.premiumCopy
            : start.error?.message || access.error?.message}
        </p>
      )}
    </div>
  );
}
