<script setup lang="ts">
import { computed } from 'vue'
import { DIFFICULTY_DESCRIPTIONS, DIFFICULTY_LABELS, LEVEL_LABELS, SUBJECT_LABELS, type QcmMeta, levelsLabel } from '@qcm/core'

const props = defineProps<{
  meta: QcmMeta
  questionCount: number
  hasImages: boolean
  /** Affiche le rappel de la touche Entrée. */
  showKeys?: boolean
}>()

const emit = defineEmits<{ start: [] }>()

interface Fact {
  label: string
  value: string
  /** Précision affichée sous la valeur. */
  detail?: string
  wide?: boolean
}

const facts = computed<Fact[]>(() => [
  { label: 'Chapitre', value: props.meta.chapter, wide: true },
  { label: 'Matière', value: SUBJECT_LABELS[props.meta.subject] },
  { label: 'Niveau', value: levelsLabel(props.meta) },
  { label: 'Questions', value: props.questionCount === 1 ? '1 question' : `${props.questionCount} questions` },
  { label: 'Images', value: props.hasImages ? 'Avec images' : 'Sans image' },
  // Le type de travail, décrit sans jugement : l'élève sait ce qui l'attend.
  ...(props.meta.difficulty
    ? [{ label: 'Difficulté', value: DIFFICULTY_LABELS[props.meta.difficulty], detail: DIFFICULTY_DESCRIPTIONS[props.meta.difficulty], wide: true }]
    : []),
])
</script>

<template>
  <section class="qcm-card mx-auto flex w-full max-w-2xl flex-col gap-4 p-5 sm:gap-6 sm:p-8" aria-labelledby="qcm-intro-title">
    <h1 id="qcm-intro-title" class="text-2xl leading-tight font-extrabold text-ink sm:text-3xl">{{ meta.title }}</h1>
    <p v-if="meta.description" class="text-ink-soft">{{ meta.description }}</p>

    <dl class="grid grid-cols-2 gap-2.5 sm:gap-3">
      <div
        v-for="fact in facts"
        :key="fact.label"
        class="rounded-2xl border-2 border-line bg-bg px-3.5 py-2 sm:px-4 sm:py-3"
        :class="fact.wide ? 'col-span-2' : ''"
      >
        <dt class="text-sm font-semibold text-ink-soft">{{ fact.label }}</dt>
        <dd class="font-bold text-ink sm:text-lg">
          {{ fact.value }}
          <span v-if="fact.detail" class="block text-sm font-semibold text-ink-soft sm:text-base">{{ fact.detail }}</span>
        </dd>
      </div>
    </dl>

    <button type="button" class="qcm-block qcm-block-primary w-full text-xl" @click="emit('start')">
      Commencer
      <span v-if="showKeys" class="qcm-key hidden sm:inline-flex" aria-hidden="true">Entrée</span>
    </button>
  </section>
</template>
