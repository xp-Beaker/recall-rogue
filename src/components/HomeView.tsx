import { summarizeRetention } from '../engine/fsrs';
import { currentStreak } from '../engine/progression';
import type { Messages } from '../i18n';
import { DAILY_SHARD_CAP } from '../storage/persistence';
import type { AppStorage } from '../types/settings';
import { ChestStack } from './BattleSprites';
import { Bar, Button, FIELD } from './ui';

export function HomeView({
  t,
  data,
  deckId,
  activeRush,
  activeSiege,
  onDeck,
  onStart,
  onOpenChests,
}: {
  t: Messages;
  data: AppStorage;
  deckId: string;
  activeRush: boolean;
  activeSiege: boolean;
  onDeck: (id: string) => void;
  onStart: (mode: 'rush' | 'siege') => void;
  onOpenChests: () => void;
}) {
  const now = new Date();
  const cards = data.cards.filter((c) => deckId === 'all' || c.deckId === deckId);
  const flashcards = cards.filter((c) => c.cardType === 'flashcard');
  const problems = cards.filter((c) => c.cardType === 'problem');
  const { hero } = data;
  const modes = [
    { id: 'rush', title: t.rushTitle, label: t.dueFlashcards, list: flashcards, empty: t.noFlashcards, active: activeRush },
    { id: 'siege', title: t.siegeTitle, label: t.dueProblems, list: problems, empty: t.noProblems, active: activeSiege },
  ] as const;
  const summaries = modes.map((mode) => summarizeRetention(mode.list, now));

  return (
    <div className="space-y-3 md:space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-bold tabular-nums">{t.streak(currentStreak(hero, now))}</p>
          <p className="text-sm text-fg-muted">{t.streakNote}</p>
        </div>
        <ChestStack count={hero.unopenedChests} label={t.openChests(hero.unopenedChests)} onOpen={onOpenChests} />
      </div>
      <div className="space-y-1 md:space-y-2">
        <p className="tabular-nums">
          {t.todayShards} {hero.dailyShardsEarned}/{DAILY_SHARD_CAP}+{hero.reserveShards}
        </p>
        <Bar value={hero.dailyShardsEarned} max={DAILY_SHARD_CAP} label={t.todayShards} color="bg-shard" />
      </div>
      <label className="flex items-center gap-2">
        <span className="shrink-0">{t.deck}</span>
        <select value={deckId} onChange={(e) => onDeck(e.target.value)} className={`${FIELD} min-w-0 flex-1 sm:flex-none sm:max-w-full`}>
          <option value="all">{t.allDecks}</option>
          {data.decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </label>
      <div className="grid items-stretch gap-3 sm:grid-cols-2 sm:gap-4">
        {modes.map((mode, i) => {
          const summary = summaries[i]!;
          return (
            <section key={mode.id} className="rpg-panel flex flex-col gap-3 p-3 sm:gap-4 sm:p-4">
              <div className="space-y-2">
                <h2 className="brand text-lg">{mode.title}</h2>
                <span aria-hidden className="divider-gold" />
                <p className="tabular-nums">
                  {mode.label} {summary.dueCount} ・ {t.newCards} {summary.newCount}
                </p>
                {mode.list.length === 0 && <p className="text-fg-muted">{mode.empty}</p>}
              </div>
              <Button
                primary
                className="mt-auto w-full sm:w-auto sm:self-start"
                aria-label={`${mode.title} ${mode.active ? t.resumeBattle : t.start}`}
                disabled={mode.list.length === 0 && !mode.active}
                onClick={() => onStart(mode.id)}
              >
                {mode.active ? t.resumeBattle : t.start}
              </Button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
