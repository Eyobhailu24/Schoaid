import { BillingDetailPage } from '@/features/admin/billing-page';
export default function Page(props: {
    params: Promise<{
        locale: string;
        id?: string;
    }>;
}) { return <BillingDetailPage {...props} kind='adjustments' create/>; }
