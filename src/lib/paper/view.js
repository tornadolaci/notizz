import styles from './paper.css?inline';
import markup from './shell.html?raw';
import { generateId } from '../utils/uuid';
import { setTheme, theme } from '../theme';
import { mergeCards } from './merge';

// Isolate the authenticated screen from the global auth and reset styles.
export function mountPaper(host, session, commit, refresh, logout, settingsOpen) {
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + styles + '</style>' + markup;
  const $ = (q) => root.querySelector(q);
  const paper = $('.paper');
  const lifetime = new AbortController();
  const listen = (event, listener) =>
    window.addEventListener(event, listener, { signal: lifetime.signal });
  const icons = {
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    arrow: '<path d="m9 5 7 7-7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    more: '<path stroke-width="3.6" d="M5 12h.01M12 12h.01M19 12h.01"/>',
    note: '<path d="M5 3h14a2 2 0 0 1 2 2v10l-6 6H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm10 18v-6h6M8 8h8M8 12h5"/>',
    list: '<path d="m2 6 2 2 4-5m-6 14 2 2 4-5m3-8h11m-11 11h11"/>',
    cards:
      '<rect x="3" y="3" width="18" height="7" rx="2.3"/><rect x="3" y="14" width="18" height="7" rx="2.3"/>',
    sun: '<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    moon: '<path d="M20 14A8.8 8.8 0 0 1 10 3a9 9 0 1 0 10 11Z"/>',
    auto: '<path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/><circle cx="12" cy="12" r="6"/><path fill="currentColor" stroke="none" d="M12 6a6 6 0 0 1 0 12Z"/>',
    prefs:
      '<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
    edit: '<path d="m4 15 12-12a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zM14 5l5 5"/>',
    logout: '<path d="M10 4H4v16h6M9 12h12m-5-5 5 5-5 5"/>',
    reset: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
    trash:
      '<path d="M3 6h18M9 6V3h6v3m-10 0 1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14m-9 4v7m4-7v7"/>',
    full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  };
  const icon = (name, size = 21, width = 2) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

  // Small inline illustrations keep the app independent of a network connection.
  const sparkle =
    '<path d="M17 37q.7 6 6 7-5.3.8-6 7-.7-6.2-6-7 5.3-1 6-7M102 19q.7 5 5 6-4.3.7-5 6-.7-5.3-5-6 4.3-1 5-6" fill="#fff1ba"/><circle cx="23" cy="24" r="2" fill="#f3f5de"/><circle cx="108" cy="74" r="2" fill="#eee9e3"/>';
  const preferenceKey = 'notizz-paper:' + session.user.id;
  let prefsData = {};
  try {
    prefsData = JSON.parse(localStorage.getItem(preferenceKey) || '{}') ?? {};
  } catch {
    /* Preferences are optional. */
  }
  const modes = {
    system: { name: 'Automatikus', symbol: 'auto' },
    light: { name: 'Világos', symbol: 'sun' },
    dark: { name: 'Sötét', symbol: 'moon' },
  };
  const state = {
    lists: [],
    active: prefsData.active,
    theme: Object.hasOwn(modes, prefsData.theme) ? prefsData.theme : 'system',
    compact: !!prefsData.compact,
    buzz: prefsData.buzz ?? true,
  };
  document.documentElement.dataset.paper = '';
  function applyMode() {
    const { name, symbol } = modes[state.theme];
    $('#theme').innerHTML = icon(symbol, 24);
    $('#theme').setAttribute('aria-label', 'Téma: ' + name);
    setTheme(state.theme);
  }
  applyMode();
  // Do not rebuild a list or replace focused editor fields on a system change.
  const unwatchTheme = theme.subscribe((resolved) => {
    paper.classList.toggle('light', resolved === 'light');
  });
  let syncDetail = 'Kapcsolódás…';
  let syncTone = 'neutral';
  // Save the launch mode before the user can enter fullscreen in a browser tab.
  const installed =
    navigator.standalone ||
    matchMedia(
      '(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui), (display-mode: window-controls-overlay)'
    ).matches;
  let loaded = false;
  const frame = $('#frame'),
    glass = $('.glass'),
    scroller = $('.scroll');
  const observer = new ResizeObserver(() =>
    scroller.style.setProperty('--top-size', glass.offsetHeight + 'px')
  );
  observer.observe(glass);
  scroller.addEventListener(
    'scroll',
    () => scroller.classList.toggle('moving', scroller.scrollTop > 1),
    { passive: true }
  );
  const main = $('main'),
    toast = $('#toast'),
    sheet = $('#sheet'),
    inside = $('#inside');
  let editing = false,
    toastTimer,
    undoAction,
    previousTarget;
  const escapeText = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const byId = (id) => state.lists.find((l) => l.id === id);
  const current = () => byId(state.active);
  // Temporary note tabs stay in memory until the user explicitly saves.
  const drafts = new WeakMap();
  const savedEntries = () =>
    state.lists.filter((entry) => !Object.hasOwn(drafts.get(entry) ?? {}, 'previousId'));
  function savePreferences(lists = savedEntries()) {
    const { compact, buzz, active } = state;
    try {
      localStorage.setItem(
        preferenceKey,
        JSON.stringify({
          theme: state.theme,
          compact,
          buzz,
          active: lists.some((x) => x.id === active)
            ? active
            : current() && drafts.get(current())?.previousId,
        })
      );
    } catch {
      /* Preferences are optional. */
    }
  }
  function save() {
    const lists = savedEntries();
    savePreferences(lists);
    commit(lists);
  }
  function notify(text, undo = null) {
    clearTimeout(toastTimer);
    undoAction = undo;
    toast.innerHTML = text
      ? `<span>${escapeText(text)}</span>${undo ? '<button data-cmd="undo">Visszavonás</button>' : ''}`
      : '';
    if (text) toastTimer = setTimeout(() => notify(''), undo ? 4600 : 2600);
  }
  function row(item) {
    const { id, text, qty, done } = item;
    const label = escapeText(text);
    const details = `<span class="name">${label}</span>${qty ? `<span class="qty">${escapeText(qty)}</span>` : ''}`;
    const classes = 'item' + (done ? ' done' : '');
    if (editing)
      return `<div class="${classes} edit">
          <button class="edit-product" aria-description="Tartsd nyomva, majd húzd fel vagy le a sorrend módosításához." data-cmd="edit" data-item="${escapeText(id)}" aria-label="${label} szerkesztése">
            <span class="details">${details}</span><span class="pencil">${icon('edit', 22)}</span>
          </button>
          <button class="trash" data-cmd="remove" data-item="${escapeText(id)}" aria-label="${label} törlése">${icon('trash', 22)}</button>
        </div>`;
    return `<button class="${classes}" data-cmd="toggle" data-item="${escapeText(id)}" role="checkbox" aria-checked="${done}">
          ${details}<span class="check">${done ? icon('check', 22, 3) : ''}</span>
        </button>`;
  }
  function progress({ items }) {
    const total = items.length;
    const n = items.filter((x) => x.done).length;
    return {
      total,
      count: n + '/' + total,
      left: total - n,
      percent: total ? (n / total) * 100 : 0,
    };
  }
  function meterContent({ count, left, total }) {
    const counter = `<strong ${count.length > 5 ? 'style="font-size:17px"' : ''}>${count}</strong>`;
    return `${counter} ${total ? 'megvan' : 'Üres lista'}<span class="left-count"><strong ${left > 99 ? 'style="font-size:30px"' : ''}>${left}</strong> hiányzik</span>`;
  }
  function refreshMeter(entry) {
    const p = progress(entry);
    $('.stats').innerHTML = meterContent(p);
    $('.track i').style.width = p.percent + '%';
  }
  function noteName(title, text) {
    return title || text.trim().split('\n')[0].slice(0, 48);
  }
  function startNoteEdit(note) {
    if (sheet.open) closeSheet();
    notify('');
    if (drafts.has(note)) {
      $('#inlineText').focus();
      return;
    }
    if (!note) {
      note = { id: generateId(), kind: 'note', name: 'Új jegyzet' };
      drafts.set(note, {
        title: '',
        text: '',
        scroll: 0,
        previousId: state.active,
        previousScroll: scroller.scrollTop,
      });
      state.lists.unshift(note);
      selectEntry(note.id);
    } else {
      drafts.set(note, {
        base: structuredClone(note),
        title: note.title ?? '',
        text: note.text,
        height: $('.note-text').offsetHeight,
        scroll: scroller.scrollTop,
      });
      drawCard(note);
    }
    const editor = $('#inlineText');
    // On a long note, keep the visible passage until the user taps where to type.
    if (editor.scrollHeight <= editor.clientHeight) {
      editor.focus({ preventScroll: true });
      editor.setSelectionRange(editor.value.length, editor.value.length);
    }
  }
  listen('resize', () => {
    const editor = root.activeElement;
    if (editor?.id === 'inlineText' && editor.selectionStart === editor.value.length)
      editor.scrollTop = editor.scrollHeight;
  });
  function finishNoteEdit(note, commit) {
    const offset = $('#inlineText').scrollTop;
    let copied = false;
    if (commit) {
      const title = $('#inlineTitle').value.trim();
      const text = $('#inlineText').value;
      if (new TextEncoder().encode(text).length > 1048576) {
        notify('A jegyzet mérete legfeljebb 1 MB lehet.');
        return;
      }
      if (!text.trim()) {
        $('#inlineText').focus();
        notify('Írj szöveget a jegyzetbe!');
        return;
      }
      const edited = { ...note, title, text, name: noteName(title, text) };
      const { base } = drafts.get(note);
      const results = base ? mergeCards([base], [edited], [note]) : [edited];
      if (results.length > 1) {
        copied = true;
        state.lists.unshift(results[0]);
        state.active = results[0].id;
      } else Object.assign(note, results[0]);
    } else if (Object.hasOwn(drafts.get(note), 'previousId')) {
      const { previousId, previousScroll } = drafts.get(note);
      drafts.delete(note);
      state.lists.splice(state.lists.indexOf(note), 1);
      selectEntry(byId(previousId) ? previousId : state.lists[0]?.id);
      if (state.active === previousId) scroller.scrollTop = previousScroll;
      return;
    }
    drafts.delete(note);
    render();
    scroller.scrollTop = offset;
    if (commit)
      notify(copied ? 'Közben más is szerkesztett. Mindkét változat megmaradt.' : 'Jegyzet mentve');
  }
  function noteArt() {
    return `<svg class="art" viewBox="0 0 120 114" aria-hidden="true"><circle cx="62" cy="68" r="46" fill="var(--note-mint)" opacity=".27"/>${sparkle}
 <g transform="rotate(-9 64 62)"><rect x="34" y="23" width="60" height="81" rx="8" fill="#539475"/><rect x="30" y="19" width="60" height="80" rx="7" fill="#fff6db"/>
 <path d="M43 14v10m12-10v10m12-10v10m12-10v10" stroke="#347660" stroke-width="5" stroke-linecap="round"/>
 <path d="M42 40h35M42 51h35M42 62h22M42 73h14" stroke="#b69a76" stroke-width="3" stroke-linecap="round"/></g>
 <g transform="rotate(32 86 65)"><rect x="79" y="28" width="13" height="60" rx="3" fill="#fbad51"/><path d="M79 88h13l-6.5 14Z" fill="#ffe1bc"/><path d="m83 97 2.5 5 2.5-5" fill="#26314c"/><path d="M79 40h13" stroke="#f6827c" stroke-width="8"/></g></svg>`;
  }
  function drawCard(entry) {
    const { name, kind } = entry,
      note = kind === 'note';
    let heading,
      body,
      footer = '',
      tools = '';
    const draft = drafts.get(entry);
    frame.classList.toggle('writing', !!draft);
    if (note) {
      heading = `<span class="note-heading">${icon('note', 17)}Jegyzet</span>`;
      if (draft) {
        heading +=
          '<input class="title" id="inlineTitle" maxlength="500" aria-label="Cím (opcionális)" placeholder="Cím" autocomplete="off" enterkeyhint="next">';
        body =
          '<textarea class="note-text" id="inlineText" aria-label="Szöveg" required placeholder="Írd ide a jegyzeted…"></textarea>';
        footer = `<button data-cmd="cancelnote">Mégsem</button>
              <button class="save-note" data-cmd="savenote">${icon('check', 21)}Mentés</button>`;
      } else {
        heading += `<span class="title">${escapeText(name)}</span>`;
        body = `<p class="note-text">${escapeText(entry.text)}</p>`;
        footer = `<button class="add" data-cmd="editnote">${icon('edit', 19)}Szerkesztés</button>`;
      }
    } else {
      const p = progress(entry);
      heading = `<span class="title">${escapeText(name)}</span><span class="stats" aria-live="polite" aria-atomic="true">${meterContent(p)}</span>
 <span class="track" style="--step:${100 / Math.min(32, p.total || 1)}%"><i style="width:${p.percent}%"></i></span>`;
      body = `<div class="items">${entry.items.length ? entry.items.map(row).join('') : '<p class="empty">Adj hozzá egy tételt a listához!</p>'}</div>`;
      if (editing)
        tools = `<div class="edit-tools">
            <button data-cmd="add">${icon('plus', 22, 2.4)}Hozzáadás</button>
            <button class="finish" data-cmd="finish">${icon('check')}Kész</button>
          </div>`;
    }
    frame.dataset.kind = kind;
    $('#summary').innerHTML = `<div class="banner">${note ? noteArt() : ''}
 <div class="head">${heading}</div>
 <button class="round more" data-cmd="menu" aria-label="${escapeText(name)} – műveletek">${icon('more', 23)}</button></div>${tools}`;
    main.innerHTML = `<article class="card" aria-label="${escapeText(name)}">${body}</article>`;
    $('.cardfoot').innerHTML = footer;
    if (draft) {
      const title = $('#inlineTitle'),
        text = $('#inlineText');
      title.value = draft.title;
      text.value = draft.text;
      if (draft.height) text.style.setProperty('--paper-height', draft.height + 'px');
      scroller.scrollTop = 0;
      text.scrollTop = draft.scroll;
      title.oninput = () => (draft.title = title.value);
      text.oninput = () => (draft.text = text.value);
      text.onscroll = () => (draft.scroll = text.scrollTop);
      title.onkeydown = (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          text.focus();
        }
      };
    }
  }
  function render(persist = true, keepEditor = false) {
    paper.classList.toggle('compact', state.compact);
    $('#settings').innerHTML = icon('prefs', 24);
    $('#create').innerHTML = icon('plus', 28, 2.5);
    const chooser = $('.chooser'),
      scroll = chooser.scrollLeft;
    chooser.innerHTML = state.lists
      .map(
        (l) =>
          `<button data-cmd="pick" data-value="${escapeText(l.id)}" data-kind="${l.kind}" aria-pressed="${l.id === state.active}" title="${escapeText(l.name)}">${l.kind === 'note' ? icon('note', 18) : ''}<span>${escapeText(l.name)}</span></button>`
      )
      .join('');
    if (!state.lists.length) {
      frame.dataset.kind = 'empty';
      frame.classList.remove('writing');
      $('#summary').innerHTML = '';
      $('.cardfoot').innerHTML = '';
      main.innerHTML = loaded
        ? `<section class="welcome"><h2>Az első bevásárlás</h2><p>Készíts listát vagy írj egy jegyzetet.</p><button class="primary" data-cmd="create" aria-label="Első lista vagy jegyzet">${icon('plus')}Új lista vagy jegyzet</button></section>`
        : '<p class="empty">Betöltés…</p>';
      if (loaded && persist) save();
      return;
    }
    if (!keepEditor) drawCard(current());
    chooser.scrollLeft = scroll;
    const selected = $('.chooser [aria-pressed=true]');
    const bounds = chooser.getBoundingClientRect(),
      tab = selected.getBoundingClientRect();
    if (tab.right > bounds.right) chooser.scrollLeft += tab.right - bounds.right + 8;
    if (tab.left < bounds.left) chooser.scrollLeft += tab.left - bounds.left - 8;
    if (persist) save();
  }

  // iOS can shrink and pan only the visual viewport while a modal stays
  // anchored to the layout viewport. Android may already resize both.
  const viewport = window.visualViewport;
  let sheetHeight = 0;
  let sheetWidth = 0;
  function fitSheet() {
    if (!viewport || !sheet.open) return;
    const height = document.documentElement.clientHeight;
    // A standalone iPhone can also resize both viewports. In that case the
    // keyboard already has room, including the hardware keyboard's shortcut bar.
    const resized =
      navigator.standalone && sheetWidth === window.innerWidth && sheetHeight - height > 1;
    const keyboard =
      viewport.scale === 1 &&
      (height - viewport.height > 1 || resized) &&
      !!sheet.querySelector('form');
    sheet.toggleAttribute('data-keyboard', keyboard);
    if (keyboard) {
      const inset = Math.max(0, height - viewport.height - viewport.offsetTop);
      sheet.style.setProperty('--keyboard-inset', inset + 'px');
      sheet.style.setProperty('--visible-height', viewport.height + 'px');
    } else {
      sheet.style.removeProperty('--keyboard-inset');
      sheet.style.removeProperty('--visible-height');
    }
  }
  viewport?.addEventListener('resize', fitSheet, { signal: lifetime.signal });
  viewport?.addEventListener('scroll', fitSheet, { signal: lifetime.signal });
  listen('resize', fitSheet);
  listen('pageshow', fitSheet);
  function show(title, contents, focus) {
    notify('');
    // Keep the original bounds when advancing from one form to the next.
    if (!sheet.open) {
      sheetHeight = document.documentElement.clientHeight;
      sheetWidth = window.innerWidth;
    }
    inside.innerHTML = `<div class="sticky"><div class="line"><h2 id="heading">${escapeText(title)}</h2><button class="round" data-cmd="close" aria-label="Bezárás">${icon('close', 30)}</button></div></div>${contents}<div role="status" id="status"></div>`;
    if (!sheet.open) sheet.showModal();
    fitSheet();
    sheet.scrollTop = 0;
    if (focus) {
      $(focus).focus({ preventScroll: true });
      $(focus).select();
    }
  }
  let deferred = false;
  function resumeUpdates() {
    if (deferred && !press && !drag && !sheet.open && !lifetime.signal.aborted) {
      deferred = false;
      refresh();
    }
  }
  sheet.addEventListener('close', resumeUpdates);
  let returnToPrefs = false;
  function closeSheet(pointer = false) {
    if (returnToPrefs) {
      returnToPrefs = false;
      prefs();
      $('#theme-pref').focus({ preventScroll: true });
      return;
    }
    sheet.close();
    // A native dialog can restore focus to a different button on iOS.
    if (pointer && inside.querySelector('#itemForm, .delete-item')) root.activeElement?.blur();
    else if (previousTarget?.isConnected) previousTarget.focus({ preventScroll: true });
  }
  if (navigator.standalone) {
    // Don't let iOS move a button between mousedown and click by blurring the input.
    sheet.addEventListener('mousedown', (event) => {
      if (event.target.closest('button') && sheet.querySelector('input:focus')) {
        event.preventDefault();
      }
    });
  }
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet && event.clientY < sheet.getBoundingClientRect().top)
      closeSheet(event.detail > 0);
  });
  sheet.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeSheet();
  });
  function menuButton(cmd, symbol, label, extra = '') {
    return `<button class="menu ${extra}" data-cmd="${cmd}">${icon(symbol, 28)}${label}</button>`;
  }
  function createMenu() {
    show(
      'Új elem',
      `<div class="create-options"><button data-cmd="newlist">${icon('list', 42)}Új lista</button><button data-cmd="newnote">${icon('note', 42)}Új jegyzet</button></div>`
    );
  }
  function listMenu() {
    const l = current(),
      note = l.kind === 'note';
    const commands = note
      ? menuButton('editnote', 'edit', 'Jegyzet szerkesztése')
      : menuButton('add', 'plus', 'Tétel hozzáadása') +
        (editing ? '' : menuButton('startedit', 'edit', 'Tételek szerkesztése')) +
        menuButton('rename', 'cards', 'Lista átnevezése') +
        (l.items.some((x) => x.done)
          ? menuButton('reuse', 'reset', 'Pipák törlése, új bevásárlás')
          : '');
    show(
      l.name,
      commands +
        (savedEntries().length > 0
          ? menuButton('removeList', 'trash', note ? 'Jegyzet törlése' : 'Lista törlése', 'danger')
          : '')
    );
  }
  function themeMenu() {
    returnToPrefs = sheet.open;
    show(
      'Téma',
      Object.entries(modes)
        .map(([key, { name, symbol }]) => {
          const selected = key === state.theme;
          const hint = key === 'system' ? '<small>A rendszer témáját követi</small>' : '';
          return `<button class="menu theme-option" data-cmd="set-theme" data-value="${key}"
            aria-label="${name}" aria-pressed="${selected}">${icon(symbol, 27)}
            <span>${name}${hint}</span>${selected ? icon('check', 26) : ''}</button>`;
        })
        .join('')
    );
    $('.theme-option[aria-pressed=true]').focus({ preventScroll: true });
  }
  function prefs() {
    const switches = {
      compact: 'Sűrűbb sorok',
      buzz: 'Finom rezgés pipáláskor',
    };
    show(
      'Beállítások',
      `<div class="account"><div class="identity"><span class="email">${escapeText(session.user.email)}</span><small>v${__APP_VERSION__}</small></div>
      <p id="sync-detail" data-tone="${syncTone}" role="status">${escapeText(syncDetail)}</p></div>
 <button class="choice" id="theme-pref" data-cmd="theme" aria-haspopup="dialog">
   Téma <span>${modes[state.theme].name} ${icon('arrow', 20)}</span>
 </button>
 ${Object.entries(switches)
   .map(
     ([k, label]) =>
       `<button role="switch" class="choice" data-cmd="switch" data-key="${k}" aria-checked="${state[k]}">${label}<i></i></button>`
   )
   .join('')}
 ${!installed && document.fullscreenEnabled ? menuButton('full', 'full', document.fullscreenElement ? 'Kilépés a teljes képernyőből' : 'Teljes képernyő') : ''}
 ${menuButton('refresh', 'reset', 'Szinkronizálás most')}
 ${menuButton('logout', 'logout', 'Kijelentkezés', 'danger')}
 <footer class="credits">Készítette: <a href="https://panora.hu" target="_blank" rel="noopener noreferrer">panora.hu</a> 2026</footer>`
    );
  }
  function listForm(rename) {
    show(
      rename ? 'Átnevezés' : 'Új bevásárlólista',
      `<form id="listForm" data-rename="${rename}">
 <label for="listname">Lista neve</label><input id="listname" required maxlength="500" placeholder="Pl. Hétvégi sütés" value="${rename ? escapeText(current().name) : ''}" autocomplete="off">
 <div class="actions"><button type="submit" class="primary">${rename ? 'Mentés' : 'Létrehozás'}</button></div></form>`,
      '#listname'
    );
  }
  let pointerSubmit = false;
  function itemForm(item) {
    const edit = !!item;
    show(
      edit ? 'Tétel szerkesztése' : 'Gyors hozzáadás',
      `<form id="itemForm" data-id="${escapeText(item?.id || '')}">
 <div class="fields"><div><label for="product">Termék</label><input id="product" required maxlength="2000" placeholder="Pl. alma" autocomplete="off" enterkeyhint="${edit ? 'done' : 'next'}" value="${escapeText(item?.text || '')}"></div>
 <div><label for="amount">Mennyiség</label><input id="amount" maxlength="100" placeholder="2 db" autocomplete="off" enterkeyhint="done" value="${escapeText(item?.qty || '')}"></div></div>
 <div class="actions">${edit ? '<button type="button" class="secondary danger" data-cmd="remove" data-item="' + escapeText(item.id) + '">Törlés</button>' : '<button type="submit" class="secondary" value="more">+ Következő</button>'}
 <button type="submit" class="primary" value="save">${edit ? 'Mentés' : 'Hozzáadás'}</button></div></form>`,
      '#product'
    );
    // Submit events do not carry the click count. Keyboard activation has detail 0.
    pointerSubmit = false;
    $('#itemForm').onclick = (event) => {
      pointerSubmit = event.detail > 0 && !!event.target.closest('button[type=submit]');
    };
    if (!edit) {
      $('#amount').onkeydown = (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          pointerSubmit = false;
          $('#itemForm').requestSubmit($('#itemForm .primary'));
        }
      };
    }
  }
  function confirmAction(title, detail, cmd, label) {
    show(
      title,
      `<p class="help">${escapeText(detail)}</p><div class="actions"><button class="secondary" data-cmd="close">Mégse</button><button class="primary" data-cmd="${cmd}">${label}</button></div>`
    );
  }
  function confirmItemRemoval(button) {
    const item = current().items.find((x) => x.id === button.dataset.item);
    if (!item) return;
    previousTarget = button;
    show(
      'Törlöd?',
      `<div class="delete-item">
          <p>${escapeText(item.text)}${item.qty ? ' · ' + escapeText(item.qty) : ''}</p>
          <div class="actions">
            <button class="secondary" data-cmd="close" autofocus>Mégsem</button>
            <button class="primary" data-cmd="remove" data-item="${escapeText(item.id)}">Igen</button>
          </div>
        </div>`
    );
  }
  function revealItem(itemId) {
    const target = $('[data-item="' + CSS.escape(itemId) + '"]');
    if (!target) return;
    target.scrollIntoView({ block: 'nearest' });
    if (!pointerSubmit) target.focus({ preventScroll: true });
  }
  function selectEntry(id) {
    state.active = id;
    editing = false;
    if (sheet.open) closeSheet();
    notify('');
    render();
    scroller.scrollTop = 0;
  }
  inside.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    if (form.id === 'listForm') {
      const name = $('#listname').value.trim();
      if (!name) {
        $('#listname').focus();
        return;
      }
      if (form.dataset.rename === 'true') {
        current().name = name;
        closeSheet();
        render();
        notify('Lista átnevezve');
        return;
      }
      const id = generateId();
      state.lists.unshift({ id, name, kind: 'list', items: [] });
      selectEntry(id);
      itemForm();
      return;
    }
    const text = $('#product').value.trim();
    if (!text) {
      $('#product').focus();
      return;
    }
    const l = current(),
      id = form.dataset.id;
    const newValues = { text, qty: $('#amount').value.trim() };
    if (id) {
      Object.assign(
        l.items.find((x) => x.id === id),
        newValues
      );
      closeSheet(pointerSubmit);
      render();
      revealItem(id);
      notify('Mentve');
      return;
    }
    if (l.items.length >= 500) {
      $('#status').textContent = 'Egy listán legfeljebb 500 tétel lehet.';
      return;
    }
    const item = {
      id: generateId(),
      createdAt: new Date().toISOString(),
      done: false,
      ...newValues,
    };
    l.items.push(item);
    render();
    if (e.submitter?.value === 'more') {
      itemForm();
      $('#status').textContent = 'Hozzáadva – ' + text;
      return;
    }
    closeSheet(pointerSubmit);
    revealItem(item.id);
    notify('Hozzáadva – ' + text, () => {
      l.items = l.items.filter((x) => x.id !== item.id);
    });
  });
  function toggle(l, b) {
    const item = l.items.find((x) => x.id === b.dataset.item);
    item.done = !item.done;
    if (state.buzz && navigator.vibrate) navigator.vibrate(12);
    // Update only the selected row and the progress, leaving focus and scroll intact.
    b.classList.toggle('done', item.done);
    b.setAttribute('aria-checked', String(item.done));
    const check = b.querySelector('.check');
    check.innerHTML = item.done ? icon('check', 22, 3) : '';
    if (item.done && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      check.animate(
        [{ transform: 'scale(.76)' }, { transform: 'scale(1.13)' }, { transform: 'scale(1)' }],
        { duration: 210 }
      );
    refreshMeter(l);
    save();
  }
  const tabs = $('.chooser');
  let press,
    drag,
    skipClick = false;
  function stopPress() {
    clearTimeout(press?.timer);
    press = null;
    if (deferred) window.queueMicrotask(resumeUpdates);
  }

  // Keep the captured node in place in the DOM and move its neighbours around it.
  function positionDrag() {
    const { node, parent, vertical, point, grab } = drag;
    const bounds = parent.getBoundingClientRect();
    const start = vertical ? bounds.top : bounds.left - parent.scrollLeft;
    const extent = vertical ? parent.clientHeight : parent.scrollWidth;
    const offset = (el) => (vertical ? el.offsetTop : el.offsetLeft);
    const size = (el) => (vertical ? el.offsetHeight : el.offsetWidth);
    const target = Math.max(0, Math.min(extent - size(node), point - start - grab));
    const midpoint = (el) => offset(el) + size(el) / 2;
    while (node.previousElementSibling && target < midpoint(node.previousElementSibling))
      node.after(node.previousElementSibling);
    while (node.nextElementSibling && target + size(node) > midpoint(node.nextElementSibling))
      node.before(node.nextElementSibling);
    const delta = target - offset(node);
    node.style.transform = vertical ? `translateY(${delta}px)` : `translateX(${delta}px)`;
  }
  function scrollDrag() {
    if (!drag) return;
    const { vertical, point } = drag;
    const viewport = vertical ? scroller : tabs;
    const bounds = viewport.getBoundingClientRect();
    const start = vertical ? glass.getBoundingClientRect().bottom : bounds.left;
    const end = vertical ? bounds.bottom : bounds.right;
    const edge = Math.min(42, (end - start) / 3);
    const distance = Math.max(0, point - end + edge) - Math.max(0, start + edge - point);
    const axis = vertical ? 'scrollTop' : 'scrollLeft';
    const before = viewport[axis];
    if (distance) viewport[axis] += Math.max(-9, Math.min(9, distance / 4));
    positionDrag();
    drag.frame = before !== viewport[axis] ? requestAnimationFrame(scrollDrag) : null;
  }
  function finishDrag(commit) {
    if (!drag) return;
    const { node, parent, original, index, vertical, frame } = drag;
    cancelAnimationFrame(frame);
    drag = null;
    node.style.transform = '';
    node.classList.remove('dragging');
    if (!node.isConnected) return;
    if (!commit) {
      parent.insertBefore(node, original);
      return;
    }
    const destination = Array.from(parent.children).indexOf(node);
    if (destination === index) return;
    const entries = vertical ? current().items : state.lists;
    const [moved] = entries.splice(index, 1);
    entries.splice(destination, 0, moved);
    save();
  }
  function cancelPress() {
    stopPress();
    finishDrag(false);
  }
  const targets = '[data-cmd="pick"], [data-cmd="toggle"], .edit-product';
  // Android can retarget the original long press to the confirmation dialog.
  for (const event of ['contextmenu', 'selectstart']) {
    root.addEventListener(event, (e) => {
      if (!e.target.closest('input, textarea')) e.preventDefault();
    });
  }
  root.addEventListener('pointerdown', (e) => {
    cancelPress();
    skipClick = false;
    const button = e.target.closest(targets);
    if (!button || !e.isPrimary || e.button !== 0 || sheet.open) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY };
    press.timer = setTimeout(() => {
      if (!button.isConnected || sheet.open) return stopPress();
      skipClick = true;
      if (state.buzz) navigator.vibrate?.(18);
      if (button.dataset.cmd === 'toggle') {
        stopPress();
        confirmItemRemoval(button);
        return;
      }
      const vertical = button.dataset.cmd === 'edit';
      const node = vertical ? button.closest('.item') : button;
      const parent = node.parentElement;
      const bounds = node.getBoundingClientRect();
      const point = vertical ? press.y : press.x;
      button.setPointerCapture(press.id);
      drag = {
        node,
        parent,
        vertical,
        point,
        original: node.nextElementSibling,
        index: Array.from(parent.children).indexOf(node),
        grab: point - (vertical ? bounds.top : bounds.left),
      };
      node.classList.add('dragging');
    }, 450);
  });
  // Keep native momentum scrolling until the user deliberately picks up a row or tab.
  scroller.addEventListener(
    'touchmove',
    (e) => {
      if (drag && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );
  root.addEventListener('pointermove', (e) => {
    if (e.pointerId !== press?.id) return;
    if (drag) {
      drag.point = drag.vertical ? e.clientY : e.clientX;
      if (!drag.frame) scrollDrag();
    } else if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) {
      skipClick = true;
      stopPress();
    }
  });
  root.addEventListener('pointerup', (e) => {
    if (e.pointerId !== press?.id) return;
    if (drag) {
      drag.point = drag.vertical ? e.clientY : e.clientX;
      positionDrag();
    }
    stopPress();
    finishDrag(true);
  });
  root.addEventListener('pointercancel', cancelPress);
  listen('blur', cancelPress);
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancelPress();
  });
  root.addEventListener('click', async (e) => {
    if (skipClick && e.detail) {
      e.preventDefault();
      return;
    }
    const b = e.target.closest('button[data-cmd]');
    if (!b) return;
    const { cmd, value, key, item } = b.dataset;
    if (!sheet.open) previousTarget = b;
    const l = current();
    switch (cmd) {
      case 'toggle':
        toggle(l, b);
        break;
      case 'create':
        createMenu();
        break;
      case 'newnote':
        startNoteEdit();
        break;
      case 'editnote':
        startNoteEdit(l);
        break;
      case 'savenote':
      case 'cancelnote':
        finishNoteEdit(l, cmd === 'savenote');
        break;
      case 'pick':
        selectEntry(value);
        if (e.detail === 0) $('.chooser [aria-pressed=true]').focus({ preventScroll: true });
        break;
      case 'menu':
        listMenu();
        break;
      case 'add':
        itemForm();
        break;
      case 'newlist':
        listForm(false);
        break;
      case 'rename':
        listForm(true);
        break;
      case 'startedit':
        editing = true;
        closeSheet();
        render();
        scroller.scrollTop = 0;
        break;
      case 'finish':
        editing = false;
        render();
        break;
      case 'edit':
        itemForm(l.items.find((x) => x.id === item));
        break;
      case 'remove': {
        const i = l.items.findIndex((x) => x.id === item);
        if (i < 0) break;
        const [removed] = l.items.splice(i, 1);
        if (sheet.open) closeSheet();
        render();
        notify('Elem törölve', () => {
          l.items.splice(i, 0, removed);
        });
        break;
      }
      case 'removeList':
        confirmAction(
          l.kind === 'note' ? 'Törlöd a jegyzetet?' : 'Törlöd a listát?',
          l.kind === 'note' ? l.name : l.name + ' · ' + l.items.length + ' tétel',
          'deleteList',
          'Törlés'
        );
        break;
      case 'deleteList': {
        const i = state.lists.indexOf(l);
        state.lists.splice(i, 1);
        state.active = state.lists[0]?.id;
        editing = false;
        closeSheet();
        render();
        notify(l.kind === 'note' ? 'Jegyzet törölve' : 'Lista törölve', () => {
          state.lists.splice(i, 0, l);
          state.active = l.id;
        });
        break;
      }
      case 'reuse': {
        const done = l.items.filter((x) => x.done);
        done.forEach((x) => (x.done = false));
        editing = false;
        closeSheet();
        render();
        scroller.scrollTop = 0;
        notify('Újra minden tétel a listán', () => done.forEach((x) => (x.done = true)));
        break;
      }
      case 'undo':
        if (undoAction) {
          undoAction();
          notify('');
          render();
        }
        break;
      case 'theme':
        themeMenu();
        break;
      case 'set-theme':
        state.theme = value;
        applyMode();
        savePreferences();
        closeSheet();
        break;
      case 'prefs':
        prefs();
        break;
      case 'switch':
        state[key] = !state[key];
        b.setAttribute('aria-checked', state[key]);
        if (key === 'compact') paper.classList.toggle('compact', state.compact);
        savePreferences();
        break;
      case 'full':
        closeSheet();
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch {
          notify('A teljes képernyő most nem érhető el.');
        }
        break;
      case 'refresh':
        refresh();
        break;
      case 'logout':
        confirmAction(
          'Kijelentkezel?',
          'Az elküldésre váró módosítások ezen az eszközön maradnak a következő belépésig.',
          'signout',
          'Kijelentkezés'
        );
        break;
      case 'signout':
        closeSheet();
        await logout();
        break;
      case 'close':
        closeSheet(e.detail > 0);
        break;
    }
  });
  render(false);
  if (settingsOpen) prefs();
  return {
    status(label, detail, tone = 'neutral') {
      syncTone = tone;
      syncDetail = detail;
      $('.tag').textContent = label;
      const info = $('#sync-detail');
      if (info) {
        info.dataset.tone = tone;
        if (info.textContent !== detail) info.textContent = detail;
      }
      if (!loaded && label && !state.lists.length)
        main.innerHTML = '<p class="empty">' + escapeText(detail) + '</p>';
    },
    receive(cards) {
      if (press || drag || (sheet.open && !$('#sync-detail'))) {
        deferred = true;
        return false;
      }
      deferred = false;
      const fresh = state.lists.filter((entry) =>
        Object.hasOwn(drafts.get(entry) ?? {}, 'previousId')
      );
      const activeBefore = current();
      // A remotely deleted note with a draft becomes an unsaved new note.
      for (const entry of state.lists) {
        const draft = drafts.get(entry);
        if (!draft?.base || cards.some((c) => c.id === entry.id)) continue;
        entry.id = generateId();
        if (entry === activeBefore) state.active = entry.id;
        delete draft.base;
        draft.previousId = cards[0]?.id;
        draft.previousScroll = 0;
        fresh.push(entry);
      }
      const next = cards.map((card) => {
        const old = byId(card.id);
        if (!old) return card;
        if (old.items && card.items) {
          const rows = new Map(old.items.map((item) => [item.id, item]));
          card.items = card.items.map((item) => Object.assign(rows.get(item.id) ?? {}, item));
        }
        return Object.assign(old, card);
      });
      loaded = true;
      state.lists = [...fresh, ...next];
      if (!current()) {
        editing = false;
        state.active = state.lists[0]?.id;
        scroller.scrollTop = 0;
      }
      render(false, current() === activeBefore && drafts.has(current()) && !!$('#inlineText'));
      return true;
    },
    destroy() {
      lifetime.abort();
      unwatchTheme();
      delete document.documentElement.dataset.paper;
      setTheme('system');
      observer.disconnect();
      cancelPress();
      clearTimeout(toastTimer);
      if (sheet.open) sheet.close();
      root.replaceChildren();
    },
  };
}
