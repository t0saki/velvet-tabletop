(() => {
  if (window.__velvetTvRemoteInstalled) return;
  window.__velvetTvRemoteInstalled = true;

  const STYLE_ID = 'vt-tv-remote-style';
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      :focus, :focus-visible {
        outline: 3px solid #f5d37a !important;
        outline-offset: 3px !important;
        box-shadow: 0 0 0 6px rgba(245, 211, 122, 0.28) !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  const SELECTOR = [
    'button:not(:disabled)',
    'a[href]',
    'input:not(:disabled):not([type="hidden"])',
    'select:not(:disabled)',
    'textarea:not(:disabled)',
    '[role="button"]:not([aria-disabled="true"])',
    '[tabindex="0"]',
  ].join(',');

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  }

  function getFocusable() {
    return Array.from(document.querySelectorAll(SELECTOR)).filter(isVisible);
  }

  function centerOf(rect) {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function findNext(current, direction) {
    const list = getFocusable();
    if (list.length === 0) return null;
    if (!current || !list.includes(current)) {
      return pickPreferredDefault(list);
    }

    const from = current.getBoundingClientRect();
    const fc = centerOf(from);
    let best = null;
    let bestScore = Infinity;

    for (const candidate of list) {
      if (candidate === current) continue;
      const to = candidate.getBoundingClientRect();
      const tc = centerOf(to);
      const dx = tc.x - fc.x;
      const dy = tc.y - fc.y;

      let primary = 0;
      let cross = 0;
      if (direction === 'ArrowRight') {
        if (dx <= 4) continue;
        primary = dx;
        cross = Math.abs(dy);
      } else if (direction === 'ArrowLeft') {
        if (dx >= -4) continue;
        primary = -dx;
        cross = Math.abs(dy);
      } else if (direction === 'ArrowDown') {
        if (dy <= 4) continue;
        primary = dy;
        cross = Math.abs(dx);
      } else if (direction === 'ArrowUp') {
        if (dy >= -4) continue;
        primary = -dy;
        cross = Math.abs(dx);
      }

      const score = primary + cross * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }

    return best;
  }

  function pickPreferredDefault(list) {
    // Prefer the "这台当大屏" / "Use as TV" button on Velvet Tabletop's home screen.
    const tvBtn = list.find((el) => {
      if (el.tagName !== 'BUTTON') return false;
      const text = (el.textContent || '').trim();
      return text.includes('大屏') || /tv|stage/i.test(text);
    });
    return tvBtn || list[0] || null;
  }

  function focusElement(el) {
    if (!el) return;
    el.focus({ preventScroll: false });
    try {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    } catch (_) {
      el.scrollIntoView();
    }
  }

  function ensureInitialFocus() {
    const active = document.activeElement;
    if (active && active !== document.body && active !== document.documentElement && isVisible(active)) {
      return;
    }
    const list = getFocusable();
    const preferred = pickPreferredDefault(list);
    if (preferred) {
      focusElement(preferred);
    }
  }

  document.addEventListener(
    'keydown',
    (e) => {
      const key = e.key;
      if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
        const active = document.activeElement;
        const isTextInput =
          active &&
          (active.tagName === 'TEXTAREA' ||
            (active.tagName === 'INPUT' &&
              !['button', 'submit', 'checkbox', 'radio'].includes((active.type || '').toLowerCase())));

        // Allow Left/Right inside a non-empty text input; still allow Up/Down to escape it.
        if (isTextInput && (key === 'ArrowLeft' || key === 'ArrowRight') && active.value.length > 0) {
          return;
        }

        const next = findNext(active, key);
        if (next) {
          e.preventDefault();
          e.stopPropagation();
          focusElement(next);
        } else if (key === 'ArrowDown') {
          window.scrollBy({ top: 240, behavior: 'smooth' });
        } else if (key === 'ArrowUp') {
          window.scrollBy({ top: -240, behavior: 'smooth' });
        }
        return;
      }

      if (key === 'Enter') {
        const active = document.activeElement;
        if (active && active.getAttribute('role') === 'button' && active.tagName !== 'BUTTON') {
          e.preventDefault();
          active.click();
        }
      }
    },
    true,
  );

  // Auto-focus once React renders the home screen.
  let focusTimer = null;
  const observer = new MutationObserver(() => {
    if (focusTimer) clearTimeout(focusTimer);
    focusTimer = setTimeout(ensureInitialFocus, 250);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(ensureInitialFocus, 400);
})();
