import { ProfilePage } from '@/features/account/profile-page';
export default function Page(props:{params:Promise<{locale:string}>}){return <ProfilePage {...props} section='sessions' admin/>;}
