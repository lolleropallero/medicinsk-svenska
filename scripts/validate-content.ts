import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateEverydayContent } from './validate-everyday-content.ts';

type RecordValue = Record<string, unknown>;

const publicationStatuses = new Set(['published', 'review', 'skipped']);
const partOfSpeechValues = new Set(['noun', 'verb', 'adjective', 'adverb', 'other']);
const articleValues = new Set(['en', 'ett']);
const deckKeys = new Set(['id', 'nameFi', 'status']);
const descriptionCategoryKeys = new Set(['id', 'nameFi', 'status']);
const cardKeys = new Set(['id', 'deckId', 'fi', 'sv', 'article', 'partOfSpeech', 'inflection', 'status']);
const descriptionKeys = new Set([
  'id', 'categoryId', 'descriptionSv', 'answerSv', 'acceptedInflections', 'article', 'inflection', 'status',
]);
const phraseCategoryKeys = new Set(['id', 'nameFi', 'status']);
const phraseKeys = new Set(['id', 'categoryId', 'fi', 'sv', 'status']);
const requiredPhraseCategories = new Map([
  ['taustatiedot', 'Taustatiedot'],
  ['oireet-vointi', 'Oireet ja vointi'],
  ['hoito-laakitys', 'Hoito ja lääkitys'],
  ['anamneesi', 'Anamneesi'],
  ['status', 'Status'],
  ['epikriisi', 'Epikriisi'],
]);
const answerAlternativePattern = /[\/;\n]|\s+(?:eller|tai)\s+/iu;
const anamnesisCaseKeys = new Set(['id', 'nameFi', 'status', 'sections']);
const anamnesisSectionKeys = new Set(['id', 'nameFi', 'items']);
const anamnesisItemKeys = new Set(['id', 'patientSv', 'modelQuestionsSv']);
// Order matters here, unlike the flat category lists above: the section sequence is itself part of
// what the learner is meant to internalize, so validation locks both identity and position.
const requiredAnamnesisSections: [string, string, number][] = [
  ['nykyinen-vaiva', 'Nykyinen vaiva', 10],
  ['liitannaisoireet', 'Liitännäisoireet', 8],
  ['aiemmat-sairaudet-toimenpiteet', 'Aiemmat sairaudet ja toimenpiteet', 6],
  ['laakitys-allergiat', 'Lääkitys ja allergiat', 3],
  ['sukuanamneesi', 'Sukuanamneesi', 2],
  ['tupakka-alkoholi-paihteet', 'Tupakka, alkoholi ja päihteet', 5],
  ['sosiaalinen-anamneesi-elintavat', 'Sosiaalinen anamneesi ja elintavat', 4],
  ['perustiedot', 'Perustiedot', 1],
];
// Deliberately narrower than the phrase/description alternative-pattern checks: this is natural
// spoken dialogue, not a canonical answer key, so a mid-sentence "..." hesitation pause (e.g. "Okej...
// jag är rädd") is authentic, not a lazy placeholder. Slash-separated alternatives, semicolon-joined
// fragments, and a lone "X" placeholder are still rejected.
const dialogueAlternativePattern = /[\/;]|\bX\b/u;
const requiredExpansionDecks = new Map([
  ['vastaanotto-anamneesi', 'Vastaanotto ja anamneesi'],
  ['tutkimukset-hoito', 'Tutkimukset ja hoito'],
  ['laboratoriokokeet', 'Laboratoriokokeet'],
]);
const allowedDeckIds = new Set([
  'anatomi', 'sjukdomar', 'forsta-hjalpen', 'mediciner', 'avdelningar',
  'vastaanotto-anamneesi', 'tutkimukset-hoito', 'laboratoriokokeet',
]);
const expansionPrefixes = new Map([
  ['vastaanotto-anamneesi-', 'vastaanotto-anamneesi'],
  ['tutkimukset-hoito-', 'tutkimukset-hoito'],
  ['laboratoriokokeet-', 'laboratoriokokeet'],
  ['osastot-', 'avdelningar'],
]);
const excludedRoleTerms = new Set([
  'sjukskötare', 'sjuksköterska', 'närvårdare', 'primärskötare', 'överskötare',
  'avdelningsskötare', 'vårdare', 'socialarbetare', 'hemvårdare', 'barnskötare',
]);

const read = (name: string): unknown[] => JSON.parse(readFileSync(resolve('content', name), 'utf8')) as unknown[];
const isRecord = (value: unknown): value is RecordValue => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): string => typeof value === 'string' ? value : '';

export function normalizeCanonical(value: string, locale: 'fi' | 'sv'): string {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase(locale);
}

function hasValidInflection(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    value === value.trim() &&
    value.length > 0 &&
    value.length <= 160 &&
    !/[\/\n\r]/u.test(value)
  );
}

function unknownKeys(value: RecordValue, allowed: ReadonlySet<string>): string[] {
  return Object.keys(value).filter((key) => !allowed.has(key));
}

function isGrammaticalForm(canonical: string, candidate: string): boolean {
  const base = normalizeCanonical(canonical, 'sv');
  const form = normalizeCanonical(candidate, 'sv');
  return form.length > base.length && form.startsWith(base);
}

export function validateContent(
  decksInput: unknown[],
  cardsInput: unknown[],
  descriptionsInput: unknown[],
  categoriesInput: unknown[],
): string[] {
  const errors: string[] = [];
  const check = (condition: unknown, message: string) => { if (!condition) errors.push(message); };

  const deckIds = new Set<string>();
  for (const raw of decksInput) {
    if (!isRecord(raw)) { errors.push('deck must be an object'); continue; }
    const id = text(raw.id);
    const extra = unknownKeys(raw, deckKeys);
    check(extra.length === 0, `unknown deck properties on ${id || '(missing ID)'}: ${extra.join(', ')}`);
    check(id.trim().length > 0, 'deck missing ID');
    check(!deckIds.has(id), `duplicate deck ID: ${id}`);
    if (id) deckIds.add(id);
    check(text(raw.nameFi).trim().length > 0, `deck missing name: ${id}`);
    check(publicationStatuses.has(text(raw.status)), `invalid deck publication status: ${id}`);
  }

  const categoryIds = new Set<string>();
  const publishedCategoryIds = new Set<string>();
  for (const raw of categoriesInput) {
    if (!isRecord(raw)) { errors.push('description category must be an object'); continue; }
    const id = text(raw.id);
    const status = text(raw.status);
    const extra = unknownKeys(raw, descriptionCategoryKeys);
    check(extra.length === 0, `unknown description category properties on ${id || '(missing ID)'}: ${extra.join(', ')}`);
    check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id), `invalid description category ID: ${id || '(missing ID)'}`);
    check(!categoryIds.has(id), `duplicate description category ID: ${id}`);
    if (id) categoryIds.add(id);
    check(text(raw.nameFi).trim().length > 0, `description category missing name: ${id}`);
    check(publicationStatuses.has(status), `invalid description category publication status: ${id}`);
    if (status === 'published') publishedCategoryIds.add(id);
  }

  const cardIds = new Set<string>();
  const pairs = new Set<string>();
  const finnishMappings = new Map<string, string>();
  const swedishMappings = new Map<string, string>();
  const publishedFinnish = new Set<string>();
  const publishedSwedish = new Set<string>();

  for (const raw of cardsInput) {
    if (!isRecord(raw)) { errors.push('flashcard must be an object'); continue; }
    const id = text(raw.id);
    const deckId = text(raw.deckId);
    const fi = text(raw.fi);
    const sv = text(raw.sv);
    const status = text(raw.status);
    const partOfSpeech = text(raw.partOfSpeech);
    const extra = unknownKeys(raw, cardKeys);

    check(extra.length === 0, `unknown flashcard properties on ${id || '(missing ID)'}: ${extra.join(', ')}`);
    check(id.trim().length > 0, 'flashcard missing ID');
    check(!cardIds.has(id), `duplicate flashcard ID: ${id}`);
    if (id) cardIds.add(id);
    check(deckIds.has(deckId), `unknown deck ID on ${id}: ${deckId}`);
    check(fi.trim().length > 0 && sv.trim().length > 0, `empty term on ${id}`);
    check(!fi.includes('\n') && !fi.includes('\r') && !sv.includes('\n') && !sv.includes('\r'), `newline in term on ${id}`);
    check(!fi.includes('/') && !sv.includes('/'), `slash-separated term on ${id}`);
    if (deckId === 'laboratoriokokeet') {
      check(fi === fi.trim() && sv === sv.trim(), `leading or trailing whitespace in laboratory term on ${id}`);
      check(!/\s{2,}/u.test(fi) && !/\s{2,}/u.test(sv), `repeated whitespace in laboratory term on ${id}`);
      check(fi.length <= 180 && sv.length <= 180, `laboratory term is too long on ${id}`);
    } else {
      check(!/\s/u.test(fi.trim()) && !/\s/u.test(sv.trim()), `term is not one lexical item on ${id}`);
    }
    check(!/^(?:en|ett)\s+/iu.test(sv.trim()), `article embedded in Swedish term on ${id}`);
    check(publicationStatuses.has(status), `invalid card publication status: ${id}`);
    check(partOfSpeechValues.has(partOfSpeech), `missing or invalid part of speech on ${id}`);
    if (raw.article !== undefined) {
      check(articleValues.has(text(raw.article)), `invalid article on ${id}`);
      check(partOfSpeech === 'noun', `article on non-noun card ${id}`);
    }
    if (raw.inflection !== undefined) check(hasValidInflection(raw.inflection), `malformed inflection on ${id}`);

    if (status === 'published' && fi.trim() && sv.trim()) {
      const normalizedFi = normalizeCanonical(fi, 'fi');
      const normalizedSv = normalizeCanonical(sv, 'sv');
      const pair = `${normalizedFi}\0${normalizedSv}`;
      check(!pairs.has(pair), `duplicate canonical pair: ${id}`);
      pairs.add(pair);
      const priorSv = finnishMappings.get(normalizedFi);
      check(priorSv === undefined || priorSv === normalizedSv, `Finnish term maps to multiple Swedish terms: ${fi}`);
      finnishMappings.set(normalizedFi, normalizedSv);
      const priorFi = swedishMappings.get(normalizedSv);
      check(priorFi === undefined || priorFi === normalizedFi, `Swedish term maps to multiple Finnish terms: ${sv}`);
      swedishMappings.set(normalizedSv, normalizedFi);
      publishedFinnish.add(normalizedFi);
      publishedSwedish.add(normalizedSv);
    }
  }

  const descriptionIds = new Set<string>();
  let publishedDescriptionCount = 0;
  const publishedCountByCategory = new Map<string, number>();
  for (const raw of descriptionsInput) {
    if (!isRecord(raw)) { errors.push('description exercise must be an object'); continue; }
    const id = text(raw.id);
    const description = text(raw.descriptionSv);
    const answer = text(raw.answerSv);
    const status = text(raw.status);
    const categoryId = text(raw.categoryId);
    const extra = unknownKeys(raw, descriptionKeys);

    check(extra.length === 0, `unknown description properties on ${id || '(missing ID)'}: ${extra.join(', ')}`);
    check(id.trim().length > 0, 'description missing ID');
    check(!descriptionIds.has(id), `duplicate description ID: ${id}`);
    if (id) descriptionIds.add(id);
    check(description.trim().length > 0, `empty description on ${id}`);
    check(answer.trim().length > 0, `empty canonical answer on ${id}`);
    check(!answerAlternativePattern.test(answer), `multiple description answers on ${id}`);
    check(publicationStatuses.has(status), `invalid description publication status: ${id}`);
    check(categoryIds.has(categoryId), `unknown description category on ${id}: ${categoryId}`);
    if (status === 'published') {
      publishedDescriptionCount += 1;
      check(publishedCategoryIds.has(categoryId), `published description uses unpublished category on ${id}: ${categoryId}`);
      publishedCountByCategory.set(categoryId, (publishedCountByCategory.get(categoryId) ?? 0) + 1);
    }
    if (raw.article !== undefined) check(articleValues.has(text(raw.article)), `invalid description article on ${id}`);
    if (raw.inflection !== undefined) check(hasValidInflection(raw.inflection), `malformed description inflection on ${id}`);

    const normalizedAnswer = normalizeCanonical(answer, 'sv');
    check(
      !publishedFinnish.has(normalizedAnswer) || publishedSwedish.has(normalizedAnswer),
      `Finnish canonical answer on ${id}`,
    );

    if (raw.acceptedInflections !== undefined) {
      check(Array.isArray(raw.acceptedInflections), `accepted inflections must be an array on ${id}`);
      if (Array.isArray(raw.acceptedInflections)) {
        const accepted = raw.acceptedInflections;
        const normalized = accepted.map((form) => normalizeCanonical(text(form), 'sv'));
        check(accepted.every((form) => typeof form === 'string' && form.trim().length > 0), `malformed accepted inflection on ${id}`);
        check(new Set(normalized).size === normalized.length, `duplicate accepted inflection on ${id}`);
        check(!normalized.includes(normalizedAnswer), `canonical answer repeated in accepted inflections on ${id}`);
        check(
          accepted.every((form) => typeof form === 'string' && isGrammaticalForm(answer, form)),
          `accepted answer is not a grammatical form on ${id}`,
        );
        check(
          normalized.every((form) => !publishedFinnish.has(form) || publishedSwedish.has(form)),
          `Finnish accepted answer on ${id}`,
        );
      }
    }
  }

  check(publishedDescriptionCount >= 40, 'fewer than 40 published description exercises');
  for (const categoryId of publishedCategoryIds) {
    check((publishedCountByCategory.get(categoryId) ?? 0) > 0, `published description category is empty: ${categoryId}`);
  }
  return errors;
}

function normalizePhrase(value: string, locale: 'fi' | 'sv'): string {
  return normalizeCanonical(value, locale).replace(/[\p{P}\p{S}]+/gu, ' ').replace(/\s+/gu, ' ').trim();
}

export function validatePhraseContent(categoriesInput: unknown[], phrasesInput: unknown[]): string[] {
  const errors: string[] = [];
  const check = (condition: unknown, message: string) => { if (!condition) errors.push(message); };
  const categoryIds = new Set<string>();
  const publishedCategoryIds = new Set<string>();
  const categoryCounts = new Map<string, number>();

  for (const raw of categoriesInput) {
    if (!isRecord(raw)) { errors.push('phrase category must be an object'); continue; }
    const id = text(raw.id);
    const status = text(raw.status);
    const extra = unknownKeys(raw, phraseCategoryKeys);
    check(extra.length === 0, `unknown phrase category properties on ${id || '(missing ID)'}: ${extra.join(', ')}`);
    check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id), `invalid phrase category ID: ${id || '(missing ID)'}`);
    check(!categoryIds.has(id), `duplicate phrase category ID: ${id}`);
    if (id) categoryIds.add(id);
    check(text(raw.nameFi).trim().length > 0, `phrase category missing name: ${id}`);
    check(publicationStatuses.has(status), `invalid phrase category publication status: ${id}`);
    if (status === 'published') publishedCategoryIds.add(id);
  }

  const ids = new Set<string>();
  const finnish = new Set<string>();
  const swedish = new Set<string>();
  const pairs = new Set<string>();
  let publishedCount = 0;
  const invalidPattern = /[\/;\n\r]|\.{3}|…|\bX\b/iu;

  for (const raw of phrasesInput) {
    if (!isRecord(raw)) { errors.push('clinical phrase must be an object'); continue; }
    const id = text(raw.id);
    const categoryId = text(raw.categoryId);
    const fi = text(raw.fi);
    const sv = text(raw.sv);
    const status = text(raw.status);
    const extra = unknownKeys(raw, phraseKeys);
    check(extra.length === 0, `unknown phrase properties on ${id || '(missing ID)'}: ${extra.join(', ')}`);
    check(id.trim().length > 0, 'phrase missing ID');
    check(/^fraasi-[a-z0-9]+(?:-[a-z0-9]+)+$/u.test(id), `invalid semantic phrase ID: ${id || '(missing ID)'}`);
    check(id.startsWith(`fraasi-${categoryId}-`), `phrase ID does not match category on ${id}`);
    check(!ids.has(id), `duplicate phrase ID: ${id}`);
    if (id) ids.add(id);
    check(categoryIds.has(categoryId), `unknown phrase category on ${id}: ${categoryId}`);
    check(publicationStatuses.has(status), `invalid phrase publication status: ${id}`);
    for (const [label, value] of [['Finnish', fi], ['Swedish', sv]] as const) {
      check(value.length > 0, `empty ${label} phrase on ${id}`);
      check(value === value.trim(), `leading or trailing whitespace in ${label} phrase on ${id}`);
      check(!/\s{2,}/u.test(value), `repeated whitespace in ${label} phrase on ${id}`);
      check(!invalidPattern.test(value), `alternative, placeholder, or fragment in ${label} phrase on ${id}`);
      check(value.length <= 180, `${label} phrase is too long on ${id}`);
    }
    if (status === 'published') {
      publishedCount += 1;
      check(publishedCategoryIds.has(categoryId), `published phrase uses unpublished category on ${id}: ${categoryId}`);
      categoryCounts.set(categoryId, (categoryCounts.get(categoryId) ?? 0) + 1);
      const normalizedFi = normalizePhrase(fi, 'fi');
      const normalizedSv = normalizePhrase(sv, 'sv');
      const pair = `${normalizedFi}\0${normalizedSv}`;
      check(!finnish.has(normalizedFi), `duplicate normalized Finnish phrase: ${fi}`);
      check(!swedish.has(normalizedSv), `duplicate normalized Swedish phrase: ${sv}`);
      check(!pairs.has(pair), `duplicate normalized phrase pair: ${id}`);
      finnish.add(normalizedFi);
      swedish.add(normalizedSv);
      pairs.add(pair);
    }
  }

  check(categoriesInput.length === requiredPhraseCategories.size, `exactly ${requiredPhraseCategories.size} phrase categories must exist`);
  for (const [id, nameFi] of requiredPhraseCategories) {
    const matches = categoriesInput.filter((raw) => isRecord(raw) && raw.id === id && raw.nameFi === nameFi && raw.status === 'published');
    check(matches.length === 1, `required published phrase category missing or duplicated: ${id}`);
    check((categoryCounts.get(id) ?? 0) > 0, `published phrase category is empty: ${id}`);
  }
  check(publishedCount >= 30, 'fewer than 30 published clinical phrases');
  return errors;
}

function checkDialogueText(
  check: (condition: unknown, message: string) => void,
  label: string,
  value: string,
  context: string,
  maxLength: number,
): void {
  check(value.length > 0, `empty ${label} on ${context}`);
  check(value === value.trim(), `leading or trailing whitespace in ${label} on ${context}`);
  check(!/\s{2,}/u.test(value), `repeated whitespace in ${label} on ${context}`);
  check(!/[\n\r]/u.test(value), `newline in ${label} on ${context}`);
  check(!dialogueAlternativePattern.test(value), `alternative, placeholder, or fragment in ${label} on ${context}`);
  check(value.length <= maxLength, `${label} is too long on ${context}`);
}

export function validateAnamnesisContent(casesInput: unknown[]): string[] {
  const errors: string[] = [];
  const check = (condition: unknown, message: string) => { if (!condition) errors.push(message); };
  const caseIds = new Set<string>();
  let publishedCaseCount = 0;

  for (const raw of casesInput) {
    if (!isRecord(raw)) { errors.push('anamnesis case must be an object'); continue; }
    const id = text(raw.id);
    const status = text(raw.status);
    const label = id || '(missing ID)';
    const extra = unknownKeys(raw, anamnesisCaseKeys);

    check(extra.length === 0, `unknown anamnesis case properties on ${label}: ${extra.join(', ')}`);
    check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id), `invalid anamnesis case ID: ${label}`);
    check(!caseIds.has(id), `duplicate anamnesis case ID: ${id}`);
    if (id) caseIds.add(id);
    check(text(raw.nameFi).trim().length > 0, `anamnesis case missing name: ${label}`);
    check(publicationStatuses.has(status), `invalid anamnesis case publication status: ${label}`);
    if (status === 'published') publishedCaseCount += 1;

    if (!Array.isArray(raw.sections)) { errors.push(`anamnesis case sections must be an array on ${label}`); continue; }
    const sections = raw.sections as unknown[];
    check(sections.length === requiredAnamnesisSections.length, `anamnesis case must have exactly ${requiredAnamnesisSections.length} sections: ${label}`);

    const sectionIds = new Set<string>();
    const orderedItemIds: string[] = [];
    sections.forEach((rawSection, sectionIndex) => {
      if (!isRecord(rawSection)) { errors.push(`anamnesis section must be an object on ${label}`); return; }
      const sectionId = text(rawSection.id);
      const sectionExtra = unknownKeys(rawSection, anamnesisSectionKeys);
      const sectionLabel = `${label}:${sectionId || `(section ${sectionIndex + 1})`}`;
      const expected = requiredAnamnesisSections[sectionIndex];

      check(sectionExtra.length === 0, `unknown anamnesis section properties on ${sectionLabel}: ${sectionExtra.join(', ')}`);
      check(!sectionIds.has(sectionId), `duplicate anamnesis section ID: ${sectionLabel}`);
      if (sectionId) sectionIds.add(sectionId);
      check(
        expected !== undefined && sectionId === expected[0] && text(rawSection.nameFi) === expected[1],
        `anamnesis section out of order, unknown, or renamed at position ${sectionIndex + 1} on ${label}`,
      );

      if (!Array.isArray(rawSection.items)) { errors.push(`anamnesis section items must be an array on ${sectionLabel}`); return; }
      const items = rawSection.items as unknown[];
      if (expected) check(items.length === expected[2], `anamnesis section must have exactly ${expected[2]} items: ${sectionLabel}`);

      items.forEach((rawItem, itemIndex) => {
        if (!isRecord(rawItem)) { errors.push(`anamnesis item must be an object on ${sectionLabel}`); return; }
        const itemId = text(rawItem.id);
        const patientSv = text(rawItem.patientSv);
        const itemExtra = unknownKeys(rawItem, anamnesisItemKeys);
        const itemLabel = `${sectionLabel}:${itemId || `(item ${itemIndex + 1})`}`;
        orderedItemIds.push(itemId);

        check(itemExtra.length === 0, `unknown anamnesis item properties on ${itemLabel}: ${itemExtra.join(', ')}`);
        check(/^[a-z0-9]+-\d{2}$/u.test(itemId), `invalid anamnesis item ID: ${itemLabel}`);
        check(!id || itemId.startsWith(`${id}-`), `anamnesis item ID does not match case on ${itemLabel}`);
        checkDialogueText(check, 'patient line', patientSv, itemLabel, 260);

        if (!Array.isArray(rawItem.modelQuestionsSv)) { errors.push(`anamnesis item model questions must be an array on ${itemLabel}`); return; }
        const modelQuestions = rawItem.modelQuestionsSv as unknown[];
        check(modelQuestions.length >= 1 && modelQuestions.length <= 3, `anamnesis item must have between one and three model questions: ${itemLabel}`);
        const seen = new Set<string>();
        modelQuestions.forEach((rawQuestion, questionIndex) => {
          const question = text(rawQuestion);
          checkDialogueText(check, `model question ${questionIndex + 1}`, question, itemLabel, 220);
          const normalized = normalizeCanonical(question, 'sv');
          check(!seen.has(normalized), `duplicate model question within an item: ${itemLabel}`);
          if (normalized) seen.add(normalized);
        });
      });
    });

    // Global sequential numbering (not just per-section counts) makes the required end-to-end
    // ordering machine-checkable rather than merely eyeballed.
    orderedItemIds.forEach((itemId, index) => {
      check(itemId === `${id}-${String(index + 1).padStart(2, '0')}`, `anamnesis item ID is not sequential at position ${index + 1} on ${label}: ${itemId || '(missing ID)'}`);
    });
    check(orderedItemIds.length === 39, `anamnesis case must have exactly 39 items across its sections: ${label}`);
  }

  check(casesInput.length === 1, 'exactly one anamnesis case must exist for this release');
  check(
    casesInput.some((raw) => isRecord(raw) && raw.id === 'rintakipu' && raw.nameFi === 'Rintakipu' && raw.status === 'published'),
    'required published anamnesis case missing or renamed: rintakipu',
  );
  return errors;
}

export function validateExamContent(topics: unknown[]): string[] {
  const errors: string[] = [];
  const expectedTopics = new Map<string, readonly [string, number]>([
    ['anatomi', ['term', 136]], ['tentti-sairaudet', ['definition', 138]],
    ['tentti-sydansairaudet', ['definition', 47]], ['tentti-anamneesi', ['definition', 70]],
    ['tentti-tutkiminen', ['definition', 49]], ['tentti-epikriisi', ['definition', 78]],
  ] as const);
  const seen = new Set<string>();
  const keys = new Set(['id', 'nameFi', 'sourceFile', 'swedishField', 'iconDeckId', 'entries']);
  if (topics.length !== expectedTopics.size) errors.push('exam must contain all six source lists');
  for (const topic of topics) {
    if (!isRecord(topic)) { errors.push('exam topic must be an object'); continue; }
    const id = text(topic.id);
    const expected = expectedTopics.get(id);
    if (!expected || seen.has(id)) errors.push(`unknown or duplicate exam topic: ${id}`);
    seen.add(id);
    if (unknownKeys(topic, keys).length) errors.push(`unknown exam topic properties: ${id}`);
    if (!text(topic.nameFi).trim() || !text(topic.sourceFile).endsWith('.json')) errors.push(`missing exam source metadata: ${id}`);
    if (!allowedDeckIds.has(text(topic.iconDeckId))) errors.push(`invalid exam icon: ${id}`);
    if (topic.swedishField !== expected?.[0]) errors.push(`incorrect exam language direction: ${id}`);
    if (!Array.isArray(topic.entries) || topic.entries.length !== expected?.[1]) {
      errors.push(`incorrect exam source count: ${id}`);
      continue;
    }
    for (const [index, entry] of topic.entries.entries()) {
      if (!isRecord(entry) || unknownKeys(entry, new Set(['term', 'definition'])).length ||
          !['term', 'definition'].every((key) => typeof entry[key] === 'string' && text(entry[key]).trim().length > 0 && text(entry[key]).length <= 300)) {
        errors.push(`malformed exam entry: ${id}:${index + 1}`);
      }
    }
  }
  return errors;
}

const decks = read('decks.json');
const cards = read('flashcards.json');
const descriptions = read('descriptions.json');
const descriptionCategories = read('description-categories.json');
const phraseCategories = read('phrase-categories.json');
const phrases = read('phrases.json');
const anamnesisCases = read('anamnesis-cases.json');
const examTopics = read('exam-vocabulary.json');
const errors = [
  ...validateEverydayContent(read('everyday-vocabulary.json')),
  ...validateContent(decks, cards, descriptions, descriptionCategories),
  ...validatePhraseContent(phraseCategories, phrases),
  ...validateAnamnesisContent(anamnesisCases),
  ...validateExamContent(examTopics),
];
const publishedDecks = decks.filter((deck) => isRecord(deck) && deck.status === 'published');
if (publishedDecks.length !== 8) {
  errors.push('exactly eight decks must be published');
}
if (decks.length !== allowedDeckIds.size || decks.some((deck) => !isRecord(deck) || !allowedDeckIds.has(text(deck.id)))) {
  errors.push('only the eight approved flashcard decks may exist');
}
for (const [id, nameFi] of requiredExpansionDecks) {
  const matches = publishedDecks.filter((deck) => isRecord(deck) && deck.id === id && deck.nameFi === nameFi);
  if (matches.length !== 1) errors.push(`required published deck missing or duplicated: ${id}`);
  if (!cards.some((card) => isRecord(card) && card.status === 'published' && card.deckId === id)) {
    errors.push(`required published deck is empty: ${id}`);
  }
}
for (const card of cards) {
  if (!isRecord(card) || card.status !== 'published') continue;
  const id = text(card.id);
  const sv = normalizeCanonical(text(card.sv), 'sv');
  for (const [prefix, deckId] of expansionPrefixes) {
    if (id.startsWith(prefix) && card.deckId !== deckId) errors.push(`expanded card uses wrong target deck: ${id}`);
  }
  if (excludedRoleTerms.has(sv)) errors.push(`excluded role term is published: ${id}`);
}
if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}
if (cards.length !== 368) errors.push('curated flashcards outside the replaced anatomy list must remain exactly 368');
if (descriptions.length !== 51) errors.push('descriptions must remain exactly 51');
const expectedDescriptionCounts = [8, 7, 7, 8, 6, 7, 8];
const actualDescriptionCounts = descriptionCategories
  .filter((category) => isRecord(category) && category.status === 'published')
  .map((category) => {
    const categoryId = isRecord(category) ? category.id : undefined;
    return descriptions.filter(
      (item) => isRecord(item) && item.status === 'published' && item.categoryId === categoryId,
    ).length;
  });
if (
  descriptionCategories.length !== 7 ||
  actualDescriptionCounts.length !== expectedDescriptionCounts.length ||
  actualDescriptionCounts.some((count, index) => count !== expectedDescriptionCounts[index])
) {
  console.error(`- description category counts must be ${expectedDescriptionCounts.join(', ')}`);
  process.exit(1);
}
if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}
console.log(`Content valid: ${decks.length} general decks, ${cards.length} curated cards, 518 exam cards (136 replace general anatomy), 500 everyday cards in 20 decks, ${descriptions.length} descriptions, ${phrases.length} phrases, ${anamnesisCases.length} anamnesis case(s).`);
