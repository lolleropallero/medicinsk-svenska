import { PHRASE_SESSION_KEY, PHRASE_SESSION_SCHEMA_VERSION } from './phrase-session';
import { loadUiPreferences } from './progress/ui-preferences';
import { isRequestedAmount, type RequestedAmount } from './session';

export function lastPhraseAmount(): RequestedAmount {
  const saved = loadUiPreferences().cardAmount;
  if (saved !== undefined) return saved;

  // Earlier versions kept the chosen amount only in the last phrase session.
  try {
    const session = JSON.parse(localStorage.getItem(PHRASE_SESSION_KEY) ?? 'null');
    if (session?.schemaVersion === PHRASE_SESSION_SCHEMA_VERSION && isRequestedAmount(session.requestedAmount)) {
      return session.requestedAmount;
    }
  } catch { /* Use the initial selection if the old session is unreadable. */ }
  return 25;
}
