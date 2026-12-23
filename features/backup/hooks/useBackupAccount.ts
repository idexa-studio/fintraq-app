import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { QUERY_KEYS } from '@/data/query-keys';
import type { GoogleUserAccount } from '@/platform/backup/backup.types';
import { BackupPreferences } from '@/platform/backup/backup-preferences';
import { CloudBackupProRequiredError } from '@/platform/drive/google-drive.errors';
import { GoogleDriveService } from '@/platform/drive/google-drive';
import { LoggerService } from '@/shared/logging/logger';

const accountKey = QUERY_KEYS.backup.account();

/**
 * The connected Google account, shared by every screen. Firebase auth state is the source of
 * truth: the subscription keeps the cache in step with sign-in, sign-out, and a session the
 * Drive layer ended — so all screens agree without remounting.
 */
export function useBackupAccount() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: accountKey,
    queryFn: () => GoogleDriveService.getCurrentUser(),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  useEffect(
    () => GoogleDriveService.subscribeToAccount((account) => queryClient.setQueryData(accountKey, account)),
    [queryClient],
  );

  const account = query.data ?? null;
  return { account, isConnected: account !== null, isLoading: query.isPending };
}

/** Google sign-in. Never retried automatically — a retry would reopen the sign-in sheet. */
export function useConnectBackupAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    retry: false,
    mutationFn: async (): Promise<GoogleUserAccount | null> => {
      if (!(await BackupPreferences.isProEntitled())) throw new CloudBackupProRequiredError();
      // A session can also end without a disconnect (a revoked grant). What is remembered of its
      // backup must not vouch for the next account's, so connecting always starts from nothing;
      // the same account is still recognised by its file (`isOwnBackup`).
      await BackupPreferences.clearBackupCache();
      return GoogleDriveService.signIn();
    },
    onSuccess: (account) => {
      if (!account) return;
      LoggerService.info('GOOGLE_BACKUP', 'Connected Google account');
      queryClient.setQueryData(accountKey, account);
    },
  });
}

export function useDisconnectBackupAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    retry: false,
    mutationFn: async () => {
      await GoogleDriveService.signOut();
      await BackupPreferences.clearBackupCache();
    },
    onSuccess: () => {
      queryClient.setQueryData(accountKey, null);
      queryClient.removeQueries({ queryKey: QUERY_KEYS.backup.latests() });
      LoggerService.info('GOOGLE_BACKUP', 'Disconnected Google account and cleared backup cache');
    },
  });
}
