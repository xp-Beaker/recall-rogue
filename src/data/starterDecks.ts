import type { AnswerMode, CardType, Deck, StudyCard } from '../types/card';
import type { Language, LocalizedText } from '../types/settings';
import { createFsrsData } from '../engine/fsrs';

interface CardText {
  prompt: string;
  answer: string;
  choices?: string[];
  hint?: string;
  explanation?: string;
}

interface StarterCard {
  id: string;
  cardType: CardType;
  answerMode: AnswerMode;
  difficultyTier: 1 | 2 | 3;
  tags: string[];
  text: Record<Language, CardText>;
}

interface StarterDeck {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  cards: StarterCard[];
}

type Tier = StarterCard['difficultyTier'];

function flash(id: string, tag: string, en: CardText, ja: CardText): StarterCard {
  const answerMode = en.choices ? 'multiple-choice' : 'self-grade';
  return { id, cardType: 'flashcard', answerMode, difficultyTier: 1, tags: [tag], text: { en, ja } };
}

function problem(
  id: string,
  tag: string,
  difficultyTier: Tier,
  answerMode: AnswerMode,
  en: CardText,
  ja: CardText,
): StarterCard {
  return { id, cardType: 'problem', answerMode, difficultyTier, tags: [tag], text: { en, ja } };
}

// 英語UIでは日本語を、日本語UIでは英語を覚える向きにする
function word(id: string, english: string, japanese: string, reading: string): StarterCard {
  return flash(
    id,
    'vocabulary',
    { prompt: `What does 「${japanese}」 (${reading}) mean?`, answer: english },
    { prompt: `「${english}」の意味は？`, answer: japanese },
  );
}

const CS_CARDS: StarterCard[] = [
  flash('cs-f01', 'complexity',
    { prompt: 'Time complexity of binary search?', answer: 'O(log n)', hint: 'The search range halves each step.' },
    { prompt: '二分探索の時間計算量は？', answer: 'O(log n)', hint: '1回ごとに探索範囲が半分になる。' }),
  flash('cs-f02', 'data-structure',
    { prompt: 'Which order does a stack follow?', answer: 'LIFO (last in, first out)' },
    { prompt: 'スタックの取り出し順は？', answer: 'LIFO（後入れ先出し）' }),
  flash('cs-f03', 'data-structure',
    { prompt: 'Which order does a queue follow?', answer: 'FIFO (first in, first out)' },
    { prompt: 'キューの取り出し順は？', answer: 'FIFO（先入れ先出し）' }),
  flash('cs-f04', 'complexity',
    { prompt: 'Average lookup time in a hash table?', answer: 'O(1)', choices: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'] },
    { prompt: 'ハッシュテーブルの平均探索時間は？', answer: 'O(1)', choices: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'] }),
  flash('cs-f05', 'sorting',
    { prompt: 'Worst-case time of quicksort?', answer: 'O(n²)', hint: 'Think about a very unbalanced pivot.' },
    { prompt: 'クイックソートの最悪計算量は？', answer: 'O(n²)', hint: 'ピボットが極端に偏る場合を考える。' }),
  flash('cs-f06', 'sorting',
    { prompt: 'Worst-case time of merge sort?', answer: 'O(n log n)' },
    { prompt: 'マージソートの最悪計算量は？', answer: 'O(n log n)' }),
  flash('cs-f07', 'graph',
    { prompt: 'Which data structure does BFS use?', answer: 'Queue', choices: ['Queue', 'Stack', 'Heap', 'Hash table'] },
    { prompt: '幅優先探索で使うデータ構造は？', answer: 'キュー', choices: ['キュー', 'スタック', 'ヒープ', 'ハッシュテーブル'] }),
  flash('cs-f08', 'data-structure',
    { prompt: 'What does the root of a min-heap hold?', answer: 'The smallest element' },
    { prompt: '最小ヒープの根にある要素は？', answer: '最小の要素' }),
  flash('cs-f09', 'data-structure',
    { prompt: 'Cost of inserting at the head of a linked list?', answer: 'O(1)' },
    { prompt: '連結リストの先頭への挿入の計算量は？', answer: 'O(1)' }),
  flash('cs-f10', 'tree',
    { prompt: 'Which traversal of a binary search tree yields sorted order?', answer: 'In-order' },
    { prompt: '二分探索木の要素が昇順に並ぶ走査順は？', answer: '中間順（in-order）' }),
  flash('cs-f11', 'algorithm',
    { prompt: 'What must every recursive function have to stop?', answer: 'A base case' },
    { prompt: '再帰関数が停止するために必要なものは？', answer: '基底条件' }),
  flash('cs-f12', 'algorithm',
    { prompt: 'Technique that stores results of subproblems for reuse?', answer: 'Memoization' },
    { prompt: '部分問題の結果を保存して再利用する手法は？', answer: 'メモ化' }),
  problem('cs-p01', 'complexity', 1, 'multiple-choice',
    {
      prompt: 'Binary search runs on 1,000,000 sorted items. What is the maximum number of elements it examines?',
      answer: '20', choices: ['10', '20', '1,000', '500,000'],
      hint: 'Find the smallest k with 2^k > 1,000,000.',
      explanation: '2^19 = 524,288 and 2^20 = 1,048,576, so at most 20 elements are examined.',
    },
    {
      prompt: '整列済みの1,000,000件を二分探索する。調べる要素は最大で何個か。',
      answer: '20', choices: ['10', '20', '1,000', '500,000'],
      hint: '2^k > 1,000,000となる最小のkを求める。',
      explanation: '2^19 = 524,288、2^20 = 1,048,576なので、最大20個。',
    }),
  problem('cs-p02', 'sorting', 2, 'short-answer',
    {
      prompt: 'Bubble sort arranges [5, 2, 4, 1] in ascending order. How many swaps does it perform?',
      answer: '5', hint: 'Count the pairs that are in the wrong order.',
      explanation: 'Each swap removes one inversion. The inversions are (5,2), (5,4), (5,1), (2,1), (4,1).',
    },
    {
      prompt: '[5, 2, 4, 1]をバブルソートで昇順に並べる。交換は何回か。',
      answer: '5', hint: '大小が逆になっている組を数える。',
      explanation: '1回の交換で転倒が1つ減る。転倒は(5,2)、(5,4)、(5,1)、(2,1)、(4,1)の5組。',
    }),
  problem('cs-p03', 'complexity', 2, 'self-grade',
    {
      prompt: 'Solve T(n) = 2T(n/2) + n with T(1) = 1. Give the order of T(n) and justify it.',
      answer: 'Θ(n log n)', hint: 'Sum the work on each level of the recursion tree.',
      explanation: 'Each level costs n in total and there are log₂n levels, plus n leaves: n log₂n + n.',
    },
    {
      prompt: 'T(n) = 2T(n/2) + n、T(1) = 1を解き、T(n)のオーダーを理由とともに答えよ。',
      answer: 'Θ(n log n)', hint: '再帰木の各段の仕事量を足し合わせる。',
      explanation: '各段の合計はnで段数はlog₂n、葉の合計がnなので、n log₂n + n。',
    }),
  problem('cs-p04', 'graph', 3, 'self-grade',
    {
      prompt: "Give a small example where Dijkstra's algorithm fails with a negative edge, and explain why.",
      answer: 'Edges A→B (2), A→C (3), C→B (-2): B is fixed at 2, but the true distance is 1.',
      hint: 'When does the algorithm declare a distance final?',
      explanation: 'Dijkstra assumes a fixed vertex can never get shorter. A negative edge breaks that assumption.',
    },
    {
      prompt: '負の辺があるとダイクストラ法が失敗する小さな例を挙げ、理由を説明せよ。',
      answer: '辺A→B（2）、A→C（3）、C→B（-2）。Bは2で確定するが、本当の最短距離は1。',
      hint: '距離が確定するのはどの時点かを考える。',
      explanation: '確定した頂点の距離はそれ以上縮まないと仮定している。負の辺はこの仮定を崩す。',
    }),
];

const PHYSICS_CARDS: StarterCard[] = [
  flash('ph-f01', 'mechanics',
    { prompt: "State Newton's second law as an equation.", answer: 'F = ma' },
    { prompt: '運動の第2法則を式で表すと？', answer: 'F = ma' }),
  flash('ph-f02', 'mechanics',
    { prompt: 'Formula for kinetic energy?', answer: 'K = ½mv²' },
    { prompt: '運動エネルギーの公式は？', answer: 'K = ½mv²' }),
  flash('ph-f03', 'mechanics',
    { prompt: 'Gravitational potential energy near the ground?', answer: 'U = mgh' },
    { prompt: '地表付近の重力による位置エネルギーは？', answer: 'U = mgh' }),
  flash('ph-f04', 'mechanics',
    { prompt: 'Definition of momentum?', answer: 'p = mv' },
    { prompt: '運動量の定義は？', answer: 'p = mv' }),
  flash('ph-f05', 'mechanics',
    { prompt: 'What equals the change in momentum?', answer: 'Impulse', choices: ['Impulse', 'Work', 'Power', 'Torque'] },
    { prompt: '運動量の変化に等しい量は？', answer: '力積', choices: ['力積', '仕事', '仕事率', '力のモーメント'] }),
  flash('ph-f06', 'mechanics',
    { prompt: "Hooke's law for a spring?", answer: 'F = -kx' },
    { prompt: 'ばねのフックの法則は？', answer: 'F = -kx' }),
  flash('ph-f07', 'mechanics',
    { prompt: 'Centripetal acceleration at speed v and radius r?', answer: 'a = v²/r' },
    { prompt: '速さv、半径rの円運動の向心加速度は？', answer: 'a = v²/r' }),
  flash('ph-f08', 'units',
    { prompt: 'SI unit of work?', answer: 'Joule (J)', choices: ['Joule (J)', 'Newton (N)', 'Watt (W)', 'Pascal (Pa)'] },
    { prompt: '仕事のSI単位は？', answer: 'ジュール（J）', choices: ['ジュール（J）', 'ニュートン（N）', 'ワット（W）', 'パスカル（Pa）'] }),
  flash('ph-f09', 'mechanics',
    { prompt: 'Period of a mass m on a spring with constant k?', answer: 'T = 2π√(m/k)' },
    { prompt: '質量m、ばね定数kのばね振り子の周期は？', answer: 'T = 2π√(m/k)' }),
  flash('ph-f10', 'mechanics',
    { prompt: 'When is mechanical energy conserved?', answer: 'When only conservative forces do work' },
    { prompt: '力学的エネルギーが保存する条件は？', answer: '仕事をする力が保存力だけのとき' }),
  problem('ph-p01', 'kinematics', 1, 'self-grade',
    {
      prompt: 'A ball is thrown straight up at 19.6 m/s (g = 9.8 m/s², no air resistance). Find the time to the top and the maximum height.',
      answer: '2.0 s, 19.6 m', hint: 'The velocity is zero at the top.',
      explanation: 't = v₀/g = 2.0 s and h = v₀²/(2g) = 19.6 m.',
    },
    {
      prompt: '初速19.6 m/sで真上に投げた球の、最高点までの時間と高さを求めよ（g = 9.8 m/s²、空気抵抗は無視）。',
      answer: '2.0 s、19.6 m', hint: '最高点では速度が0になる。',
      explanation: 't = v₀/g = 2.0 s、h = v₀²/(2g) = 19.6 m。',
    }),
  problem('ph-p02', 'friction', 2, 'self-grade',
    {
      prompt: 'A block slides down a 30° incline with kinetic friction coefficient 0.20 (g = 9.8 m/s²). Find its acceleration.',
      answer: 'About 3.2 m/s²', hint: 'Resolve gravity along and perpendicular to the incline.',
      explanation: 'a = g(sin30° − 0.20 cos30°) = 9.8 × (0.500 − 0.173) ≈ 3.2 m/s².',
    },
    {
      prompt: '傾角30°、動摩擦係数0.20の斜面を滑り下りる物体の加速度を求めよ（g = 9.8 m/s²）。',
      answer: '約3.2 m/s²', hint: '重力を斜面に平行な成分と垂直な成分に分ける。',
      explanation: 'a = g(sin30° − 0.20 cos30°) = 9.8 × (0.500 − 0.173) ≈ 3.2 m/s²。',
    }),
  problem('ph-p03', 'collision', 2, 'multiple-choice',
    {
      prompt: 'A 2.0 kg cart at 3.0 m/s hits a 1.0 kg cart at rest and they stick together. How much kinetic energy is lost?',
      answer: '3.0 J', choices: ['0 J', '3.0 J', '6.0 J', '9.0 J'],
      hint: 'Use momentum conservation to find the final speed first.',
      explanation: 'v = 6.0/3.0 = 2.0 m/s. Kinetic energy drops from 9.0 J to 6.0 J.',
    },
    {
      prompt: '速さ3.0 m/sの2.0 kgの台車が、静止した1.0 kgの台車に衝突して一体になる。失われる運動エネルギーは？',
      answer: '3.0 J', choices: ['0 J', '3.0 J', '6.0 J', '9.0 J'],
      hint: '先に運動量保存則で衝突後の速さを求める。',
      explanation: 'v = 6.0/3.0 = 2.0 m/s。運動エネルギーは9.0 Jから6.0 Jへ減る。',
    }),
  problem('ph-p04', 'energy', 3, 'self-grade',
    {
      prompt: 'A spring (k = 200 N/m) compressed by 0.10 m launches a 0.50 kg block on a smooth floor. Find the launch speed.',
      answer: '2.0 m/s', hint: 'Elastic energy turns into kinetic energy.',
      explanation: '½kx² = ½mv² gives v = x√(k/m) = 0.10 × 20 = 2.0 m/s.',
    },
    {
      prompt: 'ばね定数200 N/mのばねを0.10 m縮め、滑らかな床の上で0.50 kgの物体を打ち出す。速さを求めよ。',
      answer: '2.0 m/s', hint: '弾性エネルギーが運動エネルギーに変わる。',
      explanation: '½kx² = ½mv²より、v = x√(k/m) = 0.10 × 20 = 2.0 m/s。',
    }),
];

const VOCAB_CARDS: StarterCard[] = [
  word('vo-01', 'to evaluate', '評価する', 'hyōka suru'),
  word('vo-02', 'assumption', '仮定', 'katei'),
  word('vo-03', 'evidence', '根拠', 'konkyo'),
  word('vo-04', 'efficient', '効率的な', 'kōritsuteki na'),
  word('vo-05', 'to verify', '検証する', 'kenshō suru'),
  word('vo-06', 'constraint', '制約', 'seiyaku'),
  word('vo-07', 'to estimate', '見積もる', 'mitsumoru'),
  word('vo-08', 'consistent', '一貫した', 'ikkan shita'),
  word('vo-09', 'to infer', '推論する', 'suiron suru'),
  word('vo-10', 'trade-off', '二律背反', 'niritsu haihan'),
  word('vo-11', 'approximate', 'おおよその', 'ōyoso no'),
  word('vo-12', 'to summarize', '要約する', 'yōyaku suru'),
];

const STARTER_DECKS: StarterDeck[] = [
  {
    id: 'starter-cs',
    title: { en: 'CS Algorithms & Data Structures', ja: 'CSアルゴリズム＆データ構造' },
    description: { en: 'Core facts and four deep problems', ja: '基本事項と演習4問' },
    cards: CS_CARDS,
  },
  {
    id: 'starter-physics',
    title: { en: 'University Physics: Mechanics', ja: '大学物理・力学基礎' },
    description: { en: 'Formulas and four calculation problems', ja: '公式と計算問題4問' },
    cards: PHYSICS_CARDS,
  },
  {
    id: 'starter-vocab',
    title: { en: 'Core Japanese–English Vocabulary', ja: '日英コア語彙・表現' },
    description: { en: 'Twelve academic words', ja: '学術でよく使う12語' },
    cards: VOCAB_CARDS,
  },
];

export function createStarterContent(language: Language, now: Date): { decks: Deck[]; cards: StudyCard[] } {
  const createdAt = now.toISOString();
  return {
    decks: STARTER_DECKS.map((d) => ({
      id: d.id,
      title: d.title[language],
      description: d.description[language],
      language: 'bilingual',
      isStarter: true,
      createdAt,
    })),
    cards: STARTER_DECKS.flatMap((d) =>
      d.cards.map((c) => ({
        id: c.id,
        deckId: d.id,
        cardType: c.cardType,
        answerMode: c.answerMode,
        difficultyTier: c.difficultyTier,
        tags: [...c.tags],
        ...c.text[language],
        fsrs: createFsrsData(now),
        createdAt,
      })),
    ),
  };
}

// 言語切替時にビルトイン教材の文章だけを差し替え、FSRSの学習状態は残す。
// ユーザーが編集したカードは対象外
export function localizeStarterContent<T extends { decks: Deck[]; cards: StudyCard[] }>(
  data: T,
  language: Language,
): T {
  const decks = new Map(STARTER_DECKS.map((d) => [d.id, d]));
  const cards = new Map(STARTER_DECKS.flatMap((d) => d.cards).map((c) => [c.id, c]));
  return {
    ...data,
    decks: data.decks.map((deck) => {
      const source = deck.isStarter ? decks.get(deck.id) : undefined;
      return source
        ? { ...deck, title: source.title[language], description: source.description[language] }
        : deck;
    }),
    cards: data.cards.map((card) => {
      const source = card.edited ? undefined : cards.get(card.id);
      return source ? { ...card, ...source.text[language] } : card;
    }),
  };
}
