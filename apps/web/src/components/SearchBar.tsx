'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Mic } from 'lucide-react';
import { api } from '@/lib/api';
import { useLanguage } from '@/context/LanguageContext';

interface Suggestion {
  products: { id: string; name: string; slug: string }[];
  categories: { id: string; name: string; slug: string }[];
  brands: { id: string; name: string; slug: string }[];
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void) | null;
  start: () => void;
}

export function SearchBar({ autoFocus = false }: { autoFocus?: boolean }) {
  const { t } = useLanguage();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const startVoice = () => {
    const SR = (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike; SpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition
      || (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript ?? '';
      if (text) {
        setQ(text);
        setOpen(true);
      }
    };
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  useEffect(() => {
    const stored = localStorage.getItem('hkg_recent_searches');
    if (stored) setRecent(JSON.parse(stored).slice(0, 5));
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setSuggestions(null);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const res = await api.suggest(q.trim());
        setSuggestions(res.data);
      } catch {
        setSuggestions(null);
      }
    }, 250);
    return () => clearTimeout(handle);
  }, [q]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const saveRecent = (term: string) => {
    const next = [term, ...recent.filter((r) => r !== term)].slice(0, 5);
    setRecent(next);
    localStorage.setItem('hkg_recent_searches', JSON.stringify(next));
  };

  const submit = (term?: string) => {
    const value = (term ?? q).trim();
    if (!value) return;
    saveRecent(value);
    setOpen(false);
    router.push(`/products?q=${encodeURIComponent(value)}`);
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={t('search')}
          className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-9 text-sm outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ('');
              setSuggestions(null);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </form>
      <button
        type="button"
        onClick={startVoice}
        className={`absolute right-9 top-1/2 -translate-y-1/2 rounded p-1 ${listening ? 'text-red-600' : 'text-gray-400 hover:text-gray-600'}`}
        aria-label="Voice search"
        title="Voice search"
      >
        <Mic className={`h-4 w-4 ${listening ? 'animate-pulse' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 max-h-96 w-full overflow-auto rounded-lg border border-gray-100 bg-white p-2 shadow-lg">
          {q.trim().length < 2 && recent.length > 0 && (
            <div className="mb-1">
              <p className="px-2 py-1 text-xs font-semibold uppercase text-gray-400">Recent searches</p>
              {recent.map((r) => (
                <button
                  key={r}
                  onClick={() => submit(r)}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-gray-50"
                >
                  <Search className="h-3.5 w-3.5 text-gray-400" />
                  {r}
                </button>
              ))}
            </div>
          )}
          {suggestions && q.trim().length >= 2 && (
            <>
              {suggestions.products.length === 0 &&
                suggestions.categories.length === 0 &&
                suggestions.brands.length === 0 && (
                  <div className="px-2 py-3 text-sm text-gray-500">
                    No suggestions. Press Enter to see all results.
                  </div>
                )}
              {suggestions.products.length > 0 && (
                <div className="mb-1">
                  <p className="px-2 py-1 text-xs font-semibold uppercase text-gray-400">Products</p>
                  {suggestions.products.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setOpen(false);
                        router.push(`/products/${p.slug}`);
                      }}
                      className="block w-full truncate rounded px-2 py-1.5 text-left text-sm hover:bg-gray-50"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              )}
              {suggestions.categories.length > 0 && (
                <div className="mb-1">
                  <p className="px-2 py-1 text-xs font-semibold uppercase text-gray-400">Categories</p>
                  {suggestions.categories.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setOpen(false);
                        router.push(`/products?category=${c.slug}`);
                      }}
                      className="block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-gray-50"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}