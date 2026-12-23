import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getSystemLanguage } from './config';
import accounts from '@/shared/i18n/copy/accounts.en';
import activity from '@/shared/i18n/copy/activity.en';
import categories from '@/shared/i18n/copy/categories.en';
import common from '@/shared/i18n/copy/common.en';
import home from '@/shared/i18n/copy/home.en';
import insights from '@/shared/i18n/copy/insights.en';
import loans from '@/shared/i18n/copy/loans.en';
import people from '@/shared/i18n/copy/people.en';
import plan from '@/shared/i18n/copy/plan.en';
import search from '@/shared/i18n/copy/search.en';
import backupCopy from '@/shared/i18n/copy/backup.en';
import budgets from '@/shared/i18n/copy/budgets.en';
import exportCopy from '@/shared/i18n/copy/export.en';
import goals from '@/shared/i18n/copy/goals.en';
import lock from '@/shared/i18n/copy/lock.en';
import settingsCopy from '@/shared/i18n/copy/settings.en';
import firstRun from '@/shared/i18n/copy/firstRun.en';
import guide from '@/shared/i18n/copy/guide.en';
import notifications from '@/shared/i18n/copy/notifications.en';
import pro from '@/shared/i18n/copy/pro.en';
import recurring from '@/shared/i18n/copy/recurring.en';
import shell from '@/shared/i18n/copy/shell.en';
import transactions from '@/shared/i18n/copy/transactions.en';
import bn from '@/shared/i18n/copy/bn.json';
import de from '@/shared/i18n/copy/de.json';
import es from '@/shared/i18n/copy/es.json';
import fr from '@/shared/i18n/copy/fr.json';
import hi from '@/shared/i18n/copy/hi.json';
import id from '@/shared/i18n/copy/id.json';
import ja from '@/shared/i18n/copy/ja.json';
import kn from '@/shared/i18n/copy/kn.json';
import mr from '@/shared/i18n/copy/mr.json';
import pt from '@/shared/i18n/copy/pt.json';
import ta from '@/shared/i18n/copy/ta.json';
import te from '@/shared/i18n/copy/te.json';

export * from './config';

/** The languages translated so far. Add each here as its file is built. */
const TRANSLATED = { hi, bn, es, pt, fr, de, id, ja, mr, ta, te, kn };

const i18n = createInstance();
i18n
  .use(initReactI18next)
  .init({
    compatibilityJSON: 'v4',
    resources: {
      // The copy is written in English first, namespace by namespace. Each other language is one
      // file built from its translations by `scripts/i18n/build.js`, which also reports what a
      // language is missing. A string not translated yet falls back to English, never to a key.
      ...TRANSLATED,
      en: { common, shell, home, transactions, activity, accounts, categories, people, loans, plan, insights, search, backup: backupCopy, budgets, export: exportCopy, goals, lock, settings: settingsCopy, firstRun, guide, notifications, pro, recurring },
    },
    ns: ['common', 'shell', 'home', 'transactions', 'activity', 'accounts', 'categories', 'people', 'loans', 'plan', 'insights', 'search', 'backup', 'budgets', 'export', 'goals', 'lock', 'settings', 'firstRun', 'guide', 'notifications', 'pro', 'recurring'],
    defaultNS: 'common',
    lng: getSystemLanguage(),
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnNull: false,
  });

export default i18n;
