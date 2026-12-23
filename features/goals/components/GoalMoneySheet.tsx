import { AmountField, Button, Chip, Sheet, Text, useStyles } from '@/design';
import type { Theme } from '@/design';
import { moneyBlockerOf, moneyOfferOf } from '@/features/goals/goal-money';
import type { MoneyWay } from '@/features/goals/goal-money';
import type { GoalView } from '@/features/goals/goal-view';
import { getCurrencySymbol } from '@/shared/currency/currencies';
import { parseAmountInput } from '@/shared/format/amount';
import { formatCurrency } from '@/shared/format/money';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

export type GoalMoneySheetProps = {
  goal: GoalView;
  /** Which way the money goes; null when the sheet is closed. */
  way: MoneyWay | null;
  saving: boolean;
  onClose: () => void;
  onSave: (way: MoneyWay, amount: number) => void;
};

/** Money put towards a goal counted by hand, or taken back out: one amount, with the likeliest one offered. */
export function GoalMoneySheet({ goal, way, saving, onClose, onSave }: GoalMoneySheetProps) {
  const { t } = useTranslation('goals');
  const styles = useStyles(createStyles);
  const [amountText, setAmountText] = useState('');
  /** The way it was last opened for, so its words do not change while it closes. */
  const [shownWay, setShownWay] = useState<MoneyWay>('in');
  const [open, setOpen] = useState(false);
  // Each time it opens, it starts empty.
  if (open !== (way !== null)) {
    setOpen(way !== null);
    if (way !== null) {
      setShownWay(way);
      setAmountText('');
    }
  }

  const money = (amount: number) => formatCurrency(amount, goal.currency);
  const amount = parseAmountInput(amountText);
  const blocker = moneyBlockerOf(shownWay, amount, goal.saved);
  const offer = moneyOfferOf(shownWay, goal);

  return (
    <Sheet
      visible={way !== null}
      onClose={onClose}
      title={t(`money.${shownWay}`)}
      footer={
        <>
          {blocker === 'tooMuch' ? <Text variant="callout" tone="muted" align="center">{t('money.tooMuch', { amount: money(goal.saved) })}</Text> : null}
          <Button label={t(`money.${shownWay}`)} onPress={() => { if (!blocker && amount) onSave(shownWay, amount); }} disabled={blocker !== null} loading={saving} />
        </>
      }
    >
      <Text variant="callout" tone="muted">{t('money.hint')}</Text>
      <AmountField value={amountText} onChangeText={setAmountText} symbol={getCurrencySymbol(goal.currency)} accessibilityLabel={t('money.amount')} focusOnArrival />
      {offer ? (
        <View style={styles.offer}>
          <Chip label={t(`money.${offer.kind}`, { amount: money(offer.amount) })} selected={amount === offer.amount} onPress={() => setAmountText(offer.amount.toFixed(2))} />
        </View>
      ) : null}
    </Sheet>
  );
}

const createStyles = (_: Theme) =>
  StyleSheet.create({
    offer: { flexDirection: 'row' },
  });
