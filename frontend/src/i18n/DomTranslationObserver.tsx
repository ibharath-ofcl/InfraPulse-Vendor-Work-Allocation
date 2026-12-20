import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import {
  DEFAULT_LANGUAGE,
  getIndianLanguageMeta,
  IndianLanguageCode,
  IndianLanguageMeta,
} from './indianLanguages';
import { getCachedDictionary, loadLocaleDictionary } from './localeLoader';
import { translateUiString } from './translator';
import type { TranslationDictionary } from './types';

interface I18nContextValue {
  language: IndianLanguageCode;
  languageMeta: IndianLanguageMeta;
  setLanguage: (code: IndianLanguageCode) => void;
  t: (englishText: string) => string;
  isLoadingLanguage: boolean;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

const SKIP_ELEMENT_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'KBD',
  'SVG',
  'PATH',
  'TEXTAREA',
  'CANVAS',
  'AUDIO',
  'VIDEO',
]);

const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

function shouldSkipNode(node: Node | null): boolean {
  let cur: Node | null = node;
  while (cur) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const el = cur as HTMLElement;
      if (SKIP_ELEMENT_TAGS.has(el.tagName)) return true;
      if (el.getAttribute('data-i18n-skip') === 'true') return true;
      if (el.classList?.contains('leaflet-container')) return true;
    }
    cur = cur.parentNode;
  }
  return false;
}

/**
 * Non-destructive DOM localization provider + React translation context.
 * Updates text node values and accessibility attributes in place without wrapping elements,
 * keeping React 18 Fiber reconciliation completely safe across all 80+ application screens.
 */
export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { siteSettings, updateSiteSettings } = useTheme();
  const language: IndianLanguageCode = siteSettings.language || DEFAULT_LANGUAGE;
  const languageMeta = getIndianLanguageMeta(language);

  const [dictionary, setDictionary] = useState<TranslationDictionary | null>(() =>
    getCachedDictionary(language)
  );
  const [isLoadingLanguage, setIsLoadingLanguage] = useState<boolean>(false);

  const textSourceMap = useRef(new WeakMap<Text, string>());
  const textWrittenMap = useRef(new WeakMap<Text, string>());
  const attrSourceMap = useRef(new WeakMap<Element, Record<string, string>>());
  const attrWrittenMap = useRef(new WeakMap<Element, Record<string, string>>());

  const dictRef = useRef<TranslationDictionary | null>(dictionary);
  const langRef = useRef<IndianLanguageCode>(language);
  dictRef.current = dictionary;
  langRef.current = language;

  useEffect(() => {
    let active = true;
    if (language === DEFAULT_LANGUAGE) {
      setDictionary({});
      setIsLoadingLanguage(false);
      return;
    }

    const cached = getCachedDictionary(language);
    if (cached) {
      setDictionary(cached);
      setIsLoadingLanguage(false);
      return;
    }

    setIsLoadingLanguage(true);
    loadLocaleDictionary(language)
      .then((loaded) => {
        if (!active) return;
        setDictionary(loaded);
      })
      .catch(() => {
        if (!active) return;
        setDictionary({});
      })
      .finally(() => {
        if (active) setIsLoadingLanguage(false);
      });

    return () => {
      active = false;
    };
  }, [language]);

  const applyToTextNode = useCallback((textNode: Text) => {
    if (!textNode.parentNode || shouldSkipNode(textNode.parentNode)) {
      return;
    }

    const currentVal = textNode.nodeValue ?? '';
    const lastWritten = textWrittenMap.current.get(textNode);

    // If React or code updated the text node independently, record the new source string
    if (lastWritten === undefined || currentVal !== lastWritten) {
      textSourceMap.current.set(textNode, currentVal);
    }

    const source = textSourceMap.current.get(textNode) ?? currentVal;
    const targetLang = langRef.current;

    if (targetLang === DEFAULT_LANGUAGE) {
      if (currentVal !== source) {
        textWrittenMap.current.delete(textNode);
        textNode.nodeValue = source;
      }
      return;
    }

    const nextTranslated = translateUiString(source, targetLang, dictRef.current);
    if (nextTranslated !== currentVal) {
      textWrittenMap.current.set(textNode, nextTranslated);
      textNode.nodeValue = nextTranslated;
    } else if (nextTranslated !== source) {
      textWrittenMap.current.set(textNode, currentVal);
    }
  }, []);

  const applyToElementAttrs = useCallback((el: Element) => {
    if (shouldSkipNode(el)) return;

    const targetLang = langRef.current;
    let sourceRecord = attrSourceMap.current.get(el);
    let writtenRecord = attrWrittenMap.current.get(el);

    for (const attr of TRANSLATABLE_ATTRS) {
      const currentVal = el.getAttribute(attr);
      if (currentVal === null) continue;

      if (!sourceRecord) {
        sourceRecord = {};
        attrSourceMap.current.set(el, sourceRecord);
      }
      if (!writtenRecord) {
        writtenRecord = {};
        attrWrittenMap.current.set(el, writtenRecord);
      }

      if (writtenRecord[attr] === undefined || currentVal !== writtenRecord[attr]) {
        sourceRecord[attr] = currentVal;
      }

      const sourceVal = sourceRecord[attr];
      if (targetLang === DEFAULT_LANGUAGE) {
        if (currentVal !== sourceVal) {
          delete writtenRecord[attr];
          el.setAttribute(attr, sourceVal);
        }
        continue;
      }

      const translatedAttr = translateUiString(sourceVal, targetLang, dictRef.current);
      if (translatedAttr !== currentVal) {
        writtenRecord[attr] = translatedAttr;
        el.setAttribute(attr, translatedAttr);
      }
    }
  }, []);

  const sweepSubtree = useCallback(
    (rootNode: Node) => {
      if (typeof document === 'undefined') return;
      if (rootNode.nodeType === Node.TEXT_NODE) {
        applyToTextNode(rootNode as Text);
        return;
      }
      if (rootNode.nodeType !== Node.ELEMENT_NODE) return;

      const el = rootNode as Element;
      if (shouldSkipNode(el)) return;

      applyToElementAttrs(el);

      const walker = document.createTreeWalker(
        el,
        NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
        null
      );

      let current: Node | null = walker.currentNode;
      while (current) {
        if (current.nodeType === Node.TEXT_NODE) {
          applyToTextNode(current as Text);
        } else if (current.nodeType === Node.ELEMENT_NODE) {
          applyToElementAttrs(current as Element);
        }
        current = walker.nextNode();
      }
    },
    [applyToTextNode, applyToElementAttrs]
  );

  // Full DOM sweep + live MutationObserver across route navigation, modals, and dropdowns
  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return;

    sweepSubtree(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') {
          applyToTextNode(m.target as Text);
        } else if (m.type === 'attributes') {
          applyToElementAttrs(m.target as Element);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((added) => {
            sweepSubtree(added);
          });
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...TRANSLATABLE_ATTRS],
    });

    return () => observer.disconnect();
  }, [language, dictionary, sweepSubtree, applyToTextNode, applyToElementAttrs]);

  const setLanguage = useCallback(
    (code: IndianLanguageCode) => {
      updateSiteSettings({ language: code });
    },
    [updateSiteSettings]
  );

  const t = useCallback(
    (englishText: string) => translateUiString(englishText, language, dictionary),
    [language, dictionary]
  );

  return (
    <I18nContext.Provider
      value={{
        language,
        languageMeta,
        setLanguage,
        t,
        isLoadingLanguage,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = (): I18nContextValue => {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      language: DEFAULT_LANGUAGE,
      languageMeta: getIndianLanguageMeta(DEFAULT_LANGUAGE),
      setLanguage: () => {},
      t: (s: string) => s,
      isLoadingLanguage: false,
    };
  }
  return ctx;
};
