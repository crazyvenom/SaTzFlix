(() => {
  'use strict';
  if (window.top !== window || location.origin !== 'https://cinejoy.pk' || window.satzflixEnglish) return;
  window.satzflixEnglish = true;

  // Compare common dialogue across the full runtime. An offset or speed mismatch
  // changes the timestamps of identical lines even when the filenames look right.
  function timestamp(value) {
    const parts = value.replace(',', '.').split(':').map(Number);
    return parts.reduce((seconds, part) => seconds * 60 + part, 0);
  }
  function parseTrack(text, duration) {
    const lines = new Map();
    let end = 0;
    for (const block of text.replace(/\r/g, '').split(/\n\s*\n/)) {
      const cue = block.match(/(?:^|\n)((?:\d+:)?\d{2}:\d{2}[.,]\d+)\s*-->\s*((?:\d+:)?\d{2}:\d{2}[.,]\d+)[^\n]*\n([\s\S]+)/);
      if (!cue) continue;
      const start = timestamp(cue[1]);
      end = Math.max(end, timestamp(cue[2]));
      const phrase = cue[3].toLowerCase().replace(/<[^>]*>|\[[^\]]*\]/g, '').replace(/[^a-z0-9]/g, '');
      if (phrase.length >= 12) lines.set(phrase, lines.has(phrase) ? -1 : start);
    }
    if (lines.size < 12 || end < duration * .65 || end > duration + 60) return null;
    return {lines, end};
  }
  function agree(a, b, duration) {
    const total = [0, 0, 0], synced = [0, 0, 0];
    for (const [line, time] of a.lines) {
      const other = b.lines.get(line);
      if (time < 0 || other === undefined || other < 0) continue;
      const zone = Math.min(2, Math.floor(time * 3 / duration));
      total[zone]++;
      if (Math.abs(time - other) <= 1.5) synced[zone]++;
    }
    return total.every((n, i) => n >= 3 && synced[i] / n >= .7);
  }
  let active;
  function cancel() {
    if (active) active.abort();
    active = null;
  }
  function trackButton(name) {
    return [...document.querySelectorAll('button.menu-link')].find(b =>
      !b.querySelector('img') && b.querySelector('.menu-link-title .truncate')?.textContent.trim() === name);
  }
  async function selectEnglish(video, signal, path) {
    // The site's language button first mounts a submenu containing its native track controls.
    await new Promise(resolve => setTimeout(resolve, 100));
    const current = () => !signal.aborted && video.isConnected && path === location.href;
    const labels = new Set([...document.querySelectorAll('button.menu-link .menu-link-title .truncate')]
      .filter(n=>!n.closest('button').querySelector('img')).map(n=>n.textContent.trim()));
    const rows = [...video.querySelectorAll('track')].filter(t => /^en(?:-|$)/i.test(t.srclang) && labels.has(t.label));
    if (!rows.length || !current()) return;
    const anchor = trackButton(rows[0].label);
    const status = document.createElement('p');
    status.style.cssText = 'padding:8px 16px;color:inherit;font-size:14px';
    status.setAttribute('role', 'status');
    anchor.before(status);
    status.textContent = 'Checking English subtitle timing…';
    signal.addEventListener('abort', () => status.remove(), {once:true});
    const candidates = [];
    const seen = new Set();
    for (const t of rows) {
      if (seen.has(t.src) || /(?:\bcd[ ._-]*[12]\b|\bdisc[ ._-]*[12]\b)/i.test(t.label)) continue;
      seen.add(t.src);
      candidates.push(t);
    }
    // Limit data and parallel requests on TV connections. Keep the provider's preferred order.
    const entries = candidates.slice(0, 12);
    const parsed = new Array(entries.length);
    let index = 0;
    const duration = video.duration;
    const downloads = new AbortController();
    const stopDownloads = () => downloads.abort();
    signal.addEventListener('abort', stopDownloads, {once:true});
    const deadline = setTimeout(stopDownloads, 10000);
    async function worker() {
      while (index < entries.length && !downloads.signal.aborted && current() && status.isConnected) {
        const i = index++;
        try {
          const res = await fetch(entries[i].src, {signal:downloads.signal, credentials:'omit'});
          if (!res.ok || Number(res.headers.get('content-length')) > 2000000) continue;
          const text = await res.text();
          if (text.length <= 2000000) parsed[i] = parseTrack(text, duration);
        } catch { /* Other sources may still offer readable cues. */ }
      }
    }
    if (Number.isFinite(duration) && duration > 0) await Promise.all([worker(), worker(), worker()]);
    clearTimeout(deadline);
    signal.removeEventListener('abort', stopDownloads);
    if (!current() || !status.isConnected) return;
    let best = -1, votes = 0;
    for (let i = 0; i < parsed.length; i++) {
      if (!parsed[i]) continue;
      const count = parsed.filter((other, j) => j !== i && other && agree(parsed[i], other, duration)).length;
      if (count > votes) { votes = count; best = i; }
    }
    const chosen = best >= 0 ? entries[best] : entries.find((_,i) => parsed[i]) || entries[0] || rows[0];
    const control = trackButton(chosen.label);
    if (!control) return;
    control.click();
    status.textContent = votes ? 'English selected · timing agrees across files. Choose any track to override.'
        : 'English selected · timing unconfirmed. Choose any track to override.';
  }
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    if (!button || (!event.isTrusted && !window.satzflixUI?.isRemoteActivation(button))) return;
    cancel();
    const video = document.querySelector('video');
    if (!video || !location.pathname.startsWith('/watch/') ||
        !button.matches('.menu-link') || button.querySelector('img')?.alt !== 'en') return;
    const request = new AbortController();
    active = request;
    selectEnglish(video, request.signal, location.href);
  }, true);
  window.addEventListener('pagehide', cancel);
})();
