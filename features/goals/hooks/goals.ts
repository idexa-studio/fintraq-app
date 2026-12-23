import { QUERY_KEYS } from '@/data/query-keys';
import * as api from '@/data/repositories/goals';
import { goalView } from '@/features/goals/goal-view';
import type { GoalView } from '@/features/goals/goal-view';
import { useToday } from '@/features/recurring';
import { afterLedgerWrite } from '@/platform/notifications/after-ledger-write';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

/** Every goal and where it stands today. It moves with every transaction, since an account's balance can feed one. */
export const useGoals = () => {
  const today = useToday();
  const month = today.slice(0, 7);
  return useQuery({
    queryKey: QUERY_KEYS.goals.list(month),
    queryFn: () => api.getGoals(month),
    // Worked out from the saved goals, so a new day moves them without reading the database again.
    select: useCallback((goals: api.GoalWithSource[]) => goals.map((goal) => goalView(goal, today)), [today]),
  });
};

/** What went into a goal month by month, for its plan. */
export const useGoalMonths = (goal: Pick<GoalView, 'id' | 'source' | 'accountId'> | undefined) =>
  useQuery({
    queryKey: goal ? [...QUERY_KEYS.goals.months(goal.id), goal.source, goal.accountId] : [...QUERY_KEYS.goals.all, 'months', 'disabled'],
    queryFn: () => api.getGoalMonths(goal!),
    enabled: goal !== undefined,
  });

export const useCreateGoal = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: api.createGoal, onSuccess: () => afterLedgerWrite(queryClient) });
};

export const useUpdateGoal = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: number; data: api.NewGoal }) => api.updateGoal(id, data), onSuccess: () => afterLedgerWrite(queryClient) });
};

export const useDeleteGoal = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: api.deleteGoal, onSuccess: () => afterLedgerWrite(queryClient) });
};

/** Puts money towards a goal counted by hand, or takes it out with a negative amount. */
export const useContributeToGoal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ goalId, amount, day }: { goalId: number; amount: number; day: string }) => api.contributeToGoal(goalId, amount, day),
    onSuccess: () => afterLedgerWrite(queryClient),
  });
};

/** Notes that a goal was said to be reached, so that it is said once. Resolves to false when it had been already. */
export const useMarkGoalReached = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ id, day }: { id: number; day: string }) => api.markGoalReached(id, day), onSuccess: () => afterLedgerWrite(queryClient) });
};
