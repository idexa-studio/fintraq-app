import { Badge, EmptyState, IconCircle, LimitRow, ListGroup, ListRow, resolveIcon } from '@/design';
import type { GoalView } from '@/features/goals/goal-view';
import { formatDate, parseDateKey } from '@/shared/date/date';
import { colorNumberToHex } from '@/shared/format/color';
import { formatCurrency } from '@/shared/format/money';
import React from 'react';
import { useTranslation } from 'react-i18next';

type GoalListProps = {
  goals: readonly GoalView[];
  onOpen: (id: number) => void;
  onAdd: () => void;
};

/** What is being saved for, each with its bar, or the invitation to add the first one. */
export function GoalList({ goals, onOpen, onAdd }: GoalListProps) {
  const { t } = useTranslation('goals');
  if (goals.length === 0) {
    return <EmptyState compact icon="flag" color="orange" title={t('empty.title')} body={t('empty.body')} actionLabel={t('add')} onAction={onAdd} />;
  }
  return (
    <ListGroup>
      {goals.map((goal) => <GoalRow key={goal.id} goal={goal} onPress={() => onOpen(goal.id)} />)}
    </ListGroup>
  );
}

/** One goal, in the budget row's shape: its mark and name, what is still to go, and how much of it is there. */
export function GoalRow({ goal, onPress }: { goal: GoalView; onPress?: () => void }) {
  const { t } = useTranslation('goals');
  const money = (amount: number) => formatCurrency(amount, goal.currency);
  const figures = { saved: money(goal.saved), target: money(goal.targetAmount) };
  const mark = <IconCircle icon={resolveIcon(goal.icon, 'flag')} color={colorNumberToHex(goal.color)} />;

  // Nothing to measure without its account, so no bar: a plain row with the badge a stopped repeating item has.
  if (goal.state === 'stopped') {
    return <ListRow leading={mark} strong title={goal.name} subtitle={t('row.noAccount')} trailing={<Badge label={t('row.stopped')} tone="danger" />} onPress={onPress} />;
  }

  const detail = () => {
    if (goal.state === 'reached') return t('row.saved', figures);
    if (goal.state === 'late') return t('row.late');
    if (goal.dueNow === null || goal.targetDate === null) return t('row.of', figures);
    if (goal.dueNow === 0) return t('row.done');
    // The day matters only once it is near.
    return goal.monthsLeft === 1
      ? t('row.lastMonth', { amount: money(goal.dueNow), date: formatDate(parseDateKey(goal.targetDate), { day: 'numeric', month: 'short' }) })
      : t('row.dueNow', { amount: money(goal.dueNow) });
  };

  return (
    <LimitRow
      leading={mark}
      title={goal.name}
      detail={detail()}
      remaining={goal.state === 'reached' ? t('row.reached') : t('row.left', { amount: money(goal.left) })}
      share={goal.share}
      onPress={onPress}
    />
  );
}
