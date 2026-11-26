import everyday from '../../content/sentence-frames/everyday.json';
import experience from '../../content/sentence-frames/experience.json';
import conversation from '../../content/sentence-frames/conversation.json';
import type { FlashcardClient } from '../types/content';

const topics = [...everyday, ...experience, ...conversation];
export const frameDecks = topics.map(({ id, nameFi, frames }) => ({
  id: `runko-${id}`,
  nameFi,
  cardCount: frames.length * 2,
}));

// Brackets in the source mark the word(s) supplied to the learner.
function readSentence(marked: string) {
  const match = /^([^\[\]]*)\[([^\[\]]+)\]([^\[\]]*)$/u.exec(marked);
  if (!match) throw new Error(`Missing or ambiguous vocabulary cue in "${marked}"`);
  const before = match[1]!;
  const cue = match[2]!;
  const after = match[3]!;
  const range: [number, number] = [before.length, before.length + cue.length];
  return { text: before + cue + after, range };
}

export const frameCards: FlashcardClient[] = topics.flatMap((topic) =>
  topic.frames.flatMap((pair) => (['Preesens', 'Imperfekti'] as const).map((tense) => {
    const past = tense === 'Imperfekti';
    const fi = readSentence(past ? pair.pastFi : pair.fi);
    const sv = readSentence(past ? pair.pastSv : pair.sv);
    const deckId = `runko-${topic.id}`;
    return {
      id: `${deckId}-${pair.id}-${past ? 'imp' : 'pre'}`,
      deckId,
      fi: fi.text,
      sv: sv.text,
      partOfSpeech: 'other' as const,
      selfAssessmentOnly: true as const,
      frame: { tense, fi: fi.range, sv: sv.range },
    };
  })),
);
