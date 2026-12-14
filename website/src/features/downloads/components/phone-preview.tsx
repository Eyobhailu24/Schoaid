import {
  Bookmark,
  Check,
  ChevronRight,
  Compass,
  GraduationCap,
  MessageCircle,
  UserRound,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { downloadMessages } from '@/i18n/downloads';
import type { Locale } from '@/i18n/messages';
export function PhonePreview({ locale }: { locale: Locale }) {
  const t = downloadMessages[locale];
  return (
    <div
      className="download-preview relative mx-auto grid w-full max-w-[360px] place-items-center px-5 py-7"
      aria-hidden="true"
    >
      <div className="download-orbit absolute inset-4 rounded-full border border-primary/10" />
      <div className="download-orbit absolute inset-12 rounded-full border border-primary/10" />
      <div className="download-phone relative w-full rounded-[2.75rem] border-[9px] border-[var(--rail)] bg-background p-4 shadow-xl shadow-primary/10">
        <div className="mx-auto mb-5 h-1.5 w-20 rounded-full bg-muted-foreground/30" />
        <div className="flex items-center justify-between">
          <Logo className="scale-90 origin-left" />
          <span className="grid size-8 place-items-center rounded-full bg-accent text-accent-foreground">
            <UserRound className="size-4" />
          </span>
        </div>
        <div className="my-5 rounded-2xl bg-secondary p-4">
          <p className="text-xs text-muted-foreground">{t.previewNote}</p>
          <p className="mt-2 text-2xl font-semibold leading-snug tracking-tight">
            {t.previewTitle}
          </p>
        </div>
        <div className="rounded-2xl bg-card p-4 shadow-sm">
          <span className="mb-3 grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
            <GraduationCap />
          </span>
          <p className="text-sm font-semibold">{t.previewCard}</p>
          <div className="mt-4 flex items-center justify-between">
            <div className="h-1.5 w-28 rounded-full bg-primary/20" />
            <ChevronRight className="size-4 text-primary" />
          </div>
        </div>
        <div className="my-4 grid gap-3">
          {t.previewSteps.map((step, index) => (
            <div className="flex items-center gap-2.5 text-xs" key={step}>
              <span
                className={
                  'grid size-6 shrink-0 place-items-center rounded-full ' +
                  (index === 0
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-muted-foreground')
                }
              >
                {index === 0 ? (
                  <Check className="size-3.5" />
                ) : (
                  <span className="size-1.5 rounded-full bg-current" />
                )}
              </span>
              <span className={index === 0 ? 'text-foreground' : 'text-muted-foreground'}>
                {step}
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-2 rounded-xl bg-primary p-3 text-sm font-semibold text-primary-foreground">
          <MessageCircle className="size-4" />
          {t.previewAsk}
        </div>
        <div className="mt-5 flex justify-around rounded-xl bg-card py-3 text-muted-foreground">
          <Compass className="size-5 text-primary" />
          <Bookmark className="size-5" />
          <UserRound className="size-5" />
        </div>
      </div>
      <span className="download-float-tag absolute -left-1 top-28 grid size-12 place-items-center rounded-2xl bg-card text-primary shadow-md">
        <GraduationCap />
      </span>
      <span className="download-float-tag absolute -right-1 bottom-28 grid size-12 place-items-center rounded-2xl bg-card text-primary shadow-md [animation-delay:-2s]">
        <MessageCircle />
      </span>
    </div>
  );
}
