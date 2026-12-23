import type { Account } from '@/data/repositories/accounts';
import type { Category } from '@/data/repositories/categories';
import { repaymentType } from '@/data/repositories/ledger';
import { useAccounts } from '@/features/accounts';
import { useCategories } from '@/features/categories';
import { repaymentAccounts, useLoanWithStats } from '@/features/loans';
import { usePersons } from '@/features/people';
import { NO_REPEAT, changedRuleOf, momentOf, newRuleOf, repeatOf, useCreateRepeating, useDeleteRecurring, useRecurringRule, useUpdateRecurring } from '@/features/recurring';
import type { RepeatDraft, RulePayment } from '@/features/recurring';
import { forgetDraft, keepDraft, loadDraft } from '@/features/transactions/entry-draft-store';
import { isWorthKeeping } from '@/features/transactions/entry-draft';
import { useCreateTransaction, useDeleteTransaction, useTransactionById, useUpdateTransaction } from '@/features/transactions/hooks/transactions';
import { availableFor, blockerOf, categoriesFor, defaultCategoryId, payloadOf, startingAccounts, typeOfKind } from '@/features/transactions/transaction-form';
import type { Blocker, FormState, Kind } from '@/features/transactions/transaction-form';
import { transferDestinations } from '@/shared/calc/transfers';
import { getLocalISOString } from '@/shared/date/date';
import { parseAmountInput } from '@/shared/format/amount';
import type { TransactionType } from '@/shared/types';
import { useEffect, useMemo, useRef, useState } from 'react';

/** How long after the last change the entry is kept: one write per pause, not one per keystroke. */
const KEEP_AFTER_MS = 300;

export type TransactionFormOptions = {
  /** Editing this transaction; leave out to add a new one. */
  transactionId?: number | null;
  /** The kind a new entry starts as. Ignored when editing. */
  initialKind?: Kind;
  /** The account a new entry starts on, e.g. when opened from that account. Ignored when editing. */
  initialAccountId?: number;
  /** The account a new transfer goes to, e.g. the one that feeds a goal. Ignored when editing, and for other kinds. */
  initialToAccountId?: number;
  /** Changing this repeating item: what it makes, and when and how it repeats. */
  ruleId?: number | null;
  /** A new entry that starts repeating every month, opened from Plan's repeating items. Ignored when editing. */
  initialRepeat?: boolean;
};

/**
 * Everything the entry screen needs: the values being edited, what they may
 * be changed to, why saving is not possible yet, and saving itself.
 */
export function useTransactionForm({ transactionId, initialKind = 'expense', initialAccountId, initialToAccountId, ruleId, initialRepeat = false }: TransactionFormOptions) {
  /** Changing a repeating item rather than a transaction: the same form, saved to the item. */
  const item = ruleId != null;
  const editing = transactionId != null || item;
  const accountsQuery = useAccounts();
  const categoriesQuery = useCategories();
  const peopleQuery = usePersons();
  const existingQuery = useTransactionById(transactionId ?? null);
  const ruleQuery = useRecurringRule(item ? ruleId : null);
  const create = useCreateTransaction();
  const createRepeating = useCreateRepeating();
  const updateRule = useUpdateRecurring();
  const removeRule = useDeleteRecurring();
  const update = useUpdateTransaction();
  const remove = useDeleteTransaction();

  const accounts = useMemo<Account[]>(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo<Category[]>(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const people = useMemo(() => peopleQuery.data ?? [], [peopleQuery.data]);
  const existing = transactionId != null ? (existingQuery.data ?? null) : null;
  const rule = item ? (ruleQuery.data ?? null) : null;

  // A loan-linked payment is the loan's principal or one of its repayments. The loan owns its
  // type and category, so neither can be changed here; a repayment is also capped by what was owed.
  const loanLinked = existing?.loanId != null;
  const { data: loan } = useLoanWithStats(existing?.loanId ?? null);
  const isRepayment = !!loan && !!existing && existing.type === repaymentType(loan.type);

  const [type, setTypeState] = useState<TransactionType>(typeOfKind(initialKind));
  const [amountText, setAmountText] = useState('');
  const [accountId, setAccountId] = useState<number | null>(null);
  const [toAccountId, setToAccountId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [personId, setPersonId] = useState<number | null>(null);
  const [when, setWhen] = useState(() => new Date());
  const [note, setNote] = useState('');
  // What Repeat starts as: fixed for the life of the form.
  const [startRepeat] = useState<RepeatDraft>(() => (initialRepeat && !editing ? { ...NO_REPEAT, cadence: 'month' } : NO_REPEAT));
  const [repeat, setRepeat] = useState<RepeatDraft>(startRepeat);
  /** True once the user has changed anything, so leaving can ask before discarding it. */
  const [touched, setTouched] = useState(false);

  // A new entry picks up what was being typed when the app was last started again under it (a
  // font or display size change, or Android reclaiming it), unless typing has already begun.
  const [restored, setRestored] = useState(false);
  const [draftChecked, setDraftChecked] = useState(editing);
  /** Set by the first change, so a draft that arrives late never overwrites what is being typed. */
  const typed = useRef(false);
  useEffect(() => {
    if (editing) return;
    let gone = false;
    void loadDraft().then((draft) => {
      if (gone) return;
      if (draft && !typed.current) {
        setTypeState(draft.type);
        setAmountText(draft.amountText);
        setAccountId(draft.accountId);
        setToAccountId(draft.toAccountId);
        setCategoryId(draft.categoryId);
        setPersonId(draft.personId);
        setWhen(draft.when);
        setNote(draft.note);
        setRepeat(draft.repeat ?? startRepeat);
        setTouched(true);
        setRestored(true);
      }
      setDraftChecked(true);
    });
    return () => {
      gone = true;
    };
  }, [editing, startRepeat]);

  // Kept a moment after each change, until it is saved or thrown away.
  const finished = useRef(false);
  const keeping = !editing && draftChecked && touched;
  useEffect(() => {
    if (!keeping) return;
    const draft = { type, amountText, accountId, toAccountId, categoryId, personId, when, note, repeat, savedAt: 0 };
    const timer = setTimeout(() => {
      if (finished.current) return;
      void (isWorthKeeping(draft) ? keepDraft({ ...draft, savedAt: Date.now() }) : forgetDraft());
    }, KEEP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [keeping, type, amountText, accountId, toAccountId, categoryId, personId, when, note, repeat]);

  /** The entry is done with, saved or thrown away: it is no longer kept or offered back. */
  const letGo = () => {
    finished.current = true;
    void forgetDraft();
  };

  // What is being changed is read into the form below. In that same pass the fields still hold what
  // they held before, so the checks after it wait for the next one rather than "correct" old values.
  const [readFrom, setReadFrom] = useState<typeof existing>(null);
  const [readRule, setReadRule] = useState<typeof rule>(null);
  const reading = (existing !== null && readFrom !== existing) || (rule !== null && readRule !== rule);

  // Editing: start from the saved transaction, once it has loaded.
  if (existing && readFrom !== existing) {
    setReadFrom(existing);
    setTypeState(existing.type);
    setAmountText(String(existing.amount));
    setAccountId(existing.accountId);
    setToAccountId(existing.toAccountId ?? null);
    setCategoryId(existing.categoryId);
    setPersonId(existing.personId ?? null);
    setWhen(new Date(existing.datetime));
    setNote(existing.note ?? '');
  }

  // Changing an item: start from what it makes, dated its next day at its time.
  if (rule && readRule !== rule) {
    setReadRule(rule);
    setTypeState(rule.type);
    setAmountText(String(rule.amount));
    setAccountId(rule.accountId);
    setToAccountId(rule.toAccountId);
    setCategoryId(rule.categoryId);
    setPersonId(rule.personId);
    setWhen(momentOf(rule.nextDue, rule.time));
    setNote(rule.note);
    setRepeat(repeatOf(rule));
  }

  // Keep the account valid: start on the preferred one, and recover if the chosen one disappears.
  // Not before the accounts are read, or a saved entry's own would be taken for one that is gone.
  const canCheckAccount = accountsQuery.isSuccess && !reading;
  if (canCheckAccount && accounts.length === 0) {
    if (accountId !== null) setAccountId(null);
  } else if (canCheckAccount && (accountId === null || !accounts.some((a) => a.id === accountId))) {
    const start = startingAccounts(accounts, { from: initialAccountId, to: type === 'TR' ? initialToAccountId : undefined });
    setAccountId(start.from);
    if (start.to !== null) setToAccountId(start.to);
  }

  const saved = existing ?? rule;
  const keptCategoryId = saved && saved.type === type ? saved.categoryId : null;
  const offeredCategories = useMemo(() => categoriesFor(categories, type, keptCategoryId), [categories, type, keptCategoryId]);

  // Keep the category valid for the type, once the categories are read; except on a loan payment,
  // which keeps the loan's own.
  if (categoriesQuery.isSuccess && !reading && !loanLinked) {
    if (offeredCategories.length === 0) {
      if (categoryId !== null) setCategoryId(null);
    } else if (categoryId === null || !offeredCategories.some((c) => c.id === categoryId)) {
      setCategoryId(defaultCategoryId(offeredCategories));
    }
  }

  const account = accounts.find((a) => a.id === accountId) ?? null;
  // A loan's payment stays in the loan's currency: its amount is counted against the loan.
  const offeredAccounts = useMemo(() => (loan ? repaymentAccounts(accounts, loan) : accounts), [loan, accounts]);
  // The same rule Home uses for its Transfer tile: same currency, compatible kinds, never itself.
  const destinations = useMemo(() => (type === 'TR' && account ? transferDestinations(account, accounts) : []), [type, account, accounts]);

  // Drop a destination that is no longer possible, e.g. after changing the source account.
  if (type === 'TR' && toAccountId != null && !destinations.some((a) => a.id === toAccountId)) setToAccountId(null);

  const amount = parseAmountInput(amountText) ?? undefined;
  const state: FormState = { type, amount, accountId, toAccountId, categoryId, personId, when, note };
  const repaymentLimit = isRepayment && loan && existing ? loan.outstanding + existing.amount : undefined;
  const saving = create.isPending || update.isPending || createRepeating.isPending || updateRule.isPending;
  const blocker: Blocker | null = blockerOf(state, repaymentLimit);

  const touch = <T,>(set: (value: T) => void) => (value: T) => {
    typed.current = true;
    setTouched(true);
    set(value);
  };

  /** The item a newly added transaction started, so Undo takes both back. */
  const startedRule = useRef<number | null>(null);

  /** Saves the entry. Resolves to the id of a newly added transaction, or null after an edit. */
  const save = async (): Promise<number | null> => {
    const payload = payloadOf(state);
    const made: RulePayment = { type: payload.type, amount: payload.amount, accountId: payload.accountId, toAccountId: payload.toAccountId, categoryId: payload.categoryId, personId: payload.personId, note: payload.note };
    if (rule && repeat.cadence) {
      await updateRule.mutateAsync({ id: rule.id, data: changedRuleOf(rule, made, { ...repeat, cadence: repeat.cadence }, when, getLocalISOString()) });
      return null;
    }
    if (existing) {
      await update.mutateAsync({ id: existing.id, data: payload });
      return null;
    }
    if (repeat.cadence) {
      const started = await createRepeating.mutateAsync({ rule: newRuleOf(made, { ...repeat, cadence: repeat.cadence }, when), payment: payload });
      startedRule.current = started.rule.id;
      letGo();
      return started.payment.id;
    }
    const created = await create.mutateAsync(payload);
    letGo();
    return created?.id ?? null;
  };

  /** Takes back a transaction just added, and the item it started, if it started one. */
  const undo = async (id: number) => {
    if (startedRule.current !== null) await removeRule.mutateAsync(startedRule.current);
    await remove.mutateAsync(id);
  };

  /** Clears an entry that was offered back, and starts again from nothing. */
  const startOver = () => {
    void forgetDraft();
    setTypeState(typeOfKind(initialKind));
    setAmountText('');
    setAccountId(null);
    setToAccountId(null);
    setCategoryId(null);
    setPersonId(null);
    setWhen(new Date());
    setNote('');
    setRepeat(startRepeat);
    setTouched(false);
    setRestored(false);
  };

  return {
    editing,
    loading: editing && ((item ? ruleQuery.isPending : existingQuery.isPending) || accountsQuery.isPending || categoriesQuery.isPending),
    missing: editing && (item ? !ruleQuery.isPending && !rule : !existingQuery.isPending && !existing),
    item,
    loanLinked,
    isRepayment,
    loan: loan ?? null,
    repaymentLimit,
    /** What the chosen account has for this entry, with the transaction being changed taken back out. */
    available: account ? availableFor(account, existing ? { ...existing, toAccountId: existing.toAccountId ?? null } : null) : null,

    type,
    setType: touch((next: TransactionType) => {
      setTypeState(next);
      // A destination chosen for a transfer means nothing for the other kinds, and may not suit a new source.
      setToAccountId(null);
    }),
    amountText,
    amount,
    setAmountText: touch(setAmountText),
    account,
    setAccountId: touch(setAccountId),
    toAccount: accounts.find((a) => a.id === toAccountId) ?? null,
    setToAccountId: touch(setToAccountId),
    category: categories.find((c) => c.id === categoryId) ?? null,
    setCategoryId: touch(setCategoryId),
    person: people.find((p) => p.id === personId) ?? null,
    setPersonId: touch(setPersonId),
    when,
    setWhen: touch(setWhen),
    note,
    setNote: touch(setNote),
    repeat,
    setRepeat: touch(setRepeat),

    offeredAccounts,
    destinations,
    offeredCategories,
    people,

    touched,
    restored,
    startOver,
    discard: letGo,
    blocker,
    saving,
    save,
    undo,
  };
}

export type TransactionForm = ReturnType<typeof useTransactionForm>;
