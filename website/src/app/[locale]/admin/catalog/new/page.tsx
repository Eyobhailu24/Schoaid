import { CatalogDetailPage } from '@/features/admin/catalog-page';
export default function Page(props: {
    params: Promise<{
        locale: string;
        id?: string;
    }>;
}) { return <CatalogDetailPage {...props} create/>; }
