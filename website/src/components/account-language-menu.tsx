'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Languages } from 'lucide-react';
import type { Locale } from '@/i18n/messages';
import { headerMessages } from '@/i18n/header';
import { Button } from './ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from './ui/dropdown-menu';

export function AccountLanguageMenu({ locale, onChange, onOpenChange, onLeave }: { locale: Locale; onChange: (value: string) => void; onOpenChange: (open: boolean) => void; onLeave: () => void }) {
  const [open, setOpen] = useState(false), trigger = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const keyboard = useRef(false);
  function cancelClose() { clearTimeout(timer.current); }
  function changeOpen(next: boolean) { cancelClose(); setOpen(next); onOpenChange(next); }
  function leave(event: React.PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    cancelClose();
    timer.current = setTimeout(() => { changeOpen(false); onLeave(); }, 200);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  return <DropdownMenu open={open} onOpenChange={changeOpen} modal={false}>
    <DropdownMenuTrigger asChild><Button ref={trigger} variant="ghost" className="w-full justify-start text-sm font-medium" onPointerEnter={event => { if (event.pointerType === 'mouse') { keyboard.current = false; changeOpen(true); } }} onPointerLeave={leave} onPointerDown={event => { if (event.pointerType === 'mouse' && open) event.preventDefault(); }} onKeyDown={event => { keyboard.current = true; if (event.key === 'ArrowLeft') { event.preventDefault(); changeOpen(true); } }}>
      <Languages size={16} aria-hidden="true"/>{headerMessages[locale].language}<ChevronLeft size={14} className="ml-auto" aria-hidden="true"/>
    </Button></DropdownMenuTrigger>
    <DropdownMenuContent side="left" align="start" aria-label={headerMessages[locale].language} onPointerEnter={cancelClose} onPointerLeave={leave} onEscapeKeyDown={event => { event.stopPropagation(); keyboard.current = true; }} onCloseAutoFocus={event => { event.preventDefault(); if (keyboard.current) trigger.current?.focus(); }}>
      <DropdownMenuRadioGroup value={locale} onValueChange={value => { changeOpen(false); if (value !== locale) onChange(value); }}>
        <DropdownMenuRadioItem value="en"><span lang="en">English</span></DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="am"><span lang="am">አማርኛ</span></DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>;
}
