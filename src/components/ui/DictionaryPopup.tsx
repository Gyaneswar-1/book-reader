import {
  BookmarkPlus,
  BookText,
  ExternalLink,
  Loader2,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useBookStore } from '../../store/useBookStore';
import type { DictionaryResult } from '../../types/book';
import { cleanWord, lookupDictionaryWord } from '../../utils/dictionary';

export function DictionaryPopup() {
  const req = useBookStore((s) => s.dictionaryRequest);
  const closeDictionary = useBookStore((s) => s.closeDictionary);
  const openDictionary = useBookStore((s) => s.openDictionary);
  const addVocab = useBookStore((s) => s.addVocab);
  const books = useBookStore((s) => s.books);
  const activeBookId = useBookStore((s) => s.activeBookId);

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DictionaryResult | null>(null);
  const [notFound, setNotFound] = useState(false);

  const activeBook = books.find((b) => b.id === activeBookId) ?? null;

  useEffect(() => {
    if (!req) return;
    let cancelled = false;
    const w = cleanWord(req.word);
    setQuery(w || req.word);
    setResult(null);
    setNotFound(false);

    if (!w) {
      setLoading(false);
      return;
    }

    setLoading(true);
    lookupDictionaryWord(w)
      .then((res) => {
        if (cancelled) return;
        setResult(res);
        setNotFound(!res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [req]);

  if (!req) return null;

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = cleanWord(query);
    if (cleaned) openDictionary(cleaned, req.pageNumber);
  };

  const playAudio = () => {
    if (result?.audioUrl) {
      const audio = new Audio(result.audioUrl);
      audio.play().catch(() => {});
    } else if ('speechSynthesis' in window && result?.word) {
      const u = new SpeechSynthesisUtterance(result.word);
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
    }
  };

  const handleSaveWord = () => {
    if (!result || !result.meanings[0]) return;
    addVocab({
      word: result.word,
      phonetic: result.phonetic,
      partOfSpeech: result.meanings[0].partOfSpeech,
      definition: result.meanings[0].definition,
      example: result.meanings[0].example,
      bookId: activeBook?.id ?? '',
      bookTitle: activeBook?.title ?? 'Dictionary',
      pageNumber: req.pageNumber,
    });
  };

  return (
    <div
      className="fixed right-5 bottom-24 z-50 w-[min(360px,calc(100vw-2.5rem))] overflow-hidden rounded-3xl border border-neutral-200/85 bg-white/97 p-5 shadow-2xl backdrop-blur-xl"
      style={{ animation: 'pinboardFadeIn 180ms ease-out forwards' }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-amber-800">
          <BookText className="h-4 w-4" />
          <span className="text-[11px] font-semibold tracking-wider uppercase">
            Dictionary
          </span>
        </div>
        <button
          type="button"
          onClick={closeDictionary}
          aria-label="Close dictionary"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSearch} className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type any word to define…"
          className="h-9 w-full rounded-full border border-neutral-200 bg-neutral-50 pr-3 pl-8.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:bg-white focus:outline-none"
        />
      </form>

      <div className="max-h-64 overflow-y-auto pr-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-8 text-neutral-400">
            <Loader2 className="mb-2 h-5 w-5 animate-spin" />
            <p className="text-xs">Looking up “{query}”…</p>
          </div>
        ) : result ? (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display-serif text-2xl font-semibold text-neutral-900">
                  {result.word}
                </h3>
                {result.phonetic && (
                  <p className="text-xs text-neutral-500">{result.phonetic}</p>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={playAudio}
                  title="Pronounce word"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleSaveWord}
                  title="Save to vocabulary list"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-amber-100 text-amber-900 hover:bg-amber-200"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {result.meanings.map((m, idx) => (
                <div
                  key={`${m.partOfSpeech}-${idx}`}
                  className="rounded-xl bg-neutral-50/90 p-2.5"
                >
                  <span className="text-[10px] font-semibold tracking-wide text-amber-800 uppercase">
                    {m.partOfSpeech}
                  </span>
                  <p className="mt-0.5 font-editorial text-[14.5px] leading-snug text-neutral-800">
                    {m.definition}
                  </p>
                  {m.example && (
                    <p className="mt-1 text-[11.5px] italic text-neutral-500">
                      “{m.example}”
                    </p>
                  )}
                  {m.synonyms && m.synonyms.length > 0 && (
                    <p className="mt-1 text-[10.5px] text-neutral-500">
                      Synonyms:{' '}
                      <span className="font-medium text-neutral-700">
                        {m.synonyms.join(', ')}
                      </span>
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1 text-[10px] text-neutral-400">
              <span>
                Source:{' '}
                {result.source === 'offline'
                  ? 'Built-in Lexicon'
                  : 'Dictionary API / Wiktionary'}
              </span>
              <a
                href={`https://en.wiktionary.org/wiki/${encodeURIComponent(result.word)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-neutral-700 hover:underline"
              >
                Wiktionary <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
          </div>
        ) : notFound ? (
          <div className="space-y-2 py-6 text-center">
            <p className="text-xs text-neutral-600">
              No definition found for <strong>“{query}”</strong>.
            </p>
            <a
              href={`https://en.wiktionary.org/wiki/${encodeURIComponent(cleanWord(query))}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-3.5 py-1.5 text-[11px] font-medium text-white hover:bg-neutral-800"
            >
              Search Wiktionary <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-neutral-400">
            Select or type any word to view its definition.
          </p>
        )}
      </div>
    </div>
  );
}
