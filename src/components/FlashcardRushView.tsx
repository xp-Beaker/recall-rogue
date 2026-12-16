import { useMemo, useState } from 'react';
import { playSound } from '../engine/audio';
import { isCorrectAnswer } from '../engine/answer';
import { CARD_LOCK_MS, createRushBattle, IDLE_LIMIT_MS, rushReducer, type RushAction } from '../engine/flashcardBattle';
import { sortByPriority } from '../engine/fsrs';
import { getHeroStats } from '../engine/heroStats';
import { shuffle } from '../engine/rng';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import type { BattleEvent } from '../types/battle';
import type { ReviewGrade, StudyCard } from '../types/card';
import type { AppStorage } from '../types/settings';
import { AiHelp } from './AiHelp';
import { Arena, PauseButton, useBattleFx } from './BattleSprites';
import { ChestReward } from './ChestReward';
import { useBattle, useReadAloud, useShortcuts } from './hooks';
import { Bar, Button, ChoiceGrid, FIELD, Modal, StageSelect } from './ui';

const GRADES: ReviewGrade[] = ['again', 'hard', 'good', 'easy'];
const GRADE_ICONS: Record<ReviewGrade, string> = { again: '↻', hard: '▲', good: '✓', easy: '★' };

interface Props {
  t: Messages;
  data: AppStorage;
  deckId: string;
  autoStart: boolean;
  suspended: boolean;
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
          <Button primary className="w-full sm:w-auto" disabled={cards.length === 0} onClick={() => start(stage)}>
            {t.start}
          </Button>
        )}
      </div>
      {cards.length === 0 && <p className="text-fg-muted">{t.noFlashcards}</p>}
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
  suspended,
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
    suspended,
  );
  const [wrong, setWrong] = useState('');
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
  const judge = (given: string, correct: boolean) => {
    if (locked) return;
    setWrong(given);
    dispatch({ type: 'judge', correct });
  };
  const choose = (choice: string) => judge(choice, choice === card?.answer);
  const visible = card && !state.paused && state.phase === 'fighting' ? card : undefined;
  const read = useReadAloud({
    question: visible ? [visible.prompt, ...(visible.answerMode === 'multiple-choice' ? choices : [])].join('. ') : '',
    answer: visible && state.flipped ? visible.answer : '',
    turn: state.turn,
    settings: data.accessibility,
    language: data.language,
  });

  useShortcuts((key) => {
    if (state.phase !== 'fighting') return false;
    if (key === 'p') dispatch({ type: 'togglePause' });
    else if (state.paused || !card) return false;
    else if (key === ' ') dispatch({ type: 'flip' });
    else if (key === 'h') setHintTurn(state.turn);
    else if (key === 'r') read();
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
      <Arena
        popups={popups}
        anim={anim}
        hpLabel={t.hp}
        stageText={`${t.stage} ${state.stage}`}
        center={
          <ol className="flex items-center gap-1 text-center text-sm tabular-nums" aria-label={t.wave}>
            {state.waves.map((w, i) => (
              <li
                key={w.id}
                aria-current={i === state.wave ? 'step' : undefined}
                aria-label={w.role === 'boss' ? t.boss : `${t.wave} ${i + 1}`}
                className={`min-w-8 rounded border-2 px-1.5 ${
                  i === state.wave ? 'border-accent-text bg-surface-raised font-bold' : 'border-line text-fg-muted'
                }`}
              >
                {state.enemyHp[i]! <= 0 ? '✓' : w.role === 'boss' ? t.boss : i + 1}
              </li>
            ))}
          </ol>
        }
        pause={<PauseButton paused={state.paused} label={state.paused ? t.resume : t.pause} onToggle={() => dispatch({ type: 'togglePause' })} />}
        bottom={
          <>
            <div className="w-full min-w-40 flex-1 space-y-1 tabular-nums">
              <p>
                {t.burst} {state.charge}% ・ {t.combo} +{Math.round(state.combo * 100)}%
              </p>
              <Bar value={state.charge} max={100} label={t.burst} color="bg-accent" ready={state.charge >= 100} />
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
              <Button disabled={state.charge < 100 || state.paused} onClick={() => dispatch({ type: 'burst' })}>
                {t.skillNames[state.stats.skill.id]} [U]
              </Button>
              <Button aria-pressed={state.autoBurst} onClick={() => dispatch({ type: 'toggleAutoBurst' })}>
                {t.autoBurst}
              </Button>
            </div>
          </>
        }
        hero={{
          name: t.heroName,
          hp: state.hp,
          maxHp: state.stats.maxHp,
          classId: data.hero.activeClassId,
          footer: state.shield > 0 && (
            <p className="text-shard">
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

      {state.idleMs >= IDLE_LIMIT_MS && !state.paused && state.phase === 'fighting' && (
        <p className="rounded border-2 border-shard p-3 text-center" role="status">
          ⏸ {t.idleNotice}
        </p>
      )}

      {/* 一時停止中も解説は読める。ただし今の問題と同じカードなら隠す */}
      {missed && (!state.paused || missed.id !== card?.id) && (
        <div className="space-y-2 rounded border border-gold p-3">
          <p role="status">
            ↻ {t.reviewAgain}
            {t.sep}
            {missed.prompt}
            <br />
            {t.showHint}
            {t.sep}
            {missed.hint ?? t.noHint}
          </p>
          <AiHelp
            key={`${state.turn}-${data.language}`}
            t={t}
            kind="explain"
            card={missed}
            wrong={missed.answerMode === 'self-grade' ? '' : wrong}
            language={data.language}
            apiKey={data.apiKey}
          />
        </div>
      )}

      {state.paused ? (
        <p className="rpg-panel rounded-lg p-6 text-center">{t.paused}</p>
      ) : (
        card && (
          <section
            key={state.turn}
            className="anim-fade rpg-panel space-y-3 rounded-lg p-4"
            style={{ animationDuration: `${CARD_LOCK_MS}ms` }}
          >
            <p className="text-lg font-bold">{card.prompt}</p>
            {hintTurn === state.turn && <p className="text-gold">{card.hint ?? t.noHint}</p>}

            {card.answerMode === 'self-grade' &&
              (state.flipped ? (
                <>
                  <p>
                    {t.answerLabel}
                    {t.sep}
                    {card.answer}
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {GRADES.map((grade, i) => (
                      <Button key={grade} disabled={locked} onClick={() => dispatch({ type: 'grade', grade })}>
                        [{i + 1}] {GRADE_ICONS[grade]} {t.grades[grade]}
                      </Button>
                    ))}
                  </div>
                  <p className="text-sm text-fg-muted">{t.selfGradeNote}</p>
                </>
              ) : (
                <Button primary className="w-full sm:w-auto" disabled={locked} onClick={() => dispatch({ type: 'flip' })}>
                  {t.showAnswer} [Space]
                </Button>
              ))}

            {card.answerMode === 'multiple-choice' && (
              <ChoiceGrid count={choices.length}>
                {choices.map((choice, i) => (
                  <Button key={choice} disabled={locked} onClick={() => choose(choice)}>
                    [{i + 1}] {choice}
                  </Button>
                ))}
              </ChoiceGrid>
            )}

            {card.answerMode === 'short-answer' && (
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typed.trim()) judge(typed, isCorrectAnswer(typed, card.answer));
                }}
              >
                <input
                  autoFocus
                  aria-label={t.yourAnswer}
                  value={typed}
                  enterKeyHint="send"
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(e) => setInput({ turn: state.turn, text: e.target.value })}
                  className={`${FIELD} min-w-0 flex-1`}
                />
                <Button type="submit" primary className="w-full sm:w-auto" disabled={locked}>
                  {t.submit}
                </Button>
              </form>
            )}

            <div className="grid grid-cols-2 items-start gap-2 sm:flex sm:flex-wrap">
              <Button onClick={() => setHintTurn(state.turn)}>{t.showHint} [H]</Button>
              <Button onClick={read}>{t.readAloud} [R]</Button>
              <AiHelp
                key={`${state.turn}-${data.language}`}
                t={t}
                kind="hint"
                card={card}
                language={data.language}
                apiKey={data.apiKey}
              />
            </div>
          </section>
        )
      )}
      <p className="hidden text-sm text-fg-muted md:block">{t.shortcutsRush}</p>

      {state.phase !== 'fighting' && (
        <Modal variant="center" title={state.phase === 'victory' ? t.victory : t.defeat}>
          {state.phase === 'defeat' && <p className="text-center">{t.defeatBody}</p>}
          <ChestReward
            t={t}
            language={data.language}
            drops={state.drops}
            relicLevels={data.hero.relicLevels}
            gold={state.goldEarned}
          />
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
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
