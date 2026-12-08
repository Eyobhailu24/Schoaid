'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserRound,KeyRound,Monitor,GraduationCap,Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/messages';
import { accountMessages } from '../messages';
export function ProfileNavigation({locale,base,admin}:{locale:Locale;base:string;admin:boolean}){
  const path=usePathname(),t=accountMessages[locale];
  const links=[{path:'account',label:t.account,Icon:UserRound},{path:'security',label:t.security,Icon:KeyRound},{path:'sessions',label:t.sessions,Icon:Monitor},...(!admin?[{path:'study',label:t.study,Icon:GraduationCap},{path:'preferences',label:t.preferences,Icon:Settings2}]:[])];
  return <nav aria-label={t.navigation} className="flex flex-wrap gap-2 rounded-2xl bg-secondary/60 p-2">{links.map(link=><Button asChild variant={path===base+'/'+link.path?'secondary':'ghost'} key={link.path}><Link href={base+'/'+link.path} aria-current={path===base+'/'+link.path?'page':undefined}><link.Icon size={16}/>{link.label}</Link></Button>)}</nav>;
}
