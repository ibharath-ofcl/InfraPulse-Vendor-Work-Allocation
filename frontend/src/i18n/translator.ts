import { IndianLanguageCode } from './indianLanguages';
import type { TranslationDictionary } from './types';

interface IndexedGlossary {
  exact: Map<string, string>;
  lower: Map<string, string>;
  sortedPhrases: Array<{ key: string; regex: RegExp; target: string }>;
}

const glossaryIndexCache = new WeakMap<TranslationDictionary, IndexedGlossary>();

const TECHNICAL_TOKEN_REGEX =
  /^(?:https?:\/\/|www\.|[\w.+-]+@[\w-]+\.[\w.-]+|(?:PRJ|INF|WRK|ZONE|Z|USR|MOD|DOC|RPT)-[A-Z0-9-]+|[-+]?\d[\d.,:/%\s]*|[\d.]+°|0x[0-9a-fA-F]+|Cmd\s*\+\s*K|Ctrl\s*\+\s*K)$/i;

const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function getIndexedGlossary(dict: TranslationDictionary): IndexedGlossary {
  const cached = glossaryIndexCache.get(dict);
  if (cached) return cached;

  const exact = new Map<string, string>();
  const lower = new Map<string, string>();
  const sortedPhrases: Array<{ key: string; regex: RegExp; target: string }> = [];

  for (const [k, v] of Object.entries(dict)) {
    if (!v) continue;
    exact.set(k, v);
    lower.set(k.toLowerCase(), v);
  }

  const keysByLength = Object.keys(dict)
    .filter((k) => k.length >= 4 && !/^\W+$/.test(k) && Boolean(dict[k]))
    .sort((a, b) => b.length - a.length);

  for (const k of keysByLength) {
    sortedPhrases.push({
      key: k,
      regex: new RegExp(`(?<![A-Za-z0-9])${escapeRegex(k)}(?![A-Za-z0-9])`, 'gi'),
      target: dict[k],
    });
  }

  const index: IndexedGlossary = { exact, lower, sortedPhrases };
  glossaryIndexCache.set(dict, index);
  return index;
}

function lookupPhrase(text: string, idx: IndexedGlossary): string | null {
  const exact = idx.exact.get(text);
  if (exact) return exact;
  const lower = idx.lower.get(text.toLowerCase());
  if (lower) return lower;
  return null;
}

function applyPatternTemplates(trimmed: string, idx: IndexedGlossary): string | null {
  const projectsMatch = /^(\d+)\s+Projects?$/i.exec(trimmed);
  if (projectsMatch) {
    const label = lookupPhrase('Projects', idx) || lookupPhrase('Total Projects', idx);
    if (label) return `${projectsMatch[1]} ${label}`;
  }

  const totalMatch = /^(\d+)\s+Total$/i.exec(trimmed);
  if (totalMatch) {
    const label = lookupPhrase('Total', idx);
    if (label) return `${totalMatch[1]} ${label}`;
  }

  const assignMatch = /^(\d+)\s+Assignments?$/i.exec(trimmed);
  if (assignMatch) {
    const label = lookupPhrase('Assignments', idx) || lookupPhrase('Active Work Assignments', idx);
    if (label) return `${assignMatch[1]} ${label}`;
  }

  const breakdownMatch = /^Status breakdown of (\d+) infrastructure assignments$/i.exec(trimmed);
  if (breakdownMatch) {
    const heading = lookupPhrase('Assignment Lifecycle Status Distribution', idx);
    if (heading) return `${heading} (${breakdownMatch[1]})`;
  }

  const countTabMatch = /^(All|Ongoing|Completed|Published Milestones|Corridor Work-Zone Map)\s*\((\d+)\)$/i.exec(
    trimmed
  );
  if (countTabMatch) {
    const mapped = lookupPhrase(countTabMatch[1], idx);
    if (mapped) return `${mapped} (${countTabMatch[2]})`;
  }

  const welcomeRoleMatch = /^Welcome!\s+(.+)$/i.exec(trimmed);
  if (welcomeRoleMatch) {
    const greet = lookupPhrase('Welcome!', idx);
    const roleTranslated = lookupPhrase(welcomeRoleMatch[1].trim(), idx) || welcomeRoleMatch[1];
    if (greet) return `${greet} ${roleTranslated}`;
  }

  const pmMatch = /^PM:\s*(.+)$/i.exec(trimmed);
  if (pmMatch) {
    const pmTitle = lookupPhrase('Project Manager', idx);
    if (pmTitle) return `${pmTitle}: ${pmMatch[1]}`;
  }

  const activeSettingMatch = /^Active:\s*(.+)$/i.exec(trimmed);
  if (activeSettingMatch) {
    const activeLabel = lookupPhrase('Active', idx);
    const valTranslated =
      lookupPhrase(activeSettingMatch[1].trim(), idx) || activeSettingMatch[1];
    if (activeLabel) return `${activeLabel}: ${valTranslated}`;
  }

  const pageOfMatch = /^Page\s+(\d+)\s+of\s+(\d+)$/i.exec(trimmed);
  if (pageOfMatch) {
    return `${pageOfMatch[1]} / ${pageOfMatch[2]}`;
  }

  return null;
}

/**
 * Translates any UI string into the target Indian language cleanly,
 * preserving surrounding whitespace and skipping domain IDs, emails, and numbers.
 */
export function translateUiString(
  rawText: string,
  language: IndianLanguageCode,
  dict: TranslationDictionary | null
): string {
  if (!rawText || language === 'en' || !dict) {
    return rawText;
  }

  const trimmed = rawText.trim();
  if (!trimmed || trimmed.length < 2) {
    return rawText;
  }

  if (TECHNICAL_TOKEN_REGEX.test(trimmed)) {
    return rawText;
  }

  const leadingWs = rawText.match(/^\s*/)?.[0] ?? '';
  const trailingWs = rawText.match(/\s*$/)?.[0] ?? '';

  const idx = getIndexedGlossary(dict);

  // 1. Direct exact / case-insensitive dictionary match
  const direct = lookupPhrase(trimmed, idx);
  if (direct) {
    return `${leadingWs}${direct}${trailingWs}`;
  }

  // 2. Dynamic pattern templates
  const patterned = applyPatternTemplates(trimmed, idx);
  if (patterned) {
    return `${leadingWs}${patterned}${trailingWs}`;
  }

  // 3. Compound splitters (' — ', ' & ', ' / ', ' | ')
  for (const sep of [' — ', ' & ', ' / ', ' | ']) {
    if (trimmed.includes(sep)) {
      const parts = trimmed.split(sep);
      let anyChanged = false;
      const mapped = parts.map((p) => {
        const sub = lookupPhrase(p.trim(), idx);
        if (sub) {
          anyChanged = true;
          return sub;
        }
        return p;
      });
      if (anyChanged) {
        return `${leadingWs}${mapped.join(sep)}${trailingWs}`;
      }
    }
  }

  // 4. Composite phrase/glossary replacement for moderate UI chrome & headers
  if (trimmed.length <= 140 && /[A-Za-z]/.test(trimmed)) {
    let result = trimmed;
    let changed = false;
    for (const entry of idx.sortedPhrases) {
      if (entry.regex.test(result)) {
        entry.regex.lastIndex = 0;
        result = result.replace(entry.regex, entry.target);
        changed = true;
      }
    }
    if (changed) {
      return `${leadingWs}${result}${trailingWs}`;
    }
  }

  return rawText;
}
