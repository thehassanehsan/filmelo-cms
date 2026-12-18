// Chrome's "Desktop site" setting ignores the phone layout and shows a shrunken desktop page.
// When that happens on a phone, show Filmelo inside a phone-sized frame scaled to fill the screen.
export const isSqueezed = () => {
  const small = Math.min(screen.width, screen.height) <= 600;
  return window === window.top && small && navigator.maxTouchPoints > 0 && screen.width > 0 && innerWidth / screen.width > 1.3;
};

export const fillWithPhoneFrame = (root) => {
  const frame = document.createElement('iframe');
  frame.title = 'Filmelo'; frame.src = location.href;
  frame.allow = 'fullscreen; clipboard-write; autoplay'; frame.allowFullscreen = true;
  const fit = () => {
    const scale = innerWidth / screen.width;
    frame.style.cssText = `position:fixed;left:0;top:0;border:0;transform-origin:0 0;width:${innerWidth / scale}px;height:${innerHeight / scale}px;transform:scale(${scale})`;
  };
  document.documentElement.style.cssText = 'overflow:hidden;overscroll-behavior:none;touch-action:none';
  fit(); addEventListener('resize', fit); root.replaceChildren(frame);
};

// Inside that frame, keep the address bar on the page being viewed
export const tellFrame = () => { try { if (window !== window.top && window.top.location.origin === location.origin) window.top.history.replaceState(window.top.history.state, '', location.href); } catch { /* shown inside another site */ } };

// Phones show each table row as a card; every cell carries its column name
export const labelTables = (root) => {
  if (!matchMedia('(max-width: 768px)').matches) return undefined;
  const run = () => root.querySelectorAll('table').forEach(table => {
    const names = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim());
    table.querySelectorAll('tbody tr').forEach(tr => [...tr.cells].forEach((td, i) => {
      if (td.dataset.label !== (names[i] ?? '')) td.dataset.label = names[i] ?? '';
      const blank = !td.querySelector('button,a,input,select') && /^[—-]?$/.test(td.textContent.trim());
      if (('blank' in td.dataset) !== blank) blank ? (td.dataset.blank = '') : delete td.dataset.blank;
    }));
  });
  let queued; const watch = new MutationObserver(() => { cancelAnimationFrame(queued); queued = requestAnimationFrame(run); });
  run(); watch.observe(root, { childList: true, subtree: true });
  return () => { watch.disconnect(); cancelAnimationFrame(queued); };
};
