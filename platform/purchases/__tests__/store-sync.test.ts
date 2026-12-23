import * as IAP from 'expo-iap';
import { IAPService } from '@/platform/purchases/iap';
import { syncOwnedPurchases } from '@/platform/purchases/store';

jest.mock('expo-iap', () => ({ ErrorCode: {}, initConnection: jest.fn(), endConnection: jest.fn(), getAvailablePurchases: jest.fn(), finishTransaction: jest.fn() }));
jest.mock('@/shared/logging/logger', () => ({ LoggerService: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

const connect = IAP.initConnection as jest.Mock;
const owned = IAP.getAvailablePurchases as jest.Mock;
const finish = IAP.finishTransaction as jest.Mock;
const purchase = (over: object = {}) => ({ productId: 'luno_lifetime', purchaseState: 'purchased', transactionDate: 1, isAcknowledgedAndroid: false, ...over });

beforeEach(async () => {
  jest.resetAllMocks();
  await IAPService.shutdown();
  connect.mockResolvedValue(true);
  finish.mockResolvedValue(undefined);
});

describe('purchases found when the app is opened', () => {
  it('finishes one that was paid while the app was closed, once it is recorded', async () => {
    const paid = purchase();
    owned.mockResolvedValue([paid]);
    const record = jest.fn(async () => expect(finish).not.toHaveBeenCalled());
    await syncOwnedPurchases(record);
    expect(record).toHaveBeenCalledWith([expect.objectContaining({ productId: 'luno_lifetime', pending: false })]);
    expect(finish).toHaveBeenCalledWith({ purchase: paid, isConsumable: false });
  });

  it('leaves alone one already finished, not paid yet, not ours, or from the App Store', async () => {
    owned.mockResolvedValue([purchase({ isAcknowledgedAndroid: true }), purchase({ purchaseState: 'pending' }), purchase({ productId: 'other' }), { productId: 'com.luno.lifetime', purchaseState: 'purchased' }]);
    await syncOwnedPurchases(async () => {});
    expect(finish).not.toHaveBeenCalled();
  });

  it('finishes nothing that could not be recorded', async () => {
    owned.mockResolvedValue([purchase()]);
    await expect(syncOwnedPurchases(async () => { throw new Error('not saved'); })).rejects.toThrow('not saved');
    expect(finish).not.toHaveBeenCalled();
  });

  it('goes on to the next when one cannot be finished', async () => {
    owned.mockResolvedValue([purchase(), purchase({ productId: 'luno_yearly' })]);
    finish.mockRejectedValueOnce(new Error('offline'));
    await expect(syncOwnedPurchases(async () => {})).resolves.toBeUndefined();
    expect(finish).toHaveBeenCalledTimes(2);
  });
});

describe('connecting to the store', () => {
  it.each([['refuses', () => connect.mockResolvedValueOnce(false)], ['fails', () => connect.mockRejectedValueOnce(new Error('no store'))]])('tries again after it %s', async (_, arrange) => {
    arrange();
    expect(await IAPService.init()).toBe(false);
    expect(await IAPService.init()).toBe(true);
  });
});
