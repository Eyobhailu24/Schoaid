import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { workspaceMessages } from '@/i18n/workspace';
import { requireLocale } from '@/i18n/locale';
import { EmailAccess } from '@/features/account/components/email-access';
export default async function Page({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{verify?:string;error?:string;next?:string}>}){
 const locale=requireLocale((await params).locale);const query=await searchParams;
 return <main className="shell grid gap-4 py-12">{query.error==='email_not_found'&&<p className="mx-auto max-w-md text-sm text-muted-foreground">
  {workspaceMessages[locale].yourSignInProviderDidNotShareAnEmailContinueUsingAVerifiedEmailAd}
 </p>}<EmailAccess next={typeof query.next==='string'&&query.next.startsWith(`/${locale}/auth/complete`)&&!/[\\\u0000-\u001f]/.test(query.next)?query.next:undefined} locale={locale} verify={query.verify==='1'}/></main>;
}
