import { lastPhraseAmount } from '../lib/phrase-preferences';
import { PHRASE_SESSION_KEY } from '../lib/phrase-session';
import { rememberCardAmount } from '../lib/progress/ui-preferences';
import { parseRequestedAmount } from '../lib/session';

function initializePhraseSetup() {
  const inputs = [...document.querySelectorAll<HTMLInputElement>('input[name="phrase-amount"]')];
  if (!inputs.length) return;
  const links = document.querySelectorAll<HTMLAnchorElement>('[data-phrase-start]');
  const savedAmount = String(lastPhraseAmount());
  for (const input of inputs) input.checked = input.value === savedAmount;

  function updateLinks() {
    const amount = inputs.find((input) => input.checked)!.value;
    for (const link of links) {
      const params = new URLSearchParams({ mode: link.dataset.mode!, amount });
      if (link.dataset.category) params.set('category', link.dataset.category);
      link.href = `/fraasit/harjoitus?${params}`;
    }
  }
  inputs.forEach((input) => input.addEventListener('change', () => {
    rememberCardAmount(parseRequestedAmount(input.value));
    updateLinks();
  }));
  links.forEach((link) => link.addEventListener('click', () => localStorage.removeItem(PHRASE_SESSION_KEY)));
  updateLinks();
}

document.addEventListener('astro:page-load', initializePhraseSetup);
