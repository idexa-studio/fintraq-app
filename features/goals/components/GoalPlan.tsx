import { Card, Section, Timeline } from '@/design';
import type { TimelineItem } from '@/design';
import type { GoalView } from '@/features/goals/goal-view';
import { goalPlan } from '@/shared/calc/goals';
import type { GoalMonth, PlanStep } from '@/shared/calc/goals';
import { formatDate, parseDateKey } from '@/shared/date/date';
import { formatCurrency } from '@/shared/format/money';
import React from 'react';
import { useTranslation } from 'react-i18next';

export type GoalPlanProps = {
  goal: GoalView;
  /** What went in each month (`getGoalMonths`). */
  months: readonly GoalMonth[];
  /** The day it is drawn for (YYYY-MM-DD). */
  today: string;
};

/** A goal month by month, on the line a loan's story runs down: what went in, this month, then what each month ahead needs. */
export function GoalPlan({ goal, months, today }: GoalPlanProps) {
  const { t } = useTranslation('goals');
  const steps = goalPlan(goal, goal, months, today);
  if (steps.length === 0) return null;

  const money = (amount: number) => formatCurrency(amount, goal.currency);
  /** The year only where it is not this one. */
  const monthName = (month: string) =>
    formatDate(parseDateKey(`${month}-01`), month.slice(0, 4) === today.slice(0, 4) ? { month: 'long' } : { month: 'long', year: 'numeric' });

  const thisMonth = (due: number | null, putIn: number) => {
    if (due === null) return t('plan.soFar');
    if (due === 0) return t('plan.done');
    return t(putIn > 0 ? 'plan.moreToSetAside' : 'plan.toSetAside', { amount: money(due) });
  };

  const line = (step: PlanStep): TimelineItem => {
    const value = money(step.amount);
    switch (step.kind) {
      case 'before': return { title: t('plan.before'), value, state: 'done' };
      case 'month': return { title: monthName(step.month), subtitle: step.amount < 0 ? t('plan.takenOut') : undefined, value, state: 'done' };
      case 'now': return { title: t('plan.thisMonth'), subtitle: thisMonth(step.due, step.amount), value, state: 'current' };
      case 'next': return { title: monthName(step.month), value, state: 'upcoming' };
      case 'then': return { title: t('plan.then', { count: step.months }), subtitle: step.months > 1 ? t('plan.each') : undefined, value, state: 'upcoming' };
      case 'left': return { title: t('plan.left'), value, state: 'upcoming' };
      case 'target': return step.reached
        ? { title: t('plan.targetReached'), value, state: 'done' }
        : { title: t('plan.target'), subtitle: step.day === null ? undefined : t('plan.targetBy', { date: formatDate(parseDateKey(step.day), { day: 'numeric', month: 'long', year: 'numeric' }) }), value, state: 'upcoming' };
    }
  };

  return (
    <Section title={t('plan.title')}>
      <Card><Timeline items={steps.map(line)} /></Card>
    </Section>
  );
}
