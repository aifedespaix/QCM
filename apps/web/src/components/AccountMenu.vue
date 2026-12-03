<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useQcmSound, useQcmTheme } from '@qcm/ui'
import { countQcmsByStatus, useAuth } from '../lib/pb.ts'

/**
 * Menu « Moi » : compte, réglages (sons, thème) et liens pour les profs et les parents (créer, agent IA).
 * Le même contenu sert à l'onglet de la barre du bas (téléphone) et au bouton du bandeau (ordinateur) ;
 * seule la position du panneau change.
 */
const props = defineProps<{ placement: 'tabbar' | 'header' }>()

const { user, loginWithGoogle, logout } = useAuth()
const { muted, toggleMute } = useQcmSound()
const { theme, toggleTheme } = useQcmTheme()

const open = ref(false)
const error = ref('')
const pendingCount = ref(0)
const path = window.location.pathname
const onAdminPage = path.startsWith('/admin')
const onAgentPage = path.startsWith('/agent')
const onEditorPage = path.startsWith('/editeur')
/** Pages rangées sous « Moi » : l'onglet s'allume quand on y est. */
const inMenuPages = onAdminPage || onAgentPage || onEditorPage

const initial = computed(() => (user.value?.name?.trim()[0] ?? '?').toLocaleUpperCase('fr'))
const firstName = computed(() => user.value?.name?.trim().split(/\s+/)[0] || 'Moi')
const panelId = `moi-panel-${props.placement}`

function login(): void {
  error.value = ''
  // Appel direct dans le clic : la fenêtre Google n'est pas bloquée.
  loginWithGoogle()
    .then(() => (open.value = false))
    .catch(() => {
      error.value = 'La connexion n\'a pas abouti.'
    })
}

function signOut(): void {
  logout()
  open.value = false
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false
}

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

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div :class="placement === 'header' ? 'relative' : 'contents'">
    <!-- Onglet de la barre du bas -->
    <button
      v-if="placement === 'tabbar'"
      type="button"
      class="site-tab"
      :class="{ 'site-tab-on': inMenuPages && !open }"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <span class="site-tab-icon relative">
        <span v-if="user" class="flex size-6 items-center justify-center rounded-full border-2 border-current text-xs leading-none font-extrabold" aria-hidden="true">{{ initial }}</span>
        <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="8.5" r="3.6" />
          <path d="M5 20c.8-3.6 3.5-5.4 7-5.4s6.2 1.8 7 5.4" />
        </svg>
        <span v-if="pendingCount > 0" class="site-tab-badge" :aria-label="`${pendingCount} QCM à valider`">{{ pendingCount }}</span>
      </span>
      Moi
    </button>

    <!-- Bouton du bandeau -->
    <button
      v-else
      type="button"
      class="site-nav-link whitespace-nowrap"
      :aria-current="inMenuPages ? 'page' : undefined"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <span class="relative flex size-8 flex-none items-center justify-center rounded-full border-2 border-line bg-selected text-sm font-extrabold" aria-hidden="true">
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

    <template v-if="open">
      <!-- Un appui à côté referme le panneau. -->
      <div class="fixed inset-0 z-40" aria-hidden="true" @click="open = false" />
      <div
        :id="panelId"
        class="qcm-card qcm-enter flex flex-col gap-4 p-4"
        :class="placement === 'tabbar' ? 'site-tab-panel' : 'absolute top-full right-0 z-50 mt-2 w-80'"
        role="dialog"
        aria-label="Moi"
      >
        <!-- Compte -->
        <div v-if="user" class="flex items-center gap-3">
          <span class="flex size-11 flex-none items-center justify-center rounded-full border-2 border-line bg-selected text-lg font-extrabold" aria-hidden="true">{{ initial }}</span>
          <span class="flex min-w-0 flex-col">
            <span class="truncate text-lg font-extrabold">{{ user.name || 'Mon compte' }}</span>
            <span class="text-sm font-semibold text-ink-soft">Connecté avec Google</span>
          </span>
        </div>
        <div v-else class="flex flex-col gap-2 rounded-2xl bg-sunken p-3">
          <p class="font-extrabold">Pas besoin de compte pour réviser</p>
          <p class="text-sm text-ink-soft">Tes révisions restent sur cet appareil. Un compte sert à noter, commenter et proposer un QCM.</p>
          <button type="button" class="qcm-block qcm-block-quiet qcm-block-sm w-full" @click="login">Se connecter avec Google</button>
          <p v-if="error" role="alert" class="text-sm font-semibold text-retry-ink">{{ error }}</p>
        </div>

        <!-- Réglages -->
        <div class="flex flex-col gap-2">
          <p class="site-menu-label">Réglages</p>
          <button type="button" class="qcm-block qcm-block-quiet qcm-block-sm w-full justify-between" :aria-pressed="!muted" @click="toggleMute">
            Sons
            <span class="qcm-chip" :class="muted ? '' : 'bg-correct text-correct-ink'">{{ muted ? 'Coupés' : 'Activés' }}</span>
          </button>
          <button type="button" class="qcm-block qcm-block-quiet qcm-block-sm w-full justify-between" :aria-pressed="theme === 'dark'" @click="toggleTheme">
            Thème
            <span class="qcm-chip">{{ theme === 'dark' ? 'Sombre' : 'Clair' }}</span>
          </button>
        </div>

        <!-- Profs, parents, modération : présents mais discrets. -->
        <nav class="flex flex-col" aria-label="Pour les profs et les parents">
          <p class="site-menu-label mb-1">Pour les profs et les parents</p>
          <a v-if="user?.admin" href="/admin" class="site-menu-link" :aria-current="onAdminPage ? 'page' : undefined">
            Modération
            <span v-if="pendingCount > 0" class="qcm-chip bg-retry text-retry-ink">{{ pendingCount }} à valider</span>
            <span v-else aria-hidden="true">→</span>
          </a>
          <a href="/editeur" class="site-menu-link" :aria-current="onEditorPage ? 'page' : undefined">
            Créer un QCM
            <span aria-hidden="true">→</span>
          </a>
          <a href="/agent" class="site-menu-link" :aria-current="onAgentPage ? 'page' : undefined">
            Agent IA
            <span v-if="!user" class="text-sm font-semibold whitespace-nowrap text-ink-soft">compte requis</span>
            <span v-else aria-hidden="true">→</span>
          </a>
        </nav>

        <button v-if="user" type="button" class="qcm-text-button self-center" @click="signOut">Se déconnecter</button>
      </div>
    </template>
  </div>
</template>
