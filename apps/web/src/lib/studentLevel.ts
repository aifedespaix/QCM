import { ref, type Ref } from 'vue'
import { LEVELS, type Level } from '@qcm/core'

/**
 * Niveau scolaire de l'élève, choisi une fois dans « Moi » et retenu sur cet appareil.
 * Sert à mettre en avant les QCM de son niveau. Aucun compte : tout reste dans le navigateur.
 */
const KEY = 'qcm:niveau'

/** Niveaux proposés à l'élève (« Autre » n'est pas un niveau qu'on choisit pour soi). */
export const STUDENT_LEVELS = LEVELS.filter((level) => level !== 'autre') as Level[]

function read(): Level | '' {
  try {
    const value = localStorage.getItem(KEY) ?? ''
    return (STUDENT_LEVELS as string[]).includes(value) ? (value as Level) : ''
  } catch {
    return ''
  }
}

let shared: Ref<Level | ''> | null = null

export function useStudentLevel(): { level: Ref<Level | ''>; setLevel: (value: Level | '') => void } {
  // Rendu sur le serveur : pas de niveau connu, la page se complète dans le navigateur.
  if (typeof window === 'undefined') return { level: ref(''), setLevel: () => {} }
  if (!shared) {
    const level = ref<Level | ''>(read())
    shared = level
    // Même valeur dans tous les onglets ouverts.
    window.addEventListener('storage', (event) => {
      if (event.key === KEY) level.value = read()
    })
  }
  const level = shared
  function setLevel(value: Level | ''): void {
    level.value = value
    try {
      if (value) localStorage.setItem(KEY, value)
      else localStorage.removeItem(KEY)
    } catch {
      // Stockage indisponible (navigation privée) : le choix vaut pour cette visite.
    }
  }
  return { level, setLevel }
}
