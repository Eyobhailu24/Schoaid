'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Languages, LogOut, UserRound } from 'lucide-react';
import { accountMessages } from '@/features/account/messages';
import { useSignOut } from '@/features/account/hooks/use-sign-out';
import { headerMessages } from '@/i18n/header';
import { messages, type Locale } from '@/i18n/messages';
import type { Account } from '@/lib/api/types';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from './ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

export function AccountMenu({ locale, account }: { locale: Locale; account: Account }) {
  const t = headerMessages[locale], m = messages[locale], profile = accountMessages[locale].myProfile;
  const pathname = usePathname(), search = useSearchParams(), router = useRouter(), signOut = useSignOut(locale);
  const href = `/${locale}/${account.staff ? 'admin/profile' : 'profile'}/account`;
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null), content = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const languageOpen = useRef(false), intent = useRef<'hover' | 'focus' | 'toggle'>('hover');
  const initials = account.name.trim().split(/\s+/u).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join('').toLocaleUpperCase(locale) || Array.from(account.email)[0]?.toLocaleUpperCase(locale) || '?';

  function clearClose() { clearTimeout(closeTimer.current); }
  function close() { clearClose(); setOpen(false); }
  function scheduleClose() {
    clearClose();
    closeTimer.current = setTimeout(() => {
      if (!languageOpen.current && !content.current?.contains(document.activeElement) && !wrapper.current?.contains(document.activeElement)) setOpen(false);
    }, 250);
  }
  function enter(event: React.PointerEvent) {
    if (event.pointerType !== 'mouse') return;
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
    <PopoverAnchor asChild><div ref={wrapper} className="flex items-center gap-0.5" onPointerEnter={enter} onPointerLeave={event => { if (event.pointerType === 'mouse') scheduleClose(); }}>
      <Button asChild variant="ghost" size="icon" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
        <Link href={href} aria-label={profile} onClick={close} onFocus={() => { clearClose(); if (!open) { intent.current = 'focus'; setOpen(true); } }} onKeyDown={event => { if (event.key === 'ArrowDown' || event.key === 'Tab' && !event.shiftKey && open) { event.preventDefault(); intent.current = 'toggle'; setOpen(true); requestAnimationFrame(() => content.current?.querySelector<HTMLButtonElement>('button')?.focus()); } }}>
          <Avatar size="lg" aria-hidden="true">
            {account.image && <AvatarImage src={account.image} alt="" referrerPolicy="no-referrer"/>}
            <AvatarFallback className="bg-accent text-accent-foreground font-semibold">{initials}</AvatarFallback>
          </Avatar>
        </Link>
      </Button>
      <PopoverTrigger asChild><Button variant="ghost" size="icon" className="rounded-full" aria-label={t.accountMenu} onClick={() => { intent.current = 'toggle'; }}><ChevronDown size={16} aria-hidden="true"/></Button></PopoverTrigger>
    </div></PopoverAnchor>
    <PopoverContent ref={content} align="end" aria-label={t.accountMenu} onPointerEnter={clearClose} onPointerLeave={event => { if (event.pointerType === 'mouse') scheduleClose(); }}
      onOpenAutoFocus={event => { if (intent.current !== 'toggle') event.preventDefault(); }}
      onCloseAutoFocus={event => { if (intent.current !== 'toggle') event.preventDefault(); }}
      onEscapeKeyDown={() => { intent.current = 'toggle'; }}
      onInteractOutside={event => { if (event.target instanceof Node && wrapper.current?.contains(event.target)) event.preventDefault(); }}>
      <div className="mb-3 grid gap-1 border-b border-input/50 px-2 pb-3"><p className="break-words font-semibold">{account.name}</p><p className="truncate text-xs text-muted-foreground">{account.email}</p></div>
      <div className="mb-2 grid gap-2 px-2 pb-2">
        <Label htmlFor="account-menu-language" className="flex items-center gap-2 text-sm"><Languages size={16} aria-hidden="true"/>{t.language}</Label>
        <Select value={locale} onValueChange={changeLanguage} onOpenChange={next => { languageOpen.current = next; clearClose(); }}>
          <SelectTrigger id="account-menu-language"><SelectValue/></SelectTrigger>
          <SelectContent><SelectItem value="en"><span lang="en">English</span></SelectItem><SelectItem value="am"><span lang="am">አማርኛ</span></SelectItem></SelectContent>
        </Select>
      </div>
      <Button asChild variant="ghost" className="w-full justify-start"><Link href={href} onClick={close}><UserRound size={17} aria-hidden="true"/>{profile}</Link></Button>
      <Button variant="ghost" disabled={signOut.isPending} className="w-full justify-start" onClick={() => signOut.mutate()}><LogOut size={17} aria-hidden="true"/>{signOut.isPending ? t.signingOut : m.signOut}</Button>
      {signOut.error && <p role="alert" className="px-2 pt-2 text-sm text-destructive">{m.genericError}</p>}
    </PopoverContent>
  </Popover>;
}
