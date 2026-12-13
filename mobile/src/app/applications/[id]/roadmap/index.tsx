import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { JourneyScreen } from '../../../../features/roadmaps/journey-screen';
export default function Roadmap() {
  const { id, step } = useLocalSearchParams<{ id: string; step?: string }>();
  useEffect(() => {
    if (step) router.replace('/applications/' + id + '/roadmap/steps/' + step);
  }, [id, step]);
  return <JourneyScreen key={id} id={id} />;
}
