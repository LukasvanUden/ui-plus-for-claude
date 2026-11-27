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
  const VIEWS = ['video', 'hero', 'pace', 'limits', 'sessions', 'compare'];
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

  // One limit: its line of text, then its bars. With `session`, the 5-hour
  // limit sits on the left and the switch "5h" is lit.
  function band(week, { hover = false, session = null, switchable = false, switchHover = false } = {}) {
    const controls = (switchable || session ? '<span class="switch' + (session ? ' on' : '') + (switchHover ? ' hover' : '') + '">5h</span>' : '')
      + '<span class="shrink' + (hover ? ' hover' : '') + '">–</span>';
    if (!session) return '<div class="band">' + limit(week, 'Week', controls) + '</div>';
    return '<div class="band pair"><div class="half">' + limit(session, '5h', '') + '</div><div class="half">' + limit(week, 'Week', controls) + '</div></div>';
  }

  function limit({ used, elapsed, meta }, label, controls) {
    const near = used >= 90;
    const delta = Math.round(used - elapsed);
    const pace = Math.abs(delta) <= 3 ? 'On pace' : delta > 0 ? delta + '% over pace' : -delta + '% under pace';
    const shared = Math.min(used, elapsed);
    const end = Math.max(used, elapsed);
    const clip = 'time' + (clips += 1);
    return '<div class="band-head"><span>' + label + ' · ' + pace + '</span><span class="meta">' + meta + ' · ' + Math.round(used) + '%</span>'
      + controls + '</div>'
      + '<svg class="bars">' + bar(0, 100, 0, 4, 'rgba(128,128,128,.18)') + '<clipPath id="' + clip + '"><rect width="' + end + '%" height="4" rx="2"/></clipPath><g clip-path="url(#' + clip + ')">'
      + bar(shared, end - shared, 0, 4, used > elapsed ? (near ? RED : ORANGE) : GREEN, 0) + bar(0, shared, 0, 4, GREY, 0) + '</g>'
      + bar(0, 100, 6, 7, 'rgba(128,128,128,.28)') + bar(0, used, 6, 7, near ? YELLOW : BLUE) + '</svg>';
  }

  // 3 days 12 hours left: half the week has passed.
  const WEEK = { used: 58, elapsed: 50, meta: '3d 12h' };
  // 2 hours 30 minutes left of the 5-hour window: half of it has passed.
  const SESSION = { used: 42, elapsed: 50, meta: '2 hr 30 min' };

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

  // With motions (the video), each mark is a box of its own that can pop in
  // and fade out: { id: { mark, scale, opacity, width } }.
  function markHtml(session, marks, motions) {
    if (!motions) return titled(session, marks);
    const motion = motions[session.id];
    if (!motion) return session.name;
    return '<span class="mark" style="width:' + (1.38 * motion.width).toFixed(3) + 'em;opacity:' + motion.opacity.toFixed(3)
      + ';transform:scale(' + motion.scale.toFixed(3) + ')">' + motion.mark + '</span>' + session.name;
  }

  function sessionRows(sessions, marks, selected, motions) {
    return sessions.map((session) => '<div class="row' + (session.child ? ' child' : '') + (session.id === selected ? ' selected' : '')
      + '" data-session="' + session.id + '">' + (session.child ? '' : icon('code')) + '<span class="name">' + markHtml(session, marks, motions) + '</span>'
      + (session.id === selected ? icon('more', 'more') : '') + '</div>').join('');
  }

  const said = (text) => '<div class="said">' + text + '</div>';
  const answer = (text) => '<div class="answer">' + text + '</div>';
  const THREADS = {
    landing: said('Tighten the hero copy.') + answer('Done. The headline is one line now, and the paragraph under it is half as long.'),
    flaky: said('The login test fails every few runs in CI.') + answer('Fixed. It waited a fixed 2 seconds, now it waits for the button to appear. 20 runs in a row passed.'),
  };

  function windowHtml({ marks, motions, week = WEEK, fiveHour = SESSION, selected, thread, field, busy, minimized, shrinkHover, switchHover, chipHover }) {
    const session = SESSIONS.find((one) => one.id === selected);
    return '<div class="window">'
      + '<div class="topbar"><div class="topbar-side"><span class="lights"><i></i><i></i><i></i></span>'
      + '<span style="position:absolute;left:75px;display:flex;gap:8px">' + icon('sidebar') + icon('back') + icon('forward') + '</span>'
      + '<span class="mode"><span>' + icon('chat', 'small') + '</span><span>' + icon('code', 'small') + '</span></span></div>'
      + '<div class="topbar-main">' + titled(session, marks) + icon('chevron', 'small')
      + '<span class="actions">' + icon('share') + icon('list') + icon('panel') + '</span></div></div>'
      + '<div class="stage"><nav class="sidebar"><div class="list">'
      + NAV.map(([name, label]) => '<div class="row">' + icon(name) + '<span>' + label + '</span></div>').join('')
      + '<div class="section">Pinned ' + icon('chevron', 'small') + '</div>' + sessionRows(SESSIONS, marks, selected, motions) + '</div>'
      + '<div class="account"><span class="avatar">L</span><span>Lukas</span><em>· Max</em>' + icon('chevron', 'small') + '</div></nav>'
      + '<section class="conversation"><div class="thread"><div class="column">' + thread + '</div></div>'
      + '<div class="prompt">' + (minimized ? '' : band(week, { hover: shrinkHover, session: fiveHour, switchable: true, switchHover }))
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

  // Both limits, then the weekly one alone, as the switch "5h" leaves it.
  if (view === 'limits') {
    const composer = '<div class="composer">' + icon('plus') + '<span class="field"><span class="caret"></span><span class="placeholder">Type / for commands</span></span>' + icon('mic') + '</div>';
    canvas.innerHTML = '<div class="limits">'
      + '<div><strong>Both</strong><div class="prompt">' + band(WEEK, { session: SESSION }) + composer + '</div></div>'
      + '<div><strong>Weekly only</strong><div class="prompt">' + band(WEEK, { switchable: true }) + composer + '</div></div></div>';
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


  // ---- The video: a title card, the sessions, the weekly limit (with a week
  // sped up), folding it away, and an end card with the install command.

  const DURATION = 28.5;
  const SENT = 'Add a pricing section below it';
  const CAPTIONS = [
    [3.0, 'Sessions', 'See what every session is doing'],
    [7.6, 'Sessions', 'Orange needs you, green is done'],
    [10.0, 'Sessions', 'Open it, and the green dot goes away'],
    [12.0, 'Limits', 'Your 5-hour and weekly limits, with pace'],
    [12.9, 'Limits', '5h switches to the weekly one alone'],
    [14.0, 'A week, sped up', 'Green: room to spare'],
    [16.9, 'A week, sped up', 'Orange: you’re going too fast'],
    [18.5, 'A week, sped up', 'Red: too fast, with 90% used'],
    [20.0, 'Out of the way', 'Fold it away, one click brings it back'],
    [22.9, '', ''],
  ];

  canvas.innerHTML = '<div class="caption"><span class="eyebrow"></span><span class="headline"></span></div>'
    + '<div class="viewport"><div class="camera"></div></div>'
    + '<div class="card intro"><div class="wordmark">UI<b>+</b> <span>for Claude</span></div>'
    + '<div class="tagline">Your weekly pace and every session, right in Claude</div></div>'
    + '<div class="card outro"><div class="wordmark small">UI<b>+</b> <span>for Claude</span></div>'
    + '<div class="tagline">A free, open-source mod for the Claude desktop app</div>'
    + '<div class="command">claude plugin install ui-plus --marketplace LukasvanUden/ui-plus-for-claude</div>'
    + '<div class="link">github.com/LukasvanUden/ui-plus-for-claude</div></div>';
  const caption = canvas.querySelector('.caption');
  const viewport = canvas.querySelector('.viewport');
  const camera = canvas.querySelector('.camera');
  const intro = canvas.querySelector('.intro');
  const outro = canvas.querySelector('.outro');
  const VIEW_W = 1280, VIEW_H = 628;

  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const ease = (value) => value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2;
  const typed = (t) => SENT.slice(0, Math.round(SENT.length * clamp01((t - 3.55) / 1.1)));

  // Values that move between keyframes and rest in between.
  function tween(t, keys) {
    let value = keys[0][1];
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

  // Marks change at these moments; a new one pops, a removed one fades.
  const SENT_AT = 4.95, OPENED_AT = 9.5, SWITCH_AT = 13.5;
  const EVENTS = [[SENT_AT, 'landing', '⚙️'], [6.2, 'booking', '🟠'], [7.1, 'flaky', '🟢'], [10.4, 'flaky', null], [11.4, 'landing', '🟢']];
  function marksAt(t) {
    const marks = { popover: '⚙️', polling: '⚙️', booking: '⚙️', flaky: '⚙️', release: '⚙️' };
    const motions = {};
    for (const [at, id, mark] of EVENTS) {
      if (t < at) break;
      const before = marks[id];
      if (mark) marks[id] = mark;
      else delete marks[id];
      delete motions[id];
      const age = (t - at) / 0.5;
      if (age >= 1) continue;
      motions[id] = mark
        ? { mark, scale: 1 + 0.45 * Math.sin(Math.PI * age), opacity: before ? 1 : clamp01(age * 3), width: before ? 1 : ease(clamp01(age * 2)) }
        : { mark: before, scale: 1 - 0.4 * age, opacity: 1 - ease(age), width: 1 - ease(age) };
    }
    for (const [id, mark] of Object.entries(marks)) motions[id] ??= { mark, scale: 1, opacity: 1, width: 1 };
    return { marks, motions };
  }

  // The week winds back from now and then runs through in five seconds:
  // [part of the run, time passed, used].
  const LAPSE = [[0, 8, 4], [0.33, 40, 26], [0.5, 55, 54], [0.67, 66, 80], [1, 86, 94]];
  const REWIND = 13.8, RUN = 14.2, RUN_FOR = 4.8;
  function weekAt(t) {
    if (t < REWIND) return WEEK;
    let elapsed, used;
    if (t < RUN) {
      const part = ease((t - REWIND) / (RUN - REWIND));
      elapsed = WEEK.elapsed + (LAPSE[0][1] - WEEK.elapsed) * part;
      used = WEEK.used + (LAPSE[0][2] - WEEK.used) * part;
    } else {
      const part = clamp01((t - RUN) / RUN_FOR);
      let i = 1;
      while (i < LAPSE.length - 1 && part > LAPSE[i][0]) i += 1;
      const [p0, e0, u0] = LAPSE[i - 1], [p1, e1, u1] = LAPSE[i];
      const f = (part - p0) / (p1 - p0);
      elapsed = e0 + (e1 - e0) * f;
      used = u0 + (u1 - u0) * f;
    }
    const hours = Math.round((100 - elapsed) / 100 * 168);
    return { used, elapsed, meta: Math.floor(hours / 24) + 'd ' + (hours % 24) + 'h' };
  }

  // The state of the app at one moment.
  function stateAt(t) {
    const sent = t >= SENT_AT;
    const opened = t >= OPENED_AT;
    const pulse = '<div class="thinking"><span class="pulse">'
      + [0, 1, 2].map((n) => '<i style="opacity:' + (0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - n * 1.3))).toFixed(2) + '"></i>').join('')
      + '</span>Thinking ' + Math.max(1, Math.floor(t - SENT_AT) + 1) + 's ›</div>';
    return {
      ...marksAt(t),
      week: weekAt(t),
      selected: opened ? 'flaky' : 'landing',
      thread: opened ? THREADS.flaky : THREADS.landing + (sent ? said(SENT) + pulse : ''),
      field: sent ? '' : typed(t),
      busy: sent && !opened,
      fiveHour: t >= SWITCH_AT ? null : SESSION,
      switchHover: t >= SWITCH_AT - 0.35 && t < SWITCH_AT,
      minimized: t >= 20.6 && t < 22.5,
      shrinkHover: t >= 20.3 && t < 20.6,
      chipHover: t >= 22.1 && t < 22.5,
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
    viewport.style.transform = 'none';
    const open = { marks: {}, selected: 'landing', thread: THREADS.landing, field: '' };
    const row = at(windowHtml(open), '[data-session="flaky"]');
    return {
      flaky: [150, row[1]],
      shrink: at(windowHtml(open), '.shrink'),
      switch: at(windowHtml(open), '.switch'),
      chip: at(windowHtml({ ...open, minimized: true }), '.chip'),
    };
  }
  const anchors = measure();

  const FULL = [610, 300, 1];
  const SIDEBAR = [492, 356, 1.3];
  const PROMPT = [792, 432, 1.7];
  const REST = [900, 330];

  // A card that rises in and, if it ends, rises out.
  function card(element, t, from, to) {
    const shown = ease(clamp01((t - from) / 0.7));
    const gone = to ? ease(clamp01((t - to) / 0.6)) : 0;
    element.style.opacity = shown * (1 - gone);
    element.style.transform = 'translateY(' + ((1 - shown) * 14 - gone * 10) + 'px)';
  }

  function renderAt(t) {
    card(intro, t, 0.15, 2.3);
    card(outro, t, 23.9);

    // The window tilts up into place and steps back at the end.
    const entered = ease(clamp01((t - 2.55) / 1.1));
    const left = ease(clamp01((t - 23.5) / 0.9));
    viewport.style.opacity = entered * (1 - left);
    viewport.style.transform = 'perspective(1600px) translateY(' + ((1 - entered) * 70 - left * 24) + 'px) rotateX(' + (1 - entered) * 16
      + 'deg) scale(' + (0.94 + 0.06 * entered) * (1 - 0.05 * left) + ')';

    const [cx, cy, scale] = tween(t, [[0, FULL], [5.2, SIDEBAR, 0.8], [11.7, PROMPT, 0.9], [22.9, FULL, 0.8]]);
    const [x, y] = tween(t, [
      [0, REST],
      [8.0, anchors.flaky, 1.2],
      [10.6, [330, anchors.flaky[1] + 90], 0.7],
      [12.3, anchors.switch, 0.85],
      [13.9, [anchors.switch[0] - 40, anchors.switch[1] - 80], 0.6],
      [19.3, anchors.shrink, 1.0],
      [21.0, anchors.chip, 0.9],
      [22.9, REST, 0.8],
    ]);
    camera.innerHTML = windowHtml(stateAt(t));
    camera.style.transform = 'translate(' + (VIEW_W / 2 - cx * scale) + 'px,' + (VIEW_H / 2 - cy * scale) + 'px) scale(' + scale + ')';

    for (const [at, where] of [[OPENED_AT, anchors.flaky], [SWITCH_AT, anchors.switch], [20.6, anchors.shrink], [22.5, anchors.chip]]) {
      const age = (t - at) / 0.45;
      if (age < 0 || age > 1) continue;
      const ripple = document.createElement('div');
      const size = 8 + 32 * ease(age);
      ripple.className = 'ripple';
      Object.assign(ripple.style, {
        left: where[0] - size / 2 + 'px', top: where[1] - size / 2 + 'px', width: size + 'px', height: size + 'px', opacity: 1 - age,
      });
      camera.append(ripple);
    }
    const cursor = document.createElement('div');
    cursor.className = 'cursor';
    cursor.style.left = x - 4 + 'px';
    cursor.style.top = y - 2 + 'px';
    cursor.innerHTML = '<svg viewBox="0 0 22 22" width="22" height="22"><path d="M4 2v16l4.2-3.9 2.7 6 2.8-1.3-2.7-5.8 5.8-.4z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    camera.append(cursor);

    // Captions rise in and fade out just before the next one; the small line
    // above stays while it says the same.
    let index = -1;
    CAPTIONS.forEach((one, i) => { if (t >= one[0]) index = i; });
    const top = caption.querySelector('.eyebrow');
    const line = caption.querySelector('.headline');
    if (index < 0 || !CAPTIONS[index][2]) {
      top.style.opacity = line.style.opacity = 0;
      return;
    }
    const [from, eyebrow, headline] = CAPTIONS[index];
    let first = index, last = index + 1;
    while (first > 0 && CAPTIONS[first - 1][1] === eyebrow) first -= 1;
    while (CAPTIONS[last] && CAPTIONS[last][1] === eyebrow) last += 1;
    const show = (start, end) => {
      const shown = ease(clamp01((t - start) / 0.4));
      return [Math.min(shown, end ? clamp01((end - t) / 0.25) : 1), (1 - shown) * 10];
    };
    const [lineOpacity, lineRise] = show(from, CAPTIONS[index + 1]?.[0]);
    const [topOpacity, topRise] = show(CAPTIONS[first][0], CAPTIONS[last]?.[0]);
    top.textContent = eyebrow;
    line.textContent = headline;
    top.style.opacity = topOpacity;
    top.style.transform = 'translateY(' + topRise + 'px)';
    line.style.opacity = lineOpacity;
    line.style.transform = 'translateY(' + lineRise + 'px)';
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
