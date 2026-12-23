import { Emblem, Message } from '@/design';
import type { GoalView } from '@/features/goals/goal-view';
import { formatCurrency } from '@/shared/format/money';
import React from 'react';
import { useTranslation } from 'react-i18next';

/** What the sheet says the first time a goal is found met, and what happens to it now. */
export function GoalReached({ goal }: { goal: GoalView }) {
  const { t } = useTranslation('goals');
  return (
    <Message
      illustration={<Emblem icon="flag" color="green" />}
      title={t('reached.headline', { name: goal.name })}
      body={t('reached.body', { target: formatCurrency(goal.targetAmount, goal.currency) })}
    />
  );
}
