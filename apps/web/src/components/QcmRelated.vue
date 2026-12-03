<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { SUBJECT_LABELS, qcmLevels } from '@qcm/core'
import { QcmSubjectBand, SUBJECT_HUES } from '@qcm/ui'
import { listQcms, type QcmRecord } from '../lib/pb.ts'
import { libraryHref } from '../lib/libraryQuery.ts'
import { qcmPath } from '../lib/qcmUrl.ts'
import { questionCountLabel } from '../lib/subjects.ts'

/**
 * Bas de la fiche : d'autres QCM à faire ensuite. Même chapitre d'abord, puis même niveau, puis le
 * reste de la matière. Rien n'est affiché si la bibliothèque ne répond pas ou n'a rien d'autre.
 */
const props = defineProps<{ record: QcmRecord }>()
const COUNT = 4

const items = ref<QcmRecord[]>([])

onMounted(async () => {
  const current = props.record
  try {
    const { items: list } = await listQcms({ subject: current.subject })
    const rank = (item: QcmRecord) => (item.chapter === current.chapter ? 0 : qcmLevels(item).some((level) => qcmLevels(current).includes(level)) ? 1 : 2)
    items.value = list
      .filter((item) => item.id !== current.id)
      .map((item, index) => ({ item, index }))
      .sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index)
      .slice(0, COUNT)
      .map(({ item }) => item)
  } catch {
    items.value = []
  }
})
</script>

<template>
  <section v-if="items.length > 0" class="mt-4 flex flex-col gap-4" aria-labelledby="related-title">
    <div class="flex items-baseline justify-between gap-4">
      <h2 id="related-title" class="text-xl font-extrabold sm:text-2xl">Pour continuer en {{ SUBJECT_LABELS[record.subject] }}</h2>
      <a :href="libraryHref({ subject: record.subject })" class="hidden font-bold whitespace-nowrap sm:inline">Tout voir</a>
    </div>
    <ul class="grid gap-3 sm:grid-cols-2 sm:gap-4">
      <li
        v-for="item in items"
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
