(() => {
  if (window.__velvetTvRemoteInstalled) return;
  window.__velvetTvRemoteInstalled = true;

  const STYLE_ID = 'vt-tv-remote-style';
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .vt-tv-focus, :focus-visible {
        outline: 3px solid #f5d37a !important;
        outline-offset: 3px !important;
        box-shadow: 0 0 0 6px rgba(245, 211, 122, 0.32) !important;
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

  let currentEl = null;
  let userMoved = false;

  function isTextInput(el) {
    if (!el) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') {
      const t = (el.type || 'text').toLowerCase();
      return !['button', 'submit', 'checkbox', 'radio'].includes(t);
    }
    return false;
  }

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

  function findTvStageButton(list) {
    return (
      list.find((el) => {
        if (el.tagName !== 'BUTTON') return false;
        const text = (el.textContent || '').trim();
        return text.includes('大屏') && !text.includes('加入');
      }) ||
      list.find((el) => {
        if (el.tagName !== 'BUTTON') return false;
        const text = (el.textContent || '').trim();
        return /\btv\b|big screen|stage/i.test(text);
      }) ||
      null
    );
  }

  function setHighlight(el) {
    if (currentEl && currentEl !== el) {
      currentEl.classList.remove('vt-tv-focus');
    }
    currentEl = el;
    if (!el) return;
    el.classList.add('vt-tv-focus');

    // Avoid calling native .focus() on text inputs while browsing so Android TV IME
    // doesn't pop up unexpectedly; pressing OK/Enter will focus the input to type.
    if (!isTextInput(el)) {
      if (document.activeElement && isTextInput(document.activeElement)) {
        document.activeElement.blur();
      }
      el.focus({ preventScroll: true });
    } else if (document.activeElement && document.activeElement !== el) {
      document.activeElement.blur();
    }

    try {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    } catch (_) {
      el.scrollIntoView();
    }
  }

  function findNext(fromEl, direction) {
    const list = getFocusable();
    if (list.length === 0) return null;
    if (!fromEl || !list.includes(fromEl)) {
      return findTvStageButton(list) || list[0];
    }

    const from = fromEl.getBoundingClientRect();
    const fc = centerOf(from);
    let best = null;
    let bestScore = Infinity;

    for (const candidate of list) {
      if (candidate === fromEl) continue;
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

  function ensureInitialFocus() {
    const list = getFocusable();
    if (list.length === 0) return;

    // Before the user presses any remote key, keep promoting focus to the TV Stage button
    // once Socket.IO connects and enables it.
    const tvBtn = findTvStageButton(list);
    if (!userMoved && tvBtn) {
      if (currentEl !== tvBtn) {
        setHighlight(tvBtn);
      }
      return;
    }

    if (currentEl && currentEl.isConnected && isVisible(currentEl) && !currentEl.disabled) {
      return;
    }
    setHighlight(tvBtn || list[0]);
  }

  document.addEventListener(
    'keydown',
    (e) => {
      const key = e.key;
      if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
        // If user is actively editing a text input, let Left/Right move the caret.
        const active = document.activeElement;
        if (isTextInput(active) && (key === 'ArrowLeft' || key === 'ArrowRight') && active.value.length > 0) {
          return;
        }

        userMoved = true;
        const next = findNext(currentEl, key);
        if (next) {
          e.preventDefault();
          e.stopPropagation();
          setHighlight(next);
        } else if (key === 'ArrowDown') {
          window.scrollBy({ top: 240, behavior: 'smooth' });
        } else if (key === 'ArrowUp') {
          window.scrollBy({ top: -240, behavior: 'smooth' });
        }
        return;
      }

      if (key === 'Enter') {
        if (!currentEl || !currentEl.isConnected) {
          ensureInitialFocus();
          return;
        }
        userMoved = true;
        if (isTextInput(currentEl)) {
          if (document.activeElement !== currentEl) {
            e.preventDefault();
            e.stopPropagation();
            currentEl.focus();
          }
          return;
        }
        // Trigger click explicitly if native focus wasn't on a <button>.
        if (document.activeElement !== currentEl || currentEl.tagName !== 'BUTTON') {
          e.preventDefault();
          e.stopPropagation();
          currentEl.click();
        }
      }
    },
    true,
  );

  let focusTimer = null;
  const observer = new MutationObserver(() => {
    if (focusTimer) clearTimeout(focusTimer);
    focusTimer = setTimeout(ensureInitialFocus, 200);
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled', 'class'],
  });
  setTimeout(ensureInitialFocus, 300);
})();
