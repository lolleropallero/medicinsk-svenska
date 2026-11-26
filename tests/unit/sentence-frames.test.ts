import { describe, expect, it } from 'vitest';
import { frameCards, frameDecks } from '../../src/lib/sentence-frames';

describe('everyday sentence frames', () => {
  it('provides 250 distinct frames with one complete card per tense in both languages', () => {
    expect(frameCards).toHaveLength(500);
    expect(new Set(frameCards.map(card => card.id)).size).toBe(500);
    for (const deck of frameDecks) {
      expect(frameCards.filter(card => card.deckId === deck.id)).toHaveLength(deck.cardCount);
    }
    for (const lang of ['fi', 'sv'] as const) {
      for (const tense of ['Preesens', 'Imperfekti']) {
        const cards = frameCards.filter(card => card.frame?.tense === tense);
        const patterns = cards.map(card => {
          const [start, end] = card.frame![lang];
          const sentence = card[lang];
          expect(sentence).not.toMatch(/[\[\]]/u);
          expect(sentence.slice(start, end).trim()).not.toBe('');
          const pattern = sentence.slice(0, start) + '…' + sentence.slice(end);
          expect(pattern).toMatch(/\p{L}/u);
          return pattern.toLowerCase();
        });
        expect(cards).toHaveLength(250);
        expect(new Set(patterns).size).toBe(250);
      }
    }
    const presentIds = frameCards.filter(card => card.frame?.tense === 'Preesens').map(card => card.id.replace(/-pre$/, ''));
    const pastIds = frameCards.filter(card => card.frame?.tense === 'Imperfekti').map(card => card.id.replace(/-imp$/, ''));
    expect(new Set(presentIds)).toEqual(new Set(pastIds));
  });
});
