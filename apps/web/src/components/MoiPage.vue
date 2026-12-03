<script setup lang="ts">
import { LEVEL_LABELS } from '@qcm/core'
import { STUDENT_LEVELS, useStudentLevel } from '../lib/studentLevel.ts'
import MoiSections from './MoiSections.vue'

/** Page « Moi » : le niveau de l'élève en premier, puis compte, réglages et liens pour les adultes. */
const { level, setLevel } = useStudentLevel()
</script>

<template>
  <div class="mx-auto flex w-full max-w-xl flex-col gap-6">
    <section class="qcm-card flex flex-col gap-4 p-4 sm:p-5" aria-labelledby="niveau-titre">
      <div class="flex items-center gap-4">
        <span class="flex h-14 min-w-14 flex-none items-center justify-center rounded-2xl border-2 border-line bg-primary px-2 text-lg font-extrabold" aria-hidden="true">
          {{ level ? LEVEL_LABELS[level] : '?' }}
        </span>
        <div class="min-w-0">
          <h2 id="niveau-titre" class="text-lg font-extrabold">Mon niveau</h2>
          <p class="text-sm text-ink-soft">{{ level ? 'Les QCM de ton niveau passent en premier.' : 'Choisis ta classe : on te montrera d\'abord les QCM qui te concernent.' }}</p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Choisir mon niveau">
        <button
          v-for="option in STUDENT_LEVELS"
          :key="option"
          type="button"
          class="min-h-11 rounded-full border-2 px-4 font-bold transition-colors"
          :class="level === option ? 'border-line bg-ink text-bg' : 'border-line-soft bg-surface hover:border-line'"
          :aria-pressed="level === option"
          @click="setLevel(level === option ? '' : option)"
        >
          {{ LEVEL_LABELS[option] }}
        </button>
      </div>
      <p class="text-sm text-ink-soft">Gardé sur cet appareil. Touche ton niveau à nouveau pour l'enlever.</p>
    </section>

    <div class="flex flex-col gap-6">
      <MoiSections />
    </div>
  </div>
</template>
