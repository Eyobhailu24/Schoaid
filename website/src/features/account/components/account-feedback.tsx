'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api/client';
import type { Locale } from '@/i18n/messages';
import { AccountActionError } from '../api';
import { accountMessages } from '../messages';

export function AccountFeedback({locale,error,notice}:{locale:Locale;error?:unknown;notice?:string}){
  const t=accountMessages[locale],path=usePathname();
  const status=error instanceof ApiError||error instanceof AccountActionError?error.status:undefined;
  const fresh=status===401||status===403;
  let message=error instanceof Error?error.message:t.error;
  if(error instanceof AccountActionError&&error.code==='INVALID_PASSWORD')message=t.invalidPassword;
  else if(locale==='am'&&(error instanceof ApiError||error instanceof AccountActionError))message=fresh?t.reauthHelp:t.error;
  return <>{error&&<div className="grid gap-3" role="alert"><p className="text-sm text-destructive">{fresh?t.reauthHelp:message}</p>{fresh&&<Button asChild variant="outline" className="justify-self-start"><Link href={`/${locale}/sign-in?reauth=1&next=${encodeURIComponent(path)}`}>{t.reauth}</Link></Button>}</div>}{notice&&!error&&<p role="status" className="text-sm text-primary">{notice}</p>}</>;
}
