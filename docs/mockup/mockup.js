// The Claude desktop app with the mod, for the README and for posts.
// ?view= picks what to show:
//   video     the demo; window.renderAt(seconds) draws one moment of it
//             (&play runs it in a browser)
//   hero      the whole window, still
//   pace      the pace states of the weekly bar
//   sessions  the sidebar marks, each with a note
//   compare   ../screenshots/before.png next to ../screenshots/hero.png
(function () {
  const params = new URLSearchParams(location.search);
  const VIEWS = ['video', 'hero', 'pace', 'sessions', 'compare'];
  const view = VIEWS.includes(params.get('view')) ? params.get('view') : 'video';
  document.documentElement.dataset.view = view;
  const canvas = document.getElementById('canvas');

  const ICONS = {
    sidebar: 'M3.5 5.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2zM8 3.5v13',
    back: 'M12 4.5 6.5 10 12 15.5',
    forward: 'M8 4.5 13.5 10 8 15.5',
    chat: 'M16.5 9V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v5A2.5 2.5 0 0 0 6 13.5h1V16l2.6-2.2M14.2 11.4a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zM16 16l1.6 1.6',
    code: 'M7 6.5 3.5 10 7 13.5M13 6.5l3.5 3.5-3.5 3.5M11 5l-2 10',
    chevron: 'M6 8l4 4 4-4',
    share: 'M10 12V3.5M6.8 6.5 10 3.5l3.2 3M5 10.5v5a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-5',
    list: 'M7.5 5.5h9M7.5 10h9M7.5 14.5h9M3.8 5.5h.01M3.8 10h.01M3.8 14.5h.01',
    panel: 'M3.5 5.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2zM12.5 3.5v13',
    plus: 'M10 4.5v11M4.5 10h11',
    mic: 'M10 3a2.4 2.4 0 0 0-2.4 2.4v4.2a2.4 2.4 0 0 0 4.8 0V5.4A2.4 2.4 0 0 0 10 3zM5.6 9.6a4.4 4.4 0 0 0 8.8 0M10 14v3',
    search: 'M8.8 14.6a5.8 5.8 0 1 0 0-11.6 5.8 5.8 0 0 0 0 11.6zM13 13l4 4',
    artifacts: 'M7.3 6.8V5.5a2 2 0 0 1 2-2h5.2a2 2 0 0 1 2 2v5.2a2 2 0 0 1-2 2h-1.3M3.5 9a2 2 0 0 1 2-2h5.2a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z',
    plugins: 'M7.5 3.5v3M12.5 3.5v3M6 6.5h8v3a4 4 0 0 1-8 0zM10 13.5v3',
    more: 'M5 10h.01M10 10h.01M15 10h.01',
  };
  const icon = (name, extra = '') => '<svg class="icon ' + extra + '" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="'
    + (name === 'more' ? 2.4 : 1.4) + '" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICONS[name] + '"/></svg>';

  // ---- The pacer, with the mod's own colors and sums (Mod/hooks/pacer.tsx)

  const GREY = '#8a8a8a', GREEN = '#3fa66b', ORANGE = '#e0913a', RED = '#e5484d', BLUE = '#2a78d6', YELLOW = '#d9a521';
  const bar = (from, size, y, height, fill, radius = height / 2) => size <= 0 ? ''
    : '<rect x="' + from + '%" y="' + y + '" width="' + size + '%" height="' + height + '"' + (radius ? ' rx="' + radius + '"' : '') + ' fill="' + fill + '"/>';
  // One page holds several pacers, so each needs its own clip name.
  let clips = 0;

  function band({ used, elapsed, meta }, { hover = false } = {}) {
    const near = used >= 90;
    const delta = Math.round(used - elapsed);
    const pace = Math.abs(delta) <= 3 ? 'On pace' : delta > 0 ? delta + '% over pace' : -delta + '% under pace';
    const shared = Math.min(used, elapsed);
    const end = Math.max(used, elapsed);
    const clip = 'time' + (clips += 1);
    return '<div class="band"><div class="band-head"><span>Week · ' + pace + '</span><span class="meta">' + meta + ' · ' + used + '%</span>'
      + '<span class="shrink' + (hover ? ' hover' : '') + '">–</span></div>'
      + '<svg class="bars">' + bar(0, 100, 0, 4, 'rgba(128,128,128,.18)') + '<clipPath id="' + clip + '"><rect width="' + end + '%" height="4" rx="2"/></clipPath><g clip-path="url(#' + clip + ')">'
      + bar(shared, end - shared, 0, 4, used > elapsed ? (near ? RED : ORANGE) : GREEN, 0) + bar(0, shared, 0, 4, GREY, 0) + '</g>'
      + bar(0, 100, 6, 7, 'rgba(128,128,128,.28)') + bar(0, used, 6, 7, near ? YELLOW : BLUE) + '</svg></div>';
  }

  // 3 days 12 hours left: half the week has passed.
  const WEEK = { used: 58, elapsed: 50, meta: '3d 12h' };

  // ---- Claude's window

  const NAV = [['plus', 'New'], ['search', 'Search'], ['artifacts', 'Artifacts'], ['plugins', 'Plugins'], ['more', 'More']];
  const SESSIONS = [
    { id: 'popover', name: 'Popover redesign' },
    { id: 'polling', name: 'Usage polling retries' },
    { id: 'booking', name: 'Booking UI' },
    { id: 'flaky', name: 'Flaky test in CI' },
    { id: 'landing', name: 'Landing page copy' },
    { id: 'release', name: 'Fix the release script' },
    { id: 'notarize', name: 'Notarize the disk image', child: true },
    { id: 'pricing', name: 'Pricing page' },
    { id: 'docs', name: 'Docs cleanup' },
    { id: 'icons', name: 'Icon refresh' },
  ];
  const titled = (session, marks) => (marks[session.id] ? marks[session.id] + ' ' : '') + session.name;

  function sessionRows(sessions, marks, selected) {
    return sessions.map((session) => '<div class="row' + (session.child ? ' child' : '') + (session.id === selected ? ' selected' : '')
      + '" data-session="' + session.id + '">' + (session.child ? '' : icon('code')) + '<span class="name">' + titled(session, marks) + '</span>'
      + (session.id === selected ? icon('more', 'more') : '') + '</div>').join('');
  }

  const said = (text) => '<div class="said">' + text + '</div>';
  const answer = (text) => '<div class="answer">' + text + '</div>';
  const THREADS = {
    landing: said('Tighten the hero copy.') + answer('Done. The headline is one line now, and the paragraph under it is half as long.'),
    flaky: said('The login test fails every few runs in CI.') + answer('Fixed. It waited a fixed 2 seconds, now it waits for the button to appear. 20 runs in a row passed.'),
  };

  function windowHtml({ marks, selected, thread, field, busy, minimized, shrinkHover, chipHover }) {
    const session = SESSIONS.find((one) => one.id === selected);
    return '<div class="window">'
      + '<div class="topbar"><div class="topbar-side"><span class="lights"><i></i><i></i><i></i></span>'
      + '<span style="position:absolute;left:75px;display:flex;gap:8px">' + icon('sidebar') + icon('back') + icon('forward') + '</span>'
      + '<span class="mode"><span>' + icon('chat', 'small') + '</span><span>' + icon('code', 'small') + '</span></span></div>'
      + '<div class="topbar-main">' + titled(session, marks) + icon('chevron', 'small')
      + '<span class="actions">' + icon('share') + icon('list') + icon('panel') + '</span></div></div>'
      + '<div class="stage"><nav class="sidebar"><div class="list">'
      + NAV.map(([name, label]) => '<div class="row">' + icon(name) + '<span>' + label + '</span></div>').join('')
      + '<div class="section">Pinned ' + icon('chevron', 'small') + '</div>' + sessionRows(SESSIONS, marks, selected) + '</div>'
      + '<div class="account"><span class="avatar">L</span><span>Lukas</span><em>· Max</em>' + icon('chevron', 'small') + '</div></nav>'
      + '<section class="conversation"><div class="thread"><div class="column">' + thread + '</div></div>'
      + '<div class="prompt">' + (minimized ? '' : band(WEEK, { hover: shrinkHover }))
      + '<div class="composer">' + icon('plus') + '<span class="field">'
      + (field ? field + '<span class="caret"></span>' : '<span class="caret"></span><span class="placeholder">' + (busy ? '⌘⏎ to queue' : 'Type / for commands') + '</span>')
      + '</span>' + (busy ? '<span class="stop"></span>' : '') + icon('mic') + '</div>'
      + '<div class="footer"><span>Opus 5.5</span><em>High</em><span>Auto</span><span class="ring"></span></div>'
      + (minimized ? '<span class="chip' + (chipHover ? ' hover' : '') + '">● UI+</span>' : '')
      + '</div></section></div></div>';
  }

  // ---- Stills

  const STILL_MARKS = { popover: '⚙️', polling: '⚙️', booking: '🟠', flaky: '🟢', release: '⚙️', pricing: '🔴' };

  if (view === 'hero') {
    canvas.innerHTML = windowHtml({ marks: STILL_MARKS, selected: 'landing', thread: THREADS.landing, field: '', busy: false });
  }

  if (view === 'pace') {
    const STATES = [
      ['Room to spare', 'Time runs ahead of your usage.', { used: 30, elapsed: 50, meta: '3d 12h' }],
      ['On pace', 'Within three points of the time passed.', { used: 49, elapsed: 50, meta: '3d 12h' }],
      ['Too fast', 'Your usage runs ahead of time.', { used: 68, elapsed: 42, meta: '4d 1h' }],
      ['Near the limit', 'Too fast, with 90% or more used.', { used: 92, elapsed: 71, meta: '2d 0h' }],
    ];
    canvas.innerHTML = '<div class="states">' + STATES.map(([title, text, week]) =>
      '<div><strong>' + title + '</strong><p>' + text + '</p>' + band(week) + '</div>').join('') + '</div>';
  }

  if (view === 'sessions') {
    const NOTES = {
      popover: ['⚙️ Working', 'Claude is on it.'],
      booking: ['🟠 Waiting', 'Claude is waiting for you.'],
      flaky: ['🟢 Done', 'Not seen yet. Goes away once you open it.'],
      pricing: ['🔴 Error', 'The turn ended in an error.'],
      docs: ['No mark', 'Nothing new.'],
    };
    const rows = SESSIONS.filter((one) => !['landing', 'icons', 'notarize'].includes(one.id));
    canvas.innerHTML = '<div class="window"><div class="sidebar" style="border:0"><div class="list">' + sessionRows(rows, STILL_MARKS) + '</div></div></div>';
    const top = canvas.getBoundingClientRect().top;
    for (const [id, [title, text]] of Object.entries(NOTES)) {
      const row = canvas.querySelector('[data-session="' + id + '"]').getBoundingClientRect();
      const note = document.createElement('div');
      note.className = 'note';
      note.innerHTML = '<strong>' + title + '</strong><span>' + text + '</span>';
      note.style.top = row.top - top + row.height / 2 + 'px';
      canvas.append(note);
    }
  }

  if (view === 'compare') {
    canvas.innerHTML = '<div class="compare">'
      + '<figure><figcaption>Before</figcaption><img src="../screenshots/before.png" alt=""></figure>'
      + '<figure><figcaption>Now (native Claude Mod)</figcaption><img src="../screenshots/hero.png" alt=""></figure></div>';
  }

  window.mockupReady = () => [...document.images].every((image) => image.complete && image.naturalWidth > 0);
  window.mockupSize = () => ({ width: canvas.offsetWidth, height: canvas.offsetHeight });
  if (view !== 'video') return;

  // ---- The video

  const DURATION = 18;
  const SENT = 'Add a pricing section below it';
  const CAPTIONS = [
    [0, 'See what every session is doing'],
    [4.6, 'Orange needs you, green is done'],
    [6.9, 'Open it and the green dot goes away'],
    [8.9, 'Your weekly limit, with pace'],
    [12.4, 'Fold it away, one click brings it back'],
    [16.0, 'UI+ · a free Claude Code mod'],
  ];

  canvas.innerHTML = '<div class="caption"></div><div class="viewport"><div class="camera"></div></div>';
  const caption = canvas.querySelector('.caption');
  const camera = canvas.querySelector('.camera');
  const VIEW_W = 1280, VIEW_H = 628;

  const typed = (t) => SENT.slice(0, Math.round(SENT.length * Math.min(1, Math.max(0, (t - 0.35) / 1.1))));
  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const ease = (value) => value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2;

  // Values that move between keyframes and rest in between.
  function tween(t, keys) {
    let [from, value] = keys[0];
    for (let i = 1; i < keys.length; i += 1) {
      const [at, next, lasts] = keys[i];
      if (t <= at) return value;
      if (t < at + lasts) {
        const part = ease((t - at) / lasts);
        return value.map((one, n) => one + (next[n] - one) * part);
      }
      value = next;
    }
    return value;
  }

  // The state of the app at one moment.
  function stateAt(t, anchors) {
    const sent = t >= 1.75;
    const opened = t >= 6.3;
    const marks = { popover: '⚙️', polling: '⚙️', booking: '⚙️', flaky: '⚙️', release: '⚙️' };
    if (t >= 3.0) marks.booking = '🟠';
    if (t >= 3.9) marks.flaky = '🟢';
    if (t >= 7.2) delete marks.flaky;
    if (sent) marks.landing = '⚙️';
    // It finishes while the person is elsewhere.
    if (t >= 8.2) marks.landing = '🟢';

    const pulse = '<div class="thinking"><span class="pulse">'
      + [0, 1, 2].map((n) => '<i style="opacity:' + (0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - n * 1.3))).toFixed(2) + '"></i>').join('')
      + '</span>Thinking ' + Math.max(1, Math.floor(t - 1.75) + 1) + 's ›</div>';

    const minimized = t >= 13.0 && t < 15.2;
    return {
      marks,
      selected: opened ? 'flaky' : 'landing',
      thread: opened ? THREADS.flaky : THREADS.landing + (sent ? said(SENT) + pulse : ''),
      field: sent ? '' : typed(t),
      busy: sent && !opened,
      minimized,
      shrinkHover: t >= 12.6 && t < 13.0,
      chipHover: t >= 14.6 && t < 15.2,
    };
  }

  // Where things sit in the window, measured once with the camera at rest.
  function measure() {
    const at = (html, selector) => {
      camera.innerHTML = html;
      const base = camera.querySelector('.window').getBoundingClientRect();
      const box = camera.querySelector(selector).getBoundingClientRect();
      return [box.left - base.left + box.width / 2, box.top - base.top + box.height / 2];
    };
    camera.style.transform = 'none';
    const open = { marks: {}, selected: 'landing', thread: THREADS.landing, field: '' };
    const folded = { ...open, minimized: true };
    const row = at(windowHtml(open), '[data-session="flaky"]');
    return {
      flaky: [150, row[1]],
      shrink: at(windowHtml(open), '.shrink'),
      chip: at(windowHtml(folded), '.chip'),
    };
  }
  const anchors = measure();

  const FULL = [610, 300, 1];
  const SIDEBAR = [492, 356, 1.3];
  const PROMPT = [792, 432, 1.7];

  function renderAt(t) {
    const [cx, cy, scale] = tween(t, [[0, FULL], [2.0, SIDEBAR, 0.8], [8.5, PROMPT, 0.9], [15.8, FULL, 0.8]]);
    const [x, y] = tween(t, [
      [0, [900, 330]],
      [4.8, anchors.flaky, 1.2],
      [7.4, [330, anchors.flaky[1] + 90], 0.7],
      [11.4, anchors.shrink, 1.0],
      [13.5, anchors.chip, 0.9],
      [16.0, [900, 330], 0.8],
    ]);
    camera.innerHTML = windowHtml(stateAt(t, anchors));
    camera.style.transform = 'translate(' + (VIEW_W / 2 - cx * scale) + 'px,' + (VIEW_H / 2 - cy * scale) + 'px) scale(' + scale + ')';

    for (const click of [[1.75, null], [6.3, anchors.flaky], [13.0, anchors.shrink], [15.2, anchors.chip]]) {
      const age = (t - click[0]) / 0.4;
      if (!click[1] || age < 0 || age > 1) continue;
      const ripple = document.createElement('div');
      const size = 8 + 30 * age;
      ripple.className = 'ripple';
      Object.assign(ripple.style, {
        left: click[1][0] - size / 2 + 'px', top: click[1][1] - size / 2 + 'px', width: size + 'px', height: size + 'px', opacity: 1 - age,
      });
      camera.append(ripple);
    }
    const cursor = document.createElement('div');
    cursor.className = 'cursor';
    cursor.style.left = x - 4 + 'px';
    cursor.style.top = y - 2 + 'px';
    cursor.innerHTML = '<svg viewBox="0 0 22 22" width="22" height="22"><path d="M4 2v16l4.2-3.9 2.7 6 2.8-1.3-2.7-5.8 5.8-.4z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    camera.append(cursor);

    let current = CAPTIONS[0];
    for (const one of CAPTIONS) if (t >= one[0]) current = one;
    caption.textContent = current[1];
    caption.style.opacity = current[0] === 0 ? 1 : clamp01((t - current[0]) / 0.25);
  }

  window.duration = DURATION;
  window.renderAt = renderAt;
  renderAt(Number(params.get('t') ?? 0));
  if (params.has('play')) {
    const started = performance.now();
    const step = (now) => {
      renderAt(((now - started) / 1000) % DURATION);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
})();
