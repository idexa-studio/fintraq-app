import { Button, Sheet } from '@/design';
import { GoalReached } from '@/features/goals/components/GoalReached';
import type { GoalView } from '@/features/goals/goal-view';
import { useMarkGoalReached } from '@/features/goals/hooks/goals';
import { Analytics } from '@/platform/telemetry';
import { getLocalISOString } from '@/shared/date/date';
import { useIsFocused } from 'expo-router/react-navigation';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Says that a goal has been reached, once for each goal, over whichever screen shows it. A goal is
 * reached by anything that moves its account's balance, so this looks at where the goals stand
 * rather than at what was just done. Only the screen in front speaks.
 */
export function GoalReachedSheet({ goals }: { goals: readonly GoalView[] }) {
  const { t } = useTranslation('goals');
  const inFront = useIsFocused();
  const mark = useMarkGoalReached();
  /** Goals already answered here, so the sheet closes at once, without waiting for the day to be saved. */
  const [answered, setAnswered] = useState<readonly number[]>([]);
  /** The goal being told of, kept while the sheet closes. */
  const [shown, setShown] = useState<GoalView | null>(null);

  const reached = goals.find((goal) => goal.state === 'reached' && goal.reachedOn === null && !answered.includes(goal.id)) ?? null;
  if (reached && reached.id !== shown?.id) setShown(reached);

  const close = () => {
    if (!reached) return;
    setAnswered((ids) => [...ids, reached.id]);
    // If the day cannot be saved nothing is lost: it is only said again another time.
    mark.mutate({ id: reached.id, day: getLocalISOString() }, { onSuccess: (first) => { if (first) Analytics.track('goal_reached', { source: reached.source }); } });
  };

  return (
    <Sheet visible={inFront && reached !== null} onClose={close} title={t('reached.title')} footer={<Button label={t('reached.done')} onPress={close} />}>
      {shown ? <GoalReached goal={shown} /> : null}
    </Sheet>
  );
}
