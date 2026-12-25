import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { initialLang, isRtlLang, LANG_KEY, LANGS, setCurrentLang, translate } from '../utils/i18n';

const SiteContext = createContext(null);

const hasValue = (v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '');
/** An Urdu twin replaces the English value only when both are the same kind of value (text for text, list for list). */
const sameKind = (en, ur) => !hasValue(en) || (Array.isArray(en) === Array.isArray(ur) && typeof en === typeof ur);

/** Seed-data markers, shown in Urdu when the site is in Urdu. */
const SEED_MARKERS_UR = { '[Placeholder]': '[عارضی متن]', '[Sample]': '[نمونہ]' };

/**
 * One language at a time: in Urdu every `field` is replaced by its `fieldUr` twin when that has a value
 * (otherwise the English text stays as a fallback). The `…Ur` keys are removed in both languages,
 * so components simply render `field`.
 */
export function localize(data, lang) {
  if (Array.isArray(data)) return data.map((v) => localize(v, lang));
  // sample-data markers in fields that have no Urdu twin (e.g. "[Placeholder] 2026–2027") read in Urdu too
  if (typeof data === 'string') return lang === 'ur' && data.includes('[') ? data.replace(/\[(Placeholder|Sample)\]/g, (m) => SEED_MARKERS_UR[m]) : data;
  if (!data || typeof data !== 'object') return data;
  const out = {};
  Object.keys(data).forEach((k) => {
    if (k.endsWith('Ur') && k.length > 2) {
      const base = k.slice(0, -2);
      // an Urdu-only key without an English twin (e.g. generalRequirementsUr) stands in for it in Urdu
      if (!(base in data) && lang === 'ur' && hasValue(data[k])) out[base] = localize(data[k], lang);
      return;
    }
    const ur = data[`${k}Ur`];
    out[k] = localize(lang === 'ur' && hasValue(ur) && sameKind(data[k], ur) ? ur : data[k], lang);
  });
  return out;
}

/** Provides public website settings + language (English, or Urdu with RTL). */
export function SiteProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [settingsError, setSettingsError] = useState(null);
  const [lang, setLangState] = useState(initialLang);
  // Dates and API messages read the language outside React: set it before any child renders with the new language.
  setCurrentLang(lang);

  const loadSettings = useCallback(async () => {
    try {
      const { data } = await api.get('/public/settings');
      setSettings(data.data);
      setSettingsError(null);
    } catch (e) {
      setSettingsError(e);
    }
  }, []);

  useEffect(() => { loadSettings(); }, [loadSettings]);

  // Before the browser paints, so the new language never shows in the old direction.
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* storage blocked */ }
  }, [lang]);

  // The language was switched in another tab: follow it.
  useEffect(() => {
    const onStorage = (e) => { if (e.key === LANG_KEY && LANGS.includes(e.newValue)) setLangState(e.newValue); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /** t('key') or t('Any English phrase', { name: 'x' }): Urdu from the dictionary, English otherwise. */
  const t = useCallback((key, vars) => translate(key, vars, lang), [lang]);
  const setLang = useCallback((l) => { if (LANGS.includes(l)) setLangState(l); }, []);
  const toggleLang = useCallback(() => setLangState((l) => (l === 'en' ? 'ur' : 'en')), []);

  const localSettings = useMemo(() => localize(settings, lang), [settings, lang]);

  const value = useMemo(() => ({
    settings: localSettings, settingsError, reloadSettings: loadSettings, lang, setLang, toggleLang, t, isRtl: isRtlLang(lang),
  }), [localSettings, settingsError, loadSettings, lang, setLang, toggleLang, t]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);
