# Fintraq: free and Pro

What the rebooted product offers, what is free, what is Pro, and why. The
single source of truth in code is `features/pro/pro-features.ts`; this page
explains the reasoning behind it.

## The rule

**Recording your money is always free. Pro is for planning ahead,
understanding why, and having it done for you.**

Three promises follow from it and are never broken:

1. **Entry is never gated.** Unlimited transactions, accounts, categories and
   transfers on the free plan, for ever.
2. **Your data is never held hostage.** Anyone can save a full backup file to
   their device and restore it, free. Pro automates this to the cloud.
3. **Lifetime means lifetime.** Everyone who has bought the one-time licence
   keeps every Pro feature, including all those added later, with nothing
   more to pay.

## What is free

| Area | Free plan |
| --- | --- |
| Transactions | Unlimited expenses, income and transfers; notes; edit and delete |
| Accounts | Unlimited, in any currency; per-currency balance on Home |
| Categories | Unlimited, own icon and colour |
| People and loans | Up to 10 people and 3 active loans; repayments; due reminders |
| This month | Money in, money out, what was kept; top categories; this week's chart |
| Activity | Full history by day, filter by kind, account and category |
| Safety | App lock (PIN and biometrics); backup file to the device and restore from it |
| Habit | Daily reminder; logging streak |
| A taste of Plan | 1 budget, 2 repeating items, 1 goal |

## What Pro adds

Pro is organised as four jobs. Each has one line that explains it on the
paywall.

### Plan: know what is coming (new)

| Feature | What it does | Free allowance | Status |
| --- | --- | --- | --- |
| **Budgets** | A monthly limit per category or overall, with progress, a warning at 80% and at the limit, and optional rollover of what was left | 1 budget | Next |
| **Repeating items** | Rent, salary, subscriptions: entered once, then added automatically or offered for one-tap confirmation on the day. An "Upcoming" list shows the next 30 days | 2 items | Live (2.1.0) |
| **Goals** | A target amount and date, fed from an account; shows what to set aside each month to get there | 1 goal | Live (2.2.0) |
| **Safe to spend** | One number for today: income expected this month, minus bills still to come, minus budgets and goal contributions, divided by the days left | Pro only | Later |

**How a budget works** (decided 2026-10-09, for version 2.1)

| Question | Decision | Why |
| --- | --- | --- |
| What is a month? | The calendar month on the phone | It is what "this month" already means on Home and in Insights |
| What counts as spent? | Expenses in the budget's category, from accounts in the budget's currency. The budget over all spending counts every expense in that currency | A limit is on spending. Transfers move money, loans are owed back, income is not spending: none of them count |
| How many per category? | One per category per currency, and one over all spending per currency | Two limits on the same thing would disagree |
| More than one currency | Plan shows one currency at a time, as it does for loans; a budget never adds currencies together | The app converts nothing anywhere else |
| The limit is changed mid-month | The new limit applies to the month in progress | The user is correcting the plan, not the past |
| Rollover | Only what was left last month is added to this month's limit. An overspend is not carried, and remainders do not pile up month on month | A bad month should not shrink the next one, and a limit that grows unseen stops being a limit. It is worked out from the transactions, so nothing extra is stored |
| States | Under; near from 80% used; over from the limit itself | 80% is the point where there is still time to act |
| The warning | Said in the app when the transaction that crosses 80% or the limit is saved, once each per budget per month | In 2.1 a budget can only be crossed while the user is recording something, so a notification would arrive on top of the screen they are looking at. Notifications for budgets come with repeating items (2.2), which spend while the app is closed |
| A category is deleted | Its budget goes with it, and the question says so first | A budget for nothing can never be met |
| Free plan | One budget in all. A second is offered through the paywall | As listed above |
| Pro lapses | Every budget stays, can be changed and deleted; only adding another asks for Pro | The fairness rule below |

**How a goal works** (decided 2026-12-23, for release 2.2.0)

| Question | Decision | Why |
| --- | --- | --- |
| Where is the money? | In an account, whose whole balance counts, or counted by hand | A savings account is already kept up to date by recording, so nothing is typed twice. By hand covers cash in a jar, or a part of an account |
| How many goals can one account feed? | One. A second purpose in the same account is counted by hand | The same money would otherwise count towards two goals |
| Does counting by hand move money? | No. It changes only the goal, never an account's balance | A goal is a plan; the ledger stays what was recorded |
| Set aside each month | What was left as the month began, shared over the calendar months to the date, this one and the date's own included, rounded up to the cent. What has gone in this month comes off this month's share | Paying this month's share leaves the others as they were, and the amounts always add up to the target in time |
| More than the share went in | Nothing more is asked this month, and the months ahead ask for less | Getting ahead should show |
| What each month put in | By account: how its balance moved. By hand: every amount put in or taken out is kept with its day, and what is saved is added up from them; what was there at the start is kept apart | One figure alone could not say what happened, or be checked |
| In the last month | The whole of what is left, by the date | There is no second month to share it with |
| The date has passed | No monthly amount. The goal says so and asks for a new date | Dividing by no months left has no honest answer |
| No date | Allowed. What is saved and what is left, no monthly amount | Not everything has a deadline |
| Reached | Said once for each goal, even if the balance falls and rises again. The goal stays until deleted | A moment repeated is noise |
| Its account is deleted | The goal stops and says why, until it is given another account or counted by hand | As a repeating item does |
| An account below zero | Nothing saved | A debt is not progress |
| Currency | The account's, or the one chosen when counted by hand | The app converts nothing |
| Free plan | One goal. A second is offered through the paywall; a lapsed subscriber keeps every goal | As listed above |

### Understand: see why (exists today, regrouped)

| Feature | What it does | Status |
| --- | --- | --- |
| **Any period, compared** | 30 days, 90 days and 12 months, each against the period before (free: the last 7 days). Custom ranges are not built | Live |
| **Forecast** | Daily average and where the month will end at the current pace | Live |
| **Category breakdown** | Every category's share for spending and income | Live |
| **Rhythm** | Which weekdays cost most, and a calendar of the month shaded by spending | Live |
| **People** | Who you spend with and how balances are spread | Live |
| **Insights** | Plain-language findings (the old "Highlights" are folded in here) | Live |
| **Net worth over time** | The line of what you have minus what you owe, month by month | Next |

### Find and share: get it out

| Feature | What it does | Status |
| --- | --- | --- |
| **Search** | Any transaction, account, person or category, across all history | Live |
| **Spreadsheet export** | Transactions and loans as CSV, saved or shared | Live |
| **Monthly statement** | A one-page PDF of the month: totals, categories, largest items. For landlords, accountants, or yourself | Later |

### Protect: stop worrying

| Feature | What it does | Status |
| --- | --- | --- |
| **Automatic cloud backup** | To the user's own Google Drive, twice a day, restorable on any phone | Live |
| **No limits** | More than 10 people, 3 loans, 1 budget, 2 repeating items and 1 goal | Live |

Status: **Live** exists in the shipped app and moves across unchanged in
function. **Next** is the first release after the redesign ships. **Later**
follows it. The paywall advertises only Live features as included, and lists
the others under "Coming to Pro, included in your purchase".

## What changed from the old split, and why

| Change | Reason |
| --- | --- |
| Backup file on the device becomes free | Promise 2. A free user who loses a phone today loses everything, which is the wrong reason to buy Pro |
| "Highlights" merged into "Insights" | They answered the same question in two places |
| "Weekly pattern" and the heat calendar become one feature, "Rhythm" | Same job, two charts |
| New Plan pillar | The app only looked backwards. Budgets and repeating items are the two things a tracker user asks for first, and features that work for you every month are what make a subscription, or a lifetime price, worth it |
| Free caps for people (10) and loans (3) unchanged | Lowering them would take something away from existing free users |

## Plans and pricing

The app is on Android only for now; everything below about stores means Google Play.

Pro is sold three ways from the redesign onwards (owner's decision,
2026-10-08). All three unlock exactly the same features.

| Plan | Billing | Role on the paywall |
| --- | --- | --- |
| **Lifetime** | Once | The one we want chosen. Listed first, preselected, marked "Best value" |
| **Yearly** | Every 12 months | The sensible subscription; makes lifetime look close |
| **Monthly** | Every month | The anchor: shows what Pro costs if you do not commit |

**How lifetime is pushed.** By the arithmetic, shown plainly, never by
pressure:

- Under Lifetime: "Pay once. Same as N months of monthly." N is computed
  from the store's live prices (`lifetimeBreakEvenMonths`).
- Under Yearly: "Save P% on monthly" (`yearlySavingPercent`).
- Price the three so the lines sell themselves. A workable shape: yearly at
  about 6 to 7 months of monthly, lifetime at about 2 years of yearly or
  less. For example 2.99 / 19.99 / 39.99: lifetime then equals 14 months of
  monthly and exactly two years of yearly.
- No countdown timers, no invented "was" prices, no pre-ticked trials. The old
  paywall's "Unlock in N seconds" delay goes.

**Discounts.** Only ones the store itself has on, never one made up in the app. A
one-time plan on offer shows its usual price struck through beside the price
now and the percentage off, rounded down. A subscription the store opens
cheaper or free says what it costs to start and what it costs after. No
countdowns and no "limited time".

**Rules that keep it fair**

- Prices and currency always come from the store at runtime; none are written
  in the app.
- A lapsed subscriber loses access to Pro features, never to data. Budgets,
  repeating items, goals, people and loans above the free allowance stay
  visible and deletable; adding more, and the Pro screens, ask for Pro again.
  Automatic backup stops; the last cloud backup stays restorable.
- Buying Lifetime while subscribed: the app says the subscription must be
  cancelled in the store and links to it. Stores do not cancel it for us.
- Restore purchases finds a lifetime licence or an active subscription.

**What this needs outside the code (owner)**

| Needed | Where |
| --- | --- |
| Re-enable the existing monthly and yearly subscription products: `luno_monthly`, `luno_yearly` (created before launch, never sold). Done by the owner, 2026-10-09 | Play Console |
| Final prices for the three plans | Both stores |
| Store listing and screenshots: remove "No subscriptions" wording | Both stores |
| Subscription terms and auto-renewal disclosure next to the buy button; updated privacy policy and terms | Paywall and website |

The existing lifetime product (`luno_lifetime` on Android,
`com.luno.lifetime` on iOS) is unchanged, so every existing buyer stays Pro.
The monthly and yearly products were created before the app's public release
and disabled before anyone could buy them, so there are no existing
subscribers to carry over.

## Words

One voice across every screen and notification; a test
(`shared/i18n/__tests__/voice.test.ts`) holds the English copy to it.

- **Plain sentences.** No exclamation marks, no emoji, no dashes used as
  punctuation, no "please", "sorry", "simply" or "just".
- **One noun per thing.** A *transaction* is what is recorded (never an
  "entry"); it is an *expense*, *income* or a *transfer*. *Account*,
  *category*, *person*, *loan*, *backup*, *Fintraq Pro*.
- **One verb per act.** *Add* makes something new; *Save* keeps a change;
  *Delete* removes one thing for good; *Erase* is only for everything at
  once; *Discard* drops what was typed and not saved; *Keep* is the way out
  of a question that would lose something.
- **A failure says what happened and what to do**, and what did not change:
  "Nothing was changed. Try again."
- **British spelling** ("colour").

## Where the automatic backup lives

Google Drive on Android, iCloud on iPhone (owner, 2026-10-08): each in the
store the phone's owner already has. iCloud is not built yet, as it needs the
Apple developer programme; until then an iPhone has the backup file, is told
iCloud backup is coming, and is never offered Google Drive in its place
(`platform/backup/cloud-store.ts`).

## Notifications

What Fintraq says outside the app is held to one voice. The words live in
`shared/i18n/copy/notifications.en.ts`; the list of every notification, with
when it is sent and what a tap opens, is in `docs/SCREENS.md`.

- **The title says what it is about**, in about 24 characters: a collapsed
  notification is cut there. Who and how much go in a loan's title; when goes
  in the body.
- **The body is one useful sentence**, and where there is something to do it
  says what.
- **Nothing shouts.** No exclamation marks, no capitals for emphasis, no
  emoji, no "action required".
- **Nothing is claimed that the records do not back.** No streaks, no
  "runway", no praise. A reminder may say "Yesterday is missing" or "12
  recorded this week" because the app counted; a test holds every line to this
  voice.
- **Quiet is a choice.** A day already recorded gets no reminder. A backup
  that worked says nothing. After a week without an entry the reminder stops
  counting the days and invites a fresh start, once a week, not daily.

## Ideas considered and not taken

| Idea | Why not (now) |
| --- | --- |
| Receipt photos | Multiplies backup size and needs a second backup format; worth revisiting after Plan ships |
| One net worth across currencies | Needs exchange rates, so either a network dependency in an offline-first app or rates typed by hand. Per-currency totals stay |
| Paid themes or app icons | Cosmetic; does not help anyone with their money |
| Auto-categorising rules | Useful only once repeating items exist; reconsider then |
| A free trial | Adds a third state to every gate; the free plan with a taste of Plan already lets people try before paying. Revisit with conversion data |

## Data needed for the new features

All additive; nothing existing changes shape. Each lands as a generated
Drizzle migration with a backup-format version bump and a test that older
backups still restore.

| Table | Holds | For |
| --- | --- | --- |
| `budgets` | category (or none for overall), currency, monthly limit, rollover flag | Budgets (2.1) |
| `recurring_rules` | template of a transaction, cadence, next due date, auto-add or confirm, end date | Repeating items |
| `goals` | name, target amount and date, currency, linked account or what was there at the start when counted by hand, the day it was reached, icon and colour | Goals (2.2.0) |
| `goal_contributions` | goal, amount put in (negative when taken out), day | Goals counted by hand (2.2.0) |

"Safe to spend", net worth over time and the monthly statement are computed
from existing and the new tables; they store nothing.
