import { useLocalSearchParams } from 'expo-router';
import { ChatScreen } from '../features/help/chat-screen';
export default function Ask() {
  const { application, step, page } = useLocalSearchParams<{
    application?: string;
    step?: string;
    page?: string;
  }>();
  return (
    <ChatScreen
      context={
        application && step
          ? { roadmap: { applicationId: application, stepId: step } }
          : { page: page ?? 'home' }
      }
    />
  );
}
