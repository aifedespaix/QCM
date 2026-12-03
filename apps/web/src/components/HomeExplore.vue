<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { LEVEL_LABELS, SUBJECT_LABELS, type Level, type Subject } from '@qcm/core'
import { SUBJECT_HUES, SUBJECT_MARKS } from '@qcm/ui'
import { libraryParams } from '../lib/libraryQuery.ts'
import { STUDENT_LEVELS, useStudentLevel } from '../lib/studentLevel.ts'

/**
 * Haut de l'accueil : recherche, classe de l'élève et matières.
 * Rendu sur le serveur (liens et formulaire marchent sans code) ; une fois dans le navigateur,
 * la classe retenue sur l'appareil s'ajoute à la recherche et aux liens des matières.
 */
const SUBJECTS: Subject[] = ['maths', 'francais', 'histoire-geo', 'svt', 'physique-chimie', 'anglais', 'technologie']
const tiles = SUBJECTS.map((subject) => ({ subject, mark: SUBJECT_MARKS[subject] }))

const { level: storedLevel, setLevel } = useStudentLevel()
// Vide au premier rendu (comme sur le serveur), puis la classe retenue : pas d'écart à l'hydratation.
const level = ref<Level | ''>('')
onMounted(() => (level.value = storedLevel.value))
watch(storedLevel, (value) => (level.value = value))

/** Vrai après un choix de classe : les tuiles réapparaissent en cascade (pas au chargement). */
const cascade = ref(false)

function pick(option: Level): void {
  cascade.value = true
  setLevel(level.value === option ? '' : option)
}

function libraryHref(subject: Subject | ''): string {
  const query = libraryParams({ subject, level: level.value }).toString()
  return `/bibliotheque/${query ? `?${query}` : ''}`
}

const allHref = computed(() => libraryHref(''))
</script>

<template>
  <div class="flex flex-col gap-12 sm:gap-16">
    <section class="flex flex-col items-center gap-5 pt-2 text-center sm:pt-10" aria-labelledby="accueil-titre">
      <h1 id="accueil-titre" class="max-w-3xl text-4xl leading-[1.08] font-extrabold sm:text-6xl">Qu'est-ce qu'on révise aujourd'hui&nbsp;?</h1>
      <p class="max-w-xl text-lg text-ink-soft sm:text-xl">Des QCM gratuits, une question à la fois, avec une explication après chaque réponse.</p>

      <form action="/bibliotheque/" method="get" role="search" class="site-search mt-2 w-full max-w-2xl">
        <svg class="flex-none text-ink-soft" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
        <label for="accueil-recherche" class="sr-only">Chercher un chapitre ou une notion</label>
        <input id="accueil-recherche" name="q" type="search" maxlength="100" placeholder="Ex. les fractions" class="site-search-input" />
        <input v-if="level" type="hidden" name="niveau" :value="level" />
        <button type="submit" class="qcm-block qcm-block-primary qcm-block-sm flex-none">Chercher</button>
      </form>

      <div class="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Ma classe">
        <span class="mr-1 text-sm font-bold text-ink-soft">Ma classe :</span>
        <button
          v-for="option in STUDENT_LEVELS"
          :key="option"
          type="button"
          class="site-level-chip"
          :aria-pressed="level === option"
          @click="pick(option)"
        >
          {{ LEVEL_LABELS[option] }}
        </button>
      </div>
    </section>

    <!-- « Reprendre » (historique de cet appareil), entre la recherche et les matières. -->
    <slot />

    <section aria-labelledby="matieres-titre">
      <div class="mb-4 flex items-baseline justify-between gap-4">
        <h2 id="matieres-titre" class="text-2xl font-extrabold sm:text-3xl">
          Par matière<span v-if="level" class="text-ink-soft"> · {{ LEVEL_LABELS[level] }}</span>
        </h2>
        <a :href="allHref" class="hidden font-bold whitespace-nowrap sm:inline">Toutes les matières</a>
      </div>
      <ul :key="cascade ? level || 'toutes' : 'initial'" class="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4" :class="{ 'site-cascade': cascade }">
        <li v-for="({ subject, mark }, index) in tiles" :key="subject" :style="{ '--i': index }">
          <a :href="libraryHref(subject)" class="site-subject-tile" :class="SUBJECT_HUES[subject]">
            <span class="site-subject-mark" aria-hidden="true">
              <svg v-if="'path' in mark" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path :d="mark.path" />
              </svg>
              <span v-else class="text-sm font-extrabold">{{ mark.text }}</span>
            </span>
            {{ SUBJECT_LABELS[subject] }}
          </a>
        </li>
        <li :style="{ '--i': tiles.length }">
          <a :href="allHref" class="site-subject-tile site-subject-tile-all">
            <span class="site-subject-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </span>
            Toutes les matières
          </a>
        </li>
      </ul>
    </section>
  </div>
</template>
