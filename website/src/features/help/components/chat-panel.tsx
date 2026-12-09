'use client';
import { useEffect,useRef,useState } from 'react';
import Link from 'next/link';
import { MessageCircle,Minus,Plus,Send,X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Sheet,SheetContent,SheetDescription,SheetHeader,SheetTitle } from '@/components/ui/sheet';
import { assistantMessages } from '@/i18n/assistant';
import { useAssistant } from './assistant-provider';
export function ChatPanel(){
 const chat=useAssistant(),t=assistantMessages[chat.locale],input=useRef<HTMLTextAreaElement>(null),bottom=useRef<HTMLDivElement>(null),title=useRef<HTMLHeadingElement>(null),returnFocus=useRef(true);
 const [mobile,setMobile]=useState(false);
 useEffect(()=>{const media=window.matchMedia('(max-width:639px)'),update=()=>setMobile(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 useEffect(()=>{bottom.current?.scrollIntoView({block:'nearest',behavior:'instant'});},[chat.messages.length,chat.pending,chat.open]);
 const starter=[t.starterAbout,t.starterPassword,t.starterFind,t.starterApply];
 function safeLink(url:string){return /^\/(en|am)(?:\/|#|$)/.test(url)&&!/[\\\u0000-\u001f]/.test(url);}
 return <Sheet open={chat.open} onOpenChange={open=>{if(!open)chat.closeChat();}} modal={mobile}>
  <SheetContent side="bottom" showCloseButton={false} className="h-[min(90dvh,46rem)] gap-0 overflow-hidden rounded-t-2xl border border-input/50 bg-popover text-popover-foreground motion-reduce:animate-none motion-reduce:transition-none sm:inset-x-auto sm:bottom-24 sm:right-6 sm:h-[min(40rem,calc(100dvh-8rem))] sm:w-[25rem] sm:rounded-2xl" aria-describedby="assistant-description" onOpenAutoFocus={event=>{returnFocus.current=true;event.preventDefault();if(window.matchMedia('(max-width:639px)').matches)title.current?.focus();else input.current?.focus();}} onInteractOutside={()=>{if(!mobile)returnFocus.current=false;}} onEscapeKeyDown={()=>{returnFocus.current=true;}} onCloseAutoFocus={event=>{event.preventDefault();if(returnFocus.current)chat.launcher.current?.focus();}}>
   <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-input/50 p-4"><div className="min-w-0"><SheetTitle ref={title} tabIndex={-1} className="flex items-center gap-2 text-base"><MessageCircle size={20} className="text-primary" aria-hidden="true"/>{t.title}</SheetTitle><SheetDescription id="assistant-description" className="mt-1 text-xs text-muted-foreground">{t.intro}</SheetDescription></div><div className="flex shrink-0"><Button size="icon" variant="ghost" aria-label={t.newChat} onClick={chat.newChat}><Plus size={17}/></Button><Button size="icon" variant="ghost" aria-label={t.minimize} onClick={chat.closeChat}><Minus size={17}/></Button><Button size="icon" variant="ghost" aria-label={t.close} onClick={chat.closeChat}><X size={17}/></Button></div></SheetHeader>
   <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4" role="log" aria-label={t.title} aria-live="polite" aria-relevant="additions text">
    <p className="mb-4 max-w-prose text-sm leading-6">{t.welcome}</p>
    {!chat.messages.length&&<div className="mb-4 flex flex-wrap gap-2">{starter.map(question=><Button key={question} variant="outline" className="min-h-11 whitespace-normal text-left text-xs" onClick={()=>void chat.send(question)}>{question}</Button>)}</div>}
    <div className="grid gap-4">{chat.messages.map(message=><article key={message.id} className={`min-w-0 rounded-2xl p-3 ${message.role==='user'?'ml-6 bg-accent text-accent-foreground':'mr-2 bg-card text-card-foreground shadow-sm'}`}><p className="mb-1 text-xs font-semibold text-muted-foreground">{message.role==='user'?t.you:t.assistant}</p><p className="whitespace-pre-wrap break-words text-sm leading-6">{message.text}</p>
     {!!message.sources?.length&&<nav aria-label={t.sources} className="mt-3 flex flex-wrap gap-2">{(message.actions?.length?message.actions:message.sources).filter(source=>safeLink(source.url)).map(source=><Button asChild variant="outline" key={source.url} className="min-h-10 whitespace-normal text-left text-xs"><Link href={source.url} onClick={chat.closeChat}>{source.title}</Link></Button>)}</nav>}
    </article>)}</div>
    {chat.pending&&<p className="mt-4 text-sm text-muted-foreground" role="status">{t.thinking}</p>}
    {chat.error&&<div className="mt-4 grid gap-2"><p role="alert" className="text-sm text-destructive">{chat.error}</p><Button variant="outline" className="justify-self-start" onClick={()=>{const last=chat.messages.at(-1);if(last?.role==='user')void chat.send(last.text,true);}}>{t.retry}</Button></div>}
    <div ref={bottom}/>
   </div>
   <form className="grid gap-2 border-t border-input/50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onSubmit={event=>{event.preventDefault();void chat.send(chat.draft);}}><Label htmlFor="assistant-question" className="sr-only">{t.question}</Label><div className="flex items-end gap-2"><Textarea ref={input} id="assistant-question" rows={2} maxLength={400} className="max-h-32 min-h-16 resize-none" value={chat.draft} onChange={event=>chat.setDraft(event.target.value)} placeholder={t.placeholder} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();void chat.send(chat.draft);}}}/><Button size="icon" type="submit" aria-label={t.send} disabled={chat.pending||chat.draft.trim().length<3}><Send size={18}/></Button></div><p className="text-xs leading-5 text-muted-foreground">{t.privacy}</p></form>
  </SheetContent>
 </Sheet>;
}
