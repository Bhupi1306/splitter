import { useLocalSearchParams } from 'expo-router';
import ExpenseFormScreen from '@/screens/ExpenseFormScreen';

export default function ExpenseFormRoute() {
  const { groupId, expenseId } = useLocalSearchParams();
  return <ExpenseFormScreen groupId={groupId} expenseId={expenseId} />;
}
