<script setup lang="ts">
import { computed } from 'vue'
import { qcmPath } from '../lib/qcmUrl.ts'
import { SUBJECT_LABELS, computeStats, formatRelativeDay, resumableAttempt, type QcmHistoryEntry } from '@qcm/core'
import { QcmStatsDashboard, SUBJECT_HUES, useQcmHistory } from '@qcm/ui'

const { history, clearAttempts } = useQcmHistory()

/** Sur le site, un QCM se relance depuis sa fiche de la bibliothèque. */
function canOpen(entry: QcmHistoryEntry): boolean {
  return !!entry.recordId
}

/** Fiche du QCM dans la bibliothèque (seulement s'il en vient). */
function ficheUrl(entry: QcmHistoryEntry): string | null {
  return entry.recordId ? qcmPath({ id: entry.recordId, title: entry.title }) : null
}

function playUrl(entry: QcmHistoryEntry, resume = false): string {
  return qcmPath({ id: entry.recordId ?? '', title: entry.title }, { play: true, resume })
}

function open(key: string): void {
  const entry = history.value.entries.find((item) => item.key === key)
  if (entry?.recordId) window.location.href = playUrl(entry)
}

function clear(): void {
  if (window.confirm('Effacer tout le suivi enregistré sur cet appareil ?')) clearAttempts()
}

/**
 * En tête de page, pour l'élève : le QCM le plus fragile à relancer tout de suite, et les jours
 * de révision de la semaine. Le tableau détaillé (pour les parents aussi) suit.
 */
const stats = computed(() => computeStats(history.value))
const next = computed(() => stats.value.qcms.find((item) => item.status !== 'acquired' && item.entry.recordId) ?? null)
/** Le QCM à reprendre a un passage pas fini : on repart de là. */
const nextPending = computed(() => (next.value ? resumableAttempt(history.value, next.value.entry.key) : null))
const others = computed(() => stats.value.qcms.filter((item) => item.status !== 'acquired' && item.entry.recordId && item !== next.value).length)
const allAcquired = computed(() => stats.value.qcms.length > 0 && stats.value.qcms.every((item) => item.status === 'acquired'))

function dayLetter(day: number): string {
  return new Date(day).toLocaleDateString('fr-FR', { weekday: 'narrow' }).toLocaleUpperCase('fr')
}
const today = new Date().setHours(0, 0, 0, 0)
</script>

<template>
  <div class="flex flex-col gap-6">
    <div v-if="history.attempts.length > 0" class="grid gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] sm:gap-4">
      <!-- À reprendre maintenant -->
      <section v-if="next" class="site-next qcm-panel" :class="SUBJECT_HUES[next.entry.subject]" aria-labelledby="revisions-next">
        <p class="text-sm font-bold text-[var(--subject-ink)]">À reprendre maintenant · {{ SUBJECT_LABELS[next.entry.subject] }}</p>
        <h2 id="revisions-next" class="text-2xl leading-tight font-extrabold">{{ next.entry.title }}</h2>
        <p class="font-semibold text-ink-soft">
          <template v-if="next.weak.length > 0">{{ next.weak.length === 1 ? '1 question à revoir' : `${next.weak.length} questions à revoir` }} · </template>
          fait {{ formatRelativeDay(next.reference.at) }}
        </p>
        <div class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a :href="playUrl(next.entry, !!nextPending)" class="qcm-block qcm-block-primary no-underline">{{ nextPending ? `Reprendre à la question ${nextPending.questions.length + 1}` : 'Relancer ce QCM' }}</a>
          <a v-if="others > 0" href="#stats-work" class="font-bold">{{ others === 1 ? '+ 1 autre à revoir' : `+ ${others} autres à revoir` }}</a>
        </div>
      </section>
      <section v-else class="site-next qcm-panel" aria-labelledby="revisions-next">
        <h2 id="revisions-next" class="text-2xl leading-tight font-extrabold">{{ allAcquired ? 'Tout est acquis, bravo.' : 'Rien à reprendre pour l\'instant.' }}</h2>
        <p class="font-semibold text-ink-soft">Choisis un nouveau QCM pour continuer à réviser.</p>
        <a href="/bibliotheque/" class="qcm-block qcm-block-primary mt-1 self-start no-underline">Trouver un QCM</a>
      </section>

      <!-- Jours de révision de la semaine -->
      <section class="qcm-panel flex flex-col justify-between gap-3 p-4 sm:p-5" aria-labelledby="revisions-week">
        <div>
          <h2 id="revisions-week" class="text-sm font-bold text-ink-soft">Cette semaine</h2>
          <p class="text-2xl font-extrabold">{{ stats.activeDays === 0 ? 'Pas encore révisé' : stats.activeDays === 1 ? '1 jour de révision' : `${stats.activeDays} jours de révision` }}</p>
        </div>
        <ol class="flex gap-1.5" aria-hidden="true">
          <li v-for="day in stats.week" :key="day.day" class="site-week-day" :class="{ 'site-week-day-on': day.sessions > 0, 'site-week-day-today': day.day === today }">
            {{ dayLetter(day.day) }}
          </li>
        </ol>
      </section>
    </div>

    <QcmStatsDashboard :history="history" :can-open="canOpen" :link-for="ficheUrl" :show-week="false" @open="open" @clear="clear">
      <template #empty>
        <a href="/bibliotheque/" class="qcm-block qcm-block-primary qcm-block-sm no-underline">Choisir un QCM dans la bibliothèque</a>
      </template>
    </QcmStatsDashboard>
  </div>
</template>
