import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { notFound } from 'next/navigation';
import { ContentEditor,type Content } from './components/content-editor';
export async function ContentDetailPage({ params, searchParams, kind, create = false }: {
    params: Promise<{
        locale: string;
        id?: string;
    }>;
    searchParams: Promise<{
        revision?: string;
    }>;
    kind: 'guide' | 'help';
    create?: boolean;
}) {
    const { locale: language, id } = await params, locale = requireLocale(language), account = await requireAccount(locale, `/${locale}/admin/content/${kind === 'guide' ? 'guides' : 'help'}`);
    if (!account.catalog || create && !account.edit)
        notFound();
    const [slug, contentLocale] = id?.split('~') ?? [];
    if (!create && (!slug || !['en', 'am'].includes(contentLocale)))
        notFound();
    const { revision } = await searchParams;
    const initialContent = create ? undefined : await serverApi<Content>('/admin/content/item?' + new URLSearchParams({
        kind, slug, locale: contentLocale, ...(revision ? { revision } : {})
    }), true);
    return <ContentEditor key={`${id}-${initialContent?.state}-${revision ?? ''}`} locale={locale} kind={kind} canPublish={account.publish} canEdit={account.edit} initialContent={initialContent}/>;
}
