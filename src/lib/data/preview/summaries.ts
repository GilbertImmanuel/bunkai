import type { RecordedRunSummary } from './types'

/**
 * Rail metadata for the ten committed runs. Full run data (sessions, raw
 * output, receipts) is loaded on demand from `runs.ts`.
 */
export const recordedSummaries: RecordedRunSummary[] = [
  {
    id: 'run-01',
    sentence: '日本語の先生は日本人だったりアメリカ人だったりします。',
    natural: 'Japanese-language teachers are sometimes Japanese and sometimes American.',
    chunkCount: 3,
    colors: [1, 2, 3],
    validation: 'repaired',
    latencyMs: 38922,
  },
  {
    id: 'run-02',
    sentence: '手紙を書くか電話をかけるかどちらかして下さい。',
    natural: 'Please either write a letter or make a phone call.',
    chunkCount: 4,
    colors: [1, 2, 3, 4],
    validation: 'repaired',
    latencyMs: 61705,
  },
  {
    id: 'run-03',
    sentence: '土田は幸子が自分を愛していることを知らなかった。',
    natural: "Tsuchida didn't know that Sachiko loved him.",
    chunkCount: 4,
    colors: [1, 2, 3, 4],
    validation: 'passed',
    latencyMs: 62196,
  },
  {
    id: 'run-04',
    sentence: 'ここのところ書籍の価格が上がっている。',
    natural: 'Book prices have been rising lately.',
    chunkCount: 3,
    colors: [1, 2, 3],
    validation: 'repaired',
    latencyMs: 41371,
  },
  {
    id: 'run-05',
    sentence: '子供が本を読むように面白そうな本を買って来た。',
    natural: 'I bought an interesting-looking book so that my child would read it.',
    chunkCount: 4,
    colors: [1, 2, 3, 4],
    validation: 'repaired',
    latencyMs: 43572,
  },
  {
    id: 'run-06',
    sentence: '利男は一番大事なところでよく勉強しなかったから何も分からなくなってしまった。',
    natural:
      "Because Toshio didn't study well at the most important part, he ended up understanding nothing.",
    chunkCount: 4,
    colors: [1, 2, 3, 4],
    validation: 'repaired',
    latencyMs: 61541,
  },
  {
    id: 'run-07',
    sentence: 'こんな給料をもらうくらいなら辞めた方がましだ。',
    natural: "I'd rather quit than receive this kind of salary.",
    chunkCount: 4,
    colors: [1, 2, 3, 4],
    validation: 'repaired',
    latencyMs: 70726,
  },
  {
    id: 'run-08',
    sentence: '暴動すら起こりかねないような緊迫した情況だった。',
    natural: 'It was such a tense situation that even a riot could break out.',
    chunkCount: 4,
    colors: [1, 2, 3, 4],
    validation: 'repaired',
    latencyMs: 110500,
  },
  {
    id: 'run-09',
    sentence: '日本語では文脈から分かることは原則として言わないのである。',
    natural: 'In Japanese, as a rule, what can be understood from context is not said.',
    chunkCount: 4,
    colors: [1, 2, 3, 4],
    validation: 'repaired',
    latencyMs: 69478,
  },
  {
    id: 'run-10',
    sentence: '学校当局は諸経費の増加分を授業料の値上げでカバーしようとしている。',
    natural:
      'The school authorities are trying to cover the increase in miscellaneous expenses by raising tuition.',
    chunkCount: 4,
    colors: [1, 2, 3, 4],
    validation: 'repaired',
    latencyMs: 69562,
  },
]
