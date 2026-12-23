import { Redirect, Stack } from 'expo-router'; // Refreshing layout resolution
import React from 'react';
import { SHEET_ROUTE } from '@/design';
import { useOnboarding } from '@/features/onboarding';
import { useRecurringCatchUp } from '@/features/recurring';
import { ErrorBoundary, useLauncherShortcuts, useNotificationRouting } from '@/features/shell';

export default function StackLayout() {
  const { hasOnboarded } = useOnboarding();

  if (!hasOnboarded) {
    return <Redirect href="/(onboarding)" />;
  }

  return (
    <ErrorBoundary>
      <LauncherShortcuts />
      <RecurringCatchUp />
      <Stack screenOptions={{ headerShown: false, animation: 'ios_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="accounts/new" options={SHEET_ROUTE} />
        <Stack.Screen name="accounts/[id]/edit" options={SHEET_ROUTE} />
        <Stack.Screen name="categories/new" options={SHEET_ROUTE} />
        <Stack.Screen name="categories/[id]/edit" options={SHEET_ROUTE} />
        <Stack.Screen name="people/new" options={SHEET_ROUTE} />
        <Stack.Screen name="people/[id]/edit" options={SHEET_ROUTE} />
        <Stack.Screen name="loans/new" options={SHEET_ROUTE} />
        <Stack.Screen name="loans/[id]/repay" options={SHEET_ROUTE} />
        <Stack.Screen name="loans/[id]/edit" options={SHEET_ROUTE} />
        <Stack.Screen name="budgets/new" options={SHEET_ROUTE} />
        <Stack.Screen name="budgets/[id]/edit" options={SHEET_ROUTE} />
        <Stack.Screen name="goals/new" options={SHEET_ROUTE} />
        <Stack.Screen name="goals/[id]/edit" options={SHEET_ROUTE} />
        <Stack.Screen name="recurring/[id]/edit" options={SHEET_ROUTE} />
        <Stack.Screen name="settings/pin" options={SHEET_ROUTE} />
        <Stack.Screen name="backup" />
        <Stack.Screen name="export" />
      </Stack>
    </ErrorBoundary>
  );
}

/**
 * Registers and routes the launcher's long-press shortcuts and opens the screen a tapped
 * notification is about; only mounted once onboarded.
 */
function LauncherShortcuts() {
  useLauncherShortcuts();
  useNotificationRouting();
  return null;
}

/** Makes what repeating items added by themselves owe since the app was last open, on opening and on every return. */
function RecurringCatchUp() {
  useRecurringCatchUp();
  return null;
}
