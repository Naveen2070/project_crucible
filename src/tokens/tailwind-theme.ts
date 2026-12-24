import { Framework, StyleSystem } from '../core/enums';
import type { CrucibleConfig } from '../config/reader';

/** The `@theme` output only makes sense for Tailwind on the web frameworks (RN uses NativeWind's preset). */
export function wantsTailwindTheme(
  config: Pick<CrucibleConfig, 'tailwindTheme' | 'styleSystem' | 'framework'>,
): boolean {
  return (
    !!config.tailwindTheme &&
    config.styleSystem === StyleSystem.Tailwind &&
    config.framework !== Framework.ReactNative
  );
}
