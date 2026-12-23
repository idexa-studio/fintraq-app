import { Badge, Card, CardActions, IconCircle, Money, ProgressBar, Text, resolveIcon, useStyles } from '@/design';
import type { BadgeProps, Theme } from '@/design';
import type { GoalView } from '@/features/goals/goal-view';
import { goalPercent, monthAfter } from '@/shared/calc/goals';
import { formatDate, parseDateKey } from '@/shared/date/date';
import { colorNumberToHex } from '@/shared/format/color';
import { formatCurrency } from '@/shared/format/money';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

export type GoalHeadProps = {
  goal: GoalView;
  /** The day it is drawn for (YYYY-MM-DD). */
  today: string;
  /** Whether another account can send money to the one that feeds it. Without one, money comes in as income. */
  canTransfer?: boolean;
  /** Puts money towards a goal counted by hand, or records money coming into the account that feeds it. */
  onAdd: () => void;
  /** Takes money back out of a goal counted by hand. */
  onTakeOut: () => void;
  /** Opens the goal's form, the way on for a goal whose account was deleted. */
  onChange: () => void;
};

/** The top of a goal's screen, in the shape a loan's has: what is saved, how far along it is, and the one thing to do next. */
export function GoalHead({ goal, today, canTransfer = true, onAdd, onTakeOut, onChange }: GoalHeadProps) {
  const { t } = useTranslation('goals');
  const styles = useStyles(createStyles);
  const money = (amount: number) => formatCurrency(amount, goal.currency);
  const stopped = goal.state === 'stopped';

  const where = () => {
    if (goal.source === 'hand') return t('head.byHand');
    return goal.accountName === null ? t('head.noAccount') : t('head.inAccount', { account: goal.accountName });
  };

  const badge = (): BadgeProps | null => {
    if (goal.state === 'stopped') return { label: t('head.stopped'), tone: 'danger' };
    if (goal.state === 'late') return { label: t('head.late'), tone: 'danger' };
    if (goal.state === 'reached') return { label: t('head.reached'), tone: 'accent' };
    if (goal.targetDate === null) return null;
    return { label: t('head.by', { date: formatDate(parseDateKey(goal.targetDate), { month: 'short', year: 'numeric' }) }), tone: 'neutral' };
  };

  const next = () => {
    if (goal.state === 'stopped') return t('next.stopped');
    if (goal.state === 'reached') return t('next.reached');
    if (goal.targetDate === null) return t('next.noDate');
    const date = formatDate(parseDateKey(goal.targetDate), { day: 'numeric', month: 'long', year: 'numeric' });
    if (goal.dueNow === null) return t('next.late', { date });
    if (goal.dueNow > 0) return t(goal.thisMonth > 0 ? 'next.dueMore' : 'next.dueNow', { amount: money(goal.dueNow), date });
    return t('next.done', { amount: money(goal.perMonth ?? 0), month: formatDate(parseDateKey(`${monthAfter(today.slice(0, 7))}-01`), { month: 'long' }) });
  };

  const actions = () => {
    if (stopped) return [{ label: t('head.change'), onPress: onChange }];
    if (goal.source === 'hand') return [{ label: t('head.takeOut'), onPress: onTakeOut, disabled: goal.saved <= 0 }, { label: t('head.addMoney'), onPress: onAdd }];
    return [{ label: t(canTransfer ? 'head.transferIn' : 'head.addMoney'), onPress: onAdd }];
  };

  const status = badge();
  return (
    <Card padded={false}>
      <View style={styles.summary}>
        <View style={styles.identity}>
          <IconCircle icon={resolveIcon(goal.icon, 'flag')} color={colorNumberToHex(goal.color)} />
          <View style={styles.fill}>
            <Text variant="bodyStrong">{t('head.saved')}</Text>
            <Text variant="callout" tone="muted">{where()}</Text>
          </View>
          {status ? <Badge {...status} /> : null}
        </View>
        {/* Without its account there is no figure to show. */}
        {stopped ? null : (
          <>
            <Money value={money(goal.saved)} variant="amountHero" tone="positive" />
            <View style={styles.progress}>
              <ProgressBar value={goal.share} accessibilityLabel={t('head.progressLabel')} />
              <Text variant="callout" tone="muted">{t('head.progress', { percent: goalPercent(goal.share), target: money(goal.targetAmount) })}</Text>
            </View>
          </>
        )}
        <Text variant="body">{next()}</Text>
      </View>
      <CardActions actions={actions()} />
    </Card>
  );
}

const createStyles = ({ size, space }: Theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    summary: { padding: size.cardPadding, gap: space.lg },
    identity: { flexDirection: 'row', alignItems: 'center', gap: space.md },
    progress: { gap: space.sm },
  });
