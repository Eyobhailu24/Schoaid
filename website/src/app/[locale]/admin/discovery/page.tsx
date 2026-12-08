import { redirect } from 'next/navigation';
import { requireLocale } from '@/i18n/locale';
export default async function Page({params}:{params:Promise<{locale:string}>}){const locale=requireLocale((await params).locale);redirect(`/${locale}/admin/discovery/candidates`);}
