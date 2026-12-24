import appJson from '@/app.json';

/**
 * Google Play refuses these to any app it reads as touching personal loans, and Fintraq records money
 * lent and borrowed (2.2.0 was rejected for the second one). Libraries ask for them in their own
 * manifests, so each must stay blocked here even though Fintraq never asks.
 */
const REFUSED = ['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'READ_MEDIA_IMAGES'];

describe('permissions Google Play refuses', () => {
  it.each(REFUSED)('%s is blocked', (name) => {
    expect(appJson.expo.android.blockedPermissions).toContain(`android.permission.${name}`);
  });

  it('none is asked for', () => {
    const asked: string[] = appJson.expo.android.permissions;
    REFUSED.forEach((name) => expect(asked.some((permission) => permission.endsWith(name))).toBe(false));
  });
});
