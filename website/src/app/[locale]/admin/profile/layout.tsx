import { ProfileLayout } from '@/features/account/profile-layout';
import { privateMetadata } from '@/lib/seo';
export const metadata=privateMetadata;
export default function Layout(props:{params:Promise<{locale:string}>;children:React.ReactNode}){return <ProfileLayout {...props} admin/>;}
