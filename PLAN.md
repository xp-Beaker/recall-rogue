# RecallRogue実装計画書（Ryze Hackathon 2026）

## 1. プロジェクト概要

- **プロジェクト名**：RecallRogue
- **タグライン（EN）**：*Study because you want to play, not because a streak threatens you.*
- **解決する課題**：既存の学習アプリ（Duolingo等）は連続日数（Streak）やリーグの義務感で継続させており、学習そのものが単調な作業になりやすい。またAnkiは暗記には強いがゲーム性がなく、大学の計算・記述問題のような熟考を要する演習に向かない。
- **解決アプローチ**：ローグライク・オートバトラーの面白さを核に、「速答の暗記」と「熟考の問題演習」の2モードを1人のキャラクター成長でつなぐ。暗記でキャラを鍛えるほど問題演習の制限時間（耐久時間）が伸びる循環を作り、「ゲームを遊びたいから勉強する」内発的動機を実現する。
- **応募テーマ（全3テーマへオプトイン）**：
  1. **AI in Education**：ノート・講義資料からのカード／問題自動生成＋ソクラテス式ヒント・誤答解説（Gemini API BYOK＋キー未設定時のデモモード）
  2. **Student Wellbeing and Productivity**：連続日数ペナルティ廃止、1日上限つきの育成資源（Insight Shards）＋休んだ日の繰り越し備蓄（Overflow Reserve）、1ラン5分のセッション区切り、25分休憩リマインダー
  3. **Accessible Education**：フルキーボード完結操作、Web Speech API読み上げ（日英）、高コントラスト＆色覚配慮、アニメーション軽減、フォントサイズ切替、演習タイマー速度調整（Zenモード）
- **締切**：2026-12-18 16:45（JST）
- **制作体制**：Geminiで計画（本ファイル）→ Claude Codeで実装 → 節目ごとにGeminiでレビュー

---

## 2. 審査基準（100点）への対応戦略

| 審査項目 | 配点 | RecallRogueの勝ち筋 |
| --- | --- | --- |
| **Impact（影響）** | 25点 | 既存の暗記（Anki）と熟考演習の両方を1つの学習ループへ統合。FSRS間隔反復で実効性を担保しつつ、連続日数の罪悪感を排した健全な習慣設計を提示する |
| **Technical Execution（技術的完成度）** | 25点 | FSRS間隔反復アルゴリズム、リアルタイム・オートバトラーと耐久タイマーの2戦闘エンジン、Anki互換CSV/TSVインポート、Gemini API連携、PWAオフライン動作、日英i18nを破綻なく動かす |
| **Innovation（革新性）** | 20点 | 「暗記＝リアルタイム支援」「問題演習＝キャラHPが制限時間になり恒久強化を獲得」「暗記での育成が演習の耐久時間へ直結」という独自の2モード連携 |
| **Design & UX** | 15点 | SVGキャラ・ダメージ演出・Web Audio効果音で触って気持ちいい手触り。ログイン不要で開いて10秒で戦闘に入れる導線と、アクセシビリティ設定の1クリック切替 |
| **Presentation & Demo** | 15点 | 3分動画で「Duolingoの課題→暗記バトル→キャラ強化→問題演習の耐久戦→AIカード生成→アクセシビリティ＆Wellbeing」を一気に見せる |

---

## 3. コアゲーム設計（2モード連携とバランス）

### 3.1：共通キャラクターステータス（永続保存）

- `level`, `xp`
- `gold`（通常資源・上限なし）：暗記バトルや問題演習でいつでも入手でき、通常の恒久強化（武器・防具・ステータス一括強化`+1 / +10 / MAX`）に使う
- `insightShards`（洞察の欠片・**1日獲得上限30個**）：特殊レリック（Mythic／Legend）確定解放・ヒーロークラス解放・特殊必殺技解放などの**特殊な用途専用**に使う希少資源
- `maxHp`（初期100）：問題演習モードの耐久時間に直結する最重要ステータス
- `atk`（初期15）：暗記モード・問題演習の攻撃力
- `def`（初期5）：敵ダメージ軽減（問題演習の耐久時間を伸ばす）
- `critChance`（初期0.10）、`critMultiplier`（初期`2.0`＝200%）、`goldMultiplier`（初期`1.0`＝100%）
- `relicLevels`（ローグウィズデッド参考の重複スタック制）：宝箱ドロップやForgeで同じレリックを重ねるほどLvが上がり、乗算・大倍率（`+80%`、`+120%`、`+250%`等）でインフレする
- **桁インフレ表記**：数値が大きくなったら`1.2K`・`45.8K`・`3.4M`・`1.2B`の短縮表記（`formatNumber`）で気持ちよくインフレを見せる
- **毎日やる動機とWellbeingの両立（日次上限資源＋100%繰り越し備蓄）**：
  - **日次上限（1日30 Shards）**：暗記カードの回答で`+2`、Deep Siege撃破で`+10`を獲得する（約5～10分の学習で満額到達）。期限前・期限後を問わず報酬は常に同一とし、試験前の先取り演習もそのまま楽しめる。上限後も通常のGold・XPとFSRS学習は制限なく続けられる。
  - **連続日数ペナルティ廃止＋100%繰り越し備蓄（Overflow Reserve）**：休んだ日があってもリセットや罰則は一切ない。未ログイン日の未獲得分は**100%そのまま**（最大90 Shards＝3日分）備蓄プールへ自動で溜まり、復帰時の学習で損なく全額回収できる。

### 3.2：モード1：Flashcard Rush（暗記モード・リアルタイムオートバトラー支援）

- **対象教材**：単語、公式、定義、一問一答など数秒で答えられるカード（`cardType: 'flashcard'`）。
- **戦闘ループ**：
  - ヒーローと敵が1.6秒ごとに自動で通常攻撃を打ち合う（`requestAnimationFrame`または100msティック）。一時停止（`P`キー）可能。
  - 画面下部のカードUIでFSRS順に出題される暗記カードへ回答する（フリップ＋4段階自己評価 `Again / Hard / Good / Easy`、または4択・短答入力）。
- **回答の戦闘反映（偽証を防ぐ誘因設計）**：
  - **自己評価カード（フリップ＋`Again / Hard / Good / Easy`）**：どの評価を選んでも**戦闘効果と報酬（Knowledge Strike発動：`ATK × 倍率`、必殺ゲージ`+25%`、Flowコンボ`+5%`・上限`+50%`、XP・Shards）を完全に同一**にする。評価ボタンはFSRSの次回復習間隔だけを決める純粋な入力にし、ボスを倒すために嘘の`Easy`を押す動機をなくす。`Again`を選んだカードはヒントを表示して2枚後に短期再出題キューへ入れる。
  - **客観判定カード（4択・短答）**：システムが正誤を判定できるため、正答でKnowledge Strike、誤答でヒント表示＋小シールド（`DEF × 2`）とする。
  - 必殺ゲージ100%で**Eureka Burst**（大ダメージ＋HP20%回復）を自動または`U`キーで発動。
- **インフレ型ステージ進行と過去ステージ周回**：
  - 無限にインフレするステージ制（Stage 1, 2, 3...、指数スケーリング）。解放済みステージ（`1～maxUnlockedRushStage`）から**前のステージを自由に選択して周回**できる。
  - 1ステージ＝3ウェーブ（雑魚2体＋ステージボス1体、目安1～3分）。ボス撃破で**レリック宝箱ドロップ**＋次ステージ解放。
  - **序盤→周回フェーズの成長カーブ**：**Stage 1～10**は獲得Goldを全額強化へ回せば**1回で次ステージを突破できる**爽快インフレ設計にし、宝箱でレア／特殊レリックを上振れ引きすれば数ステージまとめて駆け上がれるようにする。**Stage 11以降**から敵の伸びが急になり、前のステージを複数回周回してGoldとレリック重複を重ねる手応えを生む。
  - ステージクリア後は「次ステージへ」「同じステージを周回」「Forgeで強化」「休憩して保存」を選べる。
- **抜け道対策と出題順**：
  - 期限前・期限後（Due / New / Practice）を問わず、**ダメージ・XP・Gold・Insight Shardsは常に同一**とする（試験前の先取り勉強や追加演習で損をさせない）。
  - FSRSは「復習期限が近いカードを優先して出題する順番」と「定着率（Stability）の可視化」を担う。
  - 問題表示から0.3秒間はカード出現演出として回答・めくりボタンおよびキーボード入力を無効化し、誤連打と空連打をUI側で防ぐ（動き軽減ON時もフェードのみで0.3秒ロックは維持）。特殊資源の無限周回は1日30 Shardsの上限で制御する。

### 3.3：モード2：Deep Siege（問題演習モード・複数問HP制限時間＆執念の一撃）

- **対象教材**：数学の証明、物理の計算、アルゴリズム考察など30秒～数分かかる問題（`cardType: 'problem'`）。
- **戦闘ループ（複数問通しでHP＝制限時間）**：
  - Flashcard Rushと同様にインフレステージ制（`1～maxUnlockedSiegeStage`、前のステージを自由に選択して周回可能）。
  - **1回の出撃＝複数問を連続して戦う**（1問ごとにHPは回復しない）。出撃中、ステージボスが一定間隔でヒーローを攻撃し、**ヒーローのHPが0になるまでが複数問を通した制限時間**になる。
  - 1秒あたりの実質被ダメージ：`effectiveDps = Math.max(1.2, bossAtk - hero.def * 0.6) * timerSpeedMultiplier`
  - 暗記モードや周回で`maxHp`と`def`を育てるほど、より多くの問題を解き切る耐久時間が伸びる。アクセシビリティ設定で`timerSpeedMultiplier`（`1.0x / 0.5x Zen`）を選べる。
- **解答形式（2方式を問題ごとに選択可能）**：
  - **自己採点式**：紙や画面内メモ欄で解き、「解答を確認」を押して解説と照合し、`Solved / Partial / Again`を自己判定する。
  - **選択・短答式**：選択肢または文字列一致で自動判定する。
- **勝敗・執念の一撃・報酬（偽証を防ぐ設計）**：
  - **HP残存中に1問解き切る**：自己採点式は評価（`Solved / Partial / Again`）にかかわらず、選択・短答式は正答で**Breakthrough Attack**が発動し、ボスへ大ダメージを与える（自己評価はFSRSの次回復習間隔と苦手記録のみに反映し、偽証の動機をなくす）。ボスHPを0にすれば**ステージ勝利（次ステージ解放＋クリア報酬＋撃破報酬＋宝箱＋恒久強化3択）**。ボスが残っていればそのまま次の問題へ進む。
  - **HPが0になっても強制終了しない（執念の一撃）**：HPが0になった瞬間に解いていた1問だけは、**そのまま最後まで解き切ることで「執念の一撃（Last Stand Attack）」として攻撃できる**。
  - **執念の一撃でボスを倒した場合**：**ステージ勝利（次ステージ解放・クリア扱い）にはならない**が、**その敵の撃破報酬（Gold・XP・レリック宝箱）は満額獲得できる**。敗北で終わっても無駄にならず、得た報酬で強化して再挑戦できる。

---

## 4. 機能仕様

### 4.1：教材管理・インポート

- **ビルトイン初期デッキ（日英両対応・開いて即遊べる）**：
  1. CSアルゴリズム＆データ構造（Flashcard 12枚＋Deep Problem 4問）
  2. 大学物理・力学基礎（Flashcard 10枚＋Deep Problem 4問）
  3. 日英コア語彙・表現（Flashcard 12枚）
- **手動作成・編集**：デッキ追加、カード追加（`flashcard` / `problem`切替、問題文、解答、ヒント、解説、4択オプション、タグ）。
- **CSV / TSV（Ankiエクスポート形式）インポート**：ファイル選択またはテキスト貼り付けで一括取り込み（区切り文字自動判別、プレビュー付き）。
- **JSONバックアップ**：全データ（デッキ・FSRS状態・ヒーロー成長）のエクスポート／インポート。

### 4.2：AI機能（Gemini API BYOK＋デモモード）

- **エンドポイント**：ブラウザから直接Gemini REST API（`gemini-2.5-flash`）を呼び出す。APIキーは`localStorage`のみに保存し、外部サーバーへ送信しない。
- **AIデッキ生成**：講義ノートや教科書テキストを貼り付けると、暗記カードと問題演習をJSONスキーマ指定で自動生成し、プレビュー確認後にデッキへ保存する。
- **AIヒント＆誤答解説**：戦闘中や復習時に「1ステップヒント（答えを直接言わない）」「なぜ間違えたかの解説」を生成する。
- **AIデモモード（キー未設定時）**：APIキーを入力していない審査員でも「Demoモードで試す」を押すと、事前用意した講義ノート例から擬似ストリーミングでカード生成・AIヒントの全UIフローを体験できる。

### 4.3：アクセシビリティ（Accessible Education）

- **キーボード完結**：`Space`（カードめくり／解答表示）、`1～4`（評価・選択肢）、`H`（ヒント）、`U`（必殺技）、`P`（戦闘一時停止）、`R`（読み上げ）。画面上にショートカットガイドを表示する。
- **音声読み上げ（Web Speech API）**：問題文・解答を現在の言語（`en-US` / `ja-JP`）に合わせて読み上げ。自動読み上げON/OFFと再生速度調整。
- **視覚・認知サポート（ヘッダーから1クリック開閉）**：
  - 高コントラストテーマ（WCAG AAA水準）
  - 色覚配慮（HP・レア度・FSRS評価に必ずアイコンとラベルを併記）
  - アニメーション軽減（`prefers-reduced-motion`自動検出＋手動トグル）
  - 文字サイズ拡大（`100% / 115% / 130%`）と読みやすいフォント切替
  - Siegeタイマー速度調整（`1.0x / 0.5x Zen`）

### 4.4：日英切り替え（i18n）

- 初期言語はブラウザ言語から判定し、ヘッダーのトグル（`EN / JA`）で即時切り替え可能（デモ公開時のデフォルトは英語、URLパラメータ`?lang=en` / `?lang=ja`にも対応）。
- UI文言は`src/i18n/en.ts`と`src/i18n/ja.ts`へ完全分離し、ハードコード日本語・英語を混ぜない。

---

## 5. 詳細設計（データ型・画面遷移・初期バランス）

### 5.1：主要データ型（`src/types/`）

永続化（`localStorage`）とFSRS連携の土台となる型をここで固定する。`schemaVersion`を持たせ、破壊的変更時のマイグレーションに備える。

```ts
export type CardType = 'flashcard' | 'problem';
export type AnswerMode = 'self-grade' | 'multiple-choice' | 'short-answer';
export type Language = 'en' | 'ja';

export interface LocalizedText {
  en: string;
  ja: string;
}

export interface FSRSData {
  due: string;            // ISO文字列（ts-fsrsのCard.due）
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: 0 | 1 | 2 | 3;   // New | Learning | Review | Relearning
  last_review?: string;
}

export interface StudyCard {
  id: string;
  deckId: string;
  cardType: CardType;
  answerMode: AnswerMode;
  prompt: string;               // 問題文
  answer: string;               // 正解・解答例
  choices?: string[];           // multiple-choice用（4択）
  hint?: string;                // 1ステップヒント
  explanation?: string;         // 解説
  difficultyTier: 1 | 2 | 3;    // Deep Siegeの敵強度に対応
  tags: string[];
  fsrs: FSRSData;
  createdAt: string;
}

export interface Deck {
  id: string;
  title: string;
  description: string;
  language: Language | 'bilingual';
  isStarter?: boolean;
  createdAt: string;
}

export type RelicRarity = 'common' | 'rare' | 'epic' | 'legend' | 'mythic';

export interface HeroState {
  level: number;
  xp: number;
  xpToNext: number;
  gold: number;                 // 通常強化（武器・防具・ステ一括強化）用、上限なし
  insightShards: number;        // 特殊解放（Mythicレリック・クラス・特殊技）専用の日次上限資源
  dailyShardsEarned: number;    // 当日の獲得量（上限30）
  dailyShardsDate: string;      // 最終獲得日（YYYY-MM-DD、日付切替でリセット）
  reserveShards: number;        // 未ログイン日の100%繰り越し備蓄（上限90＝3日分）
  maxHp: number;                // 初期100
  atk: number;                  // 初期15
  def: number;                  // 初期5
  critChance: number;           // 初期0.10
  critMultiplier: number;       // 初期2.0（200%）
  goldMultiplier: number;       // 初期1.0（100%）
  relicLevels: Record<string, number>; // 重複スタックLv（ローグウィズデッド風）
  unlockedClasses: string[];    // Insight Shardsで解放するヒーロークラス
  activeClassId: string;        // 現在のクラス（初期: 'scholar'）
  weaponTier: number;           // Goldでの恒久武器強化段階（初期0）
  armorTier: number;            // Goldでの恒久防具強化段階（初期0）
  maxUnlockedRushStage: number; // Flashcard Rushの解放済み最大ステージ（初期1）
  selectedRushStage: number;    // 周回選択中のステージ（初期1）
  maxUnlockedSiegeStage: number;// Deep Siegeの解放済み最大ステージ（初期1）
  selectedSiegeStage: number;   // 周回選択中のステージ（初期1）
  siegeClears: number;
  runsCompleted: number;
  lastActiveDate?: string;      // 繰り越し備蓄計算用（YYYY-MM-DD）
}

export interface AccessibilitySettings {
  highContrast: boolean;
  reducedMotion: boolean;
  dyslexiaFont: boolean;
  fontScale: 1 | 1.15 | 1.3;
  ttsEnabled: boolean;
  ttsRate: number;              // 0.8～1.4
  siegeTimerSpeed: 1 | 0.5;     // 0.5はZenモード
  muted: boolean;
}

export interface AppStorage {
  schemaVersion: 1;
  language: Language;
  apiKey?: string;              // Gemini BYOK（端末内のみ）
  hero: HeroState;
  decks: Deck[];
  cards: StudyCard[];
  accessibility: AccessibilitySettings;
}
```

### 5.2：画面構成と遷移

常設ヘッダーの下に5タブ構成のメイン領域を置く。すべての戦闘画面でログイン画面を挟まず即開始できる。

- **常設ヘッダー**：アプリロゴ／ヒーロー要約（Lv・HP・ATK・DEF・本日のShardsゲージ`0/30`）／ナビタブ／`EN・JA`切替／アクセシビリティボタン（ドロワー開閉）／効果音ミュート
- **1. Home（拠点・ハブ）**：
  - 本日の復習待ち枚数（Flashcard件数・Deep Problem件数）、本日のInsight Shards進捗バー（`earned/30`＋備蓄プール残量）、**Forge（鍛冶場：Goldでの通常強化＋Shardsでの特殊解放モーダル）**ボタンを表示
  - 2つの大きな開始カード：「Flashcard Rushを始める（暗記支援）」「Deep Siegeへ挑む（問題演習）」
  - デッキ選択ドロップダウン（全デッキ統合または個別デッキ）
- **2. Flashcard Rush（暗記バトル画面）**：
  - 上段：ステージ選択セレクタ（`Stage 1～maxUnlocked`を自由に切替）＋3ウェーブ進行バー＋SVGバトルアリーナ（ヒーロー・敵・HPバー・桁短縮ダメージ演出・シールド・必殺ゲージ・コンボ・一時停止`P`）
  - 下段：暗記カード領域（0.3秒出現ロック・問題文・読み上げ`R`・ヒント`H`・フリップ`Space`・4段階評価`1～4`または4択）
  - 遷移：ボス撃破→宝箱ドロップ（レリックLvアップ演出）＆次ステージ解放→「次ステージ」「同ステージ周回」「Forge強化」「休憩」／敗北→獲得済みGold・宝箱を保持してリザルトへ
- **3. Deep Siege（問題演習画面）**：
  - 上段：ステージ選択セレクタ（`Stage 1～maxUnlocked`）＋Siege Bossアリーナ（ボスHPバー＋ヒーロー残りHPバー＆推定残り秒数＋一時停止`P`＋Zen速度切替）
  - 下段：問題文（複数問通し進行）＋折り畳みメモ欄（Scratchpad）＋AIヒントボタン＋「解答を確認（または回答送信）」ボタン
  - 遷移：HP残存中に解き切る→Breakthrough Attack（ボス撃破でステージ勝利＆次ステージ解放＆宝箱＋恒久強化3択、残存時は次の問題へ）／HP0→「執念の一撃（Last Stand）」モードへ移行し、現在解いている1問を解き切って攻撃（倒してもステージ勝利にはならないが撃破報酬と宝箱は満額獲得）
- **4. Decks & AI（教材管理画面）**：
  - デッキ一覧（カード枚数・Due枚数・タイプ内訳）
  - カード一覧＆作成・編集モーダル（`flashcard` / `problem`切替）
  - **AIデッキ生成モーダル**：テキスト貼り付け→Gemini API（またはキー未設定時はDemoモード）で暗記＋問題を同時生成→プレビュー選択して保存
  - **インポート／エクスポートモーダル**：Anki互換CSV/TSV読込、JSON全バックアップ入出力
- **5. Stats & Wellbeing（成長と定着画面）**：
  - ヒーロー詳細ステータス・所持レリック一覧
  - FSRS定着率サマリー（New / Learning / Review割合、平均Stability、今後の復習予定）
  - 連続日数ペナルティを使わない設計方針のミニカードと休憩記録

### 5.3：インフレステージ・レリック（ローグウィズデッド参考）・Forgeバランス表

#### インフレ型ステージスケーリング（Stage `S`＝1, 2, 3...、前のステージ選択周回可）

- **Flashcard Rush（1ステージ＝雑魚2体＋ボス1体）**：
  - **Stage 1～10（爽快インフレ帯）**：1周の報酬Goldを全額Forge強化へ回せば次ステージを1回で突破できる倍率（HP`×1.65^(S-1)`、ATK`×1.40^(S-1)`、Gold`×1.70^(S-1)`）に設定。レリック運が良ければ（大倍率・神話級ドロップ）強化を待たずにガンガン先へ進める。
  - **Stage 11以降（周回インフレ帯）**：指数インフレを強め（HP`×2.3^(S-10)`、ATK`×1.85^(S-10)`、Gold`×2.0^(S-10)`）、前ステージを複数回周回してGold強化とレリック重複を重ねる手応えを生む。

| Stage | ボス名（EN / JA） | ボスHP | ボスATK | 撃破Gold目安 | 突破目安 |
| --- | --- | --- | --- | --- | --- |
| 1 | Memory Slime King / 記憶スライム王 | 140 | 8 | 120 | 初期装備で1回突破 |
| 3 | Echo Bat Baron / 残響バット男爵 | 380 | 16 | 350 | 全額強化で1回突破（レリック上振れなら余裕） |
| 5 | Amnesia Wyrm / 健忘ワーム | 1.04K | 31 | 1.0K | 全額強化で1回突破（レアレリックで連勝可） |
| 10 | Chronos Sphinx / 忘却のスフィンクス | 12.7K | 165 | 14.2K | 序盤の集大成（全額強化＋レリックで1回突破） |
| 11以降 | 無限インフレ（指数スケーリング） | `12.7K × 2.3^(S-10)` | `165 × 1.85^(S-10)` | `14.2K × 2.0^(S-10)` | 前ステージ周回＋重複・神話レリックで桁インフレ突破 |

- **Deep Siege（複数問通し耐久戦・ステージ選択周回可）**：
  - ボスHPは「複数問（目安2～4問）解き切って倒す」量に設定。HP0でも現在解いている1問を解き切れば「執念の一撃」が発動し、倒せば撃破報酬（Gold・XP・宝箱）は満額獲得できる（ステージ解放はHP残存勝利時のみ）。
  - Stage 1ボス（Bronze Gatekeeper）：`HP 180`（約2問で撃破）、`bossAtk 4.5`（Lv.1で約65秒耐える）。Stage 2以降はHP`×2.0`、bossAtk`×1.35`、Gold`×1.9`でインフレ。

#### ローグウィズデッド参考レリック一覧（大きめ倍率＋重複スタック＋特殊レリック）

宝箱ドロップで重複取得すると`Lv.1 → Lv.2 → ...`とスタックし、乗算・大倍率で数字が跳ね上がる。

| ID | レア度 | 名称（EN / JA） | 効果（1Lvあたり／特殊効果） |
| --- | --- | --- | --- |
| `titan_blade` | Common | Titan Blade / 巨人の剣 | `ATK +80%`（重複スタック可） |
| `aegis_heart` | Common | Aegis Heart / イージスの心臓 | `MaxHP +100%`（重複スタック可・演習耐久時間を大幅延長） |
| `iron_bastion` | Common | Iron Bastion / 鉄壁の砦 | `DEF +80%`（重複スタック可） |
| `midas_coin` | Rare | Midas Coin / ミダスの金貨 | `獲得Gold +120%`（重複スタック可） |
| `fatal_lens` | Rare | Fatal Lens / 必殺の魔眼 | `クリティカル率 +10%`＆`クリティカル倍率 +150%` |
| `combo_surge` | Epic | Combo Surge / 連鎖の嵐 | `Knowledge Strike倍率 +100%`＆`コンボ上限 +50%` |
| `last_stand_brand` | Legend | Last Stand Brand / 執念の刻印 | Deep SiegeのHP0「執念の一撃」ダメージ`300%`＆撃破報酬`+100%` |
| `twin_chest_key` | Legend | Twin Chest Key / 双子宝箱の鍵 | ボス撃破時に`35%`の確率でレリック宝箱が2個ドロップ |
| `eternal_feather` | Legend | Eternal Feather / 永遠の羽 | 備蓄プール回収効率`+100%`＆出撃時シールド`MaxHPの50%` |
| `phoenix_oath` | Mythic | Phoenix Oath / 不死鳥の誓い | Deep SiegeでHP0時、1出撃につき1回だけ`HP40%`で復活（通常勝利を継続） |
| `greed_crown` | Mythic | Greed Crown / 貪欲の王冠 | `獲得Gold +250%`＆宝箱レア率`+50%`（代わりに敵ATK`+25%`） |
| `lightning_codex` | Mythic | Lightning Codex / 雷鳴の魔導書 | 5回回答ごとに全体雷撃（`ATK × 800%`）が自動発動 |

#### 資源の役割分離（Gold vs Insight Shards）とForge（鍛冶場）

- **Gold（いつでも稼げる通常資源・上限なし）**：
  - 消費先：武器強化（`ATK +25%`ずつ成長）、防具強化（`MaxHP +30% & DEF +25%`ずつ成長）、クリティカル強化。`+1 / +10 / MAX`の一括強化ボタンを備える。
- **Insight Shards（1日獲得上限30個・特殊用途専用）**：
  - 獲得量：Flashcard Rushの回答`+2`、Deep Siege撃破`+10`（期限前・期限後で報酬は変えない）。ローカル日付`YYYY-MM-DD`切替で日次上限リセット
  - **100%繰り越し備蓄**：ログインしなかった日数`× 30 Shards`を100%自動加算（上限`90 Shards`＝3日分）。復帰後の正答・撃破時に通常獲得と同額を備蓄から同時回収する
  - 消費先（特殊解放のみ）：特殊レリック（Legend／Mythic）の確定解放（30～45 Shards）、ヒーロークラス解放（60 Shards）、特殊必殺技スタイル解放（45 Shards）

---

## 6. 技術スタックとディレクトリ構成

- **フレームワーク**：Vite＋React 19＋TypeScript（strict）
- **スタイリング**：Tailwind CSS v4（CSS変数で通常テーマ／高コントラストテーマを切替）
- **状態管理＆永続化**：Zustand（またはReact Context＋useReducer）＋`localStorage`（データ増大に備え保存層を`src/storage/`へ抽象化）
- **FSRS**：`ts-fsrs`パッケージ（軽量・TypeScriptネイティブで標準FSRSを正確に実装可能）
- **アイコン・図・音**：`lucide-react`＋カスタムSVGスプライト（ヒーロー・敵・ボス・レリック）＋Web Audio APIシンセ効果音（外部バイナリ不要）
- **PWA**：`vite-plugin-pwa`（manifest、アイコン、オフラインキャッシュ）
- **公開先**：Vercel（GitHub連携で自動デプロイ）

```text
recall-rogue/
├── PLAN.md                      # 本計画書
├── index.html
├── package.json
├── vite.config.ts               # PWA設定含む
├── public/
│   └── icons/                   # PWA用SVG/PNGアイコン
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── types/
    │   ├── card.ts              # Card, Deck, FSRSState
    │   ├── game.ts              # Hero, Enemy, Relic, BattleState
    │   └── settings.ts          # Accessibility, i18n, APIKey
    ├── engine/
    │   ├── fsrs.ts              # ts-fsrsラッパー・Due判定・倍率計算
    │   ├── flashcardBattle.ts   # 暗記オートバトラーのダメージ・コンボ・報酬ロジック
    │   ├── siegeBattle.ts       # 問題演習のHP制限時間・恒久強化ロジック
    │   └── audio.ts             # Web Audio API効果音シンセ
    ├── services/
    │   ├── gemini.ts            # Gemini API呼出＋Demoモードフォールバック
    │   └── importer.ts          # CSV/TSV（Anki互換）＆JSON入出力
    ├── data/
    │   ├── starterDecks.ts      # 日英ビルトイン教材（CS・物理・語彙）
    │   ├── enemies.ts           # ステージ敵・エリート・ボス定義
    │   └── relics.ts            # レリック・強化選択肢定義
    ├── i18n/
    │   ├── index.ts
    │   ├── en.ts
    │   └── ja.ts
    ├── storage/
    │   └── persistence.ts       # localStorage読書き・スキーマバージョン管理
    └── components/
        ├── layout/              # Header, Nav, AccessibilityDrawer, WellbeingBanner
        ├── battle/              # BattleCanvas(SVG), FlashcardRushView, DeepSiegeView, RewardModal
        ├── decks/               # DeckList, CardEditor, ImportModal, AIGeneratorModal
        └── stats/               # HeroStatusPanel, RetentionAnalytics
```

---

## 7. 実装フェーズと4日間の進行計画

木曜（12-17）の18:20～21:40はアルバイトのため作業不可。12-17の夕方までにアプリを完成させ、12-18午前～昼に動画・英語説明文・最終提出を余裕をもって終える。

### Phase 1：基盤・データモデル・FSRS・i18n（12-14午後）
- Vite＋React＋TS＋Tailwind＋`ts-fsrs`＋`lucide-react`＋`vite-plugin-pwa`の初期化
- 型定義（`types/`）、永続化（`storage/`）、日英i18n基盤、ビルトイン初期デッキ作成
- ユニットテスト（Vitest）：FSRSスケジューリング、抜け道倍率、Siege耐久時間計算の検証

### Phase 2：2つの戦闘モード実装（12-15午前～午後）
- カスタムSVGキャラ・敵・ボス＋アニメーション（攻撃・被弾・ダメージ数値・HPバー）
- **Flashcard Rush**（オートバトラー、カード回答、コンボ、必殺技、5戦ラン、3択報酬）
- **Deep Siege**（HP＝制限時間、メモ欄、自己採点／選択解答、恒久強化報酬、リトライ）
- Web Audio効果音と一時停止・キーボードショートカット対応
- **★ Gemini中間レビュー①（12-15夜）**：ゲーム性・バランス・抜け道・UI操作性を点検

### Phase 3：AI連携・教材管理・アクセシビリティ・Wellbeing（12-16午前～午後）
- デッキ管理・カード手動作成・CSV/TSVインポート・JSONバックアップ
- Gemini API（BYOK）でのノート→カード自動生成＆ヒント解説＋キー未設定Demoモード
- アクセシビリティパネル（高コントラスト・色覚配慮・Web Speech読み上げ・動き軽減・文字拡大・Zenタイマー）
- Wellbeing機能（日次上限30 Shards＋繰り越し備蓄＋Forge鍛冶場、25分休憩プロンプト、FSRS定着率ダッシュボード）
- **★ Gemini最終コード＆UIレビュー②（12-16夜～12-17午前）**：全機能・日英切替・レスポンシブ・PWA・エラー処理を点検

### Phase 4：デプロイ・動画・提出（12-17午後～12-18 16:45）
- GitHub公開リポジトリ整備（英語README・スクリーンショット・使用ツール一覧）＋Vercel本番デプロイ
- `ryzeapp.org/hackathon` でアカウント作成・Submission ID取得
- 3分デモ動画の収録・YouTube/Vimeo公開
- Devpost英語説明文の作成・最終提出（目標：12-18 14:00までに完了、締切2時間45分前）

---

## 8. 3分デモ動画の構成案（英語・または英語字幕）

1. **0:00～0:30（課題提起）**：「連続日数の義務感でしか続かない」既存アプリの課題を短く示し、RecallRogueのコンセプトを提示。
2. **0:30～1:15（Flashcard Rush実演）**：暗記カードにテンポよく答えてオートバトラーを支援→コンボ→必殺技→ボス撃破→レリック獲得。
3. **1:15～2:00（Deep Siege実演）**：育てたヒーローで大学レベルの計算問題へ挑戦。HPが制限時間として減る緊張感、解答後の恒久強化を見せる。
4. **2:00～2:30（AI機能＋インポート）**：講義ノートを貼ってAIが暗記カードと演習問題を同時生成する流れ（＋Anki CSV読込）。
5. **2:30～3:00（Accessibility＋Wellbeing＋締め）**：高コントラスト・読み上げ・キーボード操作・日次上限資源（罪悪感のない毎日動機＋繰り越し備蓄）・FSRS定着率を見せ、公開URLと日英対応を伝えて締める。

---

## 9. Claude Codeへ渡す実装上の制約

- コードのロジック（`engine/`）とUI（`components/`）を明確に分離し、戦闘ロジックとFSRS計算はVitestでテストを書く。
- 状態更新の競合（タイマーtickとカード回答の同時発火など）を防ぐため、戦闘状態の遷移は純粋関数またはreducerで管理する。
- UI文言はすべて`src/i18n/`経由にし、コンポーネント内へ直接テキストを書かない。
- 外部画像URLや有料フォントへ依存せず、SVGとシステムフォント／標準CSSで完結させる。
- 各Phase完了時に`npm run build`と`npm test`が通る状態にしてから次へ進む。
