import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { requireLocale } from '@/i18n/locale';
import { TelegramForm } from '@/features/account/components/telegram-form';

export default async function Telegram({params}:{params:Promise<{locale:string}>}) {
 return <main className="shell py-10"><TelegramForm locale={requireLocale((await params).locale)}/></main>;
}
