import type { ReviewGrade, StudyCard } from '../types/card';
import type { HeroState } from '../types/game';
import { grantShards, type ShardGrant } from '../storage/persistence';
import { reviewFsrs } from './fsrs';

export const FLASHCARD_SHARDS = 2;
export const SIEGE_DEFEAT_SHARDS = 10;
export const FLASHCARD_XP = 5;

export interface FlashcardReward extends ShardGrant {
  xp: number;
}

export interface FlashcardReviewResult {
  card: StudyCard;
  hero: HeroState;
  reward: FlashcardReward;
}

// gradeはFSRSにだけ渡す。報酬の計算へは評価も期限も渡さない
export function reviewFlashcard(
  hero: HeroState,
  card: StudyCard,
  grade: ReviewGrade,
  now: Date,
  reserveMultiplier = 1,
): FlashcardReviewResult {
  const { hero: rewarded, grant } = grantShards(hero, FLASHCARD_SHARDS, now, reserveMultiplier);
  return {
    card: { ...card, fsrs: reviewFsrs(card.fsrs, grade, now) },
    hero: rewarded,
    reward: { ...grant, xp: FLASHCARD_XP },
  };
}
