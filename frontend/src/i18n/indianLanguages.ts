export type IndianLanguageCode =
  | 'en'
  | 'hi'
  | 'bn'
  | 'te'
  | 'mr'
  | 'ta'
  | 'ur'
  | 'gu'
  | 'kn'
  | 'ml'
  | 'or'
  | 'pa'
  | 'as'
  | 'mai'
  | 'sat'
  | 'ks'
  | 'ne'
  | 'kok'
  | 'sd'
  | 'doi'
  | 'mni'
  | 'brx'
  | 'sa';

export interface IndianLanguageMeta {
  code: IndianLanguageCode;
  englishName: string;
  nativeName: string;
  script: string;
  bcp47: string;
  dir: 'ltr' | 'rtl';
  regions: string;
  schedule: 'Associate Official' | 'Eighth Schedule';
}

export const DEFAULT_LANGUAGE: IndianLanguageCode = 'en';

/**
 * Complete registry of English + all 22 Scheduled Languages under the Eighth Schedule
 * of the Constitution of India.
 */
export const INDIAN_LANGUAGES: readonly IndianLanguageMeta[] = [
  {
    code: 'en',
    englishName: 'English',
    nativeName: 'English',
    script: 'Latin',
    bcp47: 'en-IN',
    dir: 'ltr',
    regions: 'Pan-India (Official & Engineering)',
    schedule: 'Associate Official',
  },
  {
    code: 'hi',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    script: 'Devanagari',
    bcp47: 'hi-IN',
    dir: 'ltr',
    regions: 'Delhi, UP, MP, Bihar, Rajasthan, Haryana, HP, Uttarakhand',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'bn',
    englishName: 'Bengali',
    nativeName: 'বাংলা',
    script: 'Bengali',
    bcp47: 'bn-IN',
    dir: 'ltr',
    regions: 'West Bengal, Tripura, Barak Valley (Assam)',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'te',
    englishName: 'Telugu',
    nativeName: 'తెలుగు',
    script: 'Telugu',
    bcp47: 'te-IN',
    dir: 'ltr',
    regions: 'Andhra Pradesh, Telangana, Yanam',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'mr',
    englishName: 'Marathi',
    nativeName: 'मराठी',
    script: 'Devanagari',
    bcp47: 'mr-IN',
    dir: 'ltr',
    regions: 'Maharashtra, Goa',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'ta',
    englishName: 'Tamil',
    nativeName: 'தமிழ்',
    script: 'Tamil',
    bcp47: 'ta-IN',
    dir: 'ltr',
    regions: 'Tamil Nadu, Puducherry',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'ur',
    englishName: 'Urdu',
    nativeName: 'اردو',
    script: 'Perso-Arabic',
    bcp47: 'ur-IN',
    dir: 'rtl',
    regions: 'Jammu & Kashmir, Telangana, UP, Delhi, Bihar',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'gu',
    englishName: 'Gujarati',
    nativeName: 'ગુજરાતી',
    script: 'Gujarati',
    bcp47: 'gu-IN',
    dir: 'ltr',
    regions: 'Gujarat, Dadra & Nagar Haveli, Daman & Diu',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'kn',
    englishName: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    script: 'Kannada',
    bcp47: 'kn-IN',
    dir: 'ltr',
    regions: 'Karnataka',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'ml',
    englishName: 'Malayalam',
    nativeName: 'മലയാളം',
    script: 'Malayalam',
    bcp47: 'ml-IN',
    dir: 'ltr',
    regions: 'Kerala, Lakshadweep, Mahe',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'or',
    englishName: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    script: 'Odia',
    bcp47: 'or-IN',
    dir: 'ltr',
    regions: 'Odisha',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'pa',
    englishName: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    script: 'Gurmukhi',
    bcp47: 'pa-IN',
    dir: 'ltr',
    regions: 'Punjab, Chandigarh, Haryana, Delhi',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'as',
    englishName: 'Assamese',
    nativeName: 'অসমীয়া',
    script: 'Assamese',
    bcp47: 'as-IN',
    dir: 'ltr',
    regions: 'Assam, Northeast India',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'mai',
    englishName: 'Maithili',
    nativeName: 'मैथिली',
    script: 'Devanagari',
    bcp47: 'mai-IN',
    dir: 'ltr',
    regions: 'Bihar, Jharkhand',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'sat',
    englishName: 'Santali',
    nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ',
    script: 'Ol Chiki',
    bcp47: 'sat-IN',
    dir: 'ltr',
    regions: 'Jharkhand, Odisha, West Bengal, Bihar',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'ks',
    englishName: 'Kashmiri',
    nativeName: 'کٲشُر',
    script: 'Perso-Arabic',
    bcp47: 'ks-IN',
    dir: 'rtl',
    regions: 'Jammu & Kashmir',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'ne',
    englishName: 'Nepali',
    nativeName: 'नेपाली',
    script: 'Devanagari',
    bcp47: 'ne-IN',
    dir: 'ltr',
    regions: 'Sikkim, Darjeeling & Kalimpong (West Bengal)',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'kok',
    englishName: 'Konkani',
    nativeName: 'कोंकणी',
    script: 'Devanagari',
    bcp47: 'kok-IN',
    dir: 'ltr',
    regions: 'Goa, Coastal Karnataka, Konkan',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'sd',
    englishName: 'Sindhi',
    nativeName: 'सिन्धी',
    script: 'Devanagari',
    bcp47: 'sd-IN',
    dir: 'ltr',
    regions: 'Gujarat, Maharashtra, Rajasthan',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'doi',
    englishName: 'Dogri',
    nativeName: 'डोगरी',
    script: 'Devanagari',
    bcp47: 'doi-IN',
    dir: 'ltr',
    regions: 'Jammu & Kashmir, Himachal Pradesh, Punjab',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'mni',
    englishName: 'Manipuri (Meitei)',
    nativeName: 'ꯃꯩꯇꯩꯂꯣꯟ',
    script: 'Meetei Mayek',
    bcp47: 'mni-IN',
    dir: 'ltr',
    regions: 'Manipur, Assam, Tripura',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'brx',
    englishName: 'Bodo',
    nativeName: 'बड़ो',
    script: 'Devanagari',
    bcp47: 'brx-IN',
    dir: 'ltr',
    regions: 'Bodoland Territorial Region (Assam)',
    schedule: 'Eighth Schedule',
  },
  {
    code: 'sa',
    englishName: 'Sanskrit',
    nativeName: 'संस्कृतम्',
    script: 'Devanagari',
    bcp47: 'sa-IN',
    dir: 'ltr',
    regions: 'Classical & Official Heritage Language across India',
    schedule: 'Eighth Schedule',
  },
] as const;

const LANGUAGE_MAP: Record<string, IndianLanguageMeta> = Object.fromEntries(
  INDIAN_LANGUAGES.map((lang) => [lang.code, lang])
);

export const isSupportedIndianLanguage = (code: unknown): code is IndianLanguageCode =>
  typeof code === 'string' && code in LANGUAGE_MAP;

export const getIndianLanguageMeta = (code: unknown): IndianLanguageMeta =>
  isSupportedIndianLanguage(code) ? LANGUAGE_MAP[code] : LANGUAGE_MAP[DEFAULT_LANGUAGE];
