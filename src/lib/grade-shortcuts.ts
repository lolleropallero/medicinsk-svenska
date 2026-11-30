export function bindGradeShortcuts(correct: HTMLButtonElement, missed: HTMLButtonElement, signal: AbortSignal) {
  document.addEventListener('keydown', (event) => {
    if (event.key !== '1' && event.key !== '2') return;
    if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return;
    const button = event.key === '1' ? correct : missed;
    if (button.disabled || button.closest('[hidden]') || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    button.click();
  }, { signal });
}
