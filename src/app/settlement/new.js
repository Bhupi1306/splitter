import { useLocalSearchParams } from 'expo-router';
import SettleUpScreen from '@/screens/SettleUpScreen';

export default function NewSettlementRoute() {
  const { groupId, fromMemberId, toMemberId, amount } = useLocalSearchParams();
  return (
    <SettleUpScreen
      groupId={groupId}
      initialFromId={fromMemberId}
      initialToId={toMemberId}
      initialAmount={amount}
    />
  );
}
