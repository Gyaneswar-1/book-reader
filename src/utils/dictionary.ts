import type { DictionaryResult } from '../types/book';

const cache = new Map<string, DictionaryResult>();

// Tiny offline fallback lexicon for instant lookup when offline or API rate-limited
const OFFLINE_LEXICON: Record<string, { pos: string; def: string; ex?: string }> = {
  patina: {
    pos: 'noun',
    def: 'A soft sheen or surface change produced by age, wear, and natural oxidation.',
    ex: 'Waxed timber and brass soften into a warm patina.',
  },
  masonry: {
    pos: 'noun',
    def: 'Stonework or brickwork constructed by a mason using mortar.',
    ex: 'Thick masonry dampened the noise of the street.',
  },
  codex: {
    pos: 'noun',
    def: 'A bound book made of folded leaves of parchment, vellum, or paper.',
    ex: 'The open codex remains a calm, self-contained object.',
  },
  solitude: {
    pos: 'noun',
    def: 'The state of being quietly alone, often chosen for reflection or rest.',
    ex: 'He welcomed the quiet companionship of solitude.',
  },
  deliberately: {
    pos: 'adverb',
    def: 'With careful thought, intention, and unhurried purpose.',
    ex: 'I wished to live deliberately.',
  },
  stillness: {
    pos: 'noun',
    def: 'Absence of movement or noise; calm, restful quiet.',
  },
  proportion: {
    pos: 'noun',
    def: 'The harmonious relationship in size, scale, or balance between parts.',
  },
  joinery: {
    pos: 'noun',
    def: 'The craft of fitting and joining pieces of wood without clumsy fasteners.',
  },
  typography: {
    pos: 'noun',
    def: 'The art and craft of arranging letterforms and spacing for legible reading.',
  },
  serene: {
    pos: 'adjective',
    def: 'Calm, peaceful, and untroubled.',
  },
  perpendicular: {
    pos: 'adjective',
    def: 'Positioned at a right angle (90°) to a given line or plane.',
  },
  luminosity: {
    pos: 'noun',
    def: 'The quality of emitting or softly reflecting gentle light.',
  },
  resignation: {
    pos: 'noun',
    def: 'Passive acceptance of something undesirable or seemingly inevitable.',
  },
  congenial: {
    pos: 'adjective',
    def: 'Pleasantly suited to one’s mood, temperament, or nature.',
  },
  dissipating: {
    pos: 'verb',
    def: 'Gradually dispersing, scattering, or wasting away energy or focus.',
  },
  monastic: {
    pos: 'adjective',
    def: 'Relating to monasteries, monks, or a life of quiet simplicity.',
  },
};

export function cleanWord(raw: string): string {
  return raw
    .trim()
    .replace(/^[^a-zA-Z'-]+|[^a-zA-Z'-]+$/g, '')
    .toLowerCase();
}

export async function lookupDictionaryWord(rawWord: string): Promise<DictionaryResult | null> {
  const word = cleanWord(rawWord);
  if (!word || word.length < 2) return null;

  const cached = cache.get(word);
  if (cached) return cached;

  // Try free public dictionary API first
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal: controller.signal }
    );
    window.clearTimeout(timeout);

    if (res.ok) {
      const json = (await res.json()) as Array<{
        word?: string;
        phonetic?: string;
        phonetics?: Array<{ text?: string; audio?: string }>;
        meanings?: Array<{
          partOfSpeech?: string;
          definitions?: Array<{
            definition?: string;
            example?: string;
            synonyms?: string[];
          }>;
          synonyms?: string[];
        }>;
      }>;

      const entry = json[0];
      if (entry) {
        const phonetic =
          entry.phonetic || entry.phonetics?.find((p) => p.text)?.text;
        const audioRaw = entry.phonetics?.find((p) => p.audio)?.audio;
        const audioUrl = audioRaw
          ? audioRaw.startsWith('//')
            ? `https:${audioRaw}`
            : audioRaw
          : undefined;

        const meanings = (entry.meanings ?? []).slice(0, 4).flatMap((m) =>
          (m.definitions ?? []).slice(0, 2).map((d) => ({
            partOfSpeech: m.partOfSpeech ?? 'word',
            definition: d.definition ?? '',
            example: d.example,
            synonyms: (d.synonyms?.length ? d.synonyms : m.synonyms)?.slice(0, 4),
          }))
        );

        if (meanings.length > 0) {
          const result: DictionaryResult = {
            word: entry.word ?? word,
            phonetic,
            audioUrl,
            meanings,
            source: 'dictionaryapi',
          };
          cache.set(word, result);
          return result;
        }
      }
    }
  } catch {
    // Fall through cleanly to offline fallback
  }

  // Fallback to Wiktionary REST summary if available
  try {
    const res = await fetch(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`
    );
    if (res.ok) {
      const data = (await res.json()) as {
        en?: Array<{
          partOfSpeech?: string;
          definitions?: Array<{ definition?: string }>;
        }>;
      };
      const en = data.en ?? [];
      const meanings = en.slice(0, 3).flatMap((m) =>
        (m.definitions ?? []).slice(0, 2).map((d) => ({
          partOfSpeech: m.partOfSpeech ?? 'word',
          definition: (d.definition ?? '').replace(/<[^>]+>/g, '').trim(),
        }))
      ).filter((m) => m.definition.length > 2);

      if (meanings.length > 0) {
        const result: DictionaryResult = {
          word,
          meanings,
          source: 'dictionaryapi',
        };
        cache.set(word, result);
        return result;
      }
    }
  } catch {
    // Offline
  }

  // Built-in mini lexicon fallback
  const local = OFFLINE_LEXICON[word];
  if (local) {
    const result: DictionaryResult = {
      word,
      meanings: [
        {
          partOfSpeech: local.pos,
          definition: local.def,
          example: local.ex,
        },
      ],
      source: 'offline',
    };
    cache.set(word, result);
    return result;
  }

  return null;
}
