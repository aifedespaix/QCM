<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { LEVEL_LABELS } from '@qcm/core'
import { countQcmsByStatus, useAuth } from '../lib/pb.ts'
import { useStudentLevel } from '../lib/studentLevel.ts'
import MoiSections from './MoiSections.vue'

/**
 * Accès à « Moi ». Dans la barre du bas (téléphone) : un onglet qui mène à la page /moi.
 * Dans le bandeau (ordinateur) : un bouton qui ouvre le même contenu dans un menu déroulant.
 */
defineProps<{ placement: 'tabbar' | 'header' }>()
// L'îlot reste en place d'une page à l'autre (`transition:persist`) : l'attribut posé par Astro ne doit
// pas être recopié sur l'élément du composant, sinon le routeur le trouve deux fois.
defineOptions({ inheritAttrs: false })

const { user } = useAuth()
const { level } = useStudentLevel()

const open = ref(false)
const pendingCount = ref(0)
/** Adresse en cours : l'îlot reste en place d'une page à l'autre, elle est relue à chaque changement. */
const path = ref(window.location.pathname)
/** Pages rangées sous « Moi » : l'onglet s'allume quand on y est. */
const inMoi = computed(() => ['/moi', '/admin', '/agent', '/editeur'].some((prefix) => path.value.startsWith(prefix)))

function onSwap(): void {
  path.value = window.location.pathname
  open.value = false
}

const initial = computed(() => (user.value?.name?.trim()[0] ?? '?').toLocaleUpperCase('fr'))
const firstName = computed(() => user.value?.name?.trim().split(/\s+/)[0] || 'Moi')

const root = ref<HTMLElement | null>(null)

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false
}

/** Un appui hors du menu le referme (le flou du bandeau empêche un voile plein écran de couvrir la page). */
function onPointerDown(event: PointerEvent): void {
  if (open.value && root.value && !root.value.contains(event.target as Node)) open.value = false
}

// Pastille « QCM à valider » sur l'onglet, pour les modérateurs.
watch(
  () => user.value?.admin === true,
  (admin) => {
    pendingCount.value = 0
    if (admin) {
      countQcmsByStatus('pending')
        .then((count) => (pendingCount.value = count))
        .catch(() => {})
    }
  },
  { immediate: true },
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('astro:after-swap', onSwap)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('astro:after-swap', onSwap)
})
</script>

<template>
  <!-- Onglet de la barre du bas -->
  <a v-if="placement === 'tabbar'" href="/moi/" class="site-tab" :aria-current="inMoi ? 'page' : undefined">
    <span class="site-pill" aria-hidden="true" />
    <span class="site-tab-icon relative">
      <span v-if="user" class="flex size-6 items-center justify-center rounded-full border-2 border-current text-xs leading-none font-extrabold" aria-hidden="true">{{ initial }}</span>
      <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="8.5" r="3.6" />
        <path d="M5 20c.8-3.6 3.5-5.4 7-5.4s6.2 1.8 7 5.4" />
      </svg>
      <span v-if="pendingCount > 0" class="site-tab-badge" :aria-label="`${pendingCount} QCM à valider`">{{ pendingCount }}</span>
    </span>
    Moi
  </a>

  <!-- Bouton et menu du bandeau -->
  <div v-else ref="root" class="relative">
    <button
      type="button"
      class="site-nav-link whitespace-nowrap"
      :aria-current="inMoi ? 'page' : undefined"
      :aria-expanded="open"
      aria-controls="moi-menu"
      @click="open = !open"
    >
      <span class="site-pill" aria-hidden="true" />
      <span class="flex size-8 flex-none items-center justify-center rounded-full border-2 border-line bg-selected text-sm font-extrabold" aria-hidden="true">
        <template v-if="user">{{ initial }}</template>
        <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="8.5" r="3.6" />
          <path d="M5 20c.8-3.6 3.5-5.4 7-5.4s6.2 1.8 7 5.4" />
        </svg>
      </span>
      <span class="max-w-36 truncate">{{ user ? firstName : 'Moi' }}</span>
      <span v-if="pendingCount > 0" class="qcm-chip bg-retry text-retry-ink" :aria-label="`${pendingCount} QCM à valider`">{{ pendingCount }}</span>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>

    <Transition name="site-menu">
      <div v-if="open" id="moi-menu" class="qcm-card absolute top-full right-0 z-50 mt-2 flex w-80 origin-top-right flex-col gap-4 p-4" role="dialog" aria-label="Moi">
        <a href="/moi/" class="site-menu-link rounded-2xl border-2 border-line bg-surface px-3">
          <span class="flex items-center gap-3">
            <span class="flex h-9 min-w-9 items-center justify-center rounded-xl border-2 border-line bg-primary px-1.5 text-sm font-extrabold" aria-hidden="true">{{ level ? LEVEL_LABELS[level] : '?' }}</span>
            {{ level ? 'Mon niveau' : 'Choisir mon niveau' }}
          </span>
          <span aria-hidden="true">→</span>
        </a>
        <MoiSections @done="open = false" />
      </div>
    </Transition>
  </div>
</template>
