import { useLocalSearchParams } from 'expo-router';
import GroupDetailsScreen from '@/screens/GroupDetailsScreen';

export default function GroupDetailsRoute() {
  const { id } = useLocalSearchParams();
  return <GroupDetailsScreen groupId={id} />;
}
