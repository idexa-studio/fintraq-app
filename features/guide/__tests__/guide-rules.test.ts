import { INSIGHTS_OPENED, WHATS_NEW_POINTS, WHATS_NEW_RELEASE, parseSeen, showsWhatsNew, whatsNewNote, withSeen, withoutTips } from '@/features/guide/guide-rules';

describe('parseSeen', () => {
  it('reads the saved list, and treats anything else as nothing seen', () => {
    expect(parseSeen('["activity","plan"]')).toEqual(['activity', 'plan']);
    expect(parseSeen(null)).toEqual([]);
    expect(parseSeen('not json')).toEqual([]);
    expect(parseSeen('{"activity":true}')).toEqual([]);
    expect(parseSeen('["plan",3]')).toEqual(['plan']);
  });
});

describe('withSeen', () => {
  it('adds a name once', () => {
    expect(withSeen([], 'plan')).toEqual(['plan']);
    expect(withSeen(['plan'], 'plan')).toEqual(['plan']);
  });
});

describe('withoutTips', () => {
  it('brings the tips back and keeps what was done', () => {
    expect(withoutTips(['activity', INSIGHTS_OPENED, 'plan'])).toEqual([INSIGHTS_OPENED]);
  });
});

describe('showsWhatsNew', () => {
  it('is for an install that was here before this release', () => {
    expect(showsWhatsNew(null)).toBe(true);
    expect(showsWhatsNew(String(WHATS_NEW_RELEASE - 1))).toBe(true);
  });

  it('stays away once seen, and from an install set up on this release', () => {
    expect(showsWhatsNew(String(WHATS_NEW_RELEASE))).toBe(false);
    expect(showsWhatsNew(String(WHATS_NEW_RELEASE + 1))).toBe(false);
  });
});

describe('whatsNewNote', () => {
  it('tells someone who has heard of 2.1 only what 2.2 adds', () => {
    expect(whatsNewNote('3')).toBe('latest');
  });

  it('tells someone still on 2.0 what 2.1 and 2.2 add', () => {
    expect(whatsNewNote('2')).toBe('sinceNewLook');
    expect(WHATS_NEW_POINTS.sinceNewLook).toEqual(expect.arrayContaining(['goals', 'repeating', 'spendable']));
  });

  it('gives someone from before 2.0 the new look, with what came since in it', () => {
    expect(whatsNewNote(null)).toBe('newLook');
    expect(whatsNewNote('1')).toBe('newLook');
    expect(WHATS_NEW_POINTS.newLook).toEqual(expect.arrayContaining(['tabs', 'goals', 'repeating', 'spendable', 'records']));
  });

  it('says nothing once this release is seen, or to a new install', () => {
    expect(whatsNewNote(String(WHATS_NEW_RELEASE))).toBeNull();
  });
});
