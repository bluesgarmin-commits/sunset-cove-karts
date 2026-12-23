// Four languages: English (default), Japanese, Korean, Traditional Chinese.
// No Simplified Chinese anywhere in the game.
export const LANGS = ['en', 'ja', 'ko', 'zh-TW'];
export const LANG_LABELS = { en: 'English', ja: '日本語', ko: '한국어', 'zh-TW': '繁體中文' };

export const STRINGS = {
  en: {
    title: 'SUNSET COVE KARTS',
    subtitle: 'Three laps around the cove. Grab an item, drift the bends, cross first.',
    start: 'START RACE',
    howto: 'Drive: WASD / Arrow keys · Drift: Shift · Use item: Space',
    howto2: 'Item boxes give Turbo, Shield or a Banana peel. Grass slows you down.',
    lap: 'LAP', position: 'POS', time: 'TIME', best: 'BEST',
    finalLap: 'FINAL LAP!', finish: 'FINISH!',
    youWin: 'You win the Sunset Cup!', podium: 'Race results',
    raceAgain: 'RACE AGAIN', pressR: 'Press R to race again',
    turbo: 'TURBO', shield: 'SHIELD', banana: 'BANANA',
    itemHint: 'Space: use item', ready: 'READY…',
    names: ['You (Nailong)', 'Pip', 'Marina', 'Bongo', 'Suki', 'Captain Reef', 'Noodle', 'Ziggy'],
    ordinal: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'],
    kmh: 'km/h', mute: 'Sound', wrongWay: 'WRONG WAY!',
    placeLine: (p) => `You finished ${p}`,
  },
  ja: {
    title: 'サンセット・コーブ・カート',
    subtitle: '入り江を3周。アイテムを取って、カーブをドリフトして、1位でゴール！',
    start: 'レース開始',
    howto: '運転：WASD / 矢印キー · ドリフト：Shift · アイテム：Space',
    howto2: 'アイテムボックスでターボ・シールド・バナナ。芝生は減速します。',
    lap: 'ラップ', position: '順位', time: 'タイム', best: 'ベスト',
    finalLap: 'ファイナルラップ！', finish: 'フィニッシュ！',
    youWin: 'サンセットカップ優勝！', podium: 'レース結果',
    raceAgain: 'もう一度', pressR: 'Rキーでもう一度',
    turbo: 'ターボ', shield: 'シールド', banana: 'バナナ',
    itemHint: 'Space：アイテム使用', ready: '用意…',
    names: ['あなた（ナイロン）', 'ピップ', 'マリーナ', 'ボンゴ', 'スキ', 'リーフ船長', 'ヌードル', 'ジギー'],
    ordinal: ['1位', '2位', '3位', '4位', '5位', '6位', '7位', '8位'],
    kmh: 'km/h', mute: 'サウンド', wrongWay: '逆走！',
    placeLine: (p) => `${p}でゴール`,
  },
  ko: {
    title: '선셋 코브 카트',
    subtitle: '만(灣)을 3바퀴. 아이템을 먹고, 커브를 드리프트해, 1등으로 골인!',
    start: '레이스 시작',
    howto: '운전: WASD / 방향키 · 드리프트: Shift · 아이템: Space',
    howto2: '아이템 박스에서 터보·실드·바나나. 잔디에서는 느려집니다.',
    lap: '랩', position: '순위', time: '시간', best: '베스트',
    finalLap: '마지막 랩!', finish: '피니시!',
    youWin: '선셋 컵 우승!', podium: '레이스 결과',
    raceAgain: '다시 레이스', pressR: 'R 키를 눌러 다시',
    turbo: '터보', shield: '실드', banana: '바나나',
    itemHint: 'Space: 아이템 사용', ready: '준비…',
    names: ['당신 (나일롱)', '핍', '마리나', '봉고', '스키', '리프 선장', '누들', '지기'],
    ordinal: ['1위', '2위', '3위', '4위', '5위', '6위', '7위', '8위'],
    kmh: 'km/h', mute: '사운드', wrongWay: '역주행!',
    placeLine: (p) => `${p}로 골인`,
  },
  'zh-TW': {
    title: '落日灣卡丁車',
    subtitle: '繞海灣跑三圈。撿道具、甩尾過彎、第一個衝線！',
    start: '開始比賽',
    howto: '駕駛：WASD / 方向鍵 · 甩尾：Shift · 使用道具：Space',
    howto2: '道具箱有渦輪、護盾、香蕉皮。草地會減速。',
    lap: '圈數', position: '名次', time: '時間', best: '最佳',
    finalLap: '最後一圈！', finish: '衝線！',
    youWin: '你贏得落日盃！', podium: '比賽結果',
    raceAgain: '再賽一場', pressR: '按 R 再賽一場',
    turbo: '渦輪', shield: '護盾', banana: '香蕉皮',
    itemHint: 'Space：使用道具', ready: '預備…',
    names: ['你（奶龍）', '皮普', '瑪麗娜', '邦戈', '蘇琪', '礁石船長', '麵條', '奇奇'],
    ordinal: ['第1名', '第2名', '第3名', '第4名', '第5名', '第6名', '第7名', '第8名'],
    kmh: 'km/h', mute: '音效', wrongWay: '逆向了！',
    placeLine: (p) => `你以${p}完賽`,
  },
};

let current = 'en';
export function setLang(lang) { if (STRINGS[lang]) current = lang; }
export function getLang() { return current; }
export function t(key) { return STRINGS[current][key] ?? STRINGS.en[key] ?? key; }
