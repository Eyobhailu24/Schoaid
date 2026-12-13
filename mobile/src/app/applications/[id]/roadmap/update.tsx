import { useLocalSearchParams } from 'expo-router';
import { JourneyScreen } from '../../../../features/roadmaps/journey-screen';
export default function Update() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <JourneyScreen key={id} id={id} section="update" />;
}
