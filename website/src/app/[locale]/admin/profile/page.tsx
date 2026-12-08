import { redirect } from 'next/navigation';
import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
export default async function Page({params}:{params:Promise<{locale:string}>}){const locale=requireLocale((await params).locale),account=await requireAccount(locale,`/${locale}/admin/profile`);redirect(`/${locale}/${'admin/profile'}/account`);}
