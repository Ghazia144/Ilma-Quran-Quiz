// js/sounds-config.js (plain script, no import/export) - v2, 31 sounds
const SOUND_CONFIG = {
  BASE_PATH: 'assets/sounds/',
  MASTER_VOLUME: 0.8,
  MUSIC_ENABLED: false, // koi background music file nahi hai
  SOUNDS: {
    // buttons aur navigation
    tap:          { file: 'sfx-tap.mp3',           volume: 0.9 },
    select:       { file: 'sfx-select.mp3',        volume: 0.9 },
    pop:          { file: 'sfx-pop.mp3',           volume: 0.9 },
    back:         { file: 'sfx-back.mp3',          volume: 0.9 },
    whoosh:       { file: 'sfx-whoosh.mp3',        volume: 0.7 },
    mute:         { file: 'sfx-mute.mp3',          volume: 0.9 },
    welcome:      { file: 'sfx-welcome.mp3',       volume: 0.9 },
    // quiz
    quizStart:    { file: 'sfx-quiz-start.mp3',    volume: 1.0 },
    countdown:    { file: 'sfx-countdown.mp3',     volume: 1.0 },
    questionA:    { file: 'sfx-question-a.mp3',    volume: 0.9 }, // naya sawal (A aur B baari baari)
    questionB:    { file: 'sfx-question-b.mp3',    volume: 0.9 },
    lastQuestion: { file: 'sfx-last-question.mp3', volume: 0.9 },
    correct:      { file: 'sfx-correct.mp3',       volume: 1.0 },
    wrong:        { file: 'sfx-wrong.mp3',         volume: 0.9 },
    streak1:      { file: 'sfx-streak-1.mp3',      volume: 1.0 }, // lagataar 2 sahi
    streak2:      { file: 'sfx-streak-2.mp3',      volume: 1.0 }, // lagataar 3 sahi
    streak3:      { file: 'sfx-streak-3.mp3',      volume: 1.0 }, // lagataar 4 ya zyada
    bankSave:     { file: 'sfx-bank-save.mp3',     volume: 0.9 }, // jaldi jawab, waqt bacha
    bankUse:      { file: 'sfx-bank-use.mp3',      volume: 0.9 }, // bacha hua waqt istemal hua
    tick:         { file: 'sfx-tick.mp3',          volume: 0.8 },
    timerWarning: { file: 'sfx-timer-warning.mp3', volume: 0.8 },
    timeUp:       { file: 'sfx-time-up.mp3',       volume: 1.0 },
    hint:         { file: 'sfx-hint.mp3',          volume: 0.9 },
    // result
    coin:         { file: 'sfx-coin.mp3',          volume: 0.9 },
    star1:        { file: 'sfx-star-1.mp3',        volume: 1.0 },
    star2:        { file: 'sfx-star-2.mp3',        volume: 1.0 },
    star3:        { file: 'sfx-star-3.mp3',        volume: 1.0 },
    confetti:     { file: 'sfx-confetti.mp3',      volume: 0.9 },
    magic:        { file: 'sfx-magic.mp3',         volume: 0.9 },
    resultWin:    { file: 'result-win.mp3',        volume: 1.0 }, // tumhara banaya "joyful celebration"
    resultGood:   { file: 'result-good.mp3',       volume: 1.0 }, // tumhara banaya "group happy"
    resultLow:    { file: 'result-low.mp3',        volume: 1.0 }
  }
};
