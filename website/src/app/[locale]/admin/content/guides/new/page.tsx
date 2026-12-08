import { ContentDetailPage } from '@/features/admin/content-page';
export default function Page(props: {
    params: Promise<{
        locale: string;
        id?: string;
    }>;
    searchParams: Promise<{
        revision?: string;
    }>;
}) { return <ContentDetailPage {...props} kind='guide' create/>; }
