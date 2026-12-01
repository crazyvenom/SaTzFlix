(() => {
  'use strict';
  if (window.top !== window || location.origin !== 'https://cinejoy.pk' || window.satzflixUI) return;
  const store = 'satzflix.v1.';
  // Cinejoy checks this versioned acknowledgement before opening its notice.
  try {
    if (localStorage.getItem('cinejoy_notice_seen') === null)
      localStorage.setItem('cinejoy_notice_seen', '2026-10-fixed-4k-no-ads');
  } catch { /* The visible notice can still be dismissed below. */ }
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(store + key)) ?? fallback; }
    catch { return fallback; }
  }
  function write(key, value) { localStorage.setItem(store + key, JSON.stringify(value)); }
  const titlePath = /^\/(movie|series)\/\d+(?:-[^/?#]*)?\/?$/;
  const choices = ['Cinejoy order', 'Movies first', 'Shows first'];
  const tv = window.__satzflixTV === true;
  const style = document.createElement('style');
  style.textContent = `
    [data-sf-logo] img{display:none!important}
    [data-sf-logo]::after{content:"SaTzFlix";font:800 clamp(17px,2vw,27px)/1.1 system-ui;color:#ffbc82;letter-spacing:-.055em}
    .sf-sheet{box-sizing:border-box;width:min(480px,92vw);max-height:82vh;overflow:auto;margin:auto;padding:24px;border:1px solid #475059;border-radius:18px;background:#192027;color:#f4f4f0;font:16px/1.5 system-ui}
    .sf-sheet::backdrop{background:#050708bd}.sf-sheet h2{margin:0 0 12px;font-size:26px}.sf-sheet p{margin:0 0 16px;color:#c8ccd0}
    .sf-sheet button,.sf-sheet a{display:inline-block;color:#fff;background:#303940;border:none;border-radius:10px;padding:10px 14px;margin:4px;font:600 15px system-ui;text-decoration:none}
    .sf-sheet [aria-pressed=true]{color:#18191a;background:#ffbc82}.sf-row{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #374047;padding:5px 0}.sf-row a{background:none;margin-left:0;padding-left:0}
    .sf-prefs{display:inline-flex;align-items:center;justify-content:center;min-width:34px;min-height:34px;border:1px solid #ffffff42;border-radius:50%;background:#161a1dbf;color:white;margin-inline:6px;vertical-align:middle;font-size:19px}
    :focus-visible{outline:3px solid #ffbc82!important;outline-offset:2px}
    .player-root [data-sf-remote]:focus{outline:3px solid #ffbc82!important;outline-offset:-2px;background-color:#583e28!important;color:white!important}
    [data-sf-timeline]{outline:3px solid #ffbc82!important;outline-offset:-2px;border-radius:6px}
    .sf-seek-preview{position:absolute;left:50%;bottom:19%;transform:translateX(-50%);z-index:90;padding:8px 16px;background:#151515e8;color:white;border-radius:8px;font:600 16px/1.4 system-ui;white-space:nowrap;pointer-events:none}
    [data-sf-saved=true]{color:#ffbc82!important}.sf-home-rows{display:flex!important;flex-direction:column}
  `;
  document.head.append(style);
  if (tv) style.sheet.insertRule('[class*="backdrop-blur"]{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}');
  const sheet = document.createElement('dialog');
  sheet.className = 'sf-sheet';
  document.body.append(sheet);
  let previousFocus;
  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function button(label, action) {
    const node = element('button', label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }
  function openSheet(title) {
    if (!sheet.open) previousFocus = document.activeElement;
    sheet.replaceChildren(element('h2', title));
    sheet.setAttribute('aria-label', title);
    if (!sheet.open) sheet.showModal();
  }
  sheet.addEventListener('close', () => { if (previousFocus?.isConnected) previousFocus.focus(); });
  function preferenceSheet() {
    openSheet('Your home screen');
    sheet.append(element('p', 'Choose which rows appear first. Everyone on this device shares one watchlist.'));
    function choose(value) { write('order', value); sheet.close(); refresh(); }
    for (const choice of choices) {
      const b = button(choice, () => choose(choice));
      b.setAttribute('aria-pressed', String(read('order', '') === choice));
      sheet.append(b);
    }
    sheet.append(button(read('order', null) ? 'Close' : 'Skip for now', () => {
      if (!read('order', null)) choose(choices[0]); else sheet.close();
    }));
    sheet.querySelector('button').focus();
  }
  function list() {
    const data = read('watchlist', []);
    return Array.isArray(data) ? data.filter(t => typeof t?.title === 'string' && titlePath.test(t.path)) : [];
  }
  function listSheet() {
    openSheet('My List');
    const entries = list();
    if (!entries.length) sheet.append(element('p','Open a movie or series and select the list button to save it here.'));
    for (const t of entries) {
      const row = element('div',''); row.className = 'sf-row';
      const link = element('a', t.title); link.href = t.path;
      link.addEventListener('click', () => sheet.close());
      const remove = button('Remove', () => {
        write('watchlist',list().filter(x => x.path !== t.path)); listSheet(); refresh();
      });
      remove.setAttribute('aria-label','Remove ' + t.title);
      row.append(link,remove); sheet.append(row);
    }
    sheet.append(button('Close', () => sheet.close()));
    sheet.querySelector('a,button').focus();
  }
  const saveSelector = 'button[aria-label="Add to list" i],button[aria-label="Remove from list" i],button[data-sf-save]';
  function toggleTitle() {
    if (!titlePath.test(location.pathname)) return;
    const entries = list();
    const existing = entries.some(t => t.path === location.pathname);
    const title = document.title.replace(/\s*[-|]\s*(Watch Free|Cinejoy).*$/i,'').trim()
        || document.querySelector('h1')?.textContent || location.pathname.split('/').pop();
    write('watchlist',existing ? entries.filter(t => t.path !== location.pathname)
        : entries.concat({path:location.pathname,title}));
    refresh();
  }
  document.addEventListener('click', e => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target || sheet.contains(target)) return;
    const a = target.closest('a[href]');
    if (a && a.origin === location.origin && a.pathname === '/lists') {
      e.preventDefault(); e.stopImmediatePropagation(); listSheet(); return;
    }
    if (titlePath.test(location.pathname) && target.closest(saveSelector)) {
      e.preventDefault(); e.stopImmediatePropagation(); toggleTitle();
    }
  }, true);
  function sortHome() {
    if (location.pathname !== '/') return;
    const order = read('order',choices[0]);
    if (order === choices[0] && !document.querySelector('.sf-home-rows')) return;
    const headings = [...document.querySelectorAll('h2')];
    const trending = headings.find(h => h.textContent.trim() === 'Trending Movies');
    if (!trending) return;
    let container = trending.parentElement;
    while (container && ![...container.querySelectorAll('h2')].some(h => h.textContent.trim()==='Trending Series')) container=container.parentElement;
    if (!container || container===document.body) return;
    container.classList.toggle('sf-home-rows',order!==choices[0]);
    for (const row of container.children) {
      const caption = row.querySelector('h2')?.textContent.trim() || '';
      const match = order==='Shows first' ? /series|shows/i.test(caption) : /movies/i.test(caption);
      row.style.order = order===choices[0] ? '' : caption==='Browse by Provider' ? '-2' : match ? '-1' : '0';
    }
  }
  let prompted=false;
  function refresh() {
    if (preview && (!preview.video.isConnected || preview.path !== location.href ||
        preview.source !== preview.video.currentSrc)) finishPreview(false);
    const notice = document.getElementById('notice-title');
    if (notice?.textContent.trim() === 'Good news!') {
      const body = notice.closest('.notice-body');
      if (body?.textContent.includes('4K streaming is back, no buffering'))
        body.querySelector('button')?.click();
    }
    if (location.pathname.startsWith('/watch/')) return;
    for(const img of document.querySelectorAll('img[alt="Cinejoy"]')) {
      const home = img.closest('a,button');
      if (!home) continue;
      img.parentElement.setAttribute('data-sf-logo','');
      if (!home.parentElement.querySelector(':scope > .sf-prefs')) {
        const prefs=button('☷',preferenceSheet);prefs.className='sf-prefs';prefs.setAttribute('aria-label','SaTzFlix preferences');
        home.after(prefs);
      }
    }
    if (titlePath.test(location.pathname)) {
      const saved=list().some(t=>t.path===location.pathname);
      for(const b of document.querySelectorAll(saveSelector)) {
        b.dataset.sfSave=''; b.dataset.sfSaved=String(saved);b.setAttribute('aria-pressed',String(saved));
        b.title=saved?'Remove from My List':'Save to My List';
        b.setAttribute('aria-label',b.title);
      }
    }
    sortHome();
    if (!prompted && location.pathname==='/' && document.querySelector('a[href="/movies"]') && !read('order',null)) {
      prompted=true;preferenceSheet();
    }
  }
  let pending=false;
  const observer=new MutationObserver(()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;refresh()})}});
  observer.observe(document.body,{childList:true,subtree:true});
  // On a television the remote moves between controls in screen coordinates.
  if(tv) document.addEventListener('keydown',e=>{
    if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key) || e.defaultPrevented ||
       e.target.closest?.('input,textarea,select,[contenteditable=true],[role=slider]')) return;
    const scope=sheet.open?sheet:(document.querySelector('[role=dialog]:not([hidden])') ||document);
    const rects=new Map();
    const nodes=[...scope.querySelectorAll('button:not(:disabled),a[href],input,[tabindex="0"]')].filter(n=>{
      const r=n.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(n).visibility==='hidden') return false;
      rects.set(n,r);return true;
    });
    if(!nodes.length)return;
    const active=document.activeElement;
    let next=nodes[0];
    if(nodes.includes(active)){
      const center=n=>{const r=rects.get(n);return [r.left+r.width/2,r.top+r.height/2]};
      const [x,y]=center(active),h=e.key==='ArrowLeft'||e.key==='ArrowRight',sign=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
      let best=Infinity;next=null;
      for(const n of nodes){const [nx,ny]=center(n),along=sign*(h?nx-x:ny-y),cross=Math.abs(h?ny-y:nx-x);
        if(along>2&&along+5*cross<best){best=along+5*cross;next=n}}
    }
    if(next){e.preventDefault();next.focus();next.scrollIntoView({block:'nearest',inline:'nearest'})}
  });
  sheet.addEventListener('cancel', () => {
    if (sheet.getAttribute('aria-label') === 'Your home screen' && !read('order',null)) write('order',choices[0]);
  });
  let menuOpener;
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('.player-root button[aria-label]');
    if (b && !b.closest('[role="dialog"]')) menuOpener=b;
  },true);
  function back() {
    if (preview) { finishPreview(false); return true; }
    if (sheet.open) { sheet.close(); return true; }
    const root = document.querySelector('.player-root');
    const dialogs = root?.querySelectorAll('[role="dialog"], dialog[open]');
    const menu = dialogs?.length ? dialogs[dialogs.length-1] : null;
    if (!menu) return false;
    const panels = menu.querySelectorAll('.menu-slide-panel');
    const panel = panels[panels.length-1];
    const parent = panel?.querySelector('.menu-back-btn') || menu.querySelector('button[aria-label^="Back" i],button[aria-label^="Close" i]');
    if (parent) parent.click();
    else if (menuOpener?.isConnected && root.contains(menuOpener)) {
      menuOpener.click();
      menuOpener.focus({preventScroll:true});
    } else if (menu.matches('dialog[open]')) menu.close();
    else document.body.click();
    return true;
  }
  let activating = null;
  let preview = null;
  function finishPreview(commit) {
    const p = preview;
    preview = null;
    clearTimeout(p.timer);
    p.label.remove();
    if (!p.video.isConnected || p.source !== p.video.currentSrc || p.path !== location.href) return;
    p.video.currentTime = commit ? p.target : p.start;
    if (p.playing) p.video.play().catch(()=>{});
  }
  function scrub(video, root, direction, repeat) {
    if (!Number.isFinite(video?.duration) || !video.seekable.length) return;
    if (!preview) {
      const label = element('div','');
      label.className = 'sf-seek-preview';
      root.append(label);
      preview = {video,label,start:video.currentTime,target:video.currentTime,playing:!video.paused,
        source:video.currentSrc,path:location.href,timer:0};
      video.pause();
    }
    const p = preview;
    const ranges = video.seekable;
    const step = repeat > 20 ? 30 : 10;
    p.target = Math.max(ranges.start(0),Math.min(ranges.end(ranges.length-1)-0.1,p.target+direction*step));
    const seconds = Math.floor(p.target);
    const time = Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    p.label.textContent = time + '  ·  OK to confirm  ·  Back to cancel';
    // Coalesce key repeats so the TV can decode a preview without queuing every position.
    if (!p.timer) p.timer = setTimeout(function showFrame() {
      p.timer = 0;
      if (!video.isConnected || p.source !== video.currentSrc || p.path !== location.href) {
        finishPreview(false); return;
      }
      if (video.seeking) { p.timer = setTimeout(showFrame,150); return; }
      video.currentTime = p.target;
    },180);
  }
  function remote(key,repeat=0) {
    const root = document.querySelector('.player-root');
    if (!root) return;
    root.dispatchEvent(new MouseEvent('mousemove', {bubbles:true}));
    const menu = root.querySelector('[role="dialog"]');
    const timeline = root.querySelector('input.slider-thumb[type=range]');
    if (preview && (!preview.video.isConnected || preview.path !== location.href ||
        preview.source !== preview.video.currentSrc)) finishPreview(false);
    if (!menu && timeline && (document.activeElement === timeline || preview)) {
      if (key === 'Right' || key === 'Left') {
        scrub(root.querySelector('video'),root,key === 'Right' ? 1 : -1,repeat); return;
      }
      if (preview) { finishPreview(key === 'Select'); if (key === 'Select') return; }
    }
    const panels = menu?.querySelectorAll('.menu-slide-panel');
    const scope = panels?.length ? panels[panels.length - 1] : menu || root;
    const active = document.activeElement;
    // Subtitle languages and tracks are single-column lists, including on TV.
    // Adjacent rows are already in navigation order.
    if (menu && scope.contains(active) && active.matches('.menu-link[data-sf-remote]') &&
        (key === 'Up' || key === 'Down')) {
      const adjacent = key === 'Down' ? active.nextElementSibling : active.previousElementSibling;
      if (adjacent?.matches('button.menu-link:not(:disabled),label.menu-link') && adjacent.offsetHeight) {
        active.removeAttribute('data-sf-remote');
        adjacent.setAttribute('data-sf-remote','');
        if (adjacent.tabIndex < 0) adjacent.tabIndex = -1;
        adjacent.focus({preventScroll:true});
        adjacent.scrollIntoView({block:'nearest',inline:'nearest'});
        return;
      }
    }
    if (key === 'Select' && active.hasAttribute('data-sf-remote') && scope.contains(active)) {
      if (active !== timeline) {
        activating = active;
        try { active.click(); } finally { activating = null; }
      }
      return;
    }
    const rects=new Map();
    const controls = [...scope.querySelectorAll('button:not(:disabled),a[href],label.menu-link,[role="button"],input.slider-thumb[type=range]')].filter(n => {
      const r = n.getBoundingClientRect();
      rects.set(n,r);
      return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden'
          && !n.parentElement.closest('button');
    });
    if (!controls.length) return;
    const focused = controls.includes(active) && active.hasAttribute('data-sf-remote');
    let next = menu ? controls.find(n => n.matches('.menu-link')) : controls.find(n => n.ariaLabel === 'Picture in Picture'
        || n.getAttribute('aria-label') === 'Picture in Picture');
    next = next || controls[0];
    if (focused) {
      const horizontal = key === 'Left' || key === 'Right';
      const sign = key === 'Left' || key === 'Up' ? -1 : 1;
      const center = n => { const r = rects.get(n); return [r.left+r.width/2,r.top+r.height/2]; };
      const [x,y] = center(active);
      let best = Infinity;
      next = active;
      for (const n of controls) {
        const [nx,ny] = center(n);
        const along = sign * (horizontal ? nx-x : ny-y);
        const cross = Math.abs(horizontal ? ny-y : nx-x);
        if (along <= 2 || along < cross * .6) continue;
        const score = along + 4 * cross;
        if (score < best) { best = score; next = n; }
      }
    }
    root.querySelector('[data-sf-remote]')?.removeAttribute('data-sf-remote');
    root.querySelector('[data-sf-timeline]')?.removeAttribute('data-sf-timeline');
    if (!menu && timeline && key === 'Up' && (!focused ||
        active.getBoundingClientRect().top >= timeline.getBoundingClientRect().bottom - 4)) next = timeline;
    if (!menu && timeline && active === timeline && key === 'Down')
      next = controls.find(n=>n.getAttribute('aria-label')==='Subtitles') || next;
    if (next === timeline) timeline.parentElement.setAttribute('data-sf-timeline','');
    next.setAttribute('data-sf-remote','');
    if (next.tabIndex < 0) next.tabIndex = -1;
    next.focus({preventScroll:true});
    if (menu) next.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  window.satzflixUI={back,remote,preferences:preferenceSheet,isRemoteActivation:n=>activating===n};
  refresh();
})();
