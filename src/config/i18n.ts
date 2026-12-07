export type SupportedLocale = "en" | "te" | "hi" | "ta" | "kn" | "ml";

export interface LanguageOption {
  code: SupportedLocale;
  name: string;
  nativeName: string;
  speechLocale: string;
  promptLanguageName: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { code: "en", name: "English", nativeName: "English", speechLocale: "en-US", promptLanguageName: "English" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", speechLocale: "te-IN", promptLanguageName: "Telugu" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", speechLocale: "hi-IN", promptLanguageName: "Hindi" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", speechLocale: "ta-IN", promptLanguageName: "Tamil" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", speechLocale: "kn-IN", promptLanguageName: "Kannada" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", speechLocale: "ml-IN", promptLanguageName: "Malayalam" }
] as const;

export interface TranslationDictionary {
  nav: {
    enhancer: string;
    imageToPrompt: string;
    voiceToPrompt: string;
    library: string;
    history: string;
    organize: string;
    compare: string;
    builder: string;
    settings: string;
    signIn: string;
    getStarted: string;
  };
  common: {
    copy: string;
    copied: string;
    download: string;
    save: string;
    delete: string;
    edit: string;
    clear: string;
    loading: string;
    searchPlaceholder: string;
    outputLanguage: string;
    interfaceLanguage: string;
  };
  imageToPrompt: {
    title: string;
    subtitle: string;
    dropHint: string;
    generateBtn: string;
    sendToEnhancer: string;
  };
  voiceToPrompt: {
    title: string;
    subtitle: string;
    startRecording: string;
    stopRecording: string;
    recordingActive: string;
    generateBtn: string;
  };
  library: {
    title: string;
    subtitle: string;
    useInEnhancer: string;
    createTemplate: string;
  };
  history: {
    title: string;
    subtitle: string;
    empty: string;
  };
  organize: {
    title: string;
    subtitle: string;
    createFolder: string;
    favorites: string;
  };
  settings: {
    title: string;
    subtitle: string;
    savePreferences: string;
  };
}

const EN: TranslationDictionary = {
  nav: {
    enhancer: "Enhancer",
    imageToPrompt: "Image-to-Prompt",
    voiceToPrompt: "Voice-to-Prompt",
    library: "Library",
    history: "History",
    organize: "Organize",
    compare: "Compare",
    builder: "Builder",
    settings: "Language",
    signIn: "Sign in",
    getStarted: "Get started"
  },
  common: {
    copy: "Copy",
    copied: "Copied",
    download: "Download",
    save: "Save",
    delete: "Delete",
    edit: "Edit",
    clear: "Clear",
    loading: "Processing...",
    searchPlaceholder: "Search...",
    outputLanguage: "Output Language",
    interfaceLanguage: "Interface Language"
  },
  imageToPrompt: {
    title: "Image-to-Prompt",
    subtitle: "Upload an image to extract structured visual details and generate a platform-ready prompt.",
    dropHint: "Drag & drop PNG, JPG, JPEG, or WEBP (max 5 MB), or click to browse.",
    generateBtn: "Analyze & Generate Prompt",
    sendToEnhancer: "Enhance in Studio"
  },
  voiceToPrompt: {
    title: "Voice-to-Prompt",
    subtitle: "Speak your idea in your preferred language and convert it into a structured prompt.",
    startRecording: "Start Recording",
    stopRecording: "Stop Recording",
    recordingActive: "Microphone Active — Recording",
    generateBtn: "Transform Speech to Prompt"
  },
  library: {
    title: "Prompt Library & Templates",
    subtitle: "Browse verified platform templates, customize variables, or manage your personal templates.",
    useInEnhancer: "Use in Enhancer",
    createTemplate: "New Personal Template"
  },
  history: {
    title: "Prompt History",
    subtitle: "Search, filter, reuse, and manage your previously enhanced and generated prompts.",
    empty: "No prompt history records found yet."
  },
  organize: {
    title: "Prompt Organization",
    subtitle: "Organize saved prompts with folders, tags, and favorites.",
    createFolder: "Create Folder",
    favorites: "Favorites"
  },
  settings: {
    title: "Language & Localization Settings",
    subtitle: "Configure your preferred interface language and default prompt output language independently.",
    savePreferences: "Save Language Preferences"
  }
};

export const UI_TRANSLATIONS: Record<SupportedLocale, TranslationDictionary> = {
  en: EN,
  te: {
    ...EN,
    nav: {
      ...EN.nav,
      enhancer: "ఎన్‌హాన్సర్",
      imageToPrompt: "చిత్రం-నుండి-ప్రాంప్ట్",
      voiceToPrompt: "వాయిస్-నుండి-ప్రాంప్ట్",
      library: "లైబ్రరీ",
      history: "చరిత్ర",
      organize: "నిర్వహణ",
      compare: "పోలిక",
      builder: "బిల్డర్",
      settings: "భాష"
    },
    common: { ...EN.common, copy: "కాపీ", copied: "కాపీ అయింది", download: "డౌన్‌లోడ్", save: "సేవ్", delete: "తొలగించు", clear: "క్లియర్" },
    imageToPrompt: { ...EN.imageToPrompt, title: "చిత్రం-నుండి-ప్రాంప్ట్", generateBtn: "చిత్రాన్ని విశ్లేషించి ప్రాంప్ట్ రూపొందించండి" },
    voiceToPrompt: { ...EN.voiceToPrompt, title: "వాయిస్-నుండి-ప్రాంప్ట్", startRecording: "రికార్డింగ్ ప్రారంభించండి", stopRecording: "రికార్డింగ్ ఆపండి" },
    settings: { ...EN.settings, title: "భాష సెట్టింగ్‌లు", savePreferences: "భాష ప్రాధాన్యతలను సేవ్ చేయండి" }
  },
  hi: {
    ...EN,
    nav: {
      ...EN.nav,
      enhancer: "एन्हांसर",
      imageToPrompt: "इमेज-टू-प्रॉम्प्ट",
      voiceToPrompt: "वॉयस-टू-प्रॉम्प्ट",
      library: "लाइब्रेरी",
      history: "इतिहास",
      organize: "संगठन",
      compare: "तुलना",
      builder: "बिल्डर",
      settings: "भाषा"
    },
    common: { ...EN.common, copy: "कॉपी करें", copied: "कॉपी हो गया", download: "डाउनलोड", save: "सेव करें", delete: "हटाएं", clear: "साफ़ करें" },
    imageToPrompt: { ...EN.imageToPrompt, title: "इमेज-टू-प्रॉम्प्ट", generateBtn: "इमेज का विश्लेषण करें और प्रॉम्प्ट बनाएं" },
    voiceToPrompt: { ...EN.voiceToPrompt, title: "वॉयस-टू-प्रॉम्प्ट", startRecording: "रिकॉर्डिंग शुरू करें", stopRecording: "रिकॉर्डिंग रोकें" },
    settings: { ...EN.settings, title: "भाषा सेटिंग्स", savePreferences: "भाषा प्राथमिकताएं सहेजें" }
  },
  ta: {
    ...EN,
    nav: {
      ...EN.nav,
      enhancer: "மேம்படுத்தி",
      imageToPrompt: "படம்-முதல்-ப்ராம்ட்",
      voiceToPrompt: "குரல்-முதல்-ப்ராம்ட்",
      library: "நூலகம்",
      history: "வரலாறு",
      organize: "ஒழுங்கமைப்பு",
      compare: "ஒப்பீடு",
      builder: "உருவாக்கி",
      settings: "மொழி"
    },
    common: { ...EN.common, copy: "நகலெடு", copied: "நகலெடுக்கப்பட்டது", download: "பதிவிறக்கு", save: "சேமி", delete: "நீக்கு", clear: "அழி" },
    settings: { ...EN.settings, title: "மொழி அமைப்புகள்", savePreferences: "மொழி விருப்பங்களை சேமி" }
  },
  kn: {
    ...EN,
    nav: {
      ...EN.nav,
      enhancer: "ಎನ್‌ಹ್ಯಾನ್ಸರ್",
      imageToPrompt: "ಚಿತ್ರ-ದಿಂದ-ಪ್ರಾಂಪ್ಟ್",
      voiceToPrompt: "ಧ್ವನಿ-ಯಿಂದ-ಪ್ರಾಂಪ್ಟ್",
      library: "ಲೈಬ್ರರಿ",
      history: "ಇತಿಹಾಸ",
      organize: "ಸಂಘಟನೆ",
      compare: "ಹೋಲಿಕೆ",
      builder: "ಬಿಲ್ಡರ್",
      settings: "ಭಾಷೆ"
    },
    common: { ...EN.common, copy: "ನಕಲಿಸಿ", copied: "ನಕಲಿಸಲಾಗಿದೆ", download: "ಡೌನ್‌ಲೋಡ್", save: "ಉಳಿಸಿ", delete: "ಅಳಿಸಿ", clear: "ತೆರವುಗೊಳಿಸಿ" },
    settings: { ...EN.settings, title: "ಭಾಷಾ ಸೆಟ್ಟಿಂಗ್‌ಗಳು", savePreferences: "ಭಾಷಾ ಆದ್ಯತೆಗಳನ್ನು ಉಳಿಸಿ" }
  },
  ml: {
    ...EN,
    nav: {
      ...EN.nav,
      enhancer: "എൻഹാൻസർ",
      imageToPrompt: "ചിത്രം-പ്രോംപ്റ്റ്",
      voiceToPrompt: "ശബ്ദം-പ്രോംപ്റ്റ്",
      library: "ലൈബ്രറി",
      history: "ചരിത്രം",
      organize: "ക്രമീകരണം",
      compare: "താരതമ്യം",
      builder: "ബിൽഡർ",
      settings: "ഭാഷ"
    },
    common: { ...EN.common, copy: "പകർത്തുക", copied: "പകർത്തി", download: "ഡൗൺലോഡ്", save: "സേവ്", delete: "നീക്കം ചെയ്യുക", clear: "മായ്ക്കുക" },
    settings: { ...EN.settings, title: "ഭാഷാ ക്രമീകരണങ്ങൾ", savePreferences: "ഭാഷാ മുൻഗണനകൾ സേവ് ചെയ്യുക" }
  }
};

export function getTranslations(locale: SupportedLocale): TranslationDictionary {
  return UI_TRANSLATIONS[locale] ?? UI_TRANSLATIONS.en;
}

export function getLanguageByCode(code: SupportedLocale): LanguageOption {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0];
}
