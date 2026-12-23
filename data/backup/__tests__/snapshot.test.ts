import {
  BackupData,
  BackupValidationError,
  buildRestorePlan,
  insertSql,
  parseBackupPackage,
  TableInsert,
} from '@/data/backup/snapshot';

const NOW = '2026-09-30T12:00:00.000Z';

const tableOf = (plan: TableInsert[], table: string) => {
  const found = plan.find((t) => t.table === table);
  if (!found) throw new Error(`no ${table} in plan`);
  return found;
};

/** Column → value for one planned row, so assertions read by column name. */
const rowOf = (plan: TableInsert[], table: string, index = 0) => {
  const t = tableOf(plan, table);
  return Object.fromEntries(t.columns.map((c, i) => [c, t.rows[index][i]]));
};

/** Shape the current release exports (Drizzle rows, camelCase). */
const currentExport: BackupData = {
  persons: [{ id: 1, name: 'Asha', email: null, phone: '123', designation: null, company: null, color: 5, createdAt: '2025-01-01', updatedAt: '2025-01-02' }],
  accounts: [
    { id: 1, name: 'Bank', holderName: 'Asha', accountNumber: '42', icon: 'building', accountType: 'bank', color: 1, isDefault: true, currency: 'INR', balance: 100, income: 150, expense: 50, createdAt: '2025-01-01', updatedAt: '2025-01-01' },
    { id: 2, name: 'Cash', holderName: 'Asha', accountNumber: '', icon: 'wallet', accountType: 'cash', color: 2, isDefault: false, currency: 'INR', balance: 0, income: 0, expense: 0, createdAt: '2025-01-01', updatedAt: '2025-01-01' },
  ],
  categories: [{ id: 3, name: 'Food', icon: 'food', color: 4, type: 'DR', isSystem: false, createdAt: '2025-01-01', updatedAt: '2025-01-01' }],
  loans: [
    {
      id: 7, personId: 1, type: 'lend', principal: 500, currency: 'INR', accountId: 1, categoryId: 3, dueDate: null, note: 'n', status: 'active',
      emiReminderEnabled: true, emiReminderDay: 5, emiReminderTime: '09:00', emiNotificationIds: '["a"]',
      dueReminderEnabled: false, dueReminderDaysBefore: null, dueNotificationId: 'due-1', createdAt: '2025-01-01', updatedAt: '2025-01-01',
    },
  ],
  payments: [
    { id: 9, accountId: 1, categoryId: 3, toAccountId: 2, personId: 1, loanId: 7, amount: 25, type: 'TR', datetime: '2025-02-01', note: '', createdAt: '2025-01-01', updatedAt: '2025-01-01' },
  ],
  seederState: [{ id: 1, name: '001_categories', executedAt: '2025-01-01' }],
};

describe('parseBackupPackage', () => {
  it('rejects invalid JSON and non-objects as corrupted', () => {
    expect(() => parseBackupPackage('{oops')).toThrow(expect.objectContaining({ code: 'corrupted' }));
    expect(() => parseBackupPackage('42')).toThrow(expect.objectContaining({ code: 'corrupted' }));
  });

  it('recognises a Drive error body returned in place of the file', () => {
    expect(() => parseBackupPackage(JSON.stringify({ error: { message: 'File not found' } }))).toThrow(
      expect.objectContaining({ code: 'drive_error' }),
    );
  });

  it('requires metadata and data', () => {
    expect(() => parseBackupPackage(JSON.stringify({ data: {} }))).toThrow(BackupValidationError);
    expect(() => parseBackupPackage(JSON.stringify({ metadata: {} }))).toThrow(BackupValidationError);
  });

  it('accepts a well-formed package', () => {
    const pkg = parseBackupPackage(JSON.stringify({ metadata: { version: 1 }, data: currentExport }));
    expect(pkg.data.accounts).toHaveLength(2);
  });
});

describe('buildRestorePlan', () => {
  it('refuses a backup with no rows, so a restore never wipes data for nothing', () => {
    const empty: BackupData = { persons: [], accounts: [], categories: [], loans: [], payments: [], seederState: [] };
    expect(() => buildRestorePlan(empty, NOW)).toThrow(expect.objectContaining({ code: 'empty' }));
  });

  it('orders inserts so foreign keys resolve and skips empty tables', () => {
    const plan = buildRestorePlan({ ...currentExport, loans: [], payments: [] }, NOW);
    expect(plan.map((t) => t.table)).toEqual(['persons', 'accounts', 'categories', 'seeder_state']);
  });

  it('restores a backup from before budgets with none, and one from after with its budgets', () => {
    expect(buildRestorePlan(currentExport, NOW).some((t) => t.table === 'budgets')).toBe(false);
    const withBudgets: BackupData = {
      ...currentExport,
      budgets: [
        { id: 1, categoryId: 3, currency: 'INR', monthlyLimit: 5000, rollover: true, createdAt: '2026-01-01', updatedAt: '2026-01-02' },
        { id: 2, category_id: null, currency: 'INR', monthly_limit: 20000, rollover: 0 },
      ],
    };
    const plan = buildRestorePlan(withBudgets, NOW);
    expect(plan.map((t) => t.table)).toEqual(['persons', 'accounts', 'categories', 'loans', 'payments', 'budgets', 'seeder_state']);
    expect(rowOf(plan, 'budgets')).toEqual({ id: 1, category_id: 3, currency: 'INR', monthly_limit: 5000, rollover: 1, created_at: '2026-01-01', updated_at: '2026-01-02' });
    expect(rowOf(plan, 'budgets', 1)).toEqual({ id: 2, category_id: null, currency: 'INR', monthly_limit: 20000, rollover: 0, created_at: NOW, updated_at: NOW });
  });

  it('restores a backup from before goals with none, and one from after with its goals', () => {
    expect(buildRestorePlan(currentExport, NOW).some((t) => t.table === 'goals')).toBe(false);
    const withGoals: BackupData = {
      ...currentExport,
      goals: [
        { id: 1, name: 'Holiday', icon: 'airplane', color: 5, currency: 'INR', targetAmount: 3000, targetDate: '2027-06-23', source: 'account', accountId: 2, openingAmount: 0, reachedOn: null, createdAt: '2026-01-01', updatedAt: '2026-01-02' },
        { id: 2, name: 'Bicycle', currency: 'INR', target_amount: 900, source: 'hand', opening_amount: 25, reached_on: '2026-02-01' },
      ],
      goalContributions: [
        { id: 1, goalId: 2, amount: 150, day: '2026-01-10', createdAt: '2026-01-10' },
        { id: 2, goalId: 99, amount: 40, day: '2026-01-11' },
      ],
    };
    const plan = buildRestorePlan(withGoals, NOW);
    expect(plan.map((t) => t.table)).toEqual(['persons', 'accounts', 'categories', 'loans', 'payments', 'goals', 'goal_contributions', 'seeder_state']);
    expect(rowOf(plan, 'goals')).toEqual({
      id: 1, name: 'Holiday', icon: 'airplane', color: 5, currency: 'INR', target_amount: 3000, target_date: '2027-06-23', source: 'account', account_id: 2, opening_amount: 0, reached_on: null,
      created_at: '2026-01-01', updated_at: '2026-01-02',
    });
    expect(rowOf(plan, 'goals', 1)).toMatchObject({ icon: 'flag', target_amount: 900, target_date: null, source: 'hand', account_id: null, opening_amount: 25, reached_on: '2026-02-01', created_at: NOW });
    // One for a goal that is not in the backup is left out.
    expect(tableOf(plan, 'goal_contributions').rows).toEqual([[1, 2, 150, '2026-01-10', '2026-01-10']]);
  });

  it('stops a goal whose account is not in the backup, instead of counting it by hand at zero', () => {
    const plan = buildRestorePlan({ ...currentExport, goals: [{ id: 1, name: 'Holiday', currency: 'INR', targetAmount: 3000, source: 'account', accountId: 77 }] }, NOW);
    expect(rowOf(plan, 'goals')).toMatchObject({ source: 'account', account_id: null });
  });

  it('restores a backup from before repeating items with none, accounts by their kind and transactions made by no item', () => {
    const plan = buildRestorePlan(currentExport, NOW);
    expect(plan.some((t) => t.table === 'recurring_rules')).toBe(false);
    expect(rowOf(plan, 'accounts').counts_as_spendable).toBeNull();
    expect(rowOf(plan, 'payments')).toMatchObject({ recurring_rule_id: null, recurring_date: null });
  });

  it('restores repeating items before the transactions they made, and an account set by hand', () => {
    const withRules: BackupData = {
      ...currentExport,
      accounts: [{ ...currentExport.accounts[0], countsAsSpendable: false }, currentExport.accounts[1]],
      payments: [{ ...currentExport.payments[0], recurringRuleId: 4, recurringDate: '2025-02-01' }],
      recurringRules: [{
        id: 4, type: 'DR', amount: 25, accountId: 1, categoryId: 3, personId: 1, note: 'Rent', cadence: 'month', anchorDate: '2025-01-31', time: '09:00',
        nextDue: '2025-03-31', mode: 'add', ends: 'times', endTimes: 12, occurrences: 2, paused: false, createdAt: '2025-01-31', updatedAt: '2025-02-01',
      }],
    };
    const plan = buildRestorePlan(withRules, NOW);
    expect(plan.map((t) => t.table)).toEqual(['persons', 'accounts', 'categories', 'loans', 'recurring_rules', 'payments', 'seeder_state']);
    expect(rowOf(plan, 'accounts').counts_as_spendable).toBe(0);
    expect(rowOf(plan, 'recurring_rules')).toEqual({
      id: 4, type: 'DR', amount: 25, account_id: 1, to_account_id: null, category_id: 3, person_id: 1, note: 'Rent', cadence: 'month', anchor_date: '2025-01-31', time: '09:00',
      next_due: '2025-03-31', mode: 'add', ends: 'times', end_date: null, end_times: 12, occurrences: 2, paused: 0, created_at: '2025-01-31', updated_at: '2025-02-01',
    });
    expect(rowOf(plan, 'payments')).toMatchObject({ recurring_rule_id: 4, recurring_date: '2025-02-01' });
  });

  it('stops an item whose account is not in the backup, and frees a transaction whose item is not', () => {
    const plan = buildRestorePlan({
      ...currentExport,
      payments: [{ ...currentExport.payments[0], recurringRuleId: 99, recurringDate: '2025-02-01' }],
      recurringRules: [{ id: 4, accountId: 77, categoryId: 3, cadence: 'week', anchorDate: '2025-01-01', time: '08:00', nextDue: '2025-01-08' }],
    }, NOW);
    expect(rowOf(plan, 'recurring_rules')).toMatchObject({ account_id: null, category_id: 3 });
    expect(rowOf(plan, 'payments')).toMatchObject({ recurring_rule_id: null, recurring_date: null });
  });

  it('restores a note that was only its category’s name blank, so it follows the category; a typed note stays', () => {
    const plan = buildRestorePlan({ ...currentExport, payments: [
      { ...currentExport.payments![0]!, id: 9, note: 'Food' },
      { ...currentExport.payments![0]!, id: 10, note: 'Lunch' },
    ] }, NOW);
    expect(tableOf(plan, 'payments').rows.map((row) => row[9])).toEqual(['', 'Lunch']);
  });

  it('drops a budget whose category is not in the backup, so it never becomes a limit on everything', () => {
    const plan = buildRestorePlan({ ...currentExport, budgets: [{ id: 1, categoryId: 99, currency: 'INR', monthlyLimit: 100 }] }, NOW);
    expect(plan.some((t) => t.table === 'budgets')).toBe(false);
  });

  it('maps the current camelCase export column-for-column', () => {
    const plan = buildRestorePlan(currentExport, NOW);
    expect(rowOf(plan, 'accounts')).toEqual({
      id: 1, name: 'Bank', holderName: 'Asha', accountNumber: '42', icon: 'building', account_type: 'bank', color: 1,
      isDefault: 1, currency: 'INR', balance: 100, income: 150, expense: 50, counts_as_spendable: null, created_at: '2025-01-01', updated_at: '2025-01-01',
    });
    expect(rowOf(plan, 'loans')).toMatchObject({
      person_id: 1, emi_reminder_enabled: 1, emi_reminder_day: 5, emi_notification_ids: '["a"]', due_reminder_enabled: 0, due_notification_id: 'due-1',
    });
    expect(rowOf(plan, 'payments')).toMatchObject({ to_account_id: 2, person_id: 1, loan_id: 7, type: 'TR' });
    expect(rowOf(plan, 'seeder_state')).toEqual({ id: 1, name: '001_categories', executed_at: '2025-01-01' });
  });

  it('restores legacy backups: singular table keys, snake_case columns, string booleans', () => {
    const legacy = {
      person: [{ id: 1, name: 'Ravi', created_at: '2024-01-01', updated_at: '2024-01-02' }],
      account: [{ id: 1, name: 'Old', holder_name: 'Ravi', account_number: '7', account_type: 'savings', is_default: '1' }],
      category: [{ id: 2, name: 'Rent', is_system: 'true' }],
      loan: [{ id: 3, person_id: 1, account_id: 1, category_id: 2, due_reminder_enabled: 'TRUE', due_notification_id: 'legacy-due' }],
      payment: [{ id: 4, account_id: 1, category_id: 2, loan_id: 3 }],
      seeder: [{ id: 1, name: 'seed', executed_at: '2024-01-01' }],
    } as unknown as BackupData;

    const plan = buildRestorePlan(legacy, NOW);
    expect(rowOf(plan, 'persons')).toMatchObject({ name: 'Ravi', color: 0, created_at: '2024-01-01', updated_at: '2024-01-02' });
    expect(rowOf(plan, 'accounts')).toMatchObject({ holderName: 'Ravi', accountNumber: '7', account_type: 'savings', isDefault: 1, currency: 'USD' });
    expect(rowOf(plan, 'categories')).toMatchObject({ is_system: 1, icon: 'grid', type: 'DR' });
    expect(rowOf(plan, 'loans')).toMatchObject({ person_id: 1, due_reminder_enabled: 1, due_notification_id: 'legacy-due', type: 'lend', status: 'active' });
    expect(rowOf(plan, 'payments')).toMatchObject({ loan_id: 3, amount: 0, type: 'DR', datetime: NOW, note: '' });
    expect(tableOf(plan, 'seeder_state').rows).toHaveLength(1);
  });

  it('accepts the older plural dueNotificationIds key', () => {
    const plan = buildRestorePlan({ ...currentExport, loans: [{ ...currentExport.loans[0], dueNotificationId: undefined, dueNotificationIds: 'old-ids' }] }, NOW);
    expect(rowOf(plan, 'loans').due_notification_id).toBe('old-ids');
  });

  it('restores the due reminder time, and leaves it null for backups made before it existed', () => {
    expect(rowOf(buildRestorePlan(currentExport, NOW), 'loans').due_reminder_time).toBeNull();
    const withTime = buildRestorePlan({ ...currentExport, loans: [{ ...currentExport.loans[0], dueReminderTime: '18:30' }] }, NOW);
    expect(rowOf(withTime, 'loans').due_reminder_time).toBe('18:30');
  });

  it('nulls references to rows missing from the backup (schema: on delete set null)', () => {
    const plan = buildRestorePlan(
      { ...currentExport, payments: [{ ...currentExport.payments[0], toAccountId: 99, personId: 98, loanId: 97 }], loans: [{ ...currentExport.loans[0], personId: 96 }] },
      NOW,
    );
    expect(rowOf(plan, 'payments')).toMatchObject({ to_account_id: null, person_id: null, loan_id: null });
    expect(rowOf(plan, 'loans').person_id).toBeNull();
  });

  it('stamps missing timestamps with the restore time', () => {
    const plan = buildRestorePlan({ ...currentExport, persons: [{ id: 1, name: 'No dates' }] }, NOW);
    expect(rowOf(plan, 'persons')).toMatchObject({ created_at: NOW, updated_at: NOW });
  });

  it('produces rows whose width matches their column list', () => {
    for (const t of buildRestorePlan(currentExport, NOW)) {
      t.rows.forEach((row) => expect(row).toHaveLength(t.columns.length));
    }
  });
});

describe('insertSql', () => {
  it('builds one placeholder per column', () => {
    expect(insertSql({ table: 't', columns: ['a', 'b', 'c'] })).toBe('INSERT INTO t (a, b, c) VALUES (?, ?, ?)');
  });
});
