import { summarizeRetention } from '../engine/fsrs';
import type { Messages } from '../i18n';
import { DAILY_SHARD_CAP } from '../storage/persistence';
import type { AppStorage } from '../types/settings';
import { Bar, Button } from './ui';

export function HomeView({
  t,
  data,
  deckId,
  onDeck,
  onStart,
  onForge,
}: {
  t: Messages;
  data: AppStorage;
  deckId: string;
  onDeck: (id: string) => void;
  onStart: (mode: 'rush' | 'siege') => void;
  onForge: () => void;
}) {
  const now = new Date();
  const cards = data.cards.filter((c) => deckId === 'all' || c.deckId === deckId);
  const flashcards = cards.filter((c) => c.cardType === 'flashcard');
  const problems = cards.filter((c) => c.cardType === 'problem');
  const { hero } = data;
  const modes = [
    { id: 'rush', title: t.rushTitle, body: t.rushDescription, label: t.dueFlashcards, list: flashcards, empty: t.noFlashcards },
    { id: 'siege', title: t.siegeTitle, body: t.siegeDescription, label: t.dueProblems, list: problems, empty: t.noProblems },
  ] as const;

  return (
    <div className="space-y-4">
      <p className="text-slate-400">{t.tagline}</p>
      <div className="space-y-1">
        <p className="text-sm">
          {t.todayShards} {hero.dailyShardsEarned}/{DAILY_SHARD_CAP} ・ {t.reserveShards} {hero.reserveShards}
        </p>
        <Bar value={hero.dailyShardsEarned} max={DAILY_SHARD_CAP} label={t.todayShards} color="bg-sky-400" />
      </div>
      <label className="flex flex-wrap items-center gap-2">
        {t.deck}
        <select
          value={deckId}
          onChange={(e) => onDeck(e.target.value)}
          className="rounded border border-slate-600 bg-slate-900 px-2 py-1"
        >
          <option value="all">{t.allDecks}</option>
          {data.decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {modes.map((mode) => {
          const summary = summarizeRetention(mode.list, now);
          return (
            <section key={mode.id} className="flex flex-col justify-between gap-2 rounded-lg border border-slate-700 p-4">
              <div className="space-y-2">
                <h2 className="text-lg font-bold">{mode.title}</h2>
                <p className="text-sm text-slate-400">{mode.body}</p>
                <p className="text-sm">
                  {mode.label} {summary.dueCount} ・ {t.newCards} {summary.newCount}
                </p>
                {mode.list.length === 0 && <p className="text-sm text-amber-300">{mode.empty}</p>}
              </div>
              <Button primary className="mt-auto self-start" disabled={mode.list.length === 0} onClick={() => onStart(mode.id)}>
                {t.start}
              </Button>
            </section>
          );
        })}
      </div>
      <Button onClick={onForge}>{t.openForge}</Button>
    </div>
  );
}
