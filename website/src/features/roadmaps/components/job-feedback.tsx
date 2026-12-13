'use client';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/messages';
import { roadmapMessages } from '@/i18n/roadmaps';
import { useRoadmapJobStatus } from '../hooks/use-roadmaps';
export function JobFeedback({
  locale,
  user,
  roadmap,
  job,
}: {
  locale: Locale;
  user: string;
  roadmap: string;
  job?: string;
}) {
  const query = useRoadmapJobStatus(roadmap, user, job),
    router = useRouter(),
    t = roadmapMessages[locale];
  if (!job) return null;
  return (
    <div className="grid justify-items-start gap-2 text-sm" role="status">
      <p>
        {query.data?.status === 'completed'
          ? t.jobCompleted
          : query.data?.status === 'failed'
            ? t.jobFailed
            : t.queued}
      </p>
      {(query.error || query.data?.error) && (
        <p className="text-destructive">
          {query.error?.message || query.data?.error}
        </p>
      )}
      {query.data?.status === 'completed' && (
        <Button
          type="button"
          variant="outline"
          onClick={() => router.refresh()}
        >
          {t.reload}
        </Button>
      )}
    </div>
  );
}
