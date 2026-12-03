<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQcmSound, useQcmTheme } from '@qcm/ui'
import { countQcmsByStatus, useAuth } from '../lib/pb.ts'

/**
 * Contenu commun de « Moi » : compte (ou invitation à se connecter), réglages, puis les liens
 * pour les profs et les parents. Utilisé par la page /moi et par le menu du bandeau.
 */
const emit = defineEmits<{ done: []; pending: [count: number] }>()

const { user, loginWithGoogle, logout } = useAuth()
const { muted, toggleMute } = useQcmSound()
const { theme, toggleTheme } = useQcmTheme()

const error = ref('')
const pendingCount = ref(0)
const path = window.location.pathname
const onAdminPage = path.startsWith('/admin')
const onAgentPage = path.startsWith('/agent')
const onEditorPage = path.startsWith('/editeur')

const initial = computed(() => (user.value?.name?.trim()[0] ?? '?').toLocaleUpperCase('fr'))

function login(): void {
  error.value = ''
  // Appel direct dans le clic : la fenêtre Google n'est pas bloquée.
  loginWithGoogle()
    .then(() => emit('done'))
    .catch(() => {
      error.value = 'La connexion n\'a pas abouti.'
    })
}

function signOut(): void {
  logout()
  emit('done')
}

watch(
  () => user.value?.admin === true,
  (admin) => {
    pendingCount.value = 0
    emit('pending', 0)
    if (admin) {
      countQcmsByStatus('pending')
        .then((count) => {
          pendingCount.value = count
          emit('pending', count)
        })
        .catch(() => {})
    }
  },
  { immediate: true },
)
</script>

<template>
  <!-- Compte -->
  <div v-if="user" class="flex items-center gap-3">
    <span class="flex size-11 flex-none items-center justify-center rounded-full border-2 border-line bg-selected text-lg font-extrabold" aria-hidden="true">{{ initial }}</span>
    <span class="flex min-w-0 flex-col">
      <span class="truncate text-lg font-extrabold">{{ user.name || 'Mon compte' }}</span>
      <span class="text-sm font-semibold text-ink-soft">Connecté avec Google</span>
    </span>
  </div>
  <div v-else class="flex flex-col gap-2 rounded-2xl bg-sunken p-4">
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
    <a v-if="user?.admin" href="/admin/" class="site-menu-link" :aria-current="onAdminPage ? 'page' : undefined">
      Modération
      <span v-if="pendingCount > 0" class="qcm-chip bg-retry text-retry-ink">{{ pendingCount }} à valider</span>
      <span v-else aria-hidden="true">→</span>
    </a>
    <a href="/editeur/" class="site-menu-link" :aria-current="onEditorPage ? 'page' : undefined">
      Créer un QCM
      <span aria-hidden="true">→</span>
    </a>
    <a href="/agent/" class="site-menu-link" :aria-current="onAgentPage ? 'page' : undefined">
      Agent IA
      <span v-if="!user" class="text-sm font-semibold whitespace-nowrap text-ink-soft">compte requis</span>
      <span v-else aria-hidden="true">→</span>
    </a>
  </nav>

  <button v-if="user" type="button" class="qcm-text-button self-center" @click="signOut">Se déconnecter</button>
</template>
