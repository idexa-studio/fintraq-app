import { GoalFormScreen } from '@/features/goals';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';

/** `/goals/<id>/edit` */
export default function EditGoalRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const goalId = Number.parseInt(id ?? '', 10);
  // An unreadable id is treated as a goal that does not exist.
  return <GoalFormScreen goalId={Number.isFinite(goalId) ? goalId : -1} />;
}
