import { ContentHistoryPage } from '@/features/admin/content-history-page';
export default function Page(props: {
    params: Promise<{
        locale: string;
        id: string;
    }>;
    searchParams: Promise<Record<string, string | undefined>>;
}) { return <ContentHistoryPage {...props} kind='guide'/>; }
