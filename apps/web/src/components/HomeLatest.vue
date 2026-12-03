<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { LEVEL_LABELS, type Level } from '@qcm/core'
import { QcmSubjectBand, SUBJECT_HUES } from '@qcm/ui'
import { listQcms, type QcmRecord } from '../lib/pb.ts'
import { qcmPath } from '../lib/qcmUrl.ts'
import { questionCountLabel } from '../lib/subjects.ts'
import { useStudentLevel } from '../lib/studentLevel.ts'

/**
 * « Nouveautés » de l'accueil : les derniers QCM publiés, de la classe de l'élève s'il l'a choisie
 * (complétés par les autres classes s'il y en a trop peu). Rien n'est affiché si la bibliothèque
 * ne répond pas : l'accueil reste utilisable.
 */
const COUNT = 4

const { level } = useStudentLevel()
const items = ref<QcmRecord[]>([])
const state = ref<'loading' | 'ready' | 'failed'>('loading')
const shownLevel = ref<Level | ''>('')

async function load(): Promise<void> {
  const current = level.value
  try {
    const mine = current ? (await listQcms({ level: current, sort: 'recent' })).items.slice(0, COUNT) : []
    let list = mine
    if (list.length < COUNT) {
      const others = (await listQcms({ sort: 'recent' })).items.filter((item) => !list.some((own) => own.id === item.id))
      list = [...list, ...others].slice(0, COUNT)
    }
    items.value = list
    shownLevel.value = mine.length > 0 ? current : ''
    state.value = 'ready'
  } catch {
    state.value = 'failed'
  }
}

onMounted(load)
watch(level, load)
</script>

<template>
  <section v-if="state !== 'failed' && !(state === 'ready' && items.length === 0)" aria-labelledby="nouveautes-titre">
    <div class="mb-4 flex items-baseline justify-between gap-4">
      <h2 id="nouveautes-titre" class="text-2xl font-extrabold sm:text-3xl">
        Nouveautés<span v-if="shownLevel" class="text-ink-soft"> · {{ LEVEL_LABELS[shownLevel] }}</span>
      </h2>
      <a href="/bibliotheque/" class="font-bold whitespace-nowrap">Toute la bibliothèque</a>
    </div>
    <ul class="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4" :aria-busy="state === 'loading'">
      <template v-if="state === 'loading'">
        <li v-for="index in COUNT" :key="index" class="qcm-skeleton h-36 rounded-2xl" aria-hidden="true" />
      </template>
      <li
        v-for="item in items"
        v-else
        :key="item.id"
        class="qcm-panel group relative flex flex-col overflow-hidden hover:-translate-y-0.5 focus-within:-translate-y-0.5"
        :class="SUBJECT_HUES[item.subject]"
      >
        <QcmSubjectBand :subject="item.subject" :level="item.level" :levels="item.levels" />
        <div class="flex flex-1 flex-col gap-1 p-3.5 pt-3">
          <h3 class="line-clamp-2 text-base leading-snug font-extrabold sm:text-lg">
            <a :href="qcmPath(item)" class="no-underline after:absolute after:inset-0 group-hover:underline">{{ item.title }}</a>
          </h3>
          <p class="truncate text-sm font-medium text-ink-soft">{{ item.chapter }}</p>
          <p class="mt-auto pt-1 text-xs font-bold text-ink-soft">{{ questionCountLabel(item.question_count) }}</p>
        </div>
      </li>
    </ul>
  </section>
</template>
