import { DEFAULT_LANGUAGE, IndianLanguageCode, isSupportedIndianLanguage } from './indianLanguages';
import type { TranslationDictionary } from './types';

const cache = new Map<IndianLanguageCode, TranslationDictionary>();
const inFlight = new Map<IndianLanguageCode, Promise<TranslationDictionary>>();

async function importLocale(code: IndianLanguageCode): Promise<TranslationDictionary> {
  switch (code) {
    case 'hi': return (await import('./locales/hi')).hi;
    case 'bn': return (await import('./locales/bn')).bn;
    case 'te': return (await import('./locales/te')).te;
    case 'mr': return (await import('./locales/mr')).mr;
    case 'ta': return (await import('./locales/ta')).ta;
    case 'ur': return (await import('./locales/ur')).ur;
    case 'gu': return (await import('./locales/gu')).gu;
    case 'kn': return (await import('./locales/kn')).kn;
    case 'ml': return (await import('./locales/ml')).ml;
    case 'or': return (await import('./locales/or')).or;
    case 'pa': return (await import('./locales/pa')).pa;
    case 'as': return (await import('./locales/as')).as;
    case 'mai': return (await import('./locales/mai')).mai;
    case 'sat': return (await import('./locales/sat')).sat;
    case 'ks': return (await import('./locales/ks')).ks;
    case 'ne': return (await import('./locales/ne')).ne;
    case 'kok': return (await import('./locales/kok')).kok;
    case 'sd': return (await import('./locales/sd')).sd;
    case 'doi': return (await import('./locales/doi')).doi;
    case 'mni': return (await import('./locales/mni')).mni;
    case 'brx': return (await import('./locales/brx')).brx;
    case 'sa': return (await import('./locales/sa')).sa;
    case 'en':
    default:
      return {};
  }
}

export function getCachedDictionary(code: IndianLanguageCode): TranslationDictionary | null {
  if (code === DEFAULT_LANGUAGE) return {};
  return cache.get(code) ?? null;
}

export async function loadLocaleDictionary(rawCode: string): Promise<TranslationDictionary> {
  const code: IndianLanguageCode = isSupportedIndianLanguage(rawCode) ? rawCode : DEFAULT_LANGUAGE;
  if (code === DEFAULT_LANGUAGE) {
    return {};
  }
  const existing = cache.get(code);
  if (existing) {
    return existing;
  }
  const pending = inFlight.get(code);
  if (pending) {
    return pending;
  }
  const promise = importLocale(code)
    .then((dict) => {
      cache.set(code, dict);
      inFlight.delete(code);
      return dict;
    })
    .catch((err) => {
      inFlight.delete(code);
      throw err;
    });
  inFlight.set(code, promise);
  return promise;
}
