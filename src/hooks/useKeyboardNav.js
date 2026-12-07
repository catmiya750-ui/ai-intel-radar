import { useEffect, useRef } from 'react';

export function useKeyboardNav({
  disabled = false,
  onToggleShortcuts,
  activeTab,
} = {}) {
  const focusIndexRef = useRef(-1);

  useEffect(() => {
    focusIndexRef.current = -1;
    document
      .querySelectorAll('[data-keyboard-focused="true"]')
      .forEach((el) => el.removeAttribute('data-keyboard-focused'));
  }, [activeTab]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const active = document.activeElement;
      const tag = (active?.tagName || '').toUpperCase();
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        active?.isContentEditable
      ) {
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        onToggleShortcuts?.();
        return;
      }

      if (disabled) return;

      const cards = Array.from(
        document.querySelectorAll('main article, main [data-nous-card]')
      );
      if (cards.length === 0) return;

      const key = e.key.toLowerCase();
      if (key === 'j' || key === 'k') {
        e.preventDefault();
        const prevIdx = focusIndexRef.current;
        if (prevIdx >= 0 && cards[prevIdx]) {
          cards[prevIdx].removeAttribute('data-keyboard-focused');
        }
        const nextIdx =
          key === 'j'
            ? Math.min(cards.length - 1, prevIdx + 1)
            : Math.max(0, prevIdx <= 0 ? 0 : prevIdx - 1);
        focusIndexRef.current = nextIdx;
        const target = cards[nextIdx];
        if (target) {
          target.setAttribute('data-keyboard-focused', 'true');
          target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }

      const focusedCard = cards[focusIndexRef.current];
      if (!focusedCard) return;

      if (e.key === 'Enter' || key === 'o') {
        const trigger =
          focusedCard.querySelector('[data-nous-open]') ||
          focusedCard.querySelector('h2 button, h3 button, a[href]');
        if (trigger) {
          e.preventDefault();
          trigger.click();
        }
      } else if (key === 'b') {
        const bookmarkBtn =
          focusedCard.querySelector('[data-nous-bookmark]') ||
          Array.from(focusedCard.querySelectorAll('button')).find((b) =>
            /save|bookmark/i.test(b.textContent || b.getAttribute('aria-label') || '')
          );
        if (bookmarkBtn) {
          e.preventDefault();
          bookmarkBtn.click();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, onToggleShortcuts]);
}
