export type WorkerSupportLang = 'en' | 'ta' | 'te' | 'hi' | 'ml' | 'kn';

export interface WorkerSupportCopyBundle {
  brandTitle: string;
  tagline: string;
  navHome: string;
  navNearby: string;
  navFoodStay: string;
  navHealthWater: string;
  navSaved: string;
  navSchemes: string;
  navBenefits: string;
  navAssistant: string;
  navHelp: string;
  welcomePrefix: string;
  listenLabel: string;
  stopLabel: string;
  voiceButtonLabel: string;
  schemesNoGpsBadge: string;
  schemesHeading: string;
  recommendationsHeading: string;
  emergencyStripText: string;
}

export const WORKER_SUPPORT_LANGUAGES: ReadonlyArray<{
  code: WorkerSupportLang;
  label: string;
  nativeLabel: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English (EN)' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ் (TA)' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు (TE)' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी (HI)' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം (ML)' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ (KN)' },
];

const WORKER_SUPPORT_COPY: Record<WorkerSupportLang, WorkerSupportCopyBundle> = {
  en: {
    brandTitle: 'InfraPulse Worker Support',
    tagline: 'Essential Services. Government Benefits. Better Lives.',
    navHome: 'Home',
    navNearby: 'Nearby',
    navFoodStay: 'Food & Stay',
    navHealthWater: 'Health & Water',
    navSaved: 'Saved',
    navSchemes: 'Govt Schemes',
    navBenefits: 'My Benefits',
    navAssistant: 'Welfare Assistant',
    navHelp: 'Help & Support',
    welcomePrefix: 'Welcome',
    listenLabel: 'Listen',
    stopLabel: 'Stop',
    voiceButtonLabel: 'Voice Input',
    schemesNoGpsBadge: 'No Location / GPS Permission Required',
    schemesHeading: 'Government Welfare Schemes Catalogue',
    recommendationsHeading: 'My Eligible Welfare Recommendations',
    emergencyStripText: 'Site Emergency: Ambulance 108 · National Helpline 112 · e-Shram 14434',
  },
  ta: {
    brandTitle: 'InfraPulse தொழிலாளர் உதவி',
    tagline: 'அத்தியாவசிய சேவைகள். அரசு நலன்கள். சிறந்த வாழ்க்கை.',
    navHome: 'முகப்பு',
    navNearby: 'அருகிலுள்ளவை',
    navFoodStay: 'உணவு & தங்கும் இடம்',
    navHealthWater: 'மருத்துவம் & குடிநீர்',
    navSaved: 'சேமித்தவை',
    navSchemes: 'அரசு திட்டங்கள்',
    navBenefits: 'என் சலுகைகள்',
    navAssistant: 'நல உதவியாளர்',
    navHelp: 'உதவி & அவசரம்',
    welcomePrefix: 'நல்வரவு',
    listenLabel: 'கேட்கவும்',
    stopLabel: 'நிறுத்து',
    voiceButtonLabel: 'குரல் உள்ளீடு',
    schemesNoGpsBadge: 'இருப்பிட / GPS அனுமதி தேவையில்லை',
    schemesHeading: 'அரசு நலத்திட்டங்கள் பட்டியல்',
    recommendationsHeading: 'எனக்கான தகுதியான நலத்திட்டங்கள்',
    emergencyStripText: 'தள அவசர உதவி: ஆம்புலன்ஸ் 108 · தேசிய உதவி 112 · இ-ஷ்ரம் 14434',
  },
  te: {
    brandTitle: 'InfraPulse కార్మిక సహాయం',
    tagline: 'అవసరమైన సేవలు. ప్రభుత్వ ప్రయోజనాలు. మెరుగైన జీవనం.',
    navHome: 'హోమ్',
    navNearby: 'సమీప స్థలాలు',
    navFoodStay: 'భోజనం & వసతి',
    navHealthWater: 'ఆరోగ్యం & నీరు',
    navSaved: 'సేవ్ చేసినవి',
    navSchemes: 'ప్రభుత్వ పథకాలు',
    navBenefits: 'నా అర్హత పథకాలు',
    navAssistant: 'సంక్షేమ సహాయకుడు',
    navHelp: 'సహాయం & అత్యవసరం',
    welcomePrefix: 'స్వాగతం',
    listenLabel: 'వినండి',
    stopLabel: 'ఆపండి',
    voiceButtonLabel: 'వాయిస్ ఇన్‌పుట్',
    schemesNoGpsBadge: 'లొకేషన్ / GPS అనుమతి అవసరం లేదు',
    schemesHeading: 'ప్రభుత్వ సంక్షేమ పథకాల జాబితా',
    recommendationsHeading: 'నా అర్హతగల సంక్షేమ సిఫార్సులు',
    emergencyStripText: 'సైట్ అత్యవసర నంబర్లు: అంబులెన్స్ 108 · హెల్ప్‌లైన్ 112 · e-Shram 14434',
  },
  hi: {
    brandTitle: 'InfraPulse श्रमिक सहायता',
    tagline: 'आवश्यक सेवाएं। सरकारी लाभ। बेहतर जीवन।',
    navHome: 'होम',
    navNearby: 'नज़दीकी स्थान',
    navFoodStay: 'भोजन व आवास',
    navHealthWater: 'स्वास्थ्य व जल',
    navSaved: 'सहेजे गए',
    navSchemes: 'सरकारी योजनाएं',
    navBenefits: 'मेरे पात्र लाभ',
    navAssistant: 'कल्याण सहायक',
    navHelp: 'सहायता व आपातकाल',
    welcomePrefix: 'स्वागत है',
    listenLabel: 'सुनें',
    stopLabel: 'रोकें',
    voiceButtonLabel: 'आवाज़ से लिखें',
    schemesNoGpsBadge: 'लोकेशन / GPS अनुमति आवश्यक नहीं',
    schemesHeading: 'सरकारी कल्याण योजना सूची',
    recommendationsHeading: 'मेरी पात्रता आधारित योजना सिफारिशें',
    emergencyStripText: 'आपातकालीन सहायता: एम्बुलेंस 108 · राष्ट्रीय हेल्पलाइन 112 · ई-श्रम 14434',
  },
  ml: {
    brandTitle: 'InfraPulse തൊഴിലാളി സഹായം',
    tagline: 'അവശ്യ സേവനങ്ങൾ. സർക്കാർ ആനുകൂല്യങ്ങൾ. മെച്ചപ്പെട്ട ജീവിതം.',
    navHome: 'ഹോം',
    navNearby: 'അടുത്തുള്ളവ',
    navFoodStay: 'ഭക്ഷണവും താമസവും',
    navHealthWater: 'ആരോഗ്യവും കുടിവെള്ളവും',
    navSaved: 'സേവ് ചെയ്തവ',
    navSchemes: 'സർക്കാർ പദ്ധതികൾ',
    navBenefits: 'എന്റെ ആനുകൂല്യങ്ങൾ',
    navAssistant: 'ക്ഷേമ സഹായി',
    navHelp: 'സഹായവും അടിയന്തിരവും',
    welcomePrefix: 'സ്വാഗതം',
    listenLabel: 'കേൾക്കുക',
    stopLabel: 'നിർത്തുക',
    voiceButtonLabel: 'ശബ്ദ ഇൻപുട്ട്',
    schemesNoGpsBadge: 'ലൊക്കേഷൻ / GPS അനുമതി ആവശ്യമില്ല',
    schemesHeading: 'സർക്കാർ ക്ഷേമ പദ്ധതി പട്ടിക',
    recommendationsHeading: 'എനിക്ക് അർഹതയുള്ള പദ്ധതി ശുപാർശകൾ',
    emergencyStripText: 'അടിയന്തിര സഹായം: ആംബുലൻസ് 108 · ഹെൽപ്പ്‌ലൈൻ 112 · e-Shram 14434',
  },
  kn: {
    brandTitle: 'InfraPulse ಕಾರ್ಮಿಕ ಸಹಾಯ',
    tagline: 'ಅಗತ್ಯ ಸೇವೆಗಳು. ಸರ್ಕಾರಿ ಸೌಲಭ್ಯಗಳು. ಉತ್ತಮ ಜೀವನ.',
    navHome: 'ಮುಖಪುಟ',
    navNearby: 'ಹತ್ತಿರದ ಸ್ಥಳಗಳು',
    navFoodStay: 'ಆಹಾರ ಮತ್ತು ವಸತಿ',
    navHealthWater: 'ಆರೋಗ್ಯ ಮತ್ತು ನೀರು',
    navSaved: 'ಉಳಿಸಿದವು',
    navSchemes: 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು',
    navBenefits: 'ನನ್ನ ಅರ್ಹತೆಗಳು',
    navAssistant: 'ಕಲ್ಯಾಣ ಸಹಾಯಕ',
    navHelp: 'ಸಹಾಯ ಮತ್ತು ತುರ್ತು',
    welcomePrefix: 'ಸ್ವಾಗತ',
    listenLabel: 'ಕೇಳಿ',
    stopLabel: 'ನಿಲ್ಲಿಸಿ',
    voiceButtonLabel: 'ಧ್ವನಿ ಇನ್‌ಪುಟ್',
    schemesNoGpsBadge: 'ಸ್ಥಳ / GPS ಅನುಮತಿ ಅಗತ್ಯವಿಲ್ಲ',
    schemesHeading: 'ಸರ್ಕಾರಿ ಕಲ್ಯಾಣ ಯೋಜನೆಗಳ ಪಟ್ಟಿ',
    recommendationsHeading: 'ನನ್ನ ಅರ್ಹ ಯೋಜನೆ ಶಿಫಾರಸುಗಳು',
    emergencyStripText: 'ತುರ್ತು ಸಹಾಯವಾಣಿ: ಆಂಬ್ಯುಲೆನ್ಸ್ 108 · ರಾಷ್ಟ್ರೀಯ ಸಹಾಯ 112 · e-Shram 14434',
  },
};

export function normalizeWorkerSupportLang(code: string | null | undefined): WorkerSupportLang {
  const norm = (code || 'en').trim().toLowerCase();
  if (norm === 'ta' || norm === 'te' || norm === 'hi' || norm === 'ml' || norm === 'kn') {
    return norm;
  }
  return 'en';
}

export function getWorkerSupportCopy(code: string | null | undefined): WorkerSupportCopyBundle {
  return WORKER_SUPPORT_COPY[normalizeWorkerSupportLang(code)];
}
