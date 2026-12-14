import Link from 'next/link';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  MessageCircle,
  Smartphone,
  UserRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Locale } from '@/i18n/messages';
import { downloadMessages } from '@/i18n/downloads';
import { PhonePreview } from './phone-preview';
import type { AppRelease, Releases } from '../types';
function ReleaseDetails({ release, locale }: { release: AppRelease; locale: Locale }) {
  const t = downloadMessages[locale],
    size = new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'megabyte',
      maximumFractionDigits: 1,
    }).format(release.size / 1000000);
  return (
    <p className="text-xs leading-6 text-muted-foreground">
      {t.version} {release.version} · {size} ·{' '}
      {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(release.publishedAt),
      )}
    </p>
  );
}
export function DownloadPage({
  locale,
  releases,
  unavailable,
}: {
  locale: Locale;
  releases: Releases;
  unavailable: boolean;
}) {
  const t = downloadMessages[locale],
    iosUrl = releases.ios?.installUrl;
  return (
    <main className="shell grid gap-16 py-8 sm:gap-24 sm:py-12">
      <section className="download-hero relative grid items-center gap-8 overflow-hidden rounded-[2rem] bg-secondary/50 px-6 py-10 sm:px-12 lg:grid-cols-[1.1fr_1fr] lg:py-14">
        <div
          className="download-halo pointer-events-none absolute -right-20 top-0 size-[34rem] rounded-full bg-primary/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="enter relative">
          <Badge variant="secondary" className="mb-6 gap-2 px-3 py-1.5 text-xs font-medium">
            <Smartphone className="size-3.5" />
            {t.eyebrow}
          </Badge>
          <h1 className="text-balance text-4xl font-semibold leading-[1.14] tracking-tight sm:text-5xl xl:text-6xl">
            {t.title.split('\n')[0]}
            <span className="mt-2 block text-primary">{t.title.split('\n')[1]}</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
            {t.description}
          </p>
          <Button asChild className="mt-8 min-h-12 gap-3 px-6">
            <a href="#download-options">
              {t.explore}
              <ArrowDown className="size-4" />
            </a>
          </Button>
        </div>
        <div className="enter enter-later relative">
          <PhonePreview locale={locale} />
        </div>
      </section>
      <section id="download-options" className="scroll-mt-28">
        <div className="stagger grid gap-5 md:grid-cols-2">
          <Card className="lift relative gap-5 overflow-hidden rounded-3xl p-6 sm:p-9">
            <div className="flex items-center gap-4">
              <span className="grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground">
                <Smartphone className="size-7" />
              </span>
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">{t.android}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{t.apk}</p>
              </div>
            </div>
            <p className="max-w-md text-sm leading-7 text-muted-foreground">{t.androidBody}</p>
            {releases.android ? (
              <>
                <Button asChild className="min-h-12 w-fit gap-3 px-6">
                  <a href={'/api/v1/mobile/releases/' + releases.android.id + '/download'}>
                    <ArrowDownToLine className="size-4" />
                    {t.androidAction}
                  </a>
                </Button>
                <ReleaseDetails release={releases.android} locale={locale} />
              </>
            ) : (
              <>
                <Button disabled className="min-h-12 w-fit">
                  {t.preparing}
                </Button>
                <p className="text-sm leading-6 text-muted-foreground">{t.preparingBody}</p>
              </>
            )}
            {releases.googlePlay?.installUrl && (
              <Button asChild variant="outline" className="w-fit">
                <a href={releases.googlePlay.installUrl} target="_blank" rel="noopener noreferrer">
                  {t.googlePlay}
                  <ArrowUpRight className="size-4" />
                </a>
              </Button>
            )}
          </Card>
          <Card className="lift relative gap-5 overflow-hidden rounded-3xl p-6 sm:p-9">
            <div className="flex items-center gap-4">
              <span className="grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground">
                <Smartphone className="size-7" />
              </span>
              <h2 className="text-2xl font-semibold tracking-tight">{t.ios}</h2>
            </div>
            <p className="max-w-md text-sm leading-7 text-muted-foreground">{t.iosBody}</p>
            {iosUrl ? (
              <>
                <Button asChild className="min-h-12 w-fit gap-3 px-6">
                  <a href={iosUrl} target="_blank" rel="noopener noreferrer">
                    {new URL(iosUrl).hostname === 'testflight.apple.com'
                      ? t.testflight
                      : t.iosAction}
                    <ArrowUpRight className="size-4" />
                  </a>
                </Button>
                {releases.ios && <ReleaseDetails release={releases.ios} locale={locale} />}
              </>
            ) : (
              <>
                <Button disabled className="min-h-12 w-fit">
                  {t.preparing}
                </Button>
                <p className="text-sm leading-6 text-muted-foreground">{t.preparingBody}</p>
              </>
            )}
          </Card>
        </div>
        {unavailable && (
          <p role="status" className="mt-4 text-sm text-muted-foreground">
            {t.temporary}
          </p>
        )}
      </section>
      <section className="stagger grid gap-5 md:grid-cols-3">
        {[
          { Icon: Compass, title: t.find, body: t.findBody },
          { Icon: BookOpen, title: t.roadmap, body: t.roadmapBody },
          { Icon: MessageCircle, title: t.ask, body: t.askBody },
        ].map(({ Icon, title, body }) => (
          <Card key={title} className="gap-4 rounded-3xl p-6">
            <Icon className="size-6 text-primary" />
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="text-sm leading-7 text-muted-foreground">{body}</p>
          </Card>
        ))}
      </section>
      <Card className="enter gap-5 rounded-3xl bg-secondary/60 p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
            <UserRound />
          </span>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.account}</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">{t.accountBody}</p>
        </div>
        <Button asChild variant="outline" className="w-fit shrink-0">
          <Link href={'/' + locale + '/sign-in'}>
            {t.signIn}
            <ArrowUpRight className="size-4" />
          </Link>
        </Button>
      </Card>
      <section className="grid gap-7">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.installTitle}</h2>
        <div className="grid gap-5 md:grid-cols-2">
          {[
            { title: t.android, steps: t.androidSteps },
            { title: t.ios, steps: t.iosSteps },
          ].map(({ title, steps }) => (
            <Card key={title} className="gap-5 rounded-3xl p-6 sm:p-8">
              <h3 className="text-lg font-semibold">{title}</h3>
              <ol className="grid gap-4">
                {steps.map((step) => (
                  <li
                    key={step}
                    className="flex items-start gap-3 text-sm leading-7 text-muted-foreground"
                  >
                    <Check className="mt-1 size-4 shrink-0 text-primary" />
                    {step}
                  </li>
                ))}
              </ol>
            </Card>
          ))}
        </div>
      </section>
      <section className="grid gap-7">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.faqTitle}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {t.faq.map((item) => (
            <Card key={item.q} className="gap-3 rounded-2xl p-6">
              <h3 className="text-base font-semibold">{item.q}</h3>
              <p className="text-sm leading-7 text-muted-foreground">{item.a}</p>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
