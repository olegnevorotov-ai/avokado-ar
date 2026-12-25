'use strict';

(() => {
  const byId = id => document.getElementById(id);
  const pult = byId('pult');
  const projection = byId('projection');
  const stage = byId('stage');
  const slide = byId('slide');
  const coach = byId('coach');
  const next = byId('next');
  const previous = byId('previous');
  const pause = byId('pause');
  const replay = byId('replay');
  const numbers = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
  const stages = filmData.parts.map((part, index) => index === 3 ? 'Росток' : part);
  const leafStage = stages.indexOf('Листья');
  const votes = new Map();
  let choices = {};
  let screens = [];
  let current = 0;
  let phase;
  let mode;
  let lastMove = -Infinity;
  let lastEnd = -Infinity;
  let previousFocus;
  let enteredFullscreen = false;

  function text(tag, content, style) {
    const node = document.createElement(tag);
    node.textContent = content;
    if (style) node.className = style;
    return node;
  }

  function artwork(file, style) {
    const image = new Image();
    image.alt = '';
    image.src = offlineMedia.url(file);
    image.className = style;
    return image;
  }

  function sceneImage(file, style = 'scene') {
    const frame = text('div', '', style);
    frame.append(artwork(file, 'still'));
    return frame;
  }

  function intro(screen) {
    const content = byId(screen.template).content.cloneNode(true);
    if (screen.id === 'title') accentTheme(content.querySelector('h2'));
    if (screen.id === 'method') content.querySelector('[data-days]').textContent = filmData.days;
    slide.append(sceneImage(screen.image), content);
  }

  function lampLights() {
    const pair = text('div', '', 'lamps');
    pair.setAttribute('role', 'img');
    pair.setAttribute('aria-label', 'Две лампы. Слева белый свет, справа фиолетовый.');
    for (const color of ['white', 'violet']) {
      const light = text('div', '', `lamp ${color}`);
      light.append(text('span', '', 'beam'), text('span', '', 'shade'));
      pair.append(light);
    }
    return pair;
  }

  function voting(screen) {
    const panel = text('div', '', 'copy question');
    if (screen.id === 'lamp') {
      slide.append(lampLights());
      panel.append(
        text('p', 'Голосуем поднятием рук', 'eyebrow'),
        text('p', 'У нас зимой дни короткие, солнца мало.', 'winter'),
        text('h2', screen.question, 'question-text'),
      );
    } else {
      slide.append(sceneImage(screen.image));
      const { name, sub } = filmData.scenarios[screen.scenario];
      panel.append(
        text('p', `Голосование ${screen.number} из ${screen.total} · ${name}`, 'eyebrow'),
        text('h2', screen.question, 'question-text'),
      );
      if (screen.scenario === 'cool') panel.append(text('p', sub, 'temperature'));
    }
    const cards = text('div', '', 'answers');
    cards.setAttribute('role', 'group');
    cards.setAttribute('aria-label', 'Выбор зала');
    for (const option of screen.options ?? voteOptions) {
      const card = text('button', '', `answer ${option.id}`);
      card.id = `vote-${option.id}`;
      card.type = 'button';
      card.dataset.vote = option.id;
      const marker = text('span', 'Зал выбрал', 'vote-marker');
      marker.setAttribute('aria-hidden', 'true');
      card.append(marker, option.label);
      card.addEventListener('click', event => {
        if (votes.get(screen.scenario) === option.id) votes.delete(screen.scenario);
        else votes.set(screen.scenario, option.id);
        updateCards();
        if (event.detail) stage.focus();
      });
      cards.append(card);
    }

    function updateCards() {
      const selected = votes.get(screen.scenario);
      cards.classList.toggle('has-vote', Boolean(selected));
      for (const card of cards.children) card.ariaPressed = String(card.dataset.vote === selected);
    }

    updateCards();
    panel.append(cards);
    slide.append(panel);
  }

  function showConditions(screen) {
    const panel = text('section', '', 'conditions');
    panel.append(
      text('p', 'Выбор зала', 'eyebrow'),
      text('h2', 'Поможем косточке вырасти?'),
    );
    for (const { key, label, options } of conditionGroups) {
      const row = text('div', '', 'condition-row');
      const heading = text('h3', label);
      heading.id = 'condition-' + key;
      const buttons = text('div', '', 'choices');
      buttons.setAttribute('role', 'group');
      buttons.setAttribute('aria-labelledby', heading.id);
      for (const [value, name] of Object.entries(options)) {
        const button = text('button', name);
        button.type = 'button';
        button.id = 'choice-' + value;
        button.dataset.choice = value;
        button.ariaPressed = String(choices[key] === value);
        button.addEventListener('click', event => {
          choices[key] = value;
          for (const option of buttons.children) option.ariaPressed = String(option === button);
          controls();
          if (event.detail) stage.focus();
        });
        buttons.append(button);
      }
      row.append(heading, buttons);
      panel.append(row);
    }
    const hint = text('p', '', 'condition-hint');
    hint.setAttribute('role', 'status');
    panel.append(hint);
    slide.append(sceneImage(screen.image), panel);
  }

  function showSeed() {
    const answer = phase === 'seed';
    const panel = text('section', '', 'seed-detail');
    const photo = artwork(clipFiles('cut').still, 'seed-photo');
    const copy = text('div', '', 'seed-copy');
    copy.append(
      text('p', answer ? 'Откуда силы?' : 'Внутри косточки', 'eyebrow'),
      text('h2', answer ? 'Косточка кормит росток' : 'Здесь спрятан зародыш'),
      text('p', answer
        ? 'Семядоли — это две половинки косточки. Сначала ростку хватает их запасов.'
        : 'Две половинки косточки — семядоли. В них хранится запас питания.'),
    );
    panel.append(pultCharts.seed(photo, pultConfig.cutAnchors), copy);
    slide.append(panel);
  }

  function askWhy(afterWinter) {
    const panel = text('section', '', 'why');
    panel.append(
      text('p', afterWinter ? 'Вернёмся к пяти опытам без лампы.' : 'В темноте росток тоже появился.', 'reminder'),
      text('h2', afterWinter ? 'Зачем растению свет?' : 'Тогда зачем растению свет?'),
      text('p', afterWinter ? 'Сравним ростки на дневном свету и в темноте.'
        : 'У какого ростка раскрылись зелёные листья?', 'invitation'),
    );
    slide.append(panel);
  }

  function metric(label, value) {
    const tile = text('div', '', 'metric');
    tile.append(text('span', label), value);
    return tile;
  }

  function conclusion(screen) {
    const summary = researchConclusion(filmData);
    const panel = text('section', '', 'copy summary');
    if (hasLamp) panel.classList.add('winter-summary');
    panel.append(text('p', summary.eyebrow, 'eyebrow'), text('h2', summary.heading));
    for (const { body } of summary.findings) panel.append(text('p', body, 'finding'));
    slide.append(sceneImage(screen.image), panel);
  }

  function showGift(screen) {
    const qr = byId('gift-qr').content.firstElementChild.cloneNode(true);
    const copy = text('div', '', 'gift-copy');
    copy.append(
      text('h2', screen.heading),
      text('p', screen.instruction),
      text('p', screen.description),
      text('p', screen.address(qr.dataset.url), 'gift-address'),
    );
    const tree = artwork(screen.poster, 'gift-tree');
    tree.alt = screen.posterAlt;
    const panel = text('section', '', 'gift');
    panel.append(qr, copy, tree, text('p', screen.footer, 'gift-footer'));
    slide.append(panel);
  }

  function growthPanel(clip) {
    const scenario = clip === 'hero' ? 'best' : clip;
    const entry = filmData.scenarios[scenario];
    const days = clip === 'hero' ? pultConfig.heroDays : entry.days;
    const milestones = (clip === 'hero' ? pultConfig.heroStages : entry.stageFrames).slice();
    // Метка в ролике учитывает и зачатки. Этап начинается с первого листа,
    // который виден на кадре и учитывается моделью.
    const firstLeafFrame = milestones[leafStage];
    if (firstLeafFrame !== null) {
      const visibleLeaf = days.findIndex((day, frame) =>
        frame >= firstLeafFrame && entry.leaves[day] > 0);
      milestones[leafStage] = visibleLeaf < 0 ? null : visibleLeaf;
    }
    const panel = text('aside', '', 'growth');
    panel.setAttribute('aria-label', 'Показатели роста');
    const counter = text('p', '', 'eyebrow day');
    const height = text('strong', '', 'height-value');
    const stem = text('strong', '', 'stem-value');
    const plot = scenario === 'dark' ? null : pultCharts.growth(scenario);
    panel.append(text('p', '3D-модель', 'model'), counter);
    if (plot) {
      const heightLine = text('p', '', 'height');
      heightLine.append(text('span', 'Высота'), height, text('span', 'см'));
      panel.append(heightLine);
    } else panel.append(metric('Стебель', stem));
    const leaves = text('strong', '', 'leaf-value');
    const root = text('strong', '', 'root-value');
    const metrics = text('div', '', 'metrics');
    metrics.append(metric(plot ? 'Листьев' : 'Раскрытых листьев', leaves), metric('Корень', root));
    panel.append(metrics);
    if (plot) panel.append(plot.chart);
    const stepList = text('ol', '', 'steps');
    const stepItems = stages.map(label => text('li', label));
    stepList.append(...stepItems);
    panel.append(stepList);

    let previousDay;
    function update(seconds, ended = false) {
      // mediaTime соответствует показанному кадру. На ended фиксируем правую границу опыта.
      const frame = ended ? days.length - 1 : Math.min(days.length - 1, Math.floor(
        seconds * filmData.fps + 0.001,
      ));
      const day = days[frame];
      if (day !== previousDay) {
        panel.dataset.day = day;
        counter.textContent = `День ${day} из ${filmData.days}`;
        if (plot) {
          height.textContent = numbers.format(entry.height[day]);
          plot.reveal(day);
        }
        leaves.textContent = entry.leaves[day];
        root.textContent = `${numbers.format(entry.root[day])} см`;
        previousDay = day;
      }
      const active = stepItems.map((_, index) => milestones[index] !== null && milestones[index] <= frame);
      if (!plot) {
        const description = active[stages.indexOf('Росток')] ? 'Тонкий и бледный' : 'Ещё не появился';
        if (stem.textContent !== description) stem.textContent = description;
      }
      const latest = active.lastIndexOf(true);
      stepItems.forEach((step, index) => {
        step.classList.toggle('reached', active[index]);
        if (index === latest) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
      });
    }

    update(0);
    return { panel, update };
  }

  function observeVideo(video, update) {
    if ('requestVideoFrameCallback' in video) {
      const frame = (_now, { mediaTime }) => {
        if (!video.isConnected || video.ended) return;
        update(mediaTime);
        video.requestVideoFrameCallback(frame);
      };
      video.requestVideoFrameCallback(frame);
    } else {
      video.addEventListener('timeupdate', () => update(video.currentTime));
    }
  }

  function showAnswer(afterWinter) {
    const { heading, body, comparisons } = lightAnswer(filmData, afterWinter);
    const row = text('div', '', 'pair');
    for (const { scenario, name, image, leaves } of comparisons) {
      const figure = text('figure', '', 'plant');
      figure.dataset.scenario = scenario;
      const photo = sceneImage(image, 'portrait');
      const caption = text('figcaption', '');
      caption.append(text('span', name), text('strong', leafCountLabel(leaves)));
      figure.append(photo, caption);
      row.append(figure);
    }
    const panel = text('section', '', 'result');
    panel.append(
      text('p', afterWinter ? 'Пять опытов без лампы' : 'Раскрытые листья · 3D-модель', 'eyebrow'),
      text('h2', heading),
      text('p', body, 'explanation'),
    );
    slide.append(row, panel);
  }

  function lampResult(screen) {
    const winter = screen.clip === 'winter';
    const picture = text('figure', '', 'lamp-model');
    const caption = text('figcaption', '', 'lamp-caption');
    caption.append(text('strong', 'Отдельная 3D-модель'));
    if (!winter) caption.append('Так может расти авокадо под лампой.');
    const still = artwork(screen.files.still, 'lamp-still');
    still.alt = winter ? 'Авокадо с зелёными листьями под фитолампой.'
      : 'Слева в темноте бледный росток. Справа под фитолампой раскрылись зелёные листья.';
    picture.append(still, caption);
    const panel = text('section', '', 'result');
    panel.setAttribute('role', 'status');
    if (winter) {
      panel.append(
        text('p', 'Выбор зала · Фитолампа', 'eyebrow'),
        text('h2', 'Раскрылись зелёные листья!'),
        text('p', 'Солнца было мало, а лампа дала авокадо достаточно света для роста.', 'explanation'),
      );
    } else {
      const answer = voteResult(screen.scenario, votes.get(screen.scenario));
      panel.dataset.tone = answer.tone;
      panel.append(
        text('p', answer.heading, 'eyebrow'),
        text('h2', 'Да, фитолампа может помочь'),
        text('p', 'Подойдёт и белая лампа, если растению хватает света. '
          + 'В белом свете есть и красный, и синий.', 'explanation'),
      );
    }
    slide.append(picture, panel);
  }

  function showResult(screen) {
    const { summary, files } = screen;
    if (mode === 'gallery') {
      slide.append(artwork(files.still, 'clip-still'));
      return;
    }
    if (screen.id === 'cut') return showSeed();
    if (screen.clip === 'lamp' || screen.clip === 'winter') return lampResult(screen);
    if (screen.id === 'compare') {
      const comparison = text('section', '', 'compare');
      comparison.append(
        text('h2', `Сколько листьев раскрылось за ${filmData.days} дней?`),
        sceneImage(files.still, 'lineup'),
        pultCharts.comparison(),
        text('p', 'От лишней воды росток завял, хотя лист уже раскрылся.', 'compare-note'),
      );
      slide.append(comparison);
      return;
    }
    const stats = growthPanel(screen.clip);
    stats.update(0, true);
    const mini = miniConclusion(filmData, summary);
    slide.append(sceneImage(files.still, 'result-photo'));
    const panel = text('section', '', 'result');
    panel.setAttribute('role', 'status');
    if (screen.question) {
      const result = voteResult(summary, votes.get(summary));
      panel.dataset.tone = result.tone;
      panel.append(text('p', result.heading, 'eyebrow'));
    } else panel.append(text('p', filmData.scenarios[summary].name, 'eyebrow'));
    panel.append(text('h2', mini.heading), text('p', mini.body, 'explanation'));
    slide.append(panel, stats.panel);
  }

  function playVideo(video) {
    const fallback = byId('play-fallback');
    video.play().then(() => {
      fallback.hidden = true;
    }).catch(error => {
      if (!video.isConnected || error.name === 'AbortError') return;
      fallback.hidden = false;
      pause.textContent = 'Продолжить';
    });
  }

  function clip(screen) {
    const { clip: name, files } = screen;
    const frame = text('div', '', 'clip-frame');
    const video = document.createElement('video');
    video.src = offlineMedia.url(files.video);
    video.poster = offlineMedia.url(files.poster);
    video.playsInline = true;
    video.preload = 'auto';
    video.setAttribute('aria-label', pultConfig.titles[name]);
    const silent = name === 'lamp' || name === 'winter';
    const retry = text('button', silent ? 'Запустить ролик' : 'Запустить ролик со звуком', 'primary');
    retry.id = 'play-fallback';
    retry.type = 'button';
    retry.hidden = true;
    retry.addEventListener('click', () => {
      if (video.error) video.load();
      playVideo(video);
      stage.focus();
    });
    frame.append(video, retry);
    slide.append(frame);
    if (mode !== 'gallery' && screen.summary) {
      const stats = growthPanel(name);
      slide.append(stats.panel);
      observeVideo(video, stats.update);
    }
    video.addEventListener('error', () => {
      retry.hidden = false;
      retry.textContent = 'Не удалось открыть ролик. Повторить';
    });
    video.addEventListener('play', () => {
      if (video.isConnected) pause.textContent = 'Пауза';
    });
    video.addEventListener('pause', () => {
      if (video.isConnected) pause.textContent = 'Продолжить';
    });
    video.addEventListener('ended', () => {
      if (!video.isConnected) return;
      // После досмотра защищаем итог от пропуска, но сразу разрешаем повтор.
      lastEnd = performance.now();
      render('result');
    }, { once: true });
    playVideo(video);
  }

  function showLibrary() {
    const library = text('section', '', 'library');
    library.append(text('h2', 'Все ролики'));
    const grid = text('div', '', 'reels');
    for (const [index, screen] of gallery.entries()) {
      const { clip, image } = screen;
      const button = text('button', '', 'reel');
      button.type = 'button';
      button.id = `open-${clip}`;
      const frame = sceneImage(image, 'thumbnail');
      frame.append(text('span', clockText(pultConfig.seconds[clip] * 1000), 'runtime'));
      const label = clip === 'hero' ? 'Главный фильм'
        : clip === 'best' ? filmData.scenarios.best.name : pultConfig.titles[clip];
      button.append(frame, text('span', label, 'reel-title'));
      button.addEventListener('click', () => {
        current = index;
        render('play');
      });
      grid.append(button);
    }
    library.append(grid);
    slide.append(library);
  }

  const prompts = {
    title: 'Дайте представиться и назвать тему проекта.',
    goal: 'Спросите, кто ел авокадо. Напомните про догадку о воде.',
    method: 'Напомните про 3D-модель. Сравниваем стебли и листья.',
    hero: 'Покажите высоту деревца на линейке. Сколько листьев раскрылось?',
    cut: 'Покажите две половинки косточки. Где будущий побег, а где корешок?',
    cool: 'Покажите на линейке высоту ростка. Успели ли раскрыться листья?',
    dry: 'Покажите, где вода. Спросите, треснула ли косточка.',
    wet: 'Вернитесь к догадке о воде. Что случилось с ростком?',
    dark: 'Росток появился без света! Спросите, откуда у него силы. Дайте залу ответить.',
    compare: 'Сравните листья в пяти опытах. Что стало с ростком в избытке воды?',
    conclusion: hasLamp
      ? 'Напомни про воду в меру и будущий опыт с лампой.'
      : 'Пусть прозвучат обе части гипотезы и вывод о воде.',
    gift: 'Покажите оборот карточки. Дайте время на QR-код и благодарность.',
  };

  const lampPrompts = {
    vote: 'Напомни про зиму. Попроси поднять руки за «да», потом за «нет».',
    play: 'Красный и синий свет вместе кажутся фиолетовыми. В белом свете много цветов.',
    result: 'Лампа даёт свет для фотосинтеза. Так растение делает себе еду.',
  };

  function cue(screen) {
    if (screen.id === 'lamp') return lampPrompts[phase];
    if (phase === 'vote') return screen.number === 1
      ? 'Покажите обе стороны карточки. Досчитайте до пяти и отметьте выбор зала.'
      : 'Подождите пять секунд. Отметьте выбор зала и нажмите дальше.';
    if (phase === 'conditions') {
      if (conditionStatus(choices) !== 'ready') {
        if (hasLamp) return 'Пусть зал выберет по одному ответу в каждом ряду.';
        return 'Попросите зал выбрать по одному условию в каждом ряду. Дайте время передумать.';
      }
      if (screen.clip === 'winter') return 'Зал выбрал фитолампу. Покажи, как под ней растёт авокадо.';
      if (hasLamp) return 'Назови выбор зала и запусти главный фильм.';
      return 'Повторите выбор зала вслух. Когда все готовы, запустите главный фильм.';
    }
    if (phase === 'seed') return 'Покажите семядоли. В них запас еды для ростка на первое время.';
    if (screen.clip === 'winter' && phase === 'result') {
      return 'Покажи зелёные листья. В этой модели растению хватило света от лампы.';
    }
    if (screen.clip === 'winter' && phase === 'why') {
      return 'Вернись к пяти опытам без лампы. Зачем нужен свет?';
    }
    if (phase === 'why') return 'Зачем нужен свет? Подождите ответа. Предложите сравнить листья.';
    if (phase === 'reveal') return 'Покажите зелёные листья. На свету растение само делает в них еду.';
    if (phase === 'play') return 'Смотрим молча. После ролика будет время договорить.';
    return prompts[screen.id];
  }

  let timer;
  let started;
  let elapsed;
  let onHold = false;
  let resumeFilm = false;

  function tick() {
    byId('elapsed').textContent = clockText(performance.now() - started);
  }

  function clearChoices() {
    votes.clear();
    choices = {};
  }

  function resetRehearsal() {
    clearInterval(timer);
    onHold = false;
    started = performance.now();
    timer = setInterval(tick, 200);
    tick();
    byId('hold').textContent = 'Пауза';
    stage.inert = false;
    current = 0;
    lastMove = performance.now();
    clearChoices();
    render('page');
  }

  function holdRehearsal() {
    const video = slide.querySelector('video');
    onHold = !onHold;
    if (onHold) {
      elapsed = performance.now() - started;
      clearInterval(timer);
      byId('elapsed').textContent = clockText(elapsed);
      resumeFilm = video && !video.paused;
      video?.pause();
    } else {
      started = performance.now() - elapsed;
      timer = setInterval(tick, 200);
      if (resumeFilm && video) playVideo(video);
    }
    stage.inert = onHold;
    byId('hold').textContent = onHold ? 'Продолжить' : 'Пауза';
    controls();
    if (!onHold) stage.focus();
  }

  function controls() {
    const library = mode === 'gallery';
    const last = current === screens.length - 1;
    const screen = selectedScreen(screens[current], choices);
    const playing = phase === 'play';
    const track = byId('track');
    const step = byId('step');
    const label = next.querySelector('span');
    step.hidden = library;
    track.hidden = library;
    previous.hidden = library;
    previous.disabled = !current || onHold;
    // На репетиции одна общая пауза для часов и фильма.
    pause.hidden = !playing || mode === 'rehearsal';
    replay.hidden = !(phase === 'result' || (library && playing));
    next.hidden = phase === 'list';
    next.disabled = pause.disabled = replay.disabled = onHold;
    if (phase === 'conditions') {
      const status = conditionStatus(choices);
      next.disabled = onHold || status !== 'ready';
      slide.querySelector('.condition-hint').textContent = {
        incomplete: 'Выберите по одному ответу в каждом ряду.',
        retry: 'Вспомните опыты. Что стоит изменить?',
        ready: screen.clip === 'winter'
          ? 'Посмотрим, как растёт авокадо под фитолампой!'
          : 'Условия выбраны! Посмотрим, что вырастет?',
      }[status];
    }
    if (!pause.hidden) {
      pause.textContent = slide.querySelector('video').paused ? 'Продолжить' : 'Пауза';
    }
    if (library) label.textContent = 'К списку';
    else {
      step.textContent = `${current + 1} / ${screens.length}`;
      track.replaceChildren(...screens.map((_, index) =>
        text('span', '', index <= current ? 'done' : '')));
      const actions = {
        conditions: 'Запустить фильм', vote: 'Смотреть', play: 'К итогу',
        result: screen.id === 'dark' ? 'Узнать ответ' : 'Дальше', why: 'Сравнить',
      };
      label.textContent = last ? 'Завершить' : actions[phase] ?? 'Дальше';
    }
    next.title = library ? 'К списку (←)' : last ? 'Завершить показ' : `${label.textContent} (пробел или →)`;
    if (mode === 'rehearsal') {
      byId('cue').textContent = onHold ? 'Репетиция на паузе.' : cue(screen);
    }
  }

  function render(nextPhase) {
    slide.querySelector('video')?.pause();
    slide.replaceChildren();
    slide.scrollTop = 0;
    const screen = selectedScreen(screens[current], choices);
    phase = nextPhase;
    slide.dataset.screen = phase === 'list' ? 'gallery' : screen.id;
    slide.dataset.phase = phase;
    if (phase === 'list') showLibrary();
    else if (phase === 'play') clip(screen);
    else if (phase === 'result') showResult(screen);
    else if (phase === 'vote') voting(screen);
    else if (phase === 'conditions') showConditions(screen);
    else if (phase === 'seed') showSeed();
    else if (phase === 'why') askWhy(screen.clip === 'winter');
    else if (phase === 'reveal') showAnswer(screen.clip === 'winter');
    else if (screen.template) intro(screen);
    else if (screen.summary) conclusion(screen);
    else showGift(screen);
    controls();
    if (!onHold) stage.focus();
  }

  function returnToList() {
    render('list');
    byId(`open-${screens[current].clip}`).focus();
  }

  function toggleFilm() {
    const video = slide.querySelector('video');
    if (!video || onHold) return;
    if (video.paused) playVideo(video);
    else video.pause();
    stage.focus();
  }

  function move(direction) {
    if (onHold) return;
    if (mode === 'gallery') {
      if (phase !== 'list') {
        if (direction < 0) returnToList();
        else if (phase === 'result') render('play');
        else toggleFilm();
      }
      return;
    }
    if (direction > 0 && phase === 'conditions' && conditionStatus(choices) !== 'ready') return;
    const now = performance.now();
    if (!canAdvance(Math.max(lastMove, lastEnd), now)) return;
    const phases = slidePhases(screens[current]);
    let index = phases.indexOf(phase) + direction;
    // Назад возвращает к вопросу или к итогу предыдущего шага без автозапуска звука.
    if (direction < 0 && phases[index] === 'play') index--;
    if (phases[index]) render(phases[index]);
    else {
      const target = current + direction;
      if (!screens[target]) return;
      current = target;
      render(slidePhases(screens[current]).at(direction > 0 ? 0 : -1));
    }
    lastMove = now;
  }

  function close() {
    if (!pult.open) return;
    enteredFullscreen = false;
    clearInterval(timer);
    clearChoices();
    onHold = false;
    stage.inert = false;
    coach.hidden = true;
    slide.querySelector('video')?.pause();
    slide.replaceChildren();
    delete slide.dataset.screen;
    pult.close();
    const restoreFocus = () => {
      if (!pult.open) previousFocus.focus();
    };
    if (document.fullscreenElement === projection) {
      document.exitFullscreen().then(restoreFocus, restoreFocus);
    } else restoreFocus();
  }

  function start(button) {
    previousFocus = button;
    mode = button.id.slice('start-'.length);
    screens = mode === 'gallery' ? gallery : websiteSlides(mode === 'short');
    current = 0;
    clearChoices();
    pult.showModal();
    lastMove = performance.now();
    coach.hidden = mode !== 'rehearsal';
    if (mode === 'rehearsal') resetRehearsal();
    else render(mode === 'gallery' ? 'list' : 'page');
    // Если браузер не разрешит полный экран, диалог уже занимает всё окно.
    projection.requestFullscreen?.().catch(() => {});
  }

  for (const button of document.querySelectorAll('.actions button')) {
    button.addEventListener('click', () => start(button));
  }
  byId('hold').addEventListener('click', holdRehearsal);
  byId('reset').addEventListener('click', resetRehearsal);
  byId('exit').addEventListener('click', close);
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => {
    if (mode === 'gallery') returnToList();
    else if (current === screens.length - 1) {
      if (canAdvance(lastMove, performance.now())) close();
    } else move(1);
  });
  replay.addEventListener('click', () => {
    if (replay.hidden || onHold) return;
    const now = performance.now();
    // После возврата «Повторить» может оказаться под вторым щелчком по «Назад».
    if (mode !== 'gallery' && lastMove > lastEnd && !canAdvance(lastMove, now)) return;
    lastMove = now;
    render('play');
  });
  pause.addEventListener('click', toggleFilm);
  stage.addEventListener('click', event => {
    if (phase !== 'conditions' && !event.target.closest('button')) move(1);
  });
  pult.addEventListener('keydown', event => {
    if (event.repeat && [' ', 'Enter', 'ArrowRight', 'ArrowLeft'].includes(event.key)) {
      event.preventDefault();
      return;
    }
    if (![' ', 'ArrowRight', 'ArrowLeft', 'Escape'].includes(event.key)) return;
    if (event.key === ' ' && event.target.matches('button')) return;
    event.preventDefault();
    if (event.key === 'Escape') close();
    else move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  pult.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === projection && pult.open) enteredFullscreen = true;
    else if (enteredFullscreen) close();
  });
})();
