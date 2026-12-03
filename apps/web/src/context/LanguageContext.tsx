'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'en' | 'te' | 'hi';

const DICTS: Record<Lang, Record<string, string>> = {
  en: {
    home: 'Home',
    shop: 'Shop',
    cart: 'Cart',
    wishlist: 'Wishlist',
    account: 'Account',
    search: 'Search poultry medicine, layer feed, vaccines...',
    login: 'Login',
    allProducts: 'All Products',
    shopByCategory: 'Shop by Category',
    featured: 'Featured Products',
    bestSellers: 'Best Sellers',
    newArrivals: 'New Arrivals',
    addToCart: 'Add to Cart',
    buyNow: 'Buy Now',
    placeOrder: 'Place Order',
    language: 'Language',
  },
  te: {
    home: 'హోమ్',
    shop: 'కొనుగోలు',
    cart: 'కార్ట్',
    wishlist: 'ఇష్టమైనవి',
    account: 'ఖాతా',
    search: 'పoultry మందు, లేయర్ ఫీడ్, టీకాలు వెతకండి...',
    login: 'లాగిన్',
    allProducts: 'అన్ని ఉత్పత్తులు',
    shopByCategory: 'వర్గాల వారీగా',
    featured: 'ప్రత్యేక ఉత్పత్తులు',
    bestSellers: 'అత్యధিক అమ్మికలు',
    newArrivals: 'కొత్తవి',
    addToCart: 'కార్ట్కు జోడించు',
    buyNow: 'ఇప్పుడే కొనండి',
    placeOrder: 'ఆర్డర్ చేయండి',
    language: 'భాష',
  },
  hi: {
    home: 'होम',
    shop: 'खरीदारी',
    cart: 'कार्ट',
    wishlist: 'पसंदीदा',
    account: 'खाता',
    search: 'poultry दवा, लेयर फ़ीड, टीके खोजें...',
    login: 'लॉगिन',
    allProducts: 'सभी उत्पाद',
    shopByCategory: 'श्रेणी के अनुसार',
    featured: 'विशेष उत्पाद',
    bestSellers: 'सर्वाधिक बिकने वाले',
    newArrivals: 'नए आगमन',
    addToCart: 'कार्ट में जोड़ें',
    buyNow: 'अभी खरीदें',
    placeOrder: 'ऑर्डर करें',
    language: 'भाषा',
  },
};

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    const stored = localStorage.getItem('hkg_lang') as Lang | null;
    if (stored && DICTS[stored]) setLangState(stored);
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem('hkg_lang', l);
  }, []);

  const t = useCallback((key: string) => DICTS[lang][key] ?? DICTS.en[key] ?? key, [lang]);

  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}