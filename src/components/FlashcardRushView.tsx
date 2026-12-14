import { useMemo, useState } from 'react';
import { playSound } from '../engine/audio';
import { isCorrectAnswer } from '../engine/answer';
import { CARD_LOCK_MS, createRushBattle, rushReducer, type RushAction } from '../engine/flashcardBattle';
import { sortByPriority } from '../engine/fsrs';
import { getHeroStats } from '../engine/heroStats';
import { shuffle } from '../engine/rng';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import type { BattleEvent } from '../types/battle';
import type { ReviewGrade, StudyCard } from '../types/card';
import type { AppStorage } from '../types/settings';
import { Arena, useBattleFx } from './BattleSprites';
import { ChestReward } from './ChestReward';
import { useBattle, useShortcuts } from './hooks';
import { Bar, Button, Modal, StageSelect } from './ui';

const GRADES: ReviewGrade[] = ['again', 'hard', 'good', 'easy'];

interface Props {
  t: Messages;
  data: AppStorage;
  deckId: string;
  autoStart: boolean;
  onStage: (stage: number) => void;
  onEvents: (events: BattleEvent[]) => void;
  onForge: () => void;
  onRest: () => void;
}

interface Run {
  id: number;
  stage: number;
  seed: number;
}

export function FlashcardRushView(props: Props) {
  const { t, data, deckId, autoStart, onStage } = props;
  const cards = data.cards.filter((c) => c.cardType === 'flashcard' && (deckId === 'all' || c.deckId === deckId));
  const stage = data.hero.selectedRushStage;
  const newRun = (s: number): Run => ({ id: Date.now(), stage: s, seed: Math.floor(Math.random() * 2 ** 31) });
  const [run, setRun] = useState<Run | null>(() => (autoStart && cards.length > 0 ? newRun(stage) : null));
  const start = (next: number) => {
    onStage(next);
    setRun(newRun(next));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <StageSelect label={t.stage} value={stage} max={data.hero.maxUnlockedRushStage} onChange={start} />
        {!run && (
          <Button primary disabled={cards.length === 0} onClick={() => start(stage)}>
            {t.start}
          </Button>
        )}
      </div>
      {cards.length === 0 && <p className="text-amber-300">{t.noFlashcards}</p>}
      {run && <RushBattle key={run.id} {...props} run={run} cards={cards} onStart={start} />}
    </div>
  );
}

function RushBattle({
  t,
  data,
  run,
  cards,
  onStart,
  onEvents,
  onForge,
  onRest,
}: Props & { run: Run; cards: StudyCard[]; onStart: (stage: number) => void }) {
  const { popups, anim, push } = useBattleFx();
  const [state, dispatch] = useBattle(
    () =>
      createRushBattle({
        stage: run.stage,
        stats: getHeroStats(data.hero),
        cards: sortByPriority(cards, new Date()),
        seed: run.seed,
      }),
    rushReducer,
    (next) => {
      push(next.fx);
      if (next.events.some((e) => e.type === 'chest')) playSound('chest');
      if (next.events.length > 0) onEvents(next.events);
    },
    (dt): RushAction => ({ type: 'tick', dt }),
    { type: 'togglePause' },
  );
  const [hintTurn, setHintTurn] = useState(-1);
  const [input, setInput] = useState({ turn: -1, text: '' });

  const card = data.cards.find((c) => c.id === state.queue[0]);
  const missed = data.cards.find((c) => c.id === state.lastMiss);
  const choices = useMemo(
    () => (card?.choices ? shuffle(card.choices, run.seed + state.turn) : []),
    [card?.choices, run.seed, state.turn],
  );
  const locked = state.lockMs > 0;
  const enemy = state.waves[state.wave]!;
  const typed = input.turn === state.turn ? input.text : '';
  const choose = (choice: string) => dispatch({ type: 'judge', correct: choice === card?.answer });

  useShortcuts((key) => {
    if (state.phase !== 'fighting') return false;
    if (key === 'p') dispatch({ type: 'togglePause' });
    else if (state.paused || !card) return false;
    else if (key === ' ') dispatch({ type: 'flip' });
    else if (key === 'h') setHintTurn(state.turn);
    else if (key === 'u') dispatch({ type: 'burst' });
    else if (['1', '2', '3', '4'].includes(key)) {
      const index = Number(key) - 1;
      if (card.answerMode === 'self-grade') dispatch({ type: 'grade', grade: GRADES[index]! });
      else if (card.answerMode === 'multiple-choice' && choices[index] !== undefined) choose(choices[index]);
    } else return false;
    return true;
  });

  return (
    <>
      <ol className="flex gap-1 text-center text-xs" aria-label={t.wave}>
        {state.waves.map((w, i) => (
          <li
            key={w.id}
            aria-current={i === state.wave ? 'step' : undefined}
            className={`flex-1 rounded border p-1 ${i === state.wave ? 'border-indigo-400 bg-indigo-950' : 'border-slate-700'}`}
          >
            {state.enemyHp[i]! <= 0 ? '✓ ' : ''}
            {w.role === 'boss' ? t.boss : `${t.wave} ${i + 1}`}
          </li>
        ))}
      </ol>

      <Arena
        popups={popups}
        anim={anim}
        hpLabel={t.hp}
        hero={{
          name: t.heroName,
          hp: state.hp,
          maxHp: state.stats.maxHp,
          classId: data.hero.activeClassId,
          footer: state.shield > 0 && (
            <p className="text-sky-300">
              ◆ {t.shield} {formatNumber(state.shield)}
            </p>
          ),
        }}
        enemy={{
          name: enemy.name[data.language],
          hp: state.enemyHp[state.wave]!,
          maxHp: enemy.hp,
          shape: enemy.role === 'boss' ? 'boss' : state.wave === 0 ? 'slime' : 'bat',
          stage: state.stage,
        }}
      />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="min-w-40 flex-1">
          <p>
            {t.burst} {state.charge}% ・ {t.combo} +{Math.round(state.combo * 100)}%
          </p>
          <Bar value={state.charge} max={100} label={t.burst} color="bg-fuchsia-500" />
        </div>
        <Button disabled={state.charge < 100 || state.paused} onClick={() => dispatch({ type: 'burst' })}>
          {t.skillNames[state.stats.skill.id]} [U]
        </Button>
        <Button aria-pressed={state.autoBurst} onClick={() => dispatch({ type: 'toggleAutoBurst' })}>
          {t.autoBurst}
        </Button>
        <Button aria-pressed={state.paused} onClick={() => dispatch({ type: 'togglePause' })}>
          {state.paused ? t.resume : t.pause} [P]
        </Button>
      </div>

      {missed && !state.paused && (
        <p className="rounded border border-amber-700 p-2 text-sm" role="status">
          ↻ {t.reviewAgain}：{missed.prompt}
          <br />
          {t.showHint}：{missed.hint ?? t.noHint}
        </p>
      )}

      {state.paused ? (
        <p className="rounded-lg border border-slate-700 p-6 text-center">{t.paused}</p>
      ) : (
        card && (
          <section
            key={state.turn}
            className="anim-fade space-y-3 rounded-lg border border-slate-600 p-4"
            style={{ animationDuration: `${CARD_LOCK_MS}ms` }}
          >
            <p className="text-lg font-semibold">{card.prompt}</p>
            {hintTurn === state.turn && <p className="text-sm text-amber-300">{card.hint ?? t.noHint}</p>}

            {card.answerMode === 'self-grade' &&
              (state.flipped ? (
                <>
                  <p>
                    {t.answerLabel}：{card.answer}
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {GRADES.map((grade, i) => (
                      <Button key={grade} disabled={locked} onClick={() => dispatch({ type: 'grade', grade })}>
                        [{i + 1}] {t.grades[grade]}
                      </Button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400">{t.selfGradeNote}</p>
                </>
              ) : (
                <Button primary disabled={locked} onClick={() => dispatch({ type: 'flip' })}>
                  {t.showAnswer} [Space]
                </Button>
              ))}

            {card.answerMode === 'multiple-choice' && (
              <div className="grid gap-2 sm:grid-cols-2">
                {choices.map((choice, i) => (
                  <Button key={choice} disabled={locked} onClick={() => choose(choice)}>
                    [{i + 1}] {choice}
                  </Button>
                ))}
              </div>
            )}

            {card.answerMode === 'short-answer' && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typed.trim()) dispatch({ type: 'judge', correct: isCorrectAnswer(typed, card.answer) });
                }}
              >
                <input
                  autoFocus
                  aria-label={t.yourAnswer}
                  value={typed}
                  onChange={(e) => setInput({ turn: state.turn, text: e.target.value })}
                  className="min-w-0 flex-1 rounded border border-slate-600 bg-slate-900 px-2"
                />
                <button type="submit" disabled={locked} className="rounded border border-indigo-400 bg-indigo-600 px-3 py-1.5">
                  {t.submit}
                </button>
              </form>
            )}

            <Button onClick={() => setHintTurn(state.turn)}>{t.showHint} [H]</Button>
          </section>
        )
      )}
      <p className="text-xs text-slate-400">{t.shortcutsRush}</p>

      {state.phase !== 'fighting' && (
        <Modal title={state.phase === 'victory' ? t.victory : t.defeat}>
          {state.phase === 'defeat' && <p className="text-center text-sm">{t.defeatBody}</p>}
          <ChestReward
            t={t}
            language={data.language}
            drops={state.drops}
            relicLevels={data.hero.relicLevels}
            gold={state.goldEarned}
          />
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {state.phase === 'victory' && (
              <Button primary onClick={() => onStart(state.stage + 1)}>
                {t.nextStage}
              </Button>
            )}
            <Button onClick={() => onStart(state.stage)}>
              {state.phase === 'victory' ? t.repeatStage : t.retry}
            </Button>
            <Button onClick={onForge}>{t.openForge}</Button>
            <Button onClick={onRest}>{t.rest}</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
