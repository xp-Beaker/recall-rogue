import { summarizeRetention } from '../engine/fsrs';
import type { Messages } from '../i18n';
import { DAILY_SHARD_CAP } from '../storage/persistence';
import type { AppStorage } from '../types/settings';
import { Bar, Button, FIELD } from './ui';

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
  const summaries = modes.map((mode) => summarizeRetention(mode.list, now));

  // 次にやることは1つだけ目立たせる。復習待ちが多い方、同数なら既定のFlashcard Rush（カードが無ければもう一方）
  const [rush, siege] = summaries;
  const siegeFirst = modes[0].list.length === 0 ? modes[1].list.length > 0 : siege!.dueCount > rush!.dueCount;
  const primaryId = siegeFirst ? 'siege' : 'rush';

  return (
    <div className="space-y-3 md:space-y-4">
      <p className="max-w-[35em] text-fg-muted">{t.tagline}</p>
      <div className="space-y-1 md:space-y-2">
        <p className="tabular-nums">
          {t.todayShards} {hero.dailyShardsEarned}/{DAILY_SHARD_CAP} ・ {t.reserveShards} {hero.reserveShards}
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
            <section key={mode.id} className="rpg-panel flex flex-col gap-3 rounded-lg p-4 sm:gap-4 sm:p-5">
              <div className="space-y-2">
                <h2 className="text-lg font-bold">{mode.title}</h2>
                <p className="text-fg-muted">{mode.body}</p>
                <p className="tabular-nums">
                  {mode.label} {summary.dueCount} ・ {t.newCards} {summary.newCount}
                </p>
                {mode.list.length === 0 && <p className="text-fg-muted">{mode.empty}</p>}
              </div>
              <Button
                primary={mode.id === primaryId}
                className="mt-auto w-full sm:w-auto sm:self-start"
                aria-label={`${mode.title} ${t.start}`}
                disabled={mode.list.length === 0}
                onClick={() => onStart(mode.id)}
              >
                {t.start}
              </Button>
            </section>
          );
        })}
      </div>
      <Button className="w-full sm:w-auto" onClick={onForge}>
        {t.openForge}
      </Button>
    </div>
  );
}
