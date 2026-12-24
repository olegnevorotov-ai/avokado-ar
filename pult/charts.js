'use strict';

const pultCharts = (() => {
  const colors = {
    best: '#a1d468',
    cool: '#75cffe',
    dry: '#f78d8d',
    wet: '#ffbd65',
  };
  const axisStep = 10;
  const maxHeight = Math.max(...Object.keys(colors).flatMap(id => filmData.scenarios[id].height));
  const ceiling = Math.ceil(maxHeight / axisStep) * axisStep || axisStep;

  function svgNode(tag, values, content) {
    const node = document.createElementNS('http:' + '//www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(values)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function axes(width, height, rightMargin, label) {
    const left = 36;
    const right = width - rightMargin;
    const top = 28;
    const bottom = height - 28;
    const x = day => left + day / filmData.days * (right - left);
    const y = value => bottom - value / ceiling * (bottom - top);
    const chart = svgNode('svg', {
      viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label, class: 'height-chart',
    });
    const grid = svgNode('g', { class: 'chart-grid' });
    for (let value = 0; value <= ceiling; value += axisStep) {
      grid.append(
        svgNode('line', { x1: left, x2: right, y1: y(value), y2: y(value) }),
        svgNode('text', { x: left - 8, y: y(value) + 5, 'text-anchor': 'end' }, value),
      );
    }
    grid.append(svgNode('text', { x: 5, y: 13 }, 'см'));
    for (const fraction of [0, .5, 1]) {
      const day = Math.round(fraction * filmData.days);
      grid.append(svgNode('text', {
        x: x(day), y: height - 3, 'text-anchor': fraction === 1 ? 'end' : 'middle',
      }, fraction === 1 ? `${day} дней` : day));
    }
    chart.append(grid);
    return { chart, x, y };
  }

  function addSeries({ chart, x, y }, scenario) {
    const { height } = filmData.scenarios[scenario];
    const color = colors[scenario];
    const points = height.map((value, day) => `${x(day)},${y(value)}`);
    const curve = svgNode('polyline', { stroke: color, fill: 'none', class: 'height-line' });
    const point = svgNode('circle', { r: 5, fill: color });
    chart.append(curve, point);

    function reveal(day) {
      curve.setAttribute('points', points.slice(0, day + 1).join(' '));
      point.setAttribute('cx', x(day));
      point.setAttribute('cy', y(height[day]));
    }

    return reveal;
  }

  function growth(scenario) {
    const plot = axes(380, 226, 8, 'Высота авокадо по дням');
    return { chart: plot.chart, reveal: addSeries(plot, scenario) };
  }

  /** Слева направо в порядке кадров фильма, в том числе для опытов без листьев. */
  function comparison() {
    const key = document.createElement('ol');
    key.className = 'legend';
    for (const [scenario, entry] of Object.entries(filmData.scenarios)) {
      const row = document.createElement('li');
      row.dataset.scenario = scenario;
      const name = document.createElement('strong');
      name.textContent = entry.name;
      const stats = document.createElement('span');
      stats.textContent = leafCountLabel(entry.leaves[filmData.days]);
      row.append(name, stats);
      key.append(row);
    }
    return key;
  }

  /** Кадр и точки масштабируются вместе в координатах одной схемы.
   * Вокруг точек оставляем края почки и корешка, стрелки заканчиваем рядом с ними. */
  function seed(photo, anchors) {
    const width = 800;
    const height = 576;
    const cropWidth = 496;
    const zoom = 1.28;
    const photoWidth = 1920 * zoom;
    const photoHeight = 1080 * zoom;
    const labels = {
      cotyledons: 'Запас питания', bud: 'Будущий побег', radicle: 'Будущий корень',
    };
    const points = Object.entries(anchors).map(([name, { x, y }]) => ({
      name, x: x * photoWidth, y: y * photoHeight,
    })).sort((a, b) => a.y - b.y);
    const xs = points.map(point => point.x);
    const left = (cropWidth - Math.min(...xs) - Math.max(...xs)) / 2;
    const top = (height - points[0].y - points.at(-1).y) / 2;
    const map = document.createElement('figure');
    map.className = 'seed-map';
    map.style.aspectRatio = width + ' / ' + height;
    const crop = document.createElement('div');
    crop.className = 'seed-crop';
    crop.style.width = cropWidth / width * 100 + '%';
    photo.style.width = photoWidth / cropWidth * 100 + '%';
    photo.style.left = left / cropWidth * 100 + '%';
    photo.style.top = top / height * 100 + '%';
    crop.append(photo);
    const svg = svgNode('svg', {
      viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-labelledby': 'seed-title seed-desc',
    });
    svg.append(
      svgNode('title', { id: 'seed-title' }, 'Косточка авокадо в разрезе'),
      svgNode('desc', { id: 'seed-desc' }, 'Между семядолями спрятан зародыш. '
        + 'Сверху у него будущий побег, снизу корешок. В семядолях хранится запас питания.'),
    );
    map.append(crop, svg);
    points.forEach(({ name, x, y }, index) => {
      const end = top + y;
      const center = (index + .5) * height / points.length;
      // Короткий указатель идёт прямо, более длинный меняет ряд у края фото.
      const row = Math.abs(center - end) < 36 ? end : center;
      const label = document.createElement('span');
      label.textContent = labels[name];
      label.className = 'seed-label';
      label.style.top = row / height * 100 + '%';
      label.setAttribute('aria-hidden', 'true');
      map.append(label);
      const tip = left + x + (name === 'cotyledons' ? 0 : 42 * zoom);
      const bend = Math.max(tip + 34, 436 + (end - row) * .2);
      const arrow = svgNode('g', { 'data-part': name });
      arrow.append(
        svgNode('path', { d: `M 516 ${row} H ${bend} V ${end} H ${tip + 17}`, class: 'leader' }),
        svgNode('path', { d: `M ${tip} ${end} l 24 -12 v 24 Z` }),
      );
      svg.append(arrow);
    });
    return map;
  }

  return { growth, comparison, seed };
})();
