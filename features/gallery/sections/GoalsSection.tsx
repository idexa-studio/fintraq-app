import { Button, Card, FieldStack, FormBlock, IconCircle, ListGroup, ListRow, Notice, Radio, Section, SheetPanel, TextField } from '@/design';
import type { GoalWithSource } from '@/data/repositories/goals';
import { Specimen } from '@/features/gallery/components/Specimen';
import { GoalHead, GoalList, GoalPlan, GoalReached, byDate, goalView } from '@/features/goals';
import type { GoalView } from '@/features/goals';
import { OFFERED_COLORS } from '@/shared/contracts/pickers';
import { toDbColor } from '@/shared/format/color';
import React, { useState } from 'react';

const colorOf = (name: string) => toDbColor((OFFERED_COLORS.find((offered) => offered.name === name) ?? OFFERED_COLORS[0]!).hex);

/** A fixed day, so every specimen reads the same whenever it is looked at. */
const TODAY = '2026-12-23';

type Sample = Partial<GoalWithSource> & Pick<GoalWithSource, 'id' | 'name' | 'icon' | 'targetAmount'>;
const fed = (color: string, balance: number, over: Sample): GoalView =>
  goalView({ color: colorOf(color), currency: 'USD', targetDate: null, source: 'account', accountId: over.id, openingAmount: 0, contributed: 0, thisMonth: 0, reachedOn: null, createdAt: '', updatedAt: '', account: { name: 'Savings', currency: 'USD', balance }, ...over }, TODAY);
const counted = (color: string, saved: number, over: Sample): GoalView => fed(color, 0, { ...over, source: 'hand', accountId: null, account: null, contributed: saved });

const HOLIDAY = fed('teal', 1000, { id: 1, name: 'Holiday in Japan', icon: 'airplane', targetAmount: 3000, targetDate: '2027-06-23', thisMonth: 100 });
const PHONE = fed('blue', 400, { id: 7, name: 'New phone', icon: 'smartphone', targetAmount: 800, targetDate: '2027-04-30', thisMonth: 100 });
const LAPTOP = counted('purple', 450, { id: 2, name: 'Laptop', icon: 'laptop', targetAmount: 1400, thisMonth: 50 });
const GIFT = counted('pink', 80, { id: 3, name: 'Birthday gift', icon: 'gift', targetAmount: 120, targetDate: '2026-12-31' });
const COURSE = counted('orange', 300, { id: 4, name: 'Evening course', icon: 'school', targetAmount: 500, targetDate: '2026-12-01' });
const RESERVE = fed('green', 5120, { id: 5, name: 'Rainy day', icon: 'shield', targetAmount: 5000, thisMonth: 320 });
const CAR = fed('orange', 0, { id: 6, name: 'Car deposit', icon: 'car', targetAmount: 8000, account: null });
/** The months behind each, as the ledger or the goal's own entries give them. */
const HOLIDAY_MONTHS = [{ month: '2026-10', amount: 300 }, { month: '2026-11', amount: 300 }];
const LAPTOP_MONTHS = [{ month: '2026-10', amount: 150 }, { month: '2026-11', amount: -50 }];
const RESERVE_MONTHS = [{ month: '2026-10', amount: 400 }, { month: '2026-11', amount: 400 }];
const NOTHING = () => {};

/** Goals (release 2.2.0), before any screen uses them, for the owner to approve (plan task J1.02). */
export function GoalsSection() {
  const [source, setSource] = useState<'account' | 'hand'>('account');

  return (
    <>
      <Section title="Goals on Plan">
        <Specimen name="In every state" note="The budget row’s shape: what is still to go is the figure, and the bar fills in green. First what needs a look (stopped, then a date gone by), then the soonest date, then those with none, then those reached.">
          <GoalList goals={byDate([HOLIDAY, PHONE, LAPTOP, GIFT, COURSE, RESERVE, CAR])} onOpen={NOTHING} onAdd={NOTHING} />
        </Specimen>
        <Specimen name="No goal yet" note="One quiet card, with the first step.">
          <GoalList goals={[]} onOpen={NOTHING} onAdd={NOTHING} />
        </Specimen>
        <Specimen name="A second goal on the free plan" note="Shown in place of the form. What is already there keeps working.">
          <Notice title="You have 1 goal" body="The free plan keeps 1. Fintraq Pro has no limit." linkLabel="See Fintraq Pro" onLink={NOTHING} />
        </Specimen>
      </Section>

      <Section title="A goal’s page">
        <Specimen name="Fed by an account" note="The loan page’s own shape. What is saved is the account’s balance, so nothing is typed twice. Below it, what each month put in, and what each month ahead needs.">
          <GoalHead goal={HOLIDAY} today={TODAY} onAdd={NOTHING} onTakeOut={NOTHING} onChange={NOTHING} />
        </Specimen>
        <GoalPlan goal={HOLIDAY} months={HOLIDAY_MONTHS} today={TODAY} />
        <Specimen name="This month is done" note="Nothing more is asked for until the next one.">
          <GoalHead goal={PHONE} today={TODAY} onAdd={NOTHING} onTakeOut={NOTHING} onChange={NOTHING} />
        </Specimen>
        <Specimen name="Counted by hand, no date" note="For cash in a jar, or a part of an account. Nothing here moves an account’s balance.">
          <GoalHead goal={LAPTOP} today={TODAY} onAdd={NOTHING} onTakeOut={NOTHING} onChange={NOTHING} />
        </Specimen>
        <GoalPlan goal={LAPTOP} months={LAPTOP_MONTHS} today={TODAY} />
        <Specimen name="Its date has passed" note="No amount a month, since there are no months left to share it over.">
          <GoalHead goal={COURSE} today={TODAY} onAdd={NOTHING} onTakeOut={NOTHING} onChange={NOTHING} />
        </Specimen>
        <Specimen name="Reached" note="It stays, with whatever is saved past the target.">
          <GoalHead goal={RESERVE} today={TODAY} onAdd={NOTHING} onTakeOut={NOTHING} onChange={NOTHING} />
        </Specimen>
        <GoalPlan goal={RESERVE} months={RESERVE_MONTHS} today={TODAY} />
        <Specimen name="Stopped" note="The account that fed it was deleted.">
          <GoalHead goal={CAR} today={TODAY} onAdd={NOTHING} onTakeOut={NOTHING} onChange={NOTHING} />
        </Specimen>
      </Section>

      <Section title="Adding a goal">
        <Specimen name="The form" note="An account that already feeds a goal is not offered, so the same money is never counted twice.">
          <FormBlock label="Goal:">
            <Card>
              <FieldStack>
                <TextField label="Name" value="Holiday in Japan" onChangeText={NOTHING} />
                <TextField label="Target" prefix="$" value="3,000" onChangeText={NOTHING} />
                <TextField label="By" value="23 Jun 2027" onPress={NOTHING} />
              </FieldStack>
            </Card>
          </FormBlock>
          <FormBlock label="Where the money is:">
            <Card>
              <Radio label="In an account" selected={source === 'account'} onPress={() => setSource('account')} />
              <Radio label="I’ll count it by hand" selected={source === 'hand'} onPress={() => setSource('hand')} />
            </Card>
          </FormBlock>
          {source === 'account' ? (
            <ListGroup>
              <ListRow leading={<IconCircle icon="piggy-bank" color="teal" />} strong title="Savings" subtitle="The whole balance counts" value="$1,200.00" onPress={NOTHING} />
            </ListGroup>
          ) : (
            <Card>
              <TextField label="Saved so far" prefix="$" value="0" onChangeText={NOTHING} />
            </Card>
          )}
        </Specimen>
      </Section>

      <Section title="The moment it is reached">
        <Specimen name="The sheet" note="Over Plan or the goal, once for each goal, however the balance moves afterwards.">
          <SheetPanel title="Goal reached" onClose={NOTHING} footer={<Button label="Done" />}>
            <GoalReached goal={RESERVE} />
          </SheetPanel>
        </Specimen>
      </Section>
    </>
  );
}
