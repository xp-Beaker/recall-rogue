const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s,]/g, '');

export function isCorrectAnswer(input: string, answer: string): boolean {
  return normalize(input) !== '' && normalize(input) === normalize(answer);
}

// 出題済みカードを末尾へ回す。againは別のカードを2枚はさんで再出題する
export function requeue(queue: readonly string[], again: boolean): string[] {
  const [head, ...rest] = queue;
  if (head === undefined) return [];
  rest.splice(again ? Math.min(2, rest.length) : rest.length, 0, head);
  return rest;
}
