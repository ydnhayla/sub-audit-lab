/*!
 * Yutnori Classic — language pack
 * ---------------------------------------------------------------------------
 * Two complete languages ship with the game: English and Korean.
 * To add a third, copy one block, translate the values and register the code
 * in LANGS. Missing keys fall back to English, so a partial translation is safe.
 */

export const LANGS = {
  en: {
    'app.title': 'Yutnori Classic',
    'app.subtitle': 'Korean traditional board game',
    'app.short': '윷놀이',

    'ui.throw': 'Throw the sticks',
    'ui.throwAgain': 'Throw again',
    'ui.newGame': 'New game',
    'ui.rules': 'How to play',
    'ui.settings': 'Settings',
    'ui.close': 'Close',
    'ui.hint': 'Hint',
    'ui.sound': 'Sound',
    'ui.language': '한국어',
    'ui.start': 'Start playing',
    'ui.rematch': 'Play again',
    'ui.confirmNew': 'Start a new game? The current match will be lost.',
    'ui.you': 'You',
    'ui.computer': 'Computer',
    'ui.turn': 'Turn',
    'ui.piecesLeft': 'pieces left',
    'ui.home': 'Home',
    'ui.yard': 'Yard',
    'ui.score': 'Home',
    'ui.waiting': 'Waiting',

    'status.thinking': 'Thinking…',
    'status.yourTurn': 'Your turn',
    'status.aiTurn': 'Computer is playing',
    'status.pending': 'Throw to spend',
    'status.extra': 'Extra throw',
    'status.toHome': '{n} steps from home',
    'status.path': 'Choose a route',

    'throw.do': 'Do',
    'throw.gae': 'Gae',
    'throw.geol': 'Geol',
    'throw.yut': 'Yut',
    'throw.mo': 'Mo',
    'throw.back': 'Back-do',
    'throw.do.sub': '1 step',
    'throw.gae.sub': '2 steps',
    'throw.geol.sub': '3 steps',
    'throw.yut.sub': '4 steps, throw again',
    'throw.mo.sub': '5 steps, throw again',
    'throw.back.sub': '1 step back',

    'msg.throwFirst': 'Throw the four sticks to begin your turn.',
    'msg.chooseResult': 'Pick a throw, then pick a piece to move.',
    'msg.choosePiece': 'Pick a piece to move.',
    'msg.captured': 'Captured {n} piece(s) — extra throw!',
    'msg.capturedBy': '{player} captured your piece.',
    'msg.stacked': 'Pieces stacked.',
    'msg.finished': 'A piece reached home.',
    'msg.lost': 'That throw could not be used and is lost.',
    'msg.win': '{player} wins!',
    'msg.youWin': 'You win!',
    'msg.aiWin': 'The computer wins. Try again?',
    'msg.hint': 'Highlighted move is the strongest one.',
    'msg.newGame': 'New match started.',
    'msg.gameOver': 'Match over',
    'msg.exactFinish': 'This set finishes on an exact step only.',
    'msg.shortcut': 'Shortcut through the centre',
    'msg.outer': 'Around the square',

    'board.chamMeogi': 'Cham-meogi',
    'board.mo': 'Mo',
    'board.dwitMo': 'Dwit-mo',
    'board.jjiMo': 'Jji-mo',
    'board.bang': 'Bang',
    'board.startFinish': 'start · finish',
    'board.shortcut': 'shortcut',

    'settings.title': 'Settings',
    'settings.players': 'Teams',
    'settings.two': '2 teams',
    'settings.three': '3 teams',
    'settings.four': '4 teams',
    'settings.opponent': 'Opponent',
    'settings.human': 'Two players',
    'settings.computer': 'Play the computer',
    'settings.hotseat': 'Pass and play (no computer)',
    'settings.difficulty': 'Computer strength',
    'settings.easy': 'Easy',
    'settings.normal': 'Normal',
    'settings.hard': 'Hard',
    'settings.theme': 'Board theme',
    'settings.theme.hanji': 'Hanji paper',
    'settings.theme.indigo': 'Indigo night',
    'settings.theme.dancheong': 'Dancheong',
    'settings.backDo': 'Back-do (one marked stick)',
    'settings.exactFinish': 'Finish on an exact step',
    'settings.names': 'Station names on the board',
    'settings.routes': 'Show route hints',
    'settings.animation': 'Animate throws',
    'settings.sound': 'Sound effects',
    'settings.volume': 'Volume',
    'settings.restart': 'Apply and start a new game',

    'rules.title': 'How to play Yutnori',
    'rules.intro': 'Yutnori is the board game Korean families play at Lunar New Year. Two to four teams race four pieces around a 29-station board and back home. The four sticks, not the dice, decide how far a piece may move.',
    'rules.sticks': 'The four sticks',
    'rules.sticks.body': 'Count how many sticks land flat side up. One is Do (1 step), two Gae (2), three Geol (3), four Yut (4), and none Mo (5). Yut and Mo earn an extra throw. If the marked stick is the only one flat, that is Back-do: one step backwards.',
    'rules.move': 'Moving',
    'rules.move.body': 'Throw first, then spend each result on one piece or one stack. Any forward result can also bring a new piece in from the yard: Do puts it on the first station, Mo on the corner Mo.',
    'rules.stack': 'Stacking',
    'rules.stack.body': 'Land on your own piece and the pieces stack. A stack moves as one unit, carrying all its pieces at once — fast, but a single capture sends them all back.',
    'rules.capture': 'Capturing',
    'rules.capture.body': 'Land exactly on an opponent and every piece on that station returns to the yard. A capture earns one more throw, and extra throws add up.',
    'rules.shortcut': 'Shortcuts',
    'rules.shortcut.body': 'A piece that stops exactly on Mo, Dwit-mo or Jji-mo may take the diagonal through the centre on its next move. From the centre a piece heads straight for home, so a corner is only six steps from finishing instead of sixteen.',
    'rules.finish': 'Finishing',
    'rules.finish.body': 'A piece finishes when a move carries it past the last station — you do not need an exact throw. The first team to bring all four pieces home wins.',
    'rules.keys': 'Keyboard',
    'rules.keys.body': 'Space throws the sticks. 1–4 pick a throw or a piece. Enter confirms. H asks for a hint. N starts a new game.',

    'footer.credit': 'Yutnori Classic',
    'footer.rights': 'All code, artwork and sound in this item are original work.'
  },

  ko: {
    'app.title': '윷놀이 클래식',
    'app.subtitle': '한국 전통 놀이 · HTML5 캔버스',
    'app.short': '윷놀이',

    'ui.throw': '윷을 던진다',
    'ui.throwAgain': '한 번 더',
    'ui.newGame': '새 판',
    'ui.rules': '놀이 방법',
    'ui.settings': '설정',
    'ui.close': '닫기',
    'ui.hint': '힌트',
    'ui.sound': '소리',
    'ui.language': 'English',
    'ui.start': '시작하기',
    'ui.rematch': '다시 하기',
    'ui.confirmNew': '새 판을 시작할까요? 지금 판은 사라집니다.',
    'ui.you': '나',
    'ui.computer': '컴퓨터',
    'ui.turn': '차례',
    'ui.piecesLeft': '남은 말',
    'ui.home': '완주',
    'ui.yard': '대기',
    'ui.score': '완주',
    'ui.waiting': '기다리는 중',

    'status.thinking': '생각하는 중…',
    'status.yourTurn': '당신 차례',
    'status.aiTurn': '컴퓨터 차례',
    'status.pending': '쓸 윷',
    'status.extra': '한 번 더',
    'status.toHome': '완주까지 {n}칸',
    'status.path': '길을 고르세요',

    'throw.do': '도',
    'throw.gae': '개',
    'throw.geol': '걸',
    'throw.yut': '윷',
    'throw.mo': '모',
    'throw.back': '빽도',
    'throw.do.sub': '한 칸',
    'throw.gae.sub': '두 칸',
    'throw.geol.sub': '세 칸',
    'throw.yut.sub': '네 칸, 한 번 더',
    'throw.mo.sub': '다섯 칸, 한 번 더',
    'throw.back.sub': '한 칸 뒤로',

    'msg.throwFirst': '윷가락 네 개를 던져 차례를 시작하세요.',
    'msg.chooseResult': '쓸 윷을 고르고, 움직일 말을 고르세요.',
    'msg.choosePiece': '움직일 말을 고르세요.',
    'msg.captured': '{n}개를 잡았습니다 — 한 번 더!',
    'msg.capturedBy': '{player}에게 말을 잡혔습니다.',
    'msg.stacked': '말을 업었습니다.',
    'msg.finished': '말이 완주했습니다.',
    'msg.lost': '쓸 수 없는 윷이라 사라졌습니다.',
    'msg.win': '{player} 승리!',
    'msg.youWin': '이겼습니다!',
    'msg.aiWin': '컴퓨터가 이겼습니다. 다시 해 볼까요?',
    'msg.hint': '표시한 수가 가장 좋은 수입니다.',
    'msg.newGame': '새 판을 시작했습니다.',
    'msg.gameOver': '경기 끝',
    'msg.exactFinish': '이 규칙에서는 정확한 칸에 멈춰야 완주합니다.',
    'msg.shortcut': '가운데를 지나는 지름길',
    'msg.outer': '바깥 길로 한 바퀴',

    'board.chamMeogi': '참먹이',
    'board.mo': '모',
    'board.dwitMo': '뒷모',
    'board.jjiMo': '찌모',
    'board.bang': '방',
    'board.startFinish': '시작 · 완주',
    'board.shortcut': '지름길',

    'settings.title': '설정',
    'settings.players': '팀 수',
    'settings.two': '2팀',
    'settings.three': '3팀',
    'settings.four': '4팀',
    'settings.opponent': '상대',
    'settings.human': '둘이서',
    'settings.computer': '컴퓨터와',
    'settings.hotseat': '번갈아 하기 (컴퓨터 없이)',
    'settings.difficulty': '컴퓨터 실력',
    'settings.easy': '쉬움',
    'settings.normal': '보통',
    'settings.hard': '어려움',
    'settings.theme': '판 테마',
    'settings.theme.hanji': '한지',
    'settings.theme.indigo': '쪽빛 밤',
    'settings.theme.dancheong': '단청',
    'settings.backDo': '빽도 (표시된 윷가락)',
    'settings.exactFinish': '정확한 칸에 멈춰야 완주',
    'settings.names': '판에 칸 이름 표시',
    'settings.routes': '이동 경로 안내',
    'settings.animation': '윷 던지는 동작',
    'settings.sound': '효과음',
    'settings.volume': '음량',
    'settings.restart': '적용하고 새 판 시작',

    'rules.title': '윷놀이 방법',
    'rules.intro': '윷놀이는 설날에 가족이 둘러앉아 하던 한국의 전통 놀이입니다. 2~4팀이 말 네 개를 29칸 판 위로 돌려 먼저 모두 완주시키면 이깁니다. 주사위 대신 윷가락 네 개가 이동 거리를 정합니다.',
    'rules.sticks': '윷가락',
    'rules.sticks.body': '평평한 면이 위로 온 윷가락 수를 셉니다. 하나면 도(한 칸), 둘이면 개(두 칸), 셋이면 걸(세 칸), 넷이면 윷(네 칸), 하나도 없으면 모(다섯 칸)입니다. 윷과 모는 한 번 더 던집니다. 표시된 윷가락만 평평하면 빽도로, 한 칸 뒤로 갑니다.',
    'rules.move': '말 움직이기',
    'rules.move.body': '먼저 던지고, 나온 결과마다 말 하나(또는 업은 말)를 움직입니다. 대기 중인 말을 새로 들여보낼 수도 있습니다. 도는 첫 칸, 모는 모 모서리에 놓입니다.',
    'rules.stack': '업기',
    'rules.stack.body': '내 말이 있는 칸에 도착하면 말을 업습니다. 업은 말은 한 덩어리로 함께 움직여 빠르지만, 한 번 잡히면 전부 대기로 돌아갑니다.',
    'rules.capture': '잡기',
    'rules.capture.body': '상대 말이 있는 칸에 정확히 도착하면 그 칸의 말이 모두 대기로 돌아갑니다. 잡으면 한 번 더 던지며, 던질 기회는 계속 쌓입니다.',
    'rules.shortcut': '지름길',
    'rules.shortcut.body': '모·뒷모·찌모에 정확히 멈춘 말은 다음 차례에 가운데를 지나는 지름길로 갈 수 있습니다. 가운데에 들어가면 곧장 완주 쪽으로 향하므로, 모서리에서는 열여섯 칸이 여섯 칸으로 줄어듭니다.',
    'rules.finish': '완주',
    'rules.finish.body': '마지막 칸을 지나가면 완주입니다. 정확히 멈추지 않아도 됩니다. 말 네 개를 먼저 모두 완주시킨 팀이 이깁니다.',
    'rules.keys': '키보드',
    'rules.keys.body': '스페이스로 윷을 던지고, 1~4로 윷이나 말을 고릅니다. Enter로 확정, H는 힌트, N은 새 판입니다.',

    'footer.credit': '윷놀이 클래식',
    'footer.rights': '이 상품의 코드·그림·소리는 모두 직접 제작한 것입니다.'
  }
};

/** Resolve the startup language: config override, then browser language. */
export function pickLocale(configLocale) {
  if (configLocale && configLocale !== 'auto' && LANGS[configLocale]) return configLocale;
  const nav = typeof navigator !== 'undefined' ? navigator.language || 'en' : 'en';
  return /^ko/i.test(nav) ? 'ko' : 'en';
}

/**
 * Tiny translator with {placeholder} interpolation and an English fallback.
 * Returns a function of (key, params).
 */
export function makeTranslator(locale) {
  const primary = LANGS[locale] || LANGS.en;
  const fallback = LANGS.en;
  return function t(key, params) {
    let text = primary[key];
    if (text === undefined) text = fallback[key];
    if (text === undefined) return key;
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, function (match, name) {
      return params[name] !== undefined ? String(params[name]) : match;
    });
  };
}
