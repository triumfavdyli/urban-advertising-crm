const KEYS = { language: 'urban-language', theme: 'urban-theme' }

export function readPreference(name) {
  try {
    return localStorage.getItem(KEYS[name])
  } catch {
    return null
  }
}

export function savePreference(name, value) {
  try {
    localStorage.setItem(KEYS[name], value)
    return true
  } catch {
    return false
  }
}
