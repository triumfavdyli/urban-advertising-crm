import { readPreference, savePreference } from '../services/preferences'
import en from './en'
import sq from './sq'

export const language = readPreference('language') === 'en' ? 'en' : 'sq'

export function switchLanguage() {
  if (savePreference('language', language === 'en' ? 'sq' : 'en')) window.location.reload()
}

export default language === 'en' ? en : sq
