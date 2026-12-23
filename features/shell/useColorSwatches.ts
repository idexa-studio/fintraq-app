import { pastelOf } from '@/design';
import type { Swatch } from '@/design';
import { OFFERED_COLORS } from '@/shared/contracts/pickers';
import { useTranslation } from 'react-i18next';

/**
 * The colours offered for an account, a category, a person or a goal, as pastels and named in the
 * app's language. The saved palette is wider than what is offered, so a record's own colour is
 * added when it is not among them: it keeps the one chosen before.
 */
export function useColorSwatches(saved: string): Swatch[] {
  const { t } = useTranslation('common');
  const offered = OFFERED_COLORS.map((color) => ({ key: color.hex, color: pastelOf(color.hex), label: t(`colors.${color.name}`) }));
  return offered.some((swatch) => swatch.key === saved) ? offered : [...offered, { key: saved, color: pastelOf(saved), label: t('colors.current') }];
}
