import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

/** Au-delà, un chargement mérite un mot : l'écran ne doit pas rester muet. */
export const SLOW_LOADING_MS = 4000

/**
 * Passe à `true` quand `busy` dure plus de `ms` : la page peut alors dire que ça prend plus de temps
 * que d'habitude, au lieu de laisser un squelette sans explication.
 */
export function useSlowFlag(busy: Ref<boolean>, ms = SLOW_LOADING_MS): Ref<boolean> {
  const slow = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(
    busy,
    (value) => {
      clearTimeout(timer)
      slow.value = false
      if (value && typeof window !== 'undefined') timer = setTimeout(() => (slow.value = true), ms)
    },
    { immediate: true },
  )
  onBeforeUnmount(() => clearTimeout(timer))
  return slow
}
