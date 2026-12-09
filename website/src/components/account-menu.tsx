'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LogOut, UserRound } from 'lucide-react';
import { accountMessages } from '@/features/account/messages';
import { useSignOut } from '@/features/account/hooks/use-sign-out';
import { headerMessages } from '@/i18n/header';
import { messages, type Locale } from '@/i18n/messages';
import type { Account } from '@/lib/api/types';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Button } from './ui/button';
import { Popover, PopoverAnchor, PopoverContent } from './ui/popover';
import { AccountLanguageMenu } from './account-language-menu';

export function AccountMenu({ locale, account }: { locale: Locale; account: Account }) {
  const t = headerMessages[locale], m = messages[locale], profile = accountMessages[locale].myProfile;
  const pathname = usePathname(), search = useSearchParams(), router = useRouter(), signOut = useSignOut(locale);
  const href = `/${locale}/${account.staff ? 'admin/profile' : 'profile'}/account`;
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null), content = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLAnchorElement>(null), touch = useRef(false), restoreFocus = useRef(false), skipFocus = useRef(false);
  const pointerWithin = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const languageOpen = useRef(false), intent = useRef<'hover' | 'focus' | 'toggle'>('hover');
  const initials = account.name.trim().split(/\s+/u).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join('').toLocaleUpperCase(locale) || Array.from(account.email)[0]?.toLocaleUpperCase(locale) || '?';

  function clearClose() { clearTimeout(closeTimer.current); }
  function close() { clearClose(); setOpen(false); }
  function scheduleClose() {
    clearClose();
    closeTimer.current = setTimeout(() => {
      if (!pointerWithin.current && !languageOpen.current && !content.current?.contains(document.activeElement) && !wrapper.current?.contains(document.activeElement)) setOpen(false);
    }, 250);
  }
  function enter(event: React.PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    pointerWithin.current = true;
    clearClose();
    if (!open) { intent.current = 'hover'; setOpen(true); }
  }
  function changeLanguage(value: string) {
    if (value !== 'en' && value !== 'am' || value === locale) return;
    const query = search.toString();
    const target = pathname.replace(/^\/(en|am)(?=\/|$)/, `/${value}`) + (query ? '?' + query : '') + window.location.hash;
    languageOpen.current = false;
    close();
    router.push(target);
  }
  useEffect(() => { setOpen(false); languageOpen.current = false; clearTimeout(closeTimer.current); }, [pathname]);
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  return <Popover open={open} onOpenChange={next => { clearClose(); setOpen(next); }}>
    <PopoverAnchor asChild><div ref={wrapper} className="flex items-center" onPointerEnter={enter} onPointerLeave={event => { if (event.pointerType === 'mouse') { pointerWithin.current = false; scheduleClose(); } }}>
      <Button asChild variant="ghost" size="icon" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
        <Link ref={avatar} href={href} aria-label={profile} aria-haspopup="dialog" aria-expanded={open} onPointerDown={event => { touch.current = event.pointerType === 'touch' || event.pointerType === 'pen'; }} onClick={event => { if (touch.current) { event.preventDefault(); intent.current = 'toggle'; setOpen(value => !value); } else close(); }} onFocus={() => { clearClose(); if (skipFocus.current) { skipFocus.current = false; return; } if (!touch.current && !open) { intent.current = 'focus'; setOpen(true); } }} onKeyDown={event => { touch.current = false; if (event.key === 'ArrowDown' || event.key === 'Tab' && !event.shiftKey && open) { event.preventDefault(); intent.current = 'toggle'; setOpen(true); requestAnimationFrame(() => content.current?.querySelector<HTMLButtonElement>('button')?.focus()); } }}>
          <Avatar aria-hidden="true">
            {account.image && <AvatarImage src={account.image} alt="" referrerPolicy="no-referrer"/>}
            <AvatarFallback className="bg-accent text-sm font-medium text-accent-foreground">{initials}</AvatarFallback>
          </Avatar>
        </Link>
      </Button>
    </div></PopoverAnchor>
    <PopoverContent ref={content} align="end" className="w-60 p-2 text-sm font-medium" aria-label={t.accountMenu} onPointerEnter={() => { pointerWithin.current = true; clearClose(); }} onPointerLeave={event => { if (event.pointerType === 'mouse') { pointerWithin.current = false; scheduleClose(); } }}
      onOpenAutoFocus={event => { if (intent.current !== 'toggle') event.preventDefault(); }}
      onCloseAutoFocus={event => { event.preventDefault(); if (restoreFocus.current && document.activeElement !== avatar.current) { skipFocus.current = true; avatar.current?.focus(); } restoreFocus.current = false; }}
      onEscapeKeyDown={() => { restoreFocus.current = true; }}
      onInteractOutside={event => { if (event.target instanceof Node && wrapper.current?.contains(event.target)) event.preventDefault(); }}>
      <div className="mb-1 grid gap-1 border-b border-input/50 px-3 pb-2 pt-1"><p className="break-words text-sm font-medium">{account.name}</p><p className="truncate text-xs font-normal text-muted-foreground">{account.email}</p></div>
      <AccountLanguageMenu locale={locale} onChange={changeLanguage} onOpenChange={next => { languageOpen.current = next; clearClose(); }} onLeave={scheduleClose}/>
      <Button asChild variant="ghost" className="w-full justify-start text-sm font-medium"><Link href={href} onClick={close}><UserRound size={16} aria-hidden="true"/>{profile}</Link></Button>
      <Button variant="ghost" disabled={signOut.isPending} className="w-full justify-start text-sm font-medium" onClick={() => signOut.mutate()}><LogOut size={16} aria-hidden="true"/>{signOut.isPending ? t.signingOut : m.signOut}</Button>
      {signOut.error && <p role="alert" className="px-2 pt-2 text-sm text-destructive">{m.genericError}</p>}
    </PopoverContent>
  </Popover>;
}
