import type { AnswerMode, CardDraft, CardType } from '../types/card';
import type { Language } from '../types/settings';

export type DemoTopic = 'cs' | 'physics';

const card = (
  cardType: CardType,
  answerMode: AnswerMode,
  difficultyTier: 1 | 2 | 3,
  tag: string,
  prompt: string,
  answer: string,
  hint: string,
  explanation: string,
  choices?: string[],
): CardDraft => ({ cardType, answerMode, difficultyTier, tags: [tag], prompt, answer, hint, explanation, choices });

// APIキーなしで体験するための、事前に用意した講義ノートと生成結果
export const DEMO_CONTENT: Record<DemoTopic, Record<Language, { notes: string; cards: CardDraft[] }>> = {
  cs: {
    en: {
      notes: `Lecture 7: Heaps and heapsort
- A binary heap is a complete binary tree stored in an array.
- In a max-heap every parent is >= its children.
- For index i (0-based), the children are 2i+1 and 2i+2.
- Insert and extract-max take O(log n) because they follow one root-to-leaf path.
- Building a heap bottom-up takes O(n). Heapsort takes O(n log n) in place.`,
      cards: [
        card('flashcard', 'self-grade', 1, 'heap', 'What property does every parent in a max-heap satisfy?', 'It is greater than or equal to its children', 'Think about what "max" means at the root.', 'The rule applies to every parent, so the root holds the maximum.'),
        card('flashcard', 'multiple-choice', 1, 'heap', 'In a 0-based array heap, what is the left child of index i?', '2i+1', 'Check the root at index 0.', 'The root 0 has children 1 and 2, which gives 2i+1 and 2i+2.', ['2i', '2i+1', '2i+2', 'i/2']),
        card('flashcard', 'short-answer', 1, 'complexity', 'Time complexity of building a heap bottom-up?', 'O(n)', 'It is faster than inserting one by one.', 'Most nodes are near the leaves and move only a short distance.'),
        card('problem', 'self-grade', 2, 'complexity', 'Explain why heapsort runs in O(n log n) time.', 'O(n) to build, then n extractions of O(log n) each', 'Split the algorithm into two phases.', 'Build the heap in O(n). Each of the n extract-max operations walks a path of length O(log n).'),
        card('problem', 'short-answer', 2, 'heap', 'How many edges are on the longest root-to-leaf path of a heap with 1000 elements?', '9', 'The height is floor(log2 n).', '2^9 = 512 <= 1000 < 1024 = 2^10, so the height is 9.'),
      ],
    },
    ja: {
      notes: `第7回：ヒープとヒープソート
・二分ヒープは、配列に格納する完全二分木である。
・最大ヒープでは、すべての親が子以上の値を持つ。
・添字i（0始まり）の子は2i+1と2i+2。
・挿入と最大値の取り出しは、根から葉までの1本の道をたどるのでO(log n)。
・下から組み上げる構築はO(n)。ヒープソートは追加配列なしでO(n log n)。`,
      cards: [
        card('flashcard', 'self-grade', 1, 'heap', '最大ヒープのすべての親が満たす性質は？', '子以上の値を持つ', '根に何が来るかを考える。', 'すべての親で成り立つので、根が最大値になる。'),
        card('flashcard', 'multiple-choice', 1, 'heap', '0始まりの配列ヒープで、添字iの左の子は？', '2i+1', '添字0の根で確かめる。', '根0の子は1と2なので、2i+1と2i+2になる。', ['2i', '2i+1', '2i+2', 'i/2']),
        card('flashcard', 'short-answer', 1, 'complexity', '下から組み上げるヒープ構築の時間計算量は？', 'O(n)', '1個ずつ挿入するより速い。', '多くの節点は葉の近くにあり、移動距離が短い。'),
        card('problem', 'self-grade', 2, 'complexity', 'ヒープソートがO(n log n)になる理由を説明せよ。', '構築がO(n)、O(log n)の取り出しをn回行う', '処理を2段階に分ける。', 'O(n)でヒープを作り、最大値の取り出しをn回行う。1回は長さO(log n)の道をたどる。'),
        card('problem', 'short-answer', 2, 'heap', '要素1000個のヒープで、根から葉までの最長の辺の数は？', '9', '高さはlog2 nの切り捨て。', '2^9 = 512 <= 1000 < 1024 = 2^10なので、高さは9。'),
      ],
    },
  },
  physics: {
    en: {
      notes: `Lecture 4: Work and energy
- Work by a constant force: W = F d cos(theta).
- Work-energy theorem: net work equals the change in kinetic energy, K = (1/2)mv^2.
- With only conservative forces, K + U is constant.
- Near the ground U = mgh. Power is P = W / t.`,
      cards: [
        card('flashcard', 'self-grade', 1, 'work', 'Work done by a constant force at angle θ to the displacement?', 'W = Fd cos θ', 'Only one component of the force does work.', 'F cos θ is the component along the displacement.'),
        card('flashcard', 'multiple-choice', 1, 'energy', 'Net work on a body equals the change in which quantity?', 'Kinetic energy', 'This is the work-energy theorem.', 'W_net = ΔK follows from integrating F = ma over distance.', ['Momentum', 'Kinetic energy', 'Power', 'Potential energy']),
        card('flashcard', 'short-answer', 1, 'power', 'SI unit of power (name)?', 'watt', 'One joule per second.', 'P = W/t, so the unit is J/s, called the watt.'),
        card('problem', 'short-answer', 1, 'work', 'A 10 N force pushes a box 3.0 m along the force. How many joules of work is done?', '30', 'The angle is zero.', 'W = Fd = 10 × 3.0 = 30 J.'),
        card('problem', 'self-grade', 2, 'energy', 'A ball falls from rest through 5.0 m (g = 9.8 m/s²). Find its speed using energy.', 'About 9.9 m/s', 'Potential energy turns into kinetic energy.', 'mgh = (1/2)mv² gives v = √(2gh) = √98 ≈ 9.9 m/s.'),
      ],
    },
    ja: {
      notes: `第4回：仕事とエネルギー
・一定の力がする仕事は W = F d cosθ。
・仕事と運動エネルギーの定理：合力の仕事は運動エネルギー K = (1/2)mv^2 の変化に等しい。
・保存力だけが仕事をするとき、K + U は一定。
・地表付近では U = mgh。仕事率は P = W / t。`,
      cards: [
        card('flashcard', 'self-grade', 1, 'work', '変位と角θをなす一定の力がする仕事は？', 'W = Fd cos θ', '力の一方の成分だけが仕事をする。', 'F cos θが変位方向の成分。'),
        card('flashcard', 'multiple-choice', 1, 'energy', '合力の仕事は、何の変化に等しい？', '運動エネルギー', '仕事と運動エネルギーの定理。', 'F = maを距離で積分するとW = ΔKになる。', ['運動量', '運動エネルギー', '仕事率', '位置エネルギー']),
        card('flashcard', 'short-answer', 1, 'power', '仕事率のSI単位の名前は？', 'ワット', '1秒あたり1ジュール。', 'P = W/tなので単位はJ/s、これをワットと呼ぶ。'),
        card('problem', 'short-answer', 1, 'work', '10 Nの力で箱を力の向きに3.0 m押した。仕事は何J？', '30', '角度は0。', 'W = Fd = 10 × 3.0 = 30 J。'),
        card('problem', 'self-grade', 2, 'energy', '静止した球が5.0 m落下する（g = 9.8 m/s²）。速さをエネルギーから求めよ。', '約9.9 m/s', '位置エネルギーが運動エネルギーに変わる。', 'mgh = (1/2)mv²より、v = √(2gh) = √98 ≈ 9.9 m/s。'),
      ],
    },
  },
};

export const DEMO_HINT: Record<Language, string> = {
  en: 'Start by writing down what is given and what is asked. Which definition or formula connects them?',
  ja: 'まず、与えられたものと求めるものを書き出す。2つをつなぐ定義や公式はどれか。',
};

export const DEMO_EXPLAIN: Record<Language, string> = {
  en: 'Compare your reasoning with the correct answer one step at a time, and note the first step that differs.',
  ja: '自分の考えと正解を1段階ずつ比べ、最初に食い違った段階を確かめる。',
};
