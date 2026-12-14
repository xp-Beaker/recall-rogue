import { createDefaultHero } from '../src/storage/persistence';
import type { HeroState } from '../src/types/game';

export const makeHero = (overrides: Partial<HeroState> = {}): HeroState => ({
  ...createDefaultHero('2026-12-14'),
  ...overrides,
});
