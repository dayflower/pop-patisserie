// Every text shown in the game, in each language. No DOM or storage, so it can be tested.
import type { Problem } from './backup.ts';
import type { Speed } from './records.ts';
import type { Level, Stage } from './suika.ts';

export type Lang = 'ja' | 'en';

const jaDate = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric' });
// A month name, because English readers disagree about which number comes first.
const enDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const jaMoment = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'long', timeStyle: 'short' });
const enMoment = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short' });

const ja = {
  /** Label of the button that switches to the other language, written in that language. */
  switchTo: 'English',
  sound: (on: boolean): string => (on ? '音 ON' : '音 OFF'),
  date: (t: number): string => jaDate.format(t),
  moment: (t: number): string => jaMoment.format(t),
  today: 'きょう',
  now: 'いま',
  back: 'もどる',
  quit: 'やめる',
  exit: 'おわる',
  again: 'もう1回',
  coins: (n: number): string => `コイン ${n}枚`,
  defaultName: (id: number): string => `プレイヤー${id}`,

  // Title
  pop: 'はじけるパティスリー',
  suika: 'くっつきスイーツ',
  quiz: '20問アタック',
  ranking: 'ランキング',
  costs: (n: number): string => `コインを${n}枚つかう`,
  earns: (n: number): string => `コインを${n}枚もらえる`,
  needCoins: (n: number): string => `20問でコイン${n}枚！<br>ほかのゲームで遊べるよ`,
  parentsHold: 'おうちの人へ（長押し）',
  changePlayer: 'かえる',
  whoPlays: 'だれがあそぶ？',

  // 20 questions
  retry: 'リベンジ！',
  golden: 'ゴールデン！ ごほうび5倍',
  missing: '？に入るのは？',
  retryDone: 'リベンジ成功！ とくべつな家！',
  retryPraise: 'REVENGE!!',
  close: 'おしい！',
  closeRetry: 'おしい！ あとでリベンジできるよ',
  quizBest: (combo: number, goal: string): string => `最高 ${combo} COMBO${goal && ` ・ ${goal}`}`,
  earned: (n: number, record: boolean, total: number): string => `+${n}枚 ゲット！${record ? '（ベスト +1）' : ''} いま ${total}枚`,

  // Pop puzzle
  lessons: (moves: number, refund: number): string[] => [
    '光っているお菓子が答え。タップ！',
    'つながった同じ色は、いっしょにはじけるよ',
    '式は2つ。好きなほうから解いてOK',
    '残した式は、得点がどんどんアップ！',
    `${moves}回はじけたら、おしまい。下の数字を見てね`,
    `${refund}個以上まとめて消すと、回数が減らないよ`,
  ],
  tapAnswer: '答えをタップ！',
  hint: '光っているのが答え（得点は半分）',
  bonus: (n: number): string => `${n}倍`,
  bonusPraise: (n: number): string => `${n}倍ゲット！`,
  moves: (n: number): string => `あと ${n}回`,
  movesPraise: (n: number): string => (n === 1 ? 'ラスト1回！' : `あと${n}回！`),
  freeMove: (count: number): string => `${count}個！ 回数そのまま`,
  blast: (count: number): string => `${count}個！`,
  quick: 'はやい！',
  lastBonus: 'ラストボーナス！',
  popBest: (count: number): string => `最大 ${count}個 まとめてドカン！`,
  earnCoins: '20問でコインをゲット',

  // Merging game
  stages: { mix: 'ミックス', five: '5のだん', seven: '7のだん' } as Record<Stage, string>,
  levels: { easy: 'やさしい', hard: 'むずかしい' } as Record<Level, string>,
  suikaRule: '同じ答えがくっつくと、つぎの数に！',
  levelHelp: { easy: '数ごとに 色と大きさが ちがうよ', hard: '見た目が そっくり！ 計算して見分けよう' } as Record<Level, string>,
  start: 'スタート',
  startCost: (n: number): string => `コインを${n}枚つかうよ`,
  dropHelp: 'うごかして、はなすと落ちるよ',
  next: 'つぎ',
  order: 'お菓子がそだつ順番',
  lastMerge: (value: number): string => `${value}と${value}で きえた！`,
  relief: 'セーフ！',
  jarFull: 'いっぱい！',
  suikaBest: (value: number): string => `いちばん大きい数は ${value}！`,

  // Pictures
  album: '絵の図かん',
  toDots: 'ドットをもらう',
  dotsWon: (n: number): string => `ドット ${n}個 ゲット！`,
  dotsLeft: (n: number): string => `かんせいまで あと ${n}個`,
  almost: 'もうすこし！',
  pictureDone: 'かんせい！',
  morePictures: (n: number): string => `絵が ${n}枚に ふえたよ！`,
  nextPicture: 'つぎの絵が とどいたよ！',
  inProgress: 'なにが 出てくるかな？',
  finishedPictures: (n: number): string => `できた絵 ${n}枚`,
  noPictures: 'かんせいした絵が ここに ならぶよ',

  // Ranking
  /** Names of the games on narrow tabs, with the places where they may break. */
  tabs: { pop: 'はじける<wbr>パティスリー', suika: 'くっつき<wbr>スイーツ', quiz: '20問<wbr>アタック' },
  newBest: '自己ベスト更新！',
  ranked: (place: number): string => `${place}位に ランクイン！`,
  finished: 'できあがり！',
  samePlace: (place: number): string => `${place}位と おなじ！`,
  toPlace: (place: number, gap: string): string => `${place}位まで あと ${gap}`,
  mine: 'じぶん',
  everyone: 'みんな',

  // Page for parents
  parents: 'おうちの人へ',
  speed: { fast: 'はやい', usual: 'ふつう', slow: 'ゆっくり', unknown: '記録なし' } as Record<Speed, string>,
  seconds: (s: string): string => `${s}秒`,
  recallSpeed: '思い出す速さ',
  chartLabel: '20問アタックの1問あたりの秒数。値は下の表にあります',
  firstRecord: '最初の記録がとれました。',
  noRecord: 'まだ記録がありません。',
  speedLater: '「20問アタック」を遊ぶたびに、速さの変化がここに出ます。',
  change: (before: string, after: string): string => `1問 ${before}秒 → <strong>${after}秒</strong>`,
  faster: '速くなっています。',
  slower: '前よりゆっくりです。',
  steady: 'ほぼ変わっていません。',
  tentative: '回数が少ないので、まだ目安です（6回以上で、最初と最近の3回ずつを比べます）。',
  compared: '最初の3回と最近の3回を比べています。',
  chartCaption: '20問アタックの、1問あたりの秒数',
  latestRounds: (n: number): string => `（最近${n}回）`,
  asNumbers: '数字で見る',
  dateColumn: '日付',
  perQuestion: '1問あたり',
  factSpeed: '式ごとの速さ',
  slowFacts: (facts: string[]): string => `まだゆっくりな式: <strong>${facts.join('、')}</strong>`,
  noSlowFacts: 'ゆっくりな式は、記録がたまるとここに出ます。',
  factCaption: '本人のふだんの速さと比べた色です。全体が速くなっても「ゆっくり」は残ります。',
  twoWeeks: '最近2週間',
  daysPlayed: '遊んだ日',
  days: (n: number): string => `${n}日`,
  gamesPlayed: '遊んだ回数',
  games: (n: number): string => `${n}回`,
  correctAnswers: '正解した数',
  answers: (n: string): string => `${n}問`,
  players: '遊ぶ人',
  help: '説明を見る',
  playersHelp: '記録、ランキング、コイン、絵は一人ずつ別々です。2人以上になると、左の丸で、だれの記録を下に出すか選べます。遊ぶ人は、タイトル画面の左上で切り替えます。',
  recordsOf: (name: string): string => `${name}の記録`,
  changeIcon: (name: string): string => `${name}の絵をかえる`,
  name: '名前',
  addPlayer: '遊ぶ人をふやす',
  remove: '消す',
  removePlayer: (name: string): string => `${name}を消す`,
  removeWarning: (name: string): string => `${name}を消しますか？ 記録とコインと絵も消えます。元には戻せません。`,
  erase: '記録だけ消す',
  eraseOf: (name: string): string => `${name}の記録だけ消す`,
  eraseWarning: (name: string): string => `${name}の記録とコインと絵を消しますか？ 元には戻せません。`,
  erased: '記録を消しました',
  eraseHelp: '「記録だけ消す」は、速さの記録、ランキング、コイン、絵を全部消して、最初の状態（コイン3枚）に戻します。大人が試したあと、お子さんに渡す前に使ってください。',
  backup: '進捗の引っこし',
  backupLead: 'この端末の全員の進捗を1つのファイルに書き出して、ほかの端末やブラウザーで読み込めます。',
  exportAll: '書き出す',
  importAll: '読み込む',
  exported: 'ファイルを書き出しました',
  exportFailed: 'ファイルを書き出せませんでした。',
  importWarning: 'この端末の今の進捗をすべて消して、このファイルの進捗に置き換えますか？ 元には戻せません。',
  exportedAt: '書き出した日時',
  replace: '置き換える',
  imported: '進捗を読み込みました',
  importProblem: {
    broken: 'ファイルを読めませんでした。壊れているか、このゲームのファイルではありません。',
    other: 'このゲームの進捗のファイルではありません。',
    newer: '新しいバージョンのゲームで書き出したファイルです。ページを再読み込みして、ゲームを新しくしてから試してください。',
  } as Record<Problem, string>,
  importFailed: '保存できませんでした。空き容量などを確かめてください。',
  unchanged: '今の進捗はそのままです。',
  backupHelp: '進捗は、ブラウザーとアドレスごとに別々に保存されます。iPhoneやiPadでは、Safariとホーム画面のアプリも別々です。元のほうで書き出し、新しいほうで読み込んでください。ファイルには、遊ぶ人の名前、記録、ランキング、コイン、絵、言語が入ります。',
};

export type Messages = typeof ja;

const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`;
const ordinal = (n: number): string => `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`;

const en: Messages = {
  switchTo: '日本語',
  sound: (on) => (on ? 'Sound ON' : 'Sound OFF'),
  date: (t) => enDate.format(t),
  moment: (t) => enMoment.format(t),
  today: 'Today',
  now: 'Now',
  back: 'Back',
  quit: 'Quit',
  exit: 'Done',
  again: 'Play again',
  coins: (n) => count(n, 'coin'),
  defaultName: (id) => `Player ${id}`,

  pop: 'Pop Puzzle',
  suika: 'Sweet Merge',
  quiz: '20 Questions',
  ranking: 'High scores',
  costs: (n) => `costs ${count(n, 'coin')}`,
  earns: (n) => `earns ${count(n, 'coin')}`,
  needCoins: (n) => `Play 20 Questions, get ${count(n, 'coin')}!<br>Then you can play the other games`,
  parentsHold: 'For parents (press and hold)',
  changePlayer: 'Change',
  whoPlays: 'Who is playing?',

  retry: 'Try this one again!',
  golden: 'Golden! 5× the points',
  missing: 'What goes in the ? box?',
  retryDone: 'You got it! A special house!',
  retryPraise: 'COMEBACK!!',
  close: 'So close!',
  closeRetry: 'So close! Try again later',
  quizBest: (combo, goal) => `Best ${combo} COMBO${goal && ` · ${goal}`}`,
  earned: (n, record, total) => `+${count(n, 'coin')}!${record ? ' (Best +1)' : ''} Now you have ${total}`,

  lessons: (moves, refund) => [
    'The glowing sweet is the answer. Tap it!',
    'Touching sweets of the same color pop together',
    'Two to solve. Start with the one you like',
    'The one you leave is worth more and more!',
    `The game ends after ${moves} pops. See the number below`,
    `Pop ${refund} or more at once for a free move`,
  ],
  tapAnswer: 'Tap an answer!',
  hint: 'The glowing ones are right (half points)',
  bonus: (n) => `×${n}`,
  bonusPraise: (n) => `×${n} points!`,
  moves: (n) => `Moves: ${n}`,
  movesPraise: (n) => (n === 1 ? 'Last move!' : `${n} moves left!`),
  freeMove: (n) => `${n}! Free move!`,
  blast: (n) => `${n} sweets!`,
  quick: 'Quick!',
  lastBonus: 'Last bonus!',
  popBest: (n) => `Biggest pop: ${count(n, 'sweet')}!`,
  earnCoins: 'Get coins',

  stages: { mix: 'Mix', five: '× 5', seven: '× 7' },
  levels: { easy: 'Easy', hard: 'Hard' },
  suikaRule: 'Same answers join and make the next number',
  levelHelp: { easy: 'Each number has its own color and size', hard: 'They look the same! Work out the answers' },
  start: 'Start',
  startCost: (n) => `Uses ${count(n, 'coin')}`,
  dropHelp: 'Move left or right, let go to drop',
  next: 'Next',
  order: 'How the sweets grow',
  lastMerge: (value) => `${value} and ${value} are gone!`,
  relief: 'Phew!',
  jarFull: 'Full!',
  suikaBest: (value) => `Your biggest number: ${value}!`,

  album: 'Pictures',
  toDots: 'Get your dots',
  dotsWon: (n) => `You got ${count(n, 'dot')}!`,
  dotsLeft: (n) => `${count(n, 'dot')} to go`,
  almost: 'Almost there!',
  pictureDone: 'Finished!',
  morePictures: (n) => `Now you have ${n} pictures to fill!`,
  nextPicture: 'Here is a new picture!',
  inProgress: 'What will it be?',
  finishedPictures: (n) => `Finished: ${count(n, 'picture')}`,
  noPictures: 'Finished pictures go here',

  tabs: { pop: 'Pop Puzzle', suika: 'Sweet Merge', quiz: '20 Questions' },
  newBest: 'Your new best!',
  ranked: (place) => `${ordinal(place)} place!`,
  finished: 'All done!',
  samePlace: (place) => `Same as ${ordinal(place)} place!`,
  toPlace: (place, gap) => `${gap} more to ${ordinal(place)} place`,
  mine: 'Me',
  everyone: 'Everyone',

  parents: 'For parents',
  speed: { fast: 'Fast', usual: 'Usual', slow: 'Slow', unknown: 'No data' },
  seconds: (s) => `${s} s`,
  recallSpeed: 'Recall speed',
  chartLabel: 'Seconds per question in 20 Questions. The values are in the table below',
  firstRecord: 'The first round is recorded.',
  noRecord: 'Nothing recorded yet.',
  speedLater: 'Each round of 20 Questions adds to the change in speed shown here.',
  change: (before, after) => `${before} s → <strong>${after} s</strong> per question`,
  faster: 'Getting faster.',
  slower: 'Slower than before.',
  steady: 'About the same.',
  tentative: 'This is only a rough guide after so few rounds (from 6 rounds on, the first 3 are compared with the latest 3).',
  compared: 'The first 3 rounds are compared with the latest 3.',
  chartCaption: 'Seconds per question in 20 Questions',
  latestRounds: (n) => ` (latest ${n} rounds)`,
  asNumbers: 'Show as numbers',
  dateColumn: 'Date',
  perQuestion: 'Per question',
  factSpeed: 'Speed by fact',
  slowFacts: (facts) => `Still slow: <strong>${facts.join(', ')}</strong>`,
  noSlowFacts: 'Slow facts appear here once there is enough data.',
  factCaption: 'Colors compare each fact with this player’s own usual speed, so some stay “Slow” even as everything gets faster.',
  twoWeeks: 'Last 2 weeks',
  daysPlayed: 'Days played',
  days: (n) => String(n),
  gamesPlayed: 'Games played',
  games: (n) => String(n),
  correctAnswers: 'Correct answers',
  answers: (n) => n,
  players: 'Players',
  help: 'Show help',
  playersHelp: 'Each player has their own records, high scores, coins and pictures. With two or more players, the circles on the left choose whose records are shown below. To change who is playing, use the top left of the title screen.',
  recordsOf: (name) => `Records of ${name}`,
  changeIcon: (name) => `Change the picture of ${name}`,
  name: 'Name',
  addPlayer: 'Add a player',
  remove: 'Remove',
  removePlayer: (name) => `Remove ${name}`,
  removeWarning: (name) => `Remove ${name}, with all records, coins and pictures? This cannot be undone.`,
  erase: 'Erase records',
  eraseOf: (name) => `Erase the records of ${name}`,
  eraseWarning: (name) => `Erase the records, coins and pictures of ${name}? This cannot be undone.`,
  erased: 'Records erased',
  eraseHelp: '“Erase records” erases all speed records, high scores, coins and pictures, and the player starts over with 3 coins. Use it after trying the game yourself, before handing it to your child.',
  backup: 'Move progress',
  backupLead: 'Export the progress of all players on this device to one file, and import it on another device or browser.',
  exportAll: 'Export',
  importAll: 'Import',
  exported: 'File exported',
  exportFailed: 'The file could not be exported.',
  importWarning: 'Erase all progress on this device and replace it with the progress in this file? This cannot be undone.',
  exportedAt: 'Exported',
  replace: 'Replace',
  imported: 'Progress imported',
  importProblem: {
    broken: 'The file could not be read. It is damaged, or not from this game.',
    other: 'This is not a progress file from this game.',
    newer: 'This file is from a newer version of the game. Reload the page to update the game, then try again.',
  },
  importFailed: 'The progress could not be saved. Check that the device has free space.',
  unchanged: 'Your current progress has not changed.',
  backupHelp: 'Progress is stored separately for each browser and address. On iPhone and iPad, Safari and the home screen app are separate too. Export from the old one, then import into the new one. The file holds player names, records, high scores, coins, pictures and the language.',
};

export const MESSAGES: Record<Lang, Messages> = { ja, en };

export let lang: Lang = 'ja';
/** Texts in the current language. Read it while rendering: a module-level copy would miss a switch. */
export let t: Messages = ja;

export function setLang(next: Lang): void {
  lang = next;
  t = MESSAGES[next];
}

export const isLang = (value: unknown): value is Lang => value === 'ja' || value === 'en';

/** The first supported language among the browser's preferences, or English. */
export const detectLang = (preferred: readonly string[]): Lang =>
  preferred.map((tag) => tag.toLowerCase().split('-')[0]).find(isLang) ?? 'en';

/** Names nobody has edited follow the language; chosen names stay as they are. */
export const playerName = ({ id, name }: { id: number; name: string }): string =>
  Object.values(MESSAGES).some((m) => m.defaultName(id) === name) ? t.defaultName(id) : name;
