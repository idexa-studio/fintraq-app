import {
  AmountField, Button, Calendar, Card, Dialog, Divider, Emblem, FieldStack, FormBlock, Header, IconButton, IconCircle, IconGrid, ListGroup, ListRow, Message, OptionList, Radio, Screen, Sheet, Skeleton,
  SwatchGrid, Text, TextField, isIconName, pastelOf, resolveIcon, useStyles, useTheme, useToast,
} from '@/design';
import type { Theme } from '@/design';
import { GoalAccountTakenError } from '@/data/repositories/goals';
import { accountTypeIcon, useAccounts } from '@/features/accounts';
import { DEFAULT_GOAL_ICON, NAME_MAX, draftOfGoal, draftStanding, goalBlockerOf, goalPayloadOf, isGoalChanged, newGoalDraft, offeredAccounts, settledDraft } from '@/features/goals/goal-form';
import type { GoalDraft } from '@/features/goals/goal-form';
import { useCreateGoal, useGoals, useUpdateGoal } from '@/features/goals/hooks/goals';
import { FREE_LIMITS, isOverFreeLimit, usePro } from '@/features/pro';
import { useToday } from '@/features/recurring';
import { useSettings } from '@/features/settings';
import { useColorSwatches, useLeaveGuard } from '@/features/shell';
import { AccountPicker } from '@/features/transactions';
import { Analytics } from '@/platform/telemetry';
import { GOAL_ICONS, GOAL_ICON_GROUPS, OFFERED_COLORS } from '@/shared/contracts/pickers';
import { currencyName, getCurrencySymbol, sortCurrenciesWithDefault } from '@/shared/currency/currencies';
import { formatDate, getLocalISOString, parseDateKey } from '@/shared/date/date';
import { colorNumberToHex } from '@/shared/format/color';
import { formatCurrency } from '@/shared/format/money';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

export type GoalFormOptions = {
  /** Changing this goal; leave out to add a new one. */
  goalId?: number;
};

/**
 * Adding or changing a goal: how much, what for and by when, then where the money is. What the
 * target and the date come to each month is said as they are chosen, before anything is saved.
 */
export function GoalFormScreen({ goalId }: GoalFormOptions) {
  const { t } = useTranslation(['goals', 'categories']);
  const { size, space } = useTheme();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const today = useToday();
  const editing = goalId != null;
  const { isPro, openPaywall } = usePro();
  const { profile } = useSettings();

  const { data: goals } = useGoals();
  const { data: accounts } = useAccounts();
  const create = useCreateGoal();
  const update = useUpdateGoal();
  const existing = editing ? goals?.find((goal) => goal.id === goalId) : undefined;

  const blank = useMemo(() => newGoalDraft(profile.defaultCurrency, OFFERED_COLORS[0]!.hex), [profile.defaultCurrency]);
  const [draft, setDraft] = useState<GoalDraft>(blank);
  /** What the form started as, to tell whether anything was entered. */
  const [initial, setInitial] = useState<GoalDraft>(blank);
  const [picker, setPicker] = useState<'date' | 'account' | 'currency' | null>(null);
  const [failed, setFailed] = useState<'taken' | 'other' | null>(null);

  // Changing one: start from the saved goal, once it has loaded.
  const [readId, setReadId] = useState<number | null>(null);
  if (existing && readId !== existing.id) {
    setReadId(existing.id);
    const read = draftOfGoal(existing);
    setDraft(read);
    setInitial(read);
  }

  const guard = useLeaveGuard(isGoalChanged(draft, initial));
  const swatches = useColorSwatches(initial.color);
  const iconGroups = useMemo(
    () => [
      { title: t('form.iconGoals'), icons: GOAL_ICONS.filter(isIconName) },
      ...GOAL_ICON_GROUPS.map((group) => ({ title: t(`categories:form.iconGroups.${group.label}`), icons: group.icons.filter(isIconName) })),
    ],
    [t],
  );

  const set = <K extends keyof GoalDraft>(key: K, value: GoalDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/plan'));
  const header = (title?: string) => <Header task title={title} onClose={close} closeLabel={t('close')} />;

  if (!goals || !accounts) {
    return (
      <Screen sheet header={header()}>
        <Skeleton height={size.row * 2} />
        <Skeleton height={size.row * 3} />
      </Screen>
    );
  }

  if (editing && !existing) {
    return (
      <Screen sheet scroll={false} header={header()}>
        <View style={styles.centre}>
          <Message illustration={<Emblem icon="flag" color="orange" />} title={t('goal.notFound')} />
        </View>
      </Screen>
    );
  }

  // Reached past the free limit, e.g. from a link: say so, and offer the way forward.
  if (!editing && !isPro && isOverFreeLimit('goals', goals.length)) {
    return (
      <Screen sheet scroll={false} header={header(t('form.newTitle'))} footer={<Button label={t('limit.seePro')} onPress={() => openPaywall('unlimited')} />}>
        <View style={styles.centre}>
          <Message illustration={<Emblem icon="flag" color="orange" />} title={t('limit.reached', { count: FREE_LIMITS.goals })} />
        </View>
      </Screen>
    );
  }

  const offered = offeredAccounts(accounts, goals, goalId);
  const ready = settledDraft(draft, offered, editing);
  const account = ready.source === 'account' ? offered.find((item) => item.id === ready.accountId) : undefined;
  const currency = account?.currency ?? ready.currency;
  // Counted by hand, a goal is in one currency; only those the user holds are offered.
  const currencies = sortCurrenciesWithDefault([...new Set([profile.defaultCurrency, ...accounts.map((item) => item.currency)])], profile.defaultCurrency);
  const blocker = goalBlockerOf(ready);
  const saving = create.isPending || update.isPending;

  /** What the target comes to, in one line, once there is enough to say. */
  const outlook = () => {
    const standing = draftStanding(ready, account, existing, today);
    if (standing?.state === 'reached') return t('form.already');
    if (!standing || standing.dueNow === null) return null;
    return standing.perMonth === null
      ? t('form.allNow', { amount: formatCurrency(standing.dueNow, currency) })
      : t('form.perMonth', { amount: formatCurrency(standing.perMonth, currency) });
  };
  const line = outlook();

  const save = async () => {
    const data = goalPayloadOf(ready, account);
    try {
      if (editing) await update.mutateAsync({ id: goalId, data });
      else await create.mutateAsync(data);
      Analytics.track('goal_saved', { source: data.source, dated: data.targetDate === null ? 'no' : 'yes', mode: editing ? 'edit' : 'create' });
      guard.release();
      toast.show({ message: editing ? t('form.changesSaved') : t('form.created') });
      // Leaves on the next tick, once the unsaved-input guard is off.
      setTimeout(close, 0);
    } catch (error) {
      setFailed(error instanceof GoalAccountTakenError ? 'taken' : 'other');
    }
  };

  const chosenDay = ready.targetDate === null ? null : parseDateKey(ready.targetDate);
  const firstDay = parseDateKey(today);

  return (
    <Screen
      sheet
      keyboardAware
      header={header(editing ? t('form.editTitle') : t('form.newTitle'))}
      footer={
        <>
          {blocker ? <Text variant="callout" tone="muted" align="center">{t(`form.blocked.${blocker}`)}</Text> : null}
          <Button label={editing ? t('form.save') : t('form.create')} onPress={save} disabled={!!blocker} loading={saving} />
        </>
      }
    >
      <Card style={{ gap: space.sm }}>
        <Text variant="callout" tone="muted">{t('form.target')}</Text>
        <AmountField value={draft.targetText} onChangeText={(text) => set('targetText', text)} symbol={getCurrencySymbol(currency)} accessibilityLabel={t('form.target')} focusOnArrival={!editing} />
        {line ? <Text variant="callout" tone="muted">{line}</Text> : null}
      </Card>

      <FormBlock label={t('form.goal')}>
        <Card padded={false}>
          <View style={styles.identity}>
            <IconCircle icon={resolveIcon(draft.icon, DEFAULT_GOAL_ICON)} color={draft.color} />
            <View style={styles.fill}>
              <TextField label={t('form.name')} value={draft.name} onChangeText={(text) => set('name', text)} placeholder={t('form.namePlaceholder')} maxLength={NAME_MAX} autoCapitalize="sentences" />
            </View>
          </View>
          <View style={styles.date}>
            <View style={styles.fill}>
              <TextField label={t('form.by')} value={chosenDay ? formatDate(chosenDay, { day: 'numeric', month: 'short', year: 'numeric' }) : t('form.noDate')} onPress={() => setPicker('date')} />
            </View>
            {chosenDay ? <IconButton icon="x" onPress={() => set('targetDate', null)} accessibilityLabel={t('form.clearDate')} /> : <IconButton icon="calendar" onPress={() => setPicker('date')} accessibilityLabel={t('form.pickDate')} />}
          </View>
          <Divider />
          <View style={styles.colours}>
            <SwatchGrid swatches={swatches} selectedKey={draft.color} onSelect={(hex) => set('color', hex)} />
          </View>
        </Card>
      </FormBlock>

      <FormBlock label={t('form.source')}>
        <Card>
          <Radio label={t('form.inAccount')} selected={ready.source === 'account'} disabled={offered.length === 0} onPress={() => set('source', 'account')} />
          <Radio label={t('form.byHand')} selected={ready.source === 'hand'} onPress={() => set('source', 'hand')} />
          {offered.length === 0 ? <Text variant="callout" tone="muted">{t('form.noneFree')}</Text> : null}
        </Card>
        {ready.source === 'account' ? (
          <Card padded={false}>
            <ListRow
              leading={account ? <IconCircle icon={accountTypeIcon(account.accountType)} color={colorNumberToHex(account.color)} /> : <IconCircle icon="wallet" plain />}
              strong
              title={account?.name ?? t('form.chooseAccount')}
              subtitle={account ? t('form.accountHint', { amount: formatCurrency(account.balance, account.currency) }) : undefined}
              onPress={() => setPicker('account')}
            />
          </Card>
        ) : (
          <ListGroup>
            <FieldStack padded>
              <TextField label={t('form.opening')} prefix={getCurrencySymbol(currency)} value={draft.openingText} onChangeText={(text) => set('openingText', text)} placeholder="0" keyboardType="decimal-pad" />
            </FieldStack>
            {/* A saved goal keeps its currency: what was put in is in it. */}
            {!editing && currencies.length > 1 ? <ListRow leading={<IconCircle icon="coins-stack" plain />} strong title={draft.currency} subtitle={t('form.currency')} onPress={() => setPicker('currency')} /> : null}
          </ListGroup>
        )}
      </FormBlock>

      <FormBlock label={t('form.icon')}>
        <Card>
          <IconGrid groups={iconGroups} selected={resolveIcon(draft.icon, DEFAULT_GOAL_ICON)} onSelect={(icon) => set('icon', icon)} color={pastelOf(draft.color)} />
        </Card>
      </FormBlock>

      <Sheet visible={picker === 'date'} onClose={() => setPicker(null)} title={t('form.pickDate')}>
        {/* A goal is ahead of today; the day chosen closes the sheet. */}
        <Calendar value={chosenDay && chosenDay > firstDay ? chosenDay : firstDay} min={firstDay} onChange={(day) => { set('targetDate', getLocalISOString(day)); setPicker(null); }} />
      </Sheet>
      <AccountPicker title={t('form.chooseAccount')} visible={picker === 'account'} onClose={() => setPicker(null)} accounts={offered} selectedId={ready.accountId} onSelect={(id) => set('accountId', id)} />
      <Sheet visible={picker === 'currency'} onClose={() => setPicker(null)} title={t('form.pickCurrency')}>
        <OptionList groups={[{ options: currencies.map((code) => ({ key: code, title: code, subtitle: currencyName(code) })) }]} selectedKey={draft.currency} onSelect={(code) => { set('currency', code); setPicker(null); }} />
      </Sheet>

      <Dialog visible={guard.asking} onRequestClose={guard.stay} title={editing ? t('form.discard.titleEdit') : t('form.discard.title')} body={t('form.discard.body')}>
        <Button label={t('form.discard.confirm')} variant="danger" onPress={guard.leave} />
        <Button label={t('form.discard.cancel')} variant="secondary" onPress={guard.stay} />
      </Dialog>
      <Dialog visible={failed !== null} onRequestClose={() => setFailed(null)} title={t('form.saveFailed')} body={failed === 'taken' ? t('form.accountTaken') : t('form.saveFailedBody')}>
        <Button label={t('goal.ok')} onPress={() => setFailed(null)} />
      </Dialog>
    </Screen>
  );
}

const createStyles = ({ size, space }: Theme) =>
  StyleSheet.create({
    centre: { flex: 1, justifyContent: 'center' },
    fill: { flex: 1 },
    identity: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: size.cardPadding, paddingBottom: space.md },
    date: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: size.cardPadding, paddingBottom: size.cardPadding },
    colours: { padding: size.cardPadding },
  });
