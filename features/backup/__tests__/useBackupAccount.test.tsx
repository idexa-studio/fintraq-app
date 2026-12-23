import { useConnectBackupAccount } from '@/features/backup/hooks/useBackupAccount';
import { BackupPreferences } from '@/platform/backup/backup-preferences';
import { GoogleDriveService } from '@/platform/drive/google-drive';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { act, create } from 'react-test-renderer';

jest.mock('@/shared/logging/logger', () => ({ LoggerService: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));
jest.mock('@/platform/drive/google-drive', () => ({ GoogleDriveService: { signIn: jest.fn() } }));
jest.mock('@/platform/purchases/saved-pro', () => ({ readSavedPro: async () => true }));

const MINE = { id: 'mine', name: 'fintraq_backup.json', modifiedTime: '2026-12-01T00:00:00Z', size: 1 };

it('does not take another account’s backup for its own after a session that ended by itself', async () => {
  await BackupPreferences.recordSuccessfulBackup(MINE, Date.now());
  const ownedOnArrival: Promise<boolean>[] = [];
  // Asked the moment the account arrives, as the Backup screen does.
  (GoogleDriveService.signIn as jest.Mock).mockImplementation(async () => {
    ownedOnArrival.push(BackupPreferences.isOwnBackup('someone-elses'), BackupPreferences.isOwnBackup(MINE.id));
    return { id: 'u', email: '', name: null, photo: null };
  });

  let connect!: () => Promise<unknown>;
  const client = new QueryClient();
  function Connect() {
    connect = useConnectBackupAccount().mutateAsync;
    return null;
  }
  act(() => { create(<QueryClientProvider client={client}><Connect /></QueryClientProvider>); });
  await act(async () => {
    await connect();
    // The query client tells the component on the next tick.
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  await expect(Promise.all(ownedOnArrival)).resolves.toEqual([false, true]);
  // With nothing remembered, automatic backup looks at whose file is there before writing.
  await expect(BackupPreferences.hasSyncedWithDrive()).resolves.toBe(false);
  client.clear();
});
