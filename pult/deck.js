'use strict';

// Порядок фильтрации общий с выступлением на флешке.
const websiteBaseSlides = typeof module === 'undefined'
  ? slidesFor
  : require('../presentation/slides.js').slidesFor;

const websiteIntro = [
  { id: 'title', template: 'intro-title', image: 'hero-theme.jpg' },
  { id: 'goal', template: 'intro-goal', image: 'cut-start.jpg' },
  { id: 'method', template: 'intro-method', image: 'hero-root.jpg' },
];

const voteOptions = [
  { id: 'grow', label: 'Вырастет' },
  { id: 'no-growth', label: 'Не вырастет' },
];

// В обычной сборке пяти опытов дополнительного фильма в конфигурации нет.
const hasLamp = typeof pultConfig === 'undefined' || Object.hasOwn(pultConfig.seconds, 'lamp');
const hasWinter = hasLamp && (typeof pultConfig === 'undefined' || Object.hasOwn(pultConfig.seconds, 'winter'));
const lampQuestion = {
  id: 'lamp', clip: 'lamp', scenario: 'lamp', files: clipFiles('lamp'),
  question: 'Поможет ли фитолампа авокадо, если солнечного света мало?',
  options: [{ id: 'yes', label: 'Да' }, { id: 'no', label: 'Нет' }],
  correct: ['yes'],
};

const conditionGroups = [
  { key: 'temperature', label: 'Температура', options: { cool: 'Прохладно', warm: 'Тепло' } },
  { key: 'water', label: 'Вода', options: { dry: 'Мало', enough: 'В меру', wet: 'Много' } },
  { key: 'light', label: 'Свет', options: hasWinter
    ? { dark: 'Темнота', light: 'Солнца хватает', lamp: 'Мало солнца + фитолампа' }
    : { dark: 'Темно', light: 'Светло' } },
];

/** Одна проверка для подсказки, кнопки и клавиш. Отдельные ответы не оцениваем. */
function conditionStatus({ temperature, water, light }) {
  if (!temperature || !water || !light) return 'incomplete';
  const enoughLight = light === 'light' || (hasWinter && light === 'lamp');
  return temperature === 'warm' && water === 'enough' && enoughLight ? 'ready' : 'retry';
}

/** На том же шаге меняются фильм и его итог. Замеры best относятся только к дневному свету. */
function selectedScreen(screen, choices) {
  if (screen.id !== 'hero' || choices.light !== 'lamp' || conditionStatus(choices) !== 'ready') {
    return screen;
  }
  return { ...screen, clip: 'winter', files: clipFiles('winter'), summary: null };
}

const experiments = {
  best: {
    heading: 'Как растёт косточка',
    body: ({ height, leaves }, days) =>
      'Сначала трещина, потом корень, потом росток и листья. '
      + `За ${days} дней — деревце ${height} см и ${leafCountLabel(leaves)}.`,
  },
  cool: {
    correct: ['grow'],
    heading: 'Косточке нужно тепло',
    body: ({ height, leaves }) =>
      `Росток появился, но совсем маленький — около ${height} см и ${leaves === 0
        ? 'ни одного листа' : leafCountLabel(leaves)}.`,
  },
  dry: {
    correct: ['no-growth'],
    heading: 'Без воды ничего не выросло',
    body: () => 'Косточка засохла и даже не треснула.',
  },
  wet: {
    correct: ['no-growth'],
    heading: 'Воды нужно в меру',
    body: () => 'Росток сначала рос, а потом загнил и завял. Под водой корню не хватило воздуха.',
  },
  dark: {
    correct: ['grow'],
    heading: 'Росток появился!',
    body: () => 'Откуда у него силы?',
  },
};

function researchConclusion(data) {
  const eyebrow = 'Моя гипотеза подтвердилась не вся';
  if (hasLamp) return {
    eyebrow,
    heading: 'Тепло, вода в меру и достаточно света',
    findings: [
      { body: 'Без воды косточка засохла, а от лишней воды росток загнил.' },
      { body: 'Зимой, когда солнца мало, может помочь фитолампа.' },
      { body: 'Хочу проверить это в следующем опыте!' },
    ],
  };
  const { height } = finalMeasurements(data, 'best');
  return {
    eyebrow,
    heading: 'Нужны тепло, свет и вода',
    findings: [
      { body: 'А вот воды нужно в меру. Без неё косточка засохла, а от лишней воды росток загнил.' },
      { body: 'В темноте косточка проросла. А для зелёных листьев нужен свет.' },
      { body: `И нужно терпение: ${data.days} дней — деревце ${height} см.` },
    ],
  };
}

const giftSlide = {
  id: 'gift',
  poster: 'gift.png',
  heading: 'Авокадо в подарок',
  instruction: 'Наведите камеру телефона на QR-код.',
  description: 'Деревце появится прямо у вас на столе. А дома вас ждёт дерево с плодами!',
  address: url => url.replace(/^https:\/\/|\/$/g, ''),
  posterAlt: 'Дерево авокадо с плодами',
  footer: 'Спасибо за внимание!',
};

function finalMeasurements(data, scenario) {
  const entry = data.scenarios[scenario];
  const leaves = Math.round(entry.leaves[data.days]);
  if (scenario === 'dark') return { leaves };
  return { height: Math.round(entry.height[data.days]), leaves };
}

function leafCountLabel(count) {
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  if (lastTwo >= 11 && lastTwo <= 14) return `${count} листьев`;
  if (lastDigit === 1) return `${count} лист`;
  if (lastDigit >= 2 && lastDigit <= 4) return `${count} листа`;
  return `${count} листьев`;
}

function miniConclusion(data, scenario) {
  const { heading, body } = experiments[scenario];
  return { heading, body: body(finalMeasurements(data, scenario), data.days) };
}

function lightAnswer(data, afterWinter = false) {
  const pair = [
    { scenario: 'best', name: afterWinter ? 'Дневной свет' : 'На свету' },
    { scenario: 'dark', name: 'В темноте' },
  ];
  return {
    heading: 'Свет помогает растению питаться',
    body: 'Запасы в косточке кончаются. На свету растение само создаёт питательные вещества в листьях.',
    comparisons: pair.map(({ scenario, name }) => ({
      scenario, name, leaves: data.scenarios[scenario].leaves[data.days], image: clipFiles(scenario).still,
    })),
  };
}

function voteResult(scenario, selection) {
  const { correct } = scenario === 'lamp' ? lampQuestion : experiments[scenario];
  if (selection == null) {
    if (scenario === 'lamp') return { tone: 'answer', heading: 'Свет для растений' };
    if (scenario === 'dark') return { tone: 'answer', heading: 'Опыт в темноте' };
    const answer = voteOptions.find(option => option.id === correct[0]).label.toLowerCase();
    return { tone: 'answer', heading: `Правильный ответ: ${answer}` };
  }
  if (correct.includes(selection)) {
    return { tone: 'right', heading: 'Зал угадал!' };
  }
  return { tone: 'wrong', heading: 'Зал не угадал!' };
}

function clipFiles(clip) {
  return { video: `${clip}.mp4`, poster: `${clip}-start.jpg`, still: `${clip}-end.jpg` };
}

const coverFile = 'hero-crack.jpg';
const galleryClips = ['hero', 'cut', 'best', 'cool', 'dry', 'wet', 'dark'];
if (hasLamp) galleryClips.push('lamp');
if (hasWinter) galleryClips.push('winter');
const gallery = [...galleryClips, 'compare'].map(clip => {
  const files = clipFiles(clip);
  const image = clip === 'hero' ? coverFile
    : ['best', 'dry', 'dark', 'lamp', 'winter', 'compare'].includes(clip) ? files.poster : files.still;
  return { id: clip, clip, files, image };
});

/** Привязать вопрос к ролику, чтобы номер шага не менялся от голосования до вывода. */
function websiteSlides(short) {
  const slides = websiteBaseSlides(short);
  const screens = [...websiteIntro];
  // В пульте зал собирает условия для главного фильма после четырёх опытов.
  const clips = slides.filter(screen => screen.clip && screen.clip !== 'hero');
  clips.splice(clips.findIndex(screen => screen.clip === 'compare'), 0,
    slides.find(screen => screen.clip === 'hero'));
  for (const screen of clips) {
    const poll = slides.find(entry => entry.scenario === screen.clip);
    const files = clipFiles(screen.clip);
    const scenario = screen.clip === 'hero' ? 'best' : screen.clip;
    const summary = Object.hasOwn(experiments, scenario) ? scenario : null;
    const image = screen.clip === 'hero' ? clipFiles('best').poster : files.poster;
    const step = { ...poll, ...screen, image, files, summary };
    if (screen.id === 'dark') step.question = 'Может ли косточка прорасти без света?';
    screens.push(step);
    if (screen.id === 'dark' && hasLamp) screens.push(lampQuestion);
  }
  screens.push({ id: 'conclusion', image: clipFiles('best').still, summary: 'research' });
  return [...screens, giftSlide];
}

function slidePhases(screen) {
  if (!screen.clip) return ['page'];
  if (screen.id === 'dark') return ['vote', 'play', 'result', 'seed'];
  if (screen.id === 'hero') return ['conditions', 'play', 'result', 'why', 'reveal'];
  return screen.question ? ['vote', 'play', 'result'] : ['play', 'result'];
}

function websiteMedia() {
  const media = [coverFile];
  for (const screen of [...websiteSlides(false), ...gallery]) {
    media.push(screen.image, screen.poster, ...Object.values(screen.files ?? {}));
  }
  return [...new Set(media.filter(Boolean))];
}

const advanceInterval = 350;

function canAdvance(last, now) {
  return now - last >= advanceInterval;
}

function clockText(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
}

if (typeof module !== 'undefined') {
  module.exports = {
    websiteSlides, websiteMedia, voteResult, gallery, coverFile, slidePhases, lightAnswer,
    conditionStatus, selectedScreen, advanceInterval,
    miniConclusion, researchConclusion, finalMeasurements, leafCountLabel, clockText, canAdvance,
  };
}
