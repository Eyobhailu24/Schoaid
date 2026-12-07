import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { AccountSettings } from '@/features/account/components/account-settings';
import { PageIntro } from '@/components/page-intro';
import { ProfileForm,type StudyProfile } from '@/features/account/components/profile-form';
import { locationOptions } from '@/features/account/location-options';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { requireAccount,serverApi } from '@/lib/api/server';
export default async function Profile({params}:{params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale);await requireAccount(locale,`/${locale}/profile`);
 const [profile,providers]=await Promise.all([serverApi<StudyProfile>('/profile',true),serverApi<{telegram:boolean}>('/auth-providers')]);
 return <main className="shell grid gap-4 py-7"><PageIntro title={portal[locale].profile}/><ProfileForm locale={locale} profile={profile} telegram={providers.telegram} options={locationOptions(locale)}/><AccountSettings locale={locale}/></main>;
}
