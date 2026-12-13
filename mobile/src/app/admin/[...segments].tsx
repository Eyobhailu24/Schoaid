import { useLocalSearchParams } from 'expo-router';
import { AdminRoute } from '../../features/admin/workspace-screen';
export default function AdminPage() {
  const { segments } = useLocalSearchParams<{ segments: string[] }>();
  return <AdminRoute key={segments.join('/')} segments={segments} />;
}
