import {
  FormBlock, AmountField, Button, Card, Dialog, Emblem, Header, IconButton, IconCircle, ListGroup, ListRow, MarkTile, Message, Notice, Screen, Skeleton, TabStrip, Text, TextField, resolveIcon,
  useTheme, useToast,
} from '@/design';
import { accountTypeIcon } from '@/features/accounts';
import { budgetsFor, useBudgetPeriod, useBudgets, warningAfter } from '@/features/budgets';
import { FREE_LIMITS, isOverFreeLimit, usePro } from '@/features/pro';
import { RepeatRow, RepeatSheet, useRecurringCount } from '@/features/recurring';
import { CalculatorSheet } from '@/features/transactions/components/CalculatorSheet';
import { AccountPicker, CategoryPicker, PersonPicker, WhenPicker } from '@/features/transactions/components/EntryPickers';
import { useTransactionForm } from '@/features/transactions/hooks/useTransactionForm';
import type { TransactionFormOptions } from '@/features/transactions/hooks/useTransactionForm';
import { KINDS, kindOfType, typeOfKind } from '@/features/transactions/transaction-form';
import { useSettings } from '@/features/settings';
import { useLeaveGuard } from '@/features/shell';
import { useTransactionsCount } from '@/features/transactions/hooks/transactions';
import { ReviewPromptService } from '@/platform/config/review-prompt';
import { Analytics } from '@/platform/telemetry';
import { dayLabel, formatDate, getLocalISOString } from '@/shared/date/date';
import { getCurrencySymbol } from '@/shared/currency/currencies';
import { colorNumberToHex } from '@/shared/format/color';
import { formatCurrency } from '@/shared/format/money';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

type Picker = 'account' | 'toAccount' | 'category' | 'person' | 'when' | 'calculator' | 'repeat' | null;

/** After a save: long enough for the sheet to close and the saved message to be read. */
const REVIEW_AFTER_MS = 2500;

const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('');

/**
 * Adding or changing a transaction, on one page: what kind, how much, which
 * account, what for, when, with whom. Save stays grey, with the reason
 * above it, until the entry can be saved.
 */
export function TransactionFormScreen(options: TransactionFormOptions) {
  const { t } = useTranslation(['transactions', 'common', 'budgets']);
  const { size, space } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { profile } = useSettings();
  const form = useTransactionForm(options);
  const { isPro, openPaywall } = usePro();
  const { data: repeating } = useRecurringCount();

  const [picker, setPicker] = useState<Picker>(null);
  const [failed, setFailed] = useState(false);
  const guard = useLeaveGuard(form.touched);

  const kind = kindOfType(form.type);
  const currency = form.account?.currency ?? profile.defaultCurrency;
  // Opened from a launcher shortcut there is nothing to go back to, so closing lands on Home.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // A budget counts expenses of its month in progress (which may start on a day other than the
  // 1st), up to today, that are not part of a loan.
  const { data: budgets } = useBudgets();
  const { period } = useBudgetPeriod();
  const { data: recorded } = useTransactionsCount();
  const now = new Date();
  const counted = form.type === 'DR' && !form.loanLinked && form.when <= now && getLocalISOString(form.when) >= period.start;
  const categoryBudget = counted && form.category ? budgetsFor(budgets ?? [], { categoryId: form.category.id, currency }).find((budget) => budget.categoryId !== null) : undefined;
  const budgetLine = (() => {
    if (!categoryBudget) return null;
    const left = categoryBudget.limit - categoryBudget.spent;
    if (left > 0) return t('budgets:entry.left', { amount: formatCurrency(left, currency) });
    return left < 0 ? t('budgets:entry.over', { amount: formatCurrency(-left, currency) }) : t('budgets:entry.reached');
  })();

  const save = async () => {
    try {
      // Read before saving: afterwards the budgets already include this expense.
      const warning = !form.editing && counted && form.category && form.amount ? warningAfter(budgets ?? [], { categoryId: form.category.id, currency, amount: form.amount }) : null;
      const name = warning ? warning.budget.category?.name ?? t('budgets:overall') : '';
      const said = !warning ? t(`saved.${kind}`)
        : warning.over > 0 ? t('budgets:saved.over', { name, amount: formatCurrency(warning.over, currency) })
        : warning.crossing === 'over' ? t('budgets:saved.reached', { name })
        : t('budgets:saved.near', { name, amount: formatCurrency(warning.left, currency) });
      const createdId = await form.save();
      if (!form.item) Analytics.track('transaction_saved', { transaction_type: kind, mode: form.editing ? 'edit' : 'create' });
      if (form.repeat.cadence) Analytics.track('recurring_saved', { cadence: form.repeat.cadence, on_day: form.repeat.mode, mode: form.item ? 'edit' : 'create' });
      if (warning) Analytics.track('budget_warning', { level: warning.over > 0 ? 'over' : warning.crossing === 'over' ? 'reached' : 'near' });
      guard.release();
      toast.show(
        createdId == null
          ? { message: t('changesSaved') }
          : { message: said, actionLabel: t('undo'), onAction: () => void form.undo(createdId) },
      );
      // Leaves on the next tick, once the unsaved-input guard is off.
      setTimeout(close, 0);
      // Something just recorded is the moment to ask what they think of the app; once the sheet has gone and the message been read.
      if (createdId != null) setTimeout(() => void ReviewPromptService.maybeRequestReview('transaction', { transactions: (recorded ?? 0) + 1 }), REVIEW_AFTER_MS);
    } catch {
      setFailed(true);
    }
  };

  if (form.loading) {
    return (
      <Screen sheet header={<Header task onClose={close} closeLabel={t('close')} />}>
        <Skeleton height={size.chip} width="70%" />
        <Skeleton height={size.row * 2} />
        <Skeleton height={size.row * 3} />
      </Screen>
    );
  }

  if (form.missing) {
    return (
      <Screen sheet scroll={false} header={<Header task onClose={close} closeLabel={t('close')} />}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Message illustration={<Emblem icon="receipt" color="orange" />} title={t('notFound')} />
        </View>
      </Screen>
    );
  }

  const title = form.item ? t('changeItem') : form.loanLinked ? (form.isRepayment ? t('loanRepayment') : t('loanPayment')) : form.editing ? t(`editTitle.${kind}`) : t(`addTitle.${kind}`);
  const when = `${dayLabel(form.when, t('common:today'), t('common:yesterday'))} · ${formatDate(form.when, { hour: 'numeric', minute: '2-digit' })}`;
  const canRepeat = form.item || (!form.editing && !form.loanLinked);
  // One more than the free plan keeps is offered through Pro, from the sheet that would make it.
  const limited = !form.item && !isPro && isOverFreeLimit('recurring', repeating ?? 0);
  const blockedLine = form.blocker
    ? form.blocker === 'repaymentTooHigh'
      ? t('blocked.repaymentTooHigh', { max: formatCurrency(form.repaymentLimit ?? 0, currency) })
      : t(`blocked.${form.blocker}`)
    : null;

  return (
    <Screen
      sheet
      keyboardAware
      header={
        <View>
          {/* The kind is fixed once saved: changing it would be a different transaction. */}
          <Header task flush={!form.editing} title={title} onClose={close} closeLabel={t('close')} />
          {form.editing ? null : (
            <TabStrip tabs={KINDS.map((option) => ({ key: option, label: t(`kinds.${option}`) }))} value={kind} onChange={(option) => form.setType(typeOfKind(option))} accessibilityLabel={t('kind')} />
          )}
        </View>
      }
      footer={
        <>
          {blockedLine ? <Text variant="callout" tone="muted" align="center">{blockedLine}</Text> : null}
          <Button label={form.editing ? t('saveChanges') : t(`save.${kind}`)} onPress={save} disabled={!!form.blocker} loading={form.saving} />
        </>
      }
    >
      {/* Fintraq was started again under an entry being typed: it is back, with a way to drop it. */}
      {form.restored ? <Notice title={t('restored.title')} body={t('restored.body')} linkLabel={t('restored.discard')} onLink={form.startOver} /> : null}

      <Card style={{ gap: space.sm }}>
        <Text variant="callout" tone="muted">{t('amount')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1 }}>
            <AmountField value={form.amountText} onChangeText={form.setAmountText} symbol={getCurrencySymbol(currency)} accessibilityLabel={t('amount')} focusOnArrival={!form.editing} />
          </View>
          <MarkTile icon="calculator" onPress={() => setPicker('calculator')} accessibilityLabel={t('calculator.open')} />
        </View>
      </Card>

      <FormBlock label={t('from')}>
        <Card padded={false}>
          <ListRow
            leading={form.account ? <IconCircle icon={accountTypeIcon(form.account.accountType)} color={colorNumberToHex(form.account.color)} /> : <IconCircle icon="wallet" plain />}
            strong
            title={form.account?.name ?? t('chooseAccount')}
            subtitle={form.account && form.available !== null ? t('available', { amount: formatCurrency(form.available, form.account.currency) }) : undefined}
            onPress={() => setPicker('account')}
          />
        </Card>
      </FormBlock>

      {form.type === 'TR' ? (
        <FormBlock label={t('to')}>
          <Card padded={false}>
            {form.destinations.length > 0 ? (
              <ListRow
                leading={form.toAccount ? <IconCircle icon={accountTypeIcon(form.toAccount.accountType)} color={colorNumberToHex(form.toAccount.color)} /> : <IconCircle icon="wallet" plain />}
                strong
                title={form.toAccount?.name ?? t('chooseAccount')}
                subtitle={form.toAccount ? formatCurrency(form.toAccount.balance, form.toAccount.currency) : undefined}
                onPress={() => setPicker('toAccount')}
              />
            ) : (
              <ListRow icon="warning" title={t('noDestination')} disabled />
            )}
          </Card>
        </FormBlock>
      ) : null}

      <FormBlock label={t('details')}>
        <ListGroup>
          {form.loanLinked && form.loan ? (
            <ListRow
              leading={form.loan.personName ? <IconCircle initials={initialsOf(form.loan.personName)} color={colorNumberToHex(form.loan.personColor ?? 0)} /> : undefined}
              strong
              title={form.loan.personName ?? form.loan.accountName}
              subtitle={form.isRepayment ? t('loanRepayment') : t('loanPayment')}
            />
          ) : null}
          {!form.loanLinked && form.category ? (
            <ListRow
              leading={<IconCircle icon={resolveIcon(form.category.icon, 'tag')} color={colorNumberToHex(form.category.color)} />}
              strong
              title={form.category.name}
              subtitle={budgetLine ?? t('category')}
              onPress={() => setPicker('category')}
            />
          ) : null}
          {/* Who it was with is a choice from a list, so it is a row that opens one, like the category. */}
          {!form.loanLinked && form.people.length > 0 && form.type !== 'TR' ? (
            <ListRow
              leading={form.person ? <IconCircle initials={initialsOf(form.person.name)} color={colorNumberToHex(form.person.color)} /> : <IconCircle icon="user" plain />}
              strong
              title={form.person?.name ?? t('choosePerson')}
              subtitle={form.person ? t('with') : t('personHint')}
              onPress={() => setPicker('person')}
            />
          ) : null}
          {/* A new transaction can be made to repeat; an item being changed keeps repeating. A loan has its own due dates. */}
          {canRepeat ? <RepeatRow value={form.repeat} onPress={() => setPicker('repeat')} /> : null}
          <View style={{ padding: size.cardPadding, gap: space.lg }}>
            <TextField label={t('note')} value={form.note} onChangeText={form.setNote} placeholder={t('noteOptional')} maxLength={120} remaining={(count) => t('common:charactersLeft', { count })} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <View style={{ flex: 1 }}><TextField label={form.item ? t('next') : t('when')} value={when} onPress={() => setPicker('when')} /></View>
              <IconButton icon="calendar" onPress={() => setPicker('when')} accessibilityLabel={t('pickDate')} />
            </View>
          </View>
        </ListGroup>
      </FormBlock>

      <AccountPicker title={t('pick.account')} visible={picker === 'account'} onClose={() => setPicker(null)} accounts={form.offeredAccounts} selectedId={form.account?.id ?? null} onSelect={form.setAccountId} />
      <AccountPicker title={t('pick.toAccount')} visible={picker === 'toAccount'} onClose={() => setPicker(null)} accounts={form.destinations} selectedId={form.toAccount?.id ?? null} onSelect={form.setToAccountId} />
      <CategoryPicker kind={form.type} visible={picker === 'category'} onClose={() => setPicker(null)} categories={form.offeredCategories} selectedId={form.category?.id ?? null} onSelect={form.setCategoryId} />
      <PersonPicker visible={picker === 'person'} onClose={() => setPicker(null)} people={form.people} selectedId={form.person?.id ?? null} onSelect={form.setPersonId} />
      <CalculatorSheet visible={picker === 'calculator'} onClose={() => setPicker(null)} currency={currency} onUse={(amount) => form.setAmountText(String(amount))} />
      <WhenPicker visible={picker === 'when'} onClose={() => setPicker(null)} value={form.when} onChange={form.setWhen} fromToday={form.item} />
      <RepeatSheet
        visible={picker === 'repeat'}
        onClose={() => setPicker(null)}
        value={form.repeat}
        onDone={form.setRepeat}
        firstDay={getLocalISOString(form.when)}
        allowNever={!form.item}
        limit={limited ? { count: repeating ?? 0, keeps: FREE_LIMITS.recurring, onSeePro: () => { setPicker(null); openPaywall('unlimited'); } } : undefined}
      />

      <Dialog visible={guard.asking} onRequestClose={guard.stay} title={t('discard.title')} body={t('discard.body')}>
        <Button label={t('discard.confirm')} variant="danger" onPress={() => { form.discard(); guard.leave(); }} />
        <Button label={t('discard.cancel')} variant="secondary" onPress={guard.stay} />
      </Dialog>
      <Dialog visible={failed} onRequestClose={() => setFailed(false)} title={t('saveFailed')} body={t('saveFailedBody')}>
        <Button label={t('tryAgain')} onPress={() => setFailed(false)} />
      </Dialog>
    </Screen>
  );
}
