import { Button, Column, Columns, Dialog, Emblem, Header, IconButton, ListGroup, ListRow, Message, Screen, Sheet, Skeleton, useStyles, useTheme, useToast } from '@/design';
import type { Theme } from '@/design';
import { useAccounts } from '@/features/accounts';
import { GoalHead } from '@/features/goals/components/GoalHead';
import { GoalMoneySheet } from '@/features/goals/components/GoalMoneySheet';
import { GoalPlan } from '@/features/goals/components/GoalPlan';
import { GoalReachedSheet } from '@/features/goals/components/GoalReachedSheet';
import type { MoneyWay } from '@/features/goals/goal-money';
import { useContributeToGoal, useDeleteGoal, useGoalMonths, useGoals } from '@/features/goals/hooks/goals';
import { useToday } from '@/features/recurring';
import { Analytics } from '@/platform/telemetry';
import { transferSources } from '@/shared/calc/transfers';
import { formatCurrency } from '@/shared/format/money';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

/** One goal: what is saved and the one thing to do next, then its months, behind and ahead. */
export function GoalScreen() {
  const { t } = useTranslation('goals');
  const { size } = useTheme();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const today = useToday();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);

  const { data: goals, isPending } = useGoals();
  const goal = goals?.find((item) => item.id === id);
  const { data: months } = useGoalMonths(goal);
  const { data: accounts } = useAccounts();
  const contribute = useContributeToGoal();
  const remove = useDeleteGoal();

  const [managing, setManaging] = useState(false);
  const [moving, setMoving] = useState<MoneyWay | null>(null);
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/plan'));

  if (isPending) {
    return (
      <Screen header={<Header onBack={back} backLabel={t('back')} />}>
        <Skeleton height={size.row * 4} />
        <Skeleton height={size.row * 4} />
      </Screen>
    );
  }

  if (!goals || !goal) {
    return (
      <Screen scroll={false} header={<Header onBack={back} backLabel={t('back')} />}>
        <View style={styles.centre}>
          <Message illustration={<Emblem icon="flag" color="orange" />} title={t('goal.notFound')} />
        </View>
      </Screen>
    );
  }

  const account = accounts?.find((item) => item.id === goal.accountId);
  const canTransfer = !account || transferSources(account, accounts ?? []).length > 0;

  /** Money towards a goal: counted here when it is counted by hand, otherwise recorded on its account. */
  const add = () => {
    if (goal.source === 'hand' || goal.accountId === null) setMoving('in');
    else if (canTransfer) router.push({ pathname: '/add', params: { kind: 'transfer', toAccountId: goal.accountId } });
    else router.push({ pathname: '/add', params: { kind: 'income', accountId: goal.accountId } });
  };
  const change = () => router.push({ pathname: '/goals/[id]/edit', params: { id: goal.id } });

  const move = async (way: MoneyWay, amount: number) => {
    try {
      await contribute.mutateAsync({ goalId: goal.id, amount: way === 'in' ? amount : -amount, day: today });
      Analytics.track('goal_money', { way });
      setMoving(null);
      toast.show({ message: t(way === 'in' ? 'money.added' : 'money.takenOut', { amount: formatCurrency(amount, goal.currency) }) });
    } catch {
      setMoving(null);
      setFailed(true);
    }
  };

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(goal.id);
      setAsking(false);
      toast.show({ message: t('goal.deleted') });
      back();
    } catch {
      setAsking(false);
      setFailed(true);
    }
  };

  return (
    <Screen header={<Header title={goal.name} onBack={back} backLabel={t('back')} right={<IconButton icon="dots-three" onPress={() => setManaging(true)} accessibilityLabel={t('goal.manage')} />} />}>
      {/* On a tablet on its side, the months stand beside the goal. */}
      <Columns>
        <Column>
          <GoalHead goal={goal} today={today} canTransfer={canTransfer} onAdd={add} onTakeOut={() => setMoving('out')} onChange={change} />
        </Column>
        <Column>{months ? <GoalPlan goal={goal} months={months} today={today} /> : <Skeleton height={size.row * 4} />}</Column>
      </Columns>

      <GoalMoneySheet goal={goal} way={moving} saving={contribute.isPending} onClose={() => setMoving(null)} onSave={(way, amount) => void move(way, amount)} />
      {/* Waits for the money sheet to close: one sheet at a time. */}
      {moving === null ? <GoalReachedSheet goals={[goal]} /> : null}

      <Sheet visible={managing} onClose={() => setManaging(false)} title={t('goal.manage')}>
        <ListGroup>
          <ListRow icon="pencil-simple" title={t('goal.edit')} onPress={() => { setManaging(false); change(); }} />
          <ListRow icon="trash" title={t('goal.delete')} destructive onPress={() => { setManaging(false); setAsking(true); }} trailing={<View />} />
        </ListGroup>
      </Sheet>

      <Dialog visible={asking} onRequestClose={() => setAsking(false)} title={t('goal.deleteTitle')} body={t(goal.source === 'hand' ? 'goal.deleteBodyHand' : 'goal.deleteBody')}>
        <Button label={t('goal.deleteConfirm')} variant="danger" loading={remove.isPending} onPress={confirmDelete} />
        <Button label={t('goal.keep')} variant="secondary" onPress={() => setAsking(false)} />
      </Dialog>
      <Dialog visible={failed} onRequestClose={() => setFailed(false)} title={t('goal.failed')} body={t('goal.failedBody')}>
        <Button label={t('goal.ok')} onPress={() => setFailed(false)} />
      </Dialog>
    </Screen>
  );
}

const createStyles = (_: Theme) =>
  StyleSheet.create({
    centre: { flex: 1, justifyContent: 'center' },
  });
