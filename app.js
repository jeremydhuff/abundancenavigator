/* 1 helpers  2 rows  3 national list (national.html)  4 atlas map (atlas.html) */
(function () {
  const { atlas, national, categories, california, atlasCategories, checked } = window.DATA;
  const CA = 'Abundance in California';
  /* one colour per cause; identity only */
  const COLOR = {
    'YIMBY and land value tax': '#0072B2', 'Transit and construction costs': '#C24E00',
    'Education reform': '#8E3B8C', 'Fiscal sustainability': '#00795C', 'Abundance and state capacity': '#7A0019',
    'State fiscal policy': '#00795C',
    'State capacity': '#7A0019',
    /* national only */
    'Abundance in California': '#D9A514',
    'Clean energy abundance': '#4B6B00', 'AI policy': '#2B2D6E', 'Accelerating science': '#00727E',
    'Health reform': '#B0235F', 'Electoral reform': '#6B4423', 'Electing swing-district Democrats': '#4A5560',
    'Global health and direct aid': '#8A6100',
  };
  const active = new Set();               /* the selected cause; empty means all */
  const shown = o => !active.size || active.has(o.cat);
  const $ = s => document.querySelector(s);

  /* 1 helpers */
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  /* 2 rows: what it does, impact of $10,000, donation link */
  function row(o) {
    const r = el('div', 'row');
    const a = el('div');
    a.append(el('h3', null, o.name));
    if (o.scope === 'local' && o.city) a.append(el('div', 'meta', o.city));
    if (o.what) a.append(el('p', null, o.what));
    const b = el('div', 'impact ' + (o.impact || '').toLowerCase());
    b.append(el('b', null, o.impact || 'Unknown'), el('small', null, o.detail));
    const c = el('div');
    const link = el('a', 'give', o.action + ' →');
    link.href = o.link; link.target = '_blank'; link.rel = 'noopener';
    c.append(link, el('div', 'note', o.tax));
    if (o.note) c.append(el('div', 'note', o.note));
    r.append(a, b, c);
    return r;
  }

  $('#foot').textContent = 'Source: IRS Form 990 filings, FEC committee records and organisations’ own sites. Checked ' + checked + '.';

  /* 3 national list: a panel per cause, then that cause's groups (#c-<cause>) */
  let byImpact = false, openCat = null;
  function nationalView() {
    const cat = [CA, ...categories].find(c => location.hash === '#c-' + slug(c));
    if (cat !== openCat) { byImpact = false; openCat = cat; }   /* each panel opens in clout order */
    $('#panels').hidden = !!cat;
    $('#cats').hidden = !cat;
    if (cat) {
      const list = inPanel(cat);
      if (byImpact) list.sort((x, y) => y.sort - x.sort);   /* lists arrive in clout order */
      const sorter = el('div', 'sorter');
      sorter.append(el('span', null, 'Sort by'));
      [[false, 'Clout'], [true, 'Impact: how far $10,000 goes']].forEach(([value, text]) => {
        const btn = el('button', null, text);
        btn.type = 'button';
        btn.setAttribute('aria-pressed', value === byImpact);
        btn.addEventListener('click', () => { byImpact = value; const y = window.scrollY; nationalView(); window.scrollTo(0, y); });
        sorter.append(btn);
      });
      const back = el('a', 'back', '\u2190 All causes');
      back.href = 'national.html';
      back.addEventListener('click', e => { e.preventDefault(); history.pushState(null, '', location.pathname); nationalView(); });
      $('#cats').replaceChildren(back, el('h2', null, cat + ' \u00b7 ' + list.length), sorter, ...list.map(row));
    }
    window.scrollTo(0, 0);
  }
  function inPanel(cat) { return cat === CA ? [...california] : national.filter(o => o.cat === cat); }
  if ($('#panels')) {
    [CA, ...categories].forEach(cat => {
      const n = inPanel(cat).length;
      const p = el('a', cat === CA ? 'panel gold' : 'panel');
      p.style.setProperty('--c', COLOR[cat]);
      p.href = '#c-' + slug(cat);
      p.append(el('strong', null, cat), el('span', null, n + (n === 1 ? ' organization' : ' organizations')));
      $('#panels').append(p);
    });
    addEventListener('popstate', nationalView);
    addEventListener('hashchange', nationalView);
    nationalView();
  }

  /* 4 atlas map */
  const W = 975, H = 610;
  const svg = window.d3 && d3.select('#map');
  const inState = s => atlas.filter(o => shown(o) && (o.state === s || o.also.includes(s)));
  const stateNames = [];
  let features, path, projection, gStates, gMarks, selected = null;

  function fillPicker(names) {
    const pick = $('#pick');
    pick.append(new Option('Choose a state', ''));
    names.forEach(n => pick.append(new Option(n + ' (' + inState(n).length + ')', n)));
    pick.addEventListener('change', () => select(pick.value || null));
    $('#back').addEventListener('click', () => select(null));
  }

  function filters() {
    const box = $('#filters');
    const make = (text, cat) => {
      const b = el('button');
      b.type = 'button';
      b.dataset.cat = cat || '';
      if (cat) b.style.setProperty('--c', COLOR[cat]);
      b.append(el('i'), document.createTextNode(text + ' · ' + atlas.filter(o => !cat || o.cat === cat).length));
      b.addEventListener('click', () => {
        const again = active.has(cat);      /* one cause at a time; clicking it again shows all */
        active.clear();
        if (cat && !again) active.add(cat);
        refresh();
      });
      box.append(b);
    };
    /* back to the whole country; shown only while a state is open */
    const up = el('button', 'up', '\u2190');
    up.type = 'button'; up.id = 'up'; up.hidden = true;
    up.title = 'Back to the whole country';
    up.setAttribute('aria-label', 'Back to the whole country');
    up.addEventListener('click', () => select(null));
    box.append(up);
    make('All causes');
    atlasCategories.forEach(c => make(c, c));
    pressed();
  }
  function pressed() {
    $('#filters').querySelectorAll('button[data-cat]').forEach(b =>
      b.setAttribute('aria-pressed', b.dataset.cat ? active.has(b.dataset.cat) : !active.size));
  }
  function refresh() {
    pressed();
    [...$('#pick').options].forEach(o => { if (o.value) o.text = o.value + ' (' + inState(o.value).length + ')'; });
    ledger();
    tip();
    if (!gStates) return;
    gStates.selectAll('path').classed('has', f => inState(f.properties.name).length > 0);
    draw(zoomFor(selected));
  }
  async function initMap() {
    const us = window.US;
    projection = d3.geoAlbersUsa().scale(1300).translate([W / 2, H / 2]);
    path = d3.geoPath(projection);
    features = topojson.feature(us, us.objects.states).features.filter(f => path(f));
    features.forEach(f => stateNames.push(f.properties.name));
    stateNames.sort();
    fillPicker(stateNames);
    gStates = svg.append('g');
    gStates.selectAll('path').data(features).join('path')
      .attr('d', path)
      .attr('class', f => 'st' + (inState(f.properties.name).length ? ' has' : ''))
      .on('click', (e, f) => select(f.properties.name === selected ? null : f.properties.name))
      .on('mousemove', (e, f) => tip(e, f.properties.name + ' · ' + inState(f.properties.name).length + ' groups'))
      .on('mouseleave', () => tip())
      /* Neighbours drawn later paint over a shared border, so bring the outlined state to the front. */
      .on('mouseenter', function () { d3.select(this).raise(); gStates.select('.on').raise(); });
    gMarks = svg.append('g');
    select(selected, true);
  }

  function tip(e, text) {
    const t = $('#tip');
    if (!text) { t.hidden = true; return; }
    t.textContent = text; t.hidden = false;
    const w = t.offsetWidth;
    t.style.left = (e.clientX + 16 + w > innerWidth ? e.clientX - w - 16 : e.clientX + 16) + 'px';
    t.style.top = (e.clientY + 16) + 'px';
  }

  function zoomFor(name) {
    if (!name) return { k: 1, x: 0, y: 0 };
    const f = features.find(d => d.properties.name === name);
    const [[x0, y0], [x1, y1]] = path.bounds(f);
    const k = Math.min(16, 0.82 / Math.max((x1 - x0) / W, (y1 - y0) / H));
    return { k, x: W / 2 - k * (x0 + x1) / 2, y: H / 2 - k * (y0 + y1) / 2 };
  }

  /* Markers are drawn in screen units (viewBox px), so they keep their size at any zoom. */
  function marks(t) {
    const place = p => [p[0] * t.k + t.x, p[1] * t.k + t.y];
    const nodes = [];
    features.forEach(f => {
      const name = f.properties.name;
      if (selected && name !== selected) return;
      const groups = inState(name).filter(o => o.scope === 'state');
      if (!groups.length) return;
      const [cx, cy] = place(path.centroid(f));
      if (!selected) {
        nodes.push({ kind: 'state', state: name, x: cx, y: cy, r: name === 'District of Columbia' ? 6 : 9, count: groups.length,
          label: name + ': ' + groups.map(o => o.name).join(', ') });
      } else {
        const cols = Math.ceil(Math.sqrt(groups.length));
        const rows = Math.ceil(groups.length / cols);
        groups.forEach((o, i) => nodes.push({ kind: 'state', org: o, state: name, r: 11, label: o.name,
          x: cx + (i % cols - (cols - 1) / 2) * 27, y: cy + (Math.floor(i / cols) - (rows - 1) / 2) * 27 }));
      }
    });
    atlas.filter(o => shown(o) && o.scope === 'local' && (!selected || o.state === selected || o.also.includes(selected))).forEach(o => {
      const p = projection([o.lon, o.lat]);
      if (!p) return;
      const [x, y] = place(p);
      nodes.push({ kind: 'local', org: o, state: o.state, x, y, r: selected ? 6.5 : 3.8, label: o.name + (o.city ? ' · ' + o.city : '') });
    });
    nodes.forEach(n => { n.tx = n.x; n.ty = n.y; });
    const sim = d3.forceSimulation(nodes)
      .force('x', d3.forceX(n => n.tx).strength(n => n.kind === 'state' ? 0.5 : 0.3))
      .force('y', d3.forceY(n => n.ty).strength(n => n.kind === 'state' ? 0.5 : 0.3))
      .force('hit', d3.forceCollide(n => n.r + 1.2).iterations(3))
      .stop();
    for (let i = 0; i < 140; i++) sim.tick();
    return nodes;
  }

  function draw(t) {
    const nodes = marks(t);
    const map = $('#map');
    const scale = 1 / (Math.min(map.clientWidth / W, map.clientHeight / H) || 1);   /* keep text legible on narrow screens */
    gMarks.selectAll('*').remove();
    const g = gMarks.selectAll('g').data(nodes).join('g')
      .attr('class', n => 'mk ' + n.kind)
      .attr('data-name', n => n.org ? n.org.name : null)
      .attr('transform', n => `translate(${n.x},${n.y})`)
      .on('mousemove', (e, n) => { tip(e, n.label); if (n.org) hot(n.org.name); })
      .on('mouseleave', () => { tip(); hot(); })
      .on('click', (e, n) => {
        if (!selected) select(n.state);
        else if (n.org) {
          hot(n.org.name);
          const r = document.querySelector(`#ledger [data-name="${CSS.escape(n.org.name)}"]`);
          if (r) r.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    g.append('circle').attr('r', n => n.r).attr('stroke-width', n => n.kind === 'state' ? 1.5 : selected ? 2.4 : 1.6);
    g.filter(n => n.count > 1).append('text').attr('class', 'count').attr('dy', '0.36em').style('font-size', '11px').text(n => n.count);
    g.style('--c', n => {
      if (!active.size) return null;
      if (n.org) return COLOR[n.org.cat];
      const cats = new Set(inState(n.state).filter(o => o.scope === 'state').map(o => o.cat));
      return cats.size === 1 ? COLOR[[...cats][0]] : null;
    });
    if (selected) labels(nodes, scale);
  }

  /* Greedy label placement: a label that would collide is left to the tooltip and the list. */
  function labels(nodes, scale) {
    const size = Math.min(17, 12.5 * Math.max(1, scale * 0.85));
    const taken = nodes.map(n => ({ x0: n.x - n.r, x1: n.x + n.r, y0: n.y - n.r, y1: n.y + n.r }));
    const clash = b => b.x0 < 2 || b.x1 > W - 2 || b.y0 < 2 || b.y1 > H - 2 ||
      taken.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
    nodes.slice().sort((a, b) => (a.kind === 'state' ? 0 : 1) - (b.kind === 'state' ? 0 : 1)).forEach(n => {
      const short = n.org.name.replace(/\s*\(.*\)$/, '');
      const text = gMarks.append('text').attr('class', 'lbl').style('font-size', size + 'px').style('stroke-width', '3.5px').text(short);
      const w = text.node().getComputedTextLength(), h = size;
      const spots = [
        [n.x + n.r + 4, n.y - h / 2], [n.x - n.r - 4 - w, n.y - h / 2],
        [n.x - w / 2, n.y - n.r - h - 2], [n.x - w / 2, n.y + n.r + 2],
        [n.x + n.r, n.y - n.r - h], [n.x + n.r, n.y + n.r]];
      const s = spots.map(([x, y]) => ({ x0: x, x1: x + w, y0: y, y1: y + h })).find(b => !clash(b));
      if (!s) { text.remove(); return; }
      taken.push(s);
      text.attr('x', s.x0).attr('y', s.y1 - h * 0.18);
    });
  }

  function hot(name) {
    document.querySelectorAll('.hot').forEach(n => n.classList.remove('hot'));
    if (!name) return;
    document.querySelectorAll(`[data-name="${CSS.escape(name)}"]`).forEach(n => n.classList.add('hot'));
  }

  function ledger() {
    $('#up').hidden = !selected;
    const box = $('#ledger');
    box.replaceChildren();
    if (!selected) {
      box.append(el('h2', null, 'States'));
      box.append(el('p', 'note', 'Select a state on the map or in the menu.'));
      const states = el('div', 'statelist');
      stateNames.filter(n => inState(n).length).forEach(n => {
        const p = el('div');
        const link = el('a', null, n); link.href = '#' + encodeURIComponent(n);
        link.addEventListener('click', () => $('#filters').scrollIntoView({ behavior: 'smooth' }));
        const c = inState(n).length;
        p.append(link, el('span', 'note', c + (c === 1 ? ' group' : ' groups')));
        states.append(p);
      });
      box.append(states);
      return;
    }
    const list = inState(selected);
    if (!list.length) box.append(el('h2', null, selected), el('p', 'note', active.size ? 'No group listed here for this cause.' : 'No independent group listed.'));
    [['state', 'statewide'], ['local', 'local']].forEach(([scope, word]) => {
      const some = list.filter(o => o.scope === scope);
      if (!some.length) return;
      box.append(el('h2', null, selected + ' · ' + word));
      some.forEach(o => {
        const r = row(o);
        r.dataset.name = o.name;
        const cause = el('div', 'cause');
        cause.append(el('i'), document.createTextNode(o.cat));
        if (active.size) cause.style.setProperty('--c', COLOR[o.cat]);
        r.firstChild.firstChild.after(cause);
        r.addEventListener('mouseenter', () => hot(o.name));
        r.addEventListener('mouseleave', () => hot());
        box.append(r);
      });
    });
  }

  function select(name, instant) {
    selected = name;
    $('#pick').value = name || '';
    $('#back').hidden = !name;
    history.replaceState(null, '', name ? '#' + encodeURIComponent(name) : location.pathname + location.search);
    ledger();
    tip();
    if (!gStates) return;
    const t = zoomFor(name);
    gStates.selectAll('path')
      .classed('on', f => f.properties.name === name)
      .classed('off', f => !!name && f.properties.name !== name);
    gStates.select('.on').raise();
    const move = `translate(${t.x},${t.y}) scale(${t.k})`;
    gMarks.selectAll('*').remove();
    const still = instant || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) { gStates.attr('transform', move); draw(t); }
    else gStates.transition().duration(550).attr('transform', move).on('end', () => draw(t));
  }

  if (!$('#map')) return;
  const fromHash = () => decodeURIComponent(location.hash.slice(1)) || null;
  filters();
  selected = fromHash();
  ledger();
  initMap().catch(() => {
    $('#map').replaceWith(el('p', 'note', 'The map could not load. The state list still works.'));
    const names = [...new Set(atlas.flatMap(o => [o.state, ...o.also]))].sort();
    stateNames.splice(0, stateNames.length, ...names);
    if (!$('#pick').options.length) fillPicker(names);
    ledger();
  });
  addEventListener('hashchange', () => { if (fromHash() !== selected) select(fromHash()); });
  let timer;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (gStates) draw(zoomFor(selected)); }, 200); });
})();
