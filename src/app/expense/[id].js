import { useLocalSearchParams } from 'expo-router';
import ExpenseDetailsScreen from '@/screens/ExpenseDetailsScreen';

export default function ExpenseDetailsRoute() {
  const { id, groupId } = useLocalSearchParams();
  return <ExpenseDetailsScreen groupId={groupId} expenseId={id} />;
}
