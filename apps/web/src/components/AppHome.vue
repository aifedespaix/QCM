<script setup lang="ts">
import { qcmPath } from '../lib/qcmUrl.ts'
import { computed, onMounted, ref } from 'vue'
import { LEVEL_LABELS, SUBJECT_LABELS, computeStats, formatRelativeDay, resumableAttempt } from '@qcm/core'
import { useQcmHistory } from '@qcm/ui'
import { loadStoredDraft } from '../lib/draftStore.ts'

/**
 * Raccourcis « reprendre » de l'accueil de l'app installée : brouillon en cours, dernier QCM,
 * QCM à revoir. Tout vient de cet appareil ; rien n'est affiché s'il n'y a rien à reprendre.
 */
const { history } = useQcmHistory()

const draft = ref<{ title: string; questions: number; savedAt: number } | null>(null)

onMounted(async () => {
  try {
    const stored = await loadStoredDraft('new')
    const questions = stored?.data.questions.filter((question) => question.prompt.trim()).length ?? 0
    if (stored && (questions > 0 || stored.data.title.trim())) {
      draft.value = { title: stored.data.title.trim() || 'QCM sans titre', questions, savedAt: stored.savedAt }
    }
  } catch {
    // IndexedDB indisponible (navigation privée) : pas de raccourci, c'est tout.
  }
})

const stats = computed(() => computeStats(history.value))
/** Dernier QCM fait (le plus récent, venu de la bibliothèque), et son passage s'il n'est pas fini. */
const last = computed(() => {
  const entries = new Map(history.value.entries.filter((entry) => entry.recordId).map((entry) => [entry.key, entry]))
  const attempt = [...history.value.attempts].sort((a, b) => b.at - a.at).find((item) => entries.has(item.key))
  if (!attempt) return null
  return { entry: entries.get(attempt.key)!, at: attempt.at, unfinished: resumableAttempt(history.value, attempt.key) }
})
const toReview = computed(() =>
  stats.value.qcms
    .filter((item) => item.status !== 'acquired' && item.entry.recordId && item.entry.key !== last.value?.entry.key)
    .slice(0, 3),
)
const empty = computed(() => !draft.value && !last.value)

function fiche(entry: { recordId?: string; title: string }, options: { play?: boolean; resume?: boolean } = {}): string {
  return qcmPath({ id: entry.recordId ?? '', title: entry.title }, options)
}
</script>

<template>
  <section v-if="!empty" class="flex flex-col gap-4" aria-labelledby="reprendre-titre">
    <h2 id="reprendre-titre" class="text-xl font-extrabold">Reprendre</h2>
    <ul class="flex flex-col gap-3">
      <li v-if="draft">
        <a href="/editeur/" class="qcm-card flex items-center gap-3 bg-selected p-4 no-underline">
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="text-sm font-bold text-ink-soft">Brouillon en cours</span>
            <span class="truncate text-lg font-extrabold">{{ draft.title }}</span>
            <span class="text-sm font-semibold text-ink-soft">
              {{ draft.questions === 1 ? '1 question' : `${draft.questions} questions` }} · {{ formatRelativeDay(draft.savedAt) }}
            </span>
          </span>
          <span class="qcm-chip flex-none bg-surface">Continuer</span>
        </a>
      </li>
      <!-- Dernier QCM : « Reprendre » là où il s'est arrêté s'il n'est pas fini, sinon « Recommencer ». -->
      <li v-if="last" class="qcm-card flex flex-col gap-3 p-4">
        <span class="flex min-w-0 flex-col">
          <span class="text-sm font-bold text-ink-soft">
            <template v-if="last.unfinished">En cours · question {{ last.unfinished.questions.length + 1 }} sur {{ last.unfinished.total }}</template>
            <template v-else>Dernier QCM</template>
            · {{ formatRelativeDay(last.at) }}
          </span>
          <a :href="fiche(last.entry)" class="truncate text-lg font-extrabold no-underline hover:underline">{{ last.entry.title }}</a>
          <span class="text-sm font-semibold text-ink-soft">
            {{ SUBJECT_LABELS[last.entry.subject] }} · {{ LEVEL_LABELS[last.entry.level] }}
          </span>
        </span>
        <span class="flex gap-2">
          <a v-if="last.unfinished" :href="fiche(last.entry, { resume: true })" class="qcm-block qcm-block-primary qcm-block-sm flex-1 justify-center no-underline">Reprendre</a>
          <a :href="fiche(last.entry, { play: true })" class="qcm-block qcm-block-sm flex-1 justify-center no-underline" :class="last.unfinished ? 'qcm-block-quiet' : 'qcm-block-primary'">
            {{ last.unfinished ? 'Recommencer' : 'Refaire ce QCM' }}
          </a>
        </span>
      </li>
    </ul>

    <div v-if="toReview.length > 0" class="flex flex-col">
      <h3 class="mb-1 text-base font-extrabold">À revoir</h3>
      <ul class="flex flex-col">
        <li v-for="item in toReview" :key="item.entry.key" class="border-t-[1.5px] border-line-soft first:border-t-0">
          <a :href="fiche(item.entry)" class="flex min-h-12 items-center justify-between gap-3 py-2 no-underline">
            <span class="min-w-0 truncate font-bold">{{ item.entry.title }}</span>
            <span class="text-sm font-semibold whitespace-nowrap text-ink-soft">{{ item.counts.first }}/{{ item.counts.seen }} du 1<sup>er</sup> coup</span>
          </a>
        </li>
      </ul>
    </div>
  </section>
</template>
