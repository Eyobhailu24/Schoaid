'use client';
import Image from 'next/image';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
export function ProviderButton({
  provider,
  label,
  busy,
  disabled,
  onClick,
}: {
  provider: 'google' | 'facebook' | 'telegram';
  label: string;
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick}
      className="relative min-h-12 w-full justify-center gap-3 rounded-xl border-transparent bg-card px-12 text-sm font-medium text-card-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      <span className="absolute left-3 grid size-8 place-items-center rounded-lg bg-popover">
        {busy ? (
          <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />
        ) : (
          <Image
            src={'/providers/' + provider + '.png'}
            alt=""
            width={20}
            height={20}
            className="size-5 object-contain"
          />
        )}
      </span>
      {label}
    </Button>
  );
}
