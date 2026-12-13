import { useLocalSearchParams } from 'expo-router';
import { ReviewDetail } from '../../features/reviews/review-screen';
export default function ReviewPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReviewDetail id={id} />;
}
