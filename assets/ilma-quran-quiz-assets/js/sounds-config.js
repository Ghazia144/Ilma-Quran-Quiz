// js/sounds-config.js (plain script, no import/export)
const SOUND_CONFIG = {
  BASE_PATH: 'assets/sounds/',
  MASTER_VOLUME: 0.8,
  MUSIC_ENABLED: false, // koi background music file nahi hai
  SOUNDS: {
    tap:          { file: 'sfx-tap.mp3',           volume: 0.9 },
    select:       { file: 'sfx-select.mp3',        volume: 0.9 },
    pop:          { file: 'sfx-pop.mp3',           volume: 0.9 },
    back:         { file: 'sfx-back.mp3',          volume: 0.9 },
    whoosh:       { file: 'sfx-whoosh.mp3',        volume: 0.7 },
    quizStart:    { file: 'sfx-quiz-start.mp3',    volume: 1.0 },
    correct:      { file: 'sfx-correct.mp3',       volume: 1.0 },
    wrong:        { file: 'sfx-wrong.mp3',         volume: 0.9 },
    tick:         { file: 'sfx-tick.mp3',          volume: 0.8 },
    timerWarning: { file: 'sfx-timer-warning.mp3', volume: 0.8 },
    timeUp:       { file: 'sfx-time-up.mp3',       volume: 1.0 },
    hint:         { file: 'sfx-hint.mp3',          volume: 0.9 },
    coin:         { file: 'sfx-coin.mp3',          volume: 0.9 },
    magic:        { file: 'sfx-magic.mp3',         volume: 0.9 },
    resultWin:    { file: 'result-win.mp3',        volume: 1.0 },
    resultGood:   { file: 'result-good.mp3',       volume: 1.0 },
    resultLow:    { file: 'result-low.mp3',        volume: 1.0 }
  }
};
