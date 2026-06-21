import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import en from "./en.json" with { type: "json" };
import hi from "./hi.json" with { type: "json" };
import te from "./te.json" with { type: "json" };

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  te: { translation: te }
};

if (!i18n.isInitialized) {
  i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      resources,
      supportedLngs: ["en", "hi", "te"],
      fallbackLng: "en",
      nonExplicitSupportedLngs: true,
      detection: {
        order: ["localStorage", "navigator", "htmlTag"],
        lookupLocalStorage: "i18nextLng",
        caches: ["localStorage"]
      },
      interpolation: {
        escapeValue: false
      },
      returnEmptyString: false,
      returnNull: false
    });
}

export default i18n;
