import { useLocalSearchParams } from 'expo-router';
import { JourneyScreen } from '../../../../../features/roadmaps/journey-screen';
export default function Step() {
  const { id, step } = useLocalSearchParams<{ id: string; step: string }>();
  return <JourneyScreen key={id + step} id={id} step={step} />;
}
