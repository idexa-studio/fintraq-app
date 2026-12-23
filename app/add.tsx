import { TransactionFormScreen, isKind } from '@/features/transactions';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';

const idOf = (param: string | undefined): number | undefined => {
  const id = Number.parseInt(param ?? '', 10);
  return Number.isFinite(id) ? id : undefined;
};

/** `/add?kind=expense|income|transfer&accountId=&toAccountId=&repeat=1` */
export default function AddRoute() {
  const { kind, accountId, toAccountId, repeat } = useLocalSearchParams<{ kind?: string; accountId?: string; toAccountId?: string; repeat?: string }>();
  return <TransactionFormScreen initialKind={isKind(kind) ? kind : undefined} initialAccountId={idOf(accountId)} initialToAccountId={idOf(toAccountId)} initialRepeat={repeat === '1'} />;
}
