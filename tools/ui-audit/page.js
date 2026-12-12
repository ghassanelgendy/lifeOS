// Helpers installed in the page by the runner: find every control, and check layout.
window.__ui = (() => {
  const CONTROLS = 'button, a[href], input:not([type=hidden]), textarea, select, summary, label, [contenteditable="true"], [onclick], [tabindex]:not([tabindex="-1"]), [role=button], [role=link], [role=checkbox], [role=switch], [role=radio], [role=tab], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=combobox], [role=slider]';
  const style = (el) => getComputedStyle(el);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && style(el).visibility !== 'hidden' && (!el.checkVisibility || el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  };
  const classes = (el) => (typeof el.getAttribute('class') === 'string' ? el.getAttribute('class').trim().split(/\s+/).slice(0, 4).join('.') : '');
  const describe = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (classes(el) ? '.' + classes(el) : '');
  const label = (el) => (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.getAttribute('title') || el.getAttribute('name') || '').trim().replace(/\s+/g, ' ').slice(0, 60);

  // Every control on screen, including clickable divs (React handlers only show as a pointer cursor).
  function controls() {
    const set = new Set(document.querySelectorAll(CONTROLS));
    document.querySelectorAll('body *').forEach((el) => {
      if (el instanceof SVGElement || set.has(el)) return;
      if (style(el).cursor === 'pointer' && el.parentElement && style(el.parentElement).cursor !== 'pointer' && !el.closest(CONTROLS)) set.add(el);
    });
    const seen = {};
    return [...set].filter((el) => visible(el) && !el.disabled && !(el.tagName === 'LABEL' && !el.control)).map((el) => {
      const kind = el.getAttribute('role') || (el.tagName === 'INPUT' ? 'input:' + el.type : el.isContentEditable ? 'editable' : el.tagName.toLowerCase());
      const base = [kind, label(el), classes(el)].join('|');
      seen[base] = (seen[base] || 0) + 1;
      return { el, kind, label: label(el), href: el.getAttribute('href'), id: base + '|' + seen[base], group: classes(el) ? kind + '|' + classes(el) : '', shared: !!el.closest('nav, aside') };
    });
  }

  function layout() {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const found = [];
    const flagged = [];
    const insideScroller = (el) => {
      for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
        if (style(p).overflowX !== 'visible') return true;
      }
      return false;
    };
    const add = (type, el) => {
      if (flagged.some((f) => f.type === type && f.el.contains(el))) return;
      flagged.push({ type, el });
      el.style.outline = '2px solid red';
      found.push({ type, element: describe(el), text: label(el) });
    };
    if (document.documentElement.scrollWidth > vw + 1) add('page-scrolls-sideways', document.body);
    document.querySelectorAll('body *').forEach((el) => {
      if (el.closest('svg, [aria-hidden="true"], .sr-only')) {
        return;
      }
      if (el.tagName === 'IMG' && el.complete && !el.naturalWidth && el.getAttribute('src')) add('broken-image', el);
      if (!visible(el)) return;
      const r = el.getBoundingClientRect();
      const s = style(el);
      if ((r.right > vw + 1 || r.left < -1) && r.right > 0 && r.left < vw && !insideScroller(el)) add('off-screen', el);
      if (el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select') && parseFloat(s.fontSize) < 16) add('ios-zooms-on-focus', el);
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
      const wide = el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1;
      const tall = el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 3;
      const clips = (v) => v === 'hidden' || v === 'clip';
      if (wide && clips(s.overflowX) && s.textOverflow !== 'ellipsis') add('text-cut-off', el);
      // An absolute ::after (the iOS tap area, 3px past the control) is not text spilling out.
      else if (wide && s.overflowX === 'visible' && !(el.scrollWidth - el.clientWidth <= 3 && getComputedStyle(el, '::after').position === 'absolute')) add('text-spills-out', el);
      else if (tall && clips(s.overflowY) && s.webkitLineClamp === 'none') add('text-cut-off', el);
    });
    controls().forEach(({ el, kind, label: text }) => {
      const r = el.getBoundingClientRect();
      const toggle = /checkbox|radio|switch/.test(kind);
      if (!toggle && el.tagName !== 'LABEL' && !(el.tagName === 'A' && style(el).display === 'inline') && (r.width < 30 || r.height < 30)) add('tap-target-too-small', el);
      if (!text && /button|link|^a$/.test(kind)) add('control-without-name', el);
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x >= vw || y >= vh || toggle) return;
      const top = document.elementFromPoint(x, y);
      // A dialog covering the page behind it is expected, so ignore those.
      if (top && !el.contains(top) && !top.contains(el) && !top.closest('label, [role=dialog], [aria-modal="true"], .fixed, [data-state=open]')) add('control-covered', el);
    });
    return found;
  }

  function animations() {
    const layoutProps = /^(width|height|top|left|right|bottom|margin.*|padding.*|fontSize)$/;
    return (document.getAnimations ? document.getAnimations() : []).flatMap((a) => {
      const target = a.effect && a.effect.target;
      if (!target) return [];
      const props = a.effect.getKeyframes().flatMap((k) => Object.keys(k));
      if (a.transitionProperty) props.push(a.transitionProperty.replace(/-(\w)/g, (_, c) => c.toUpperCase()));
      const out = [];
      const janky = [...new Set(props.filter((p) => layoutProps.test(p)))];
      if (janky.length) out.push({ type: 'animation-moves-layout', element: describe(target), text: janky.join(', ') });
      const timing = a.effect.getComputedTiming();
      if (a.playState === 'running' && timing.endTime !== Infinity && a.currentTime > timing.endTime + 1000) out.push({ type: 'animation-stuck', element: describe(target), text: a.animationName || '' });
      return out;
    });
  }

  return { controls, layout, animations };
})();
