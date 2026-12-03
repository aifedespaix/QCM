<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { DIFFICULTIES, DIFFICULTY_LABELS, DIFFICULTY_DESCRIPTIONS, LEVELS, LEVEL_LABELS, SUBJECTS, SUBJECT_LABELS, type Difficulty, type Level, type Subject } from '@qcm/core'
import { downloadQcm, listQcms, useAuth, type QcmRecord, type QcmSort } from '../lib/pb.ts'
import { defaultLibraryState, libraryHeading, libraryHref, SORT_LABELS, type LibraryState } from '../lib/libraryQuery.ts'
import { qcmPath } from '../lib/qcmUrl.ts'
import { useSlowFlag } from '../lib/loading.ts'
import UiIcon from './UiIcon.vue'
import LibraryFinder from './LibraryFinder.vue'
import { QcmSubjectBand, SUBJECT_HUES } from '@qcm/ui'
import { isRecent, longDate, questionCountLabel, shortDate } from '../lib/subjects.ts'
import { useStudentLevel } from '../lib/studentLevel.ts'

/**
 * Bibliothèque. La première page arrive rendue par le serveur (`initial`) : rien à attendre à
 * l'ouverture. Les recherches suivantes passent par le navigateur et mettent l'adresse à jour.
 */
const props = defineProps<{
  /** Filtres lus dans l'adresse par le serveur. */
  query?: LibraryState
  /** Résultats rendus par le serveur ; absents si PocketBase n'a pas répondu ou pour « Mes QCM ». */
  initial?: { items: QcmRecord[]; page: number; totalPages: number; totalItems: number } | null
}>()

const STATUS_CHIPS: Record<QcmRecord['status'], { label: string; tone: string }> = {
  pending: { label: 'En attente de validation', tone: 'bg-retry text-retry-ink' },
  published: { label: 'Publié', tone: 'bg-correct text-correct-ink' },
  hidden: { label: 'Masqué', tone: 'bg-sunken' },
}

const start = props.query ?? defaultLibraryState()
const { user } = useAuth()
const filters = reactive<{ search: string; subject: Subject | ''; level: Level | ''; difficulty: Difficulty | ''; chapter: string; sort: QcmSort; mine: boolean }>({
  search: start.search,
  subject: start.subject,
  level: start.level,
  difficulty: start.difficulty,
  chapter: start.chapter,
  sort: start.sort,
  // `/bibliotheque?mes=1` ouvre directement « Mes QCM ».
  mine: start.mine,
})
/** « Mes QCM » n'a de sens que connecté. */
const mineActive = computed(() => filters.mine && !!user.value)
const items = ref<QcmRecord[]>(props.initial?.items ?? [])
const page = ref(props.initial?.page ?? start.page)
const totalPages = ref(props.initial?.totalPages ?? 1)
const totalItems = ref(props.initial?.totalItems ?? 0)
const state = ref<'loading' | 'ready' | 'error'>(props.initial && !start.mine ? 'ready' : 'loading')
/** Une recherche est en cours alors que des résultats sont affichés (pas de squelette, la liste reste). */
const refreshing = ref(false)
/** La dernière recherche a échoué alors qu'une liste était affichée : elle reste, avec un message. */
const refreshError = ref(false)
/** Nouvel essai après une erreur : le message reste en place (pas d'aller-retour avec le squelette). */
const retrying = ref(false)
/** Chargement plus long que d'habitude : on le dit, au lieu de laisser le squelette muet. */
const slow = useSlowFlag(computed(() => state.value === 'loading' || refreshing.value || retrying.value))
const countLabel = computed(() => (totalItems.value === 1 ? '1 QCM' : `${totalItems.value} QCM`))
const filtered = computed(() => !!(filters.search.trim() || filters.subject || filters.level || filters.difficulty || filters.chapter))
let debounce: ReturnType<typeof setTimeout> | undefined

/** Assistant de recherche (matière puis chapitre). */
const finderOpen = ref(false)

function applyFinder(choice: { subject: Subject | ''; chapter: string; level: Level | ''; difficulty: Difficulty | '' }): void {
  Object.assign(filters, choice)
  finderOpen.value = false
  window.scrollTo({ top: 0 })
}

/** Grand écran : les matières principales d'abord (comme sur l'accueil), les autres derrière « Plus ». */
const MAIN_SUBJECTS: readonly Subject[] = ['maths', 'francais', 'histoire-geo', 'svt', 'physique-chimie', 'anglais', 'technologie']
const subjectOrder = [...MAIN_SUBJECTS, ...SUBJECTS.filter((subject) => !MAIN_SUBJECTS.includes(subject))]
const moreSubjects = ref(!!start.subject && !MAIN_SUBJECTS.includes(start.subject))

/** Puce de matière : changer de matière efface le chapitre, qui n'existe plus dans la nouvelle. */
function pickSubject(subject: Subject | ''): void {
  filters.subject = subject
  filters.chapter = ''
}

/** Classe retenue sur cet appareil (« Moi ») : proposée en un geste, jamais imposée. */
const { level: storedLevel } = useStudentLevel()
const studentLevel = ref<Level | ''>('')
onMounted(() => (studentLevel.value = storedLevel.value))

/** Filtres réglés par l'assistant (la matière a ses puces, toujours visibles). */
const finderCount = computed(() => [filters.chapter, filters.level, filters.difficulty].filter(Boolean).length)

/** Filtres actifs, retirables d'un geste sous la recherche. */
const removableFilters = computed(() =>
  [
    filters.chapter && { key: 'chapter', label: `Chapitre : ${filters.chapter}`, clear: () => (filters.chapter = '') },
    filters.level && { key: 'level', label: LEVEL_LABELS[filters.level], clear: () => (filters.level = '') },
    filters.difficulty && { key: 'difficulty', label: DIFFICULTY_LABELS[filters.difficulty], clear: () => (filters.difficulty = '') },
    filters.sort !== 'recent' && { key: 'sort', label: SORT_LABELS[filters.sort], clear: () => (filters.sort = 'recent') },
  ].filter((chip): chip is { key: string; label: string; clear: () => string } => !!chip),
)
/** Titre de la page : suit la matière et le niveau choisis (même texte que celui rendu par le serveur). */
const heading = computed(() => libraryHeading(filters.subject, filters.level))

/** Adresse d'une page de résultats (liens de pagination, lisibles sans JavaScript et par les moteurs). */
function pageHref(target: number): string {
  return libraryHref({ ...filters, mine: mineActive.value, page: target })
}

/** Lance la recherche tout de suite et range le clavier. */
function submit(): void {
  clearTimeout(debounce)
  page.value = 1
  void load()
  if (document.activeElement instanceof HTMLElement && document.activeElement.closest('[data-search-dock]')) document.activeElement.blur()
}

const AUTO_RETRY_DELAYS_MS = [2000, 5000, 10000]
let autoRetryTimer: ReturnType<typeof setTimeout> | undefined
let autoRetries = 0

/** L'adresse suit la recherche affichée (partage, favori, retour arrière, rechargement). */
function syncUrl(): void {
  const target = pageHref(page.value)
  if (window.location.pathname + window.location.search !== target) window.history.replaceState(window.history.state, '', target)
}

let loadId = 0
async function load(): Promise<void> {
  // Une réponse tardive d'une ancienne requête ne doit pas écraser la plus récente.
  const id = ++loadId
  clearTimeout(autoRetryTimer)
  syncUrl()
  // Des résultats sont à l'écran : ils restent visibles pendant la recherche. Après une erreur, le
  // message reste affiché pendant le nouvel essai. Sinon, squelette.
  // On n'affiche jamais « la bibliothèque est vide » avant une vraie réponse du serveur.
  if (state.value === 'ready') refreshing.value = true
  else if (state.value === 'error') retrying.value = true
  else state.value = 'loading'
  try {
    const { mine: _mine, ...query } = filters
    const result = await listQcms({ ...query, page: page.value, ...(mineActive.value && user.value ? { owner: user.value.id } : {}) })
    if (id !== loadId) return
    items.value = result.items
    totalPages.value = Math.max(1, result.totalPages)
    totalItems.value = result.totalItems
    state.value = 'ready'
    refreshing.value = false
    retrying.value = false
    refreshError.value = false
    autoRetries = 0
  } catch {
    if (id !== loadId) return
    refreshing.value = false
    retrying.value = false
    // Une liste est affichée : on la garde (atténuée) avec un message, plutôt que de tout effacer.
    if (state.value === 'ready') refreshError.value = true
    else state.value = 'error'
    // On réessaie seul quelques fois avant de laisser la main au bouton « Réessayer ».
    const delay = AUTO_RETRY_DELAYS_MS[autoRetries++]
    if (delay !== undefined) autoRetryTimer = setTimeout(() => void load(), delay)
  }
}

/** Bouton « Réessayer » : repart avec toute la série d'essais automatiques. */
function retryNow(): void {
  autoRetries = 0
  void load()
}

function goTo(target: number): void {
  page.value = Math.min(Math.max(1, target), totalPages.value)
  void load()
  window.scrollTo({ top: 0 })
}

function resetFilters(): void {
  Object.assign(filters, { search: '', subject: '', level: '', difficulty: '', chapter: '', sort: 'recent' })
}

watch(
  () => [filters.search, filters.subject, filters.level, filters.difficulty, filters.chapter, filters.sort],
  () => {
    clearTimeout(debounce)
    debounce = setTimeout(() => {
      page.value = 1
      void load()
    }, 300)
  },
)

// Premier affichage (le compte est alors connu) puis connexion, déconnexion ou bascule « Mes QCM ».
// Les résultats rendus par le serveur ne sont rechargés que s'ils ne conviennent pas.
const mounted = ref(false)
watch(
  () => (mounted.value ? `${mineActive.value}:${user.value?.id ?? ''}` : null),
  (key, previous) => {
    if (key === null) return
    // Premier passage : les résultats du serveur conviennent, sauf pour « Mes QCM ».
    if (previous === null && state.value === 'ready' && !mineActive.value) return
    if (previous !== null) page.value = 1
    void load()
  },
)

// Retour du réseau après une erreur : on recharge la liste sans attendre un clic.
function onOnline(): void {
  if (state.value === 'error' || refreshError.value) retryNow()
}

// Retour sur l'onglet ou page restaurée depuis le cache du navigateur : une requête a pu être
// suspendue en arrière-plan. Si la liste n'est pas là, on relance.
function onWake(): void {
  if (document.visibilityState === 'visible' && (state.value === 'error' || refreshError.value) && !retrying.value && !refreshing.value) retryNow()
}

/** Page restaurée depuis le cache du navigateur en plein chargement : la requête a été coupée. */
function onPageShow(event: PageTransitionEvent): void {
  if (event.persisted && state.value === 'loading') retryNow()
  else onWake()
}

onMounted(() => {
  window.addEventListener('online', onOnline)
  window.addEventListener('pageshow', onPageShow)
  document.addEventListener('visibilitychange', onWake)
  mounted.value = true
})
onBeforeUnmount(() => {
  window.removeEventListener('online', onOnline)
  window.removeEventListener('pageshow', onPageShow)
  document.removeEventListener('visibilitychange', onWake)
  clearTimeout(autoRetryTimer)
  clearTimeout(debounce)
})
</script>

<template>
  <div class="flex flex-col gap-5">
    <header>
      <h1 class="text-3xl font-extrabold sm:text-4xl">{{ heading }}</h1>
      <p class="mt-1 text-lg text-ink-soft">Des QCM relus avant publication, à faire en ligne ou à télécharger.</p>
    </header>
    <LibraryFinder :open="finderOpen" :level="filters.level" :difficulty="filters.difficulty" :subject="filters.subject" :chapter="filters.chapter" @close="finderOpen = false" @apply="applyFinder" />

    <!--
      Recherche, collée sous l'en-tête pendant le défilement. Grand écran : niveau, difficulté et tri à
      côté. Ailleurs : un bouton « Filtres » ouvre l'assistant (niveau, difficulté, chapitre).
    -->
    <form class="site-library-bar" role="search" aria-label="Rechercher dans la bibliothèque" data-search-dock @submit.prevent="submit">
      <div class="site-library-search">
        <UiIcon name="search" class="text-ink-soft" />
        <label class="sr-only" for="lib-search">Rechercher</label>
        <input id="lib-search" v-model="filters.search" class="site-search-input" type="search" enterkeyhint="search" placeholder="Titre, chapitre, mot…" />
      </div>
      <label class="sr-only" for="lib-level">Niveau</label>
      <select id="lib-level" v-model="filters.level" class="qcm-field hidden w-auto flex-none lg:block">
        <option value="">Tous les niveaux</option>
        <option v-for="level in LEVELS" :key="level" :value="level">{{ LEVEL_LABELS[level] }}</option>
      </select>
      <label class="sr-only" for="lib-difficulty">Difficulté</label>
      <select id="lib-difficulty" v-model="filters.difficulty" class="qcm-field hidden w-auto flex-none lg:block">
        <option value="">Toute difficulté</option>
        <option v-for="difficulty in DIFFICULTIES" :key="difficulty" :value="difficulty">{{ DIFFICULTY_LABELS[difficulty] }}</option>
      </select>
      <label class="sr-only" for="lib-sort">Trier par</label>
      <select id="lib-sort" v-model="filters.sort" class="qcm-field hidden w-auto flex-none lg:block">
        <option v-for="(label, value) in SORT_LABELS" :key="value" :value="value">Trier : {{ label.charAt(0).toLocaleLowerCase('fr') + label.slice(1) }}</option>
      </select>
      <button
        type="button"
        class="site-filter-button"
        aria-haspopup="dialog"
        :aria-label="finderCount > 0 ? `Filtres, ${finderCount} actif${finderCount > 1 ? 's' : ''}` : 'Filtres'"
        @click="finderOpen = true"
      >
        <UiIcon name="sliders" :size="20" />
        <span class="hidden sm:inline lg:hidden">Filtres</span>
        <span class="hidden lg:inline">Chapitres</span>
        <span v-if="finderCount > 0" class="site-filter-count" aria-hidden="true">{{ finderCount }}</span>
      </button>
    </form>

    <!-- Matières : une rangée de puces qui défile au doigt (téléphone) ou passe à la ligne (grand écran). -->
    <div class="site-subject-chips" role="group" aria-label="Matière">
      <button type="button" class="site-subject-chip" :aria-pressed="!filters.subject" @click="pickSubject('')">Toutes</button>
      <button
        v-for="subject in subjectOrder"
        :key="subject"
        type="button"
        class="site-subject-chip"
        :class="[SUBJECT_HUES[subject], { 'lg:hidden': !moreSubjects && !MAIN_SUBJECTS.includes(subject) && filters.subject !== subject }]"
        :aria-pressed="filters.subject === subject"
        @click="pickSubject(subject)"
      >
        <span class="site-subject-dot" aria-hidden="true" />{{ SUBJECT_LABELS[subject] }}
      </button>
      <button type="button" class="site-subject-chip hidden lg:inline-flex" :aria-expanded="moreSubjects" @click="moreSubjects = !moreSubjects">
        {{ moreSubjects ? 'Moins' : `Plus (${subjectOrder.length - MAIN_SUBJECTS.length})` }}
      </button>
    </div>

    <!-- Place réservée dès le HTML quand un compte est enregistré sur l'appareil : la liste ne saute pas à l'arrivée du bouton. -->
    <div class="site-auth-slot">
    <div v-if="user" role="radiogroup" aria-label="QCM affichés" class="inline-flex h-[3.25rem] gap-1 rounded-2xl bg-sunken p-1">
      <button
        v-for="option in [
          { mine: false, label: 'Toute la bibliothèque' },
          { mine: true, label: 'Mes QCM' },
        ]"
        :key="option.label"
        type="button"
        role="radio"
        :aria-checked="filters.mine === option.mine"
        class="inline-flex h-11 cursor-pointer items-center rounded-xl border-2 px-4 font-bold whitespace-nowrap"
        :class="filters.mine === option.mine ? 'border-line bg-surface shadow-block-sm' : 'border-transparent text-ink-soft hover:text-ink'"
        @click="filters.mine = option.mine"
      >
        {{ option.label }}
      </button>
    </div>
    </div>

    <!-- Ligne du compteur : toujours à la même place (squelette, « Recherche… », nombre de QCM). -->
    <div v-if="state !== 'error' && !(state === 'ready' && items.length === 0)" class="flex min-h-8 flex-wrap items-center gap-2">
      <p class="text-base font-bold text-ink-soft" role="status" aria-live="polite">
        <template v-if="state === 'loading'">
          <span v-if="slow">Le chargement prend plus de temps que d'habitude…</span>
          <template v-else>
            <span class="qcm-skeleton inline-block h-5 w-20 align-middle" aria-hidden="true" />
            <span class="sr-only">Chargement de la bibliothèque…</span>
          </template>
        </template>
        <template v-else-if="refreshing">{{ slow ? 'Recherche… ça prend plus de temps que d\'habitude.' : 'Recherche…' }}</template>
        <template v-else>{{ countLabel }}</template>
      </p>
      <template v-if="state === 'ready'">
        <button v-for="chip in removableFilters" :key="chip.key" type="button" class="qcm-chip max-w-full cursor-pointer" :title="`Retirer « ${chip.label} »`" @click="chip.clear()">
          <span class="truncate">{{ chip.label }}</span> <span aria-hidden="true">×</span><span class="sr-only">Retirer ce filtre</span>
        </button>
        <button v-if="studentLevel && !filters.level && !mineActive" type="button" class="site-level-chip" @click="filters.level = studentLevel">
          + Ma classe ({{ LEVEL_LABELS[studentLevel] }})
        </button>
      </template>
    </div>

    <!-- Squelette : mêmes dimensions qu'une carte, la liste prend sa place sans décaler la page. -->
    <ul v-if="state === 'loading'" class="qcm-library-grid" aria-hidden="true">
      <li v-for="n in 12" :key="n" class="qcm-panel flex flex-col overflow-hidden">
        <div class="qcm-skeleton h-[2.6rem] flex-none rounded-none" />
        <div class="flex flex-col gap-2 p-3.5 pt-3">
          <div class="qcm-skeleton h-5 w-11/12" />
          <div class="qcm-skeleton h-5 w-2/3" />
          <div class="qcm-skeleton h-4 w-1/2" />
          <div class="qcm-skeleton h-3.5 w-2/5" />
          <div class="mt-1.5 flex items-center gap-2">
            <div class="qcm-skeleton h-7 w-16" />
            <div class="qcm-skeleton h-7 w-10" />
            <span class="flex-1" />
            <div class="qcm-skeleton size-10 rounded-full" />
          </div>
        </div>
      </li>
    </ul>

    <div v-else-if="state === 'error'" role="alert" class="qcm-note qcm-note-retry flex flex-wrap items-center justify-between gap-3 text-lg">
      <span>
        La bibliothèque ne répond pas pour le moment.
        <span class="block text-base font-semibold">{{ retrying ? 'Nouvel essai en cours…' : 'Un nouvel essai est fait tout seul dans un instant, ou tu peux réessayer.' }}</span>
      </span>
      <button type="button" class="qcm-block qcm-block-quiet qcm-block-sm" :disabled="retrying" @click="retryNow">{{ retrying ? 'Chargement…' : 'Réessayer' }}</button>
    </div>

    <div v-else-if="items.length === 0" class="qcm-panel flex flex-col items-center gap-4 p-10 text-center">
      <p class="text-xl font-extrabold">
        {{ filtered ? 'Aucun QCM ne correspond à cette recherche.' : mineActive ? 'Tu n\'as pas encore proposé de QCM.' : 'La bibliothèque est encore vide.' }}
      </p>
      <button v-if="filtered" type="button" class="qcm-block qcm-block-quiet qcm-block-sm" @click="resetFilters">Effacer les filtres</button>
      <a v-else href="/editeur/" class="qcm-block qcm-block-primary qcm-block-sm no-underline">{{ mineActive ? 'Créer un QCM' : 'Créer le premier QCM' }}</a>
    </div>

    <template v-else>
      <div v-if="refreshError" role="alert" class="qcm-note qcm-note-retry flex flex-wrap items-center justify-between gap-3">
        <span>La recherche n'a pas abouti : la liste ci-dessous n'est pas à jour.</span>
        <button type="button" class="qcm-block qcm-block-quiet qcm-block-sm qcm-block-xs" :disabled="refreshing" @click="retryNow">{{ refreshing ? 'Chargement…' : 'Réessayer' }}</button>
      </div>
      <!--
        Cartes compactes : toute la carte mène à la fiche (lien étiré sur le titre), seule l'icône
        de téléchargement (et « Modifier » pour ses propres QCM) reste au-dessus.
        Téléphone : une ligne par QCM, vignette à gauche. À partir de sm : grille de 2 à 4 colonnes.
      -->
      <ul class="qcm-library-grid transition-opacity" :class="refreshing || refreshError ? 'opacity-60' : ''" :aria-busy="refreshing">
        <li
          v-for="item in items"
          :key="item.id"
          class="qcm-panel qcm-library-card group relative flex flex-col overflow-hidden hover:-translate-y-0.5 focus-within:-translate-y-0.5"
          :class="SUBJECT_HUES[item.subject]"
        >
          <QcmSubjectBand :subject="item.subject" :level="item.level" :levels="item.levels" />
          <div class="flex min-w-0 flex-1 flex-col gap-1 p-3.5 pt-3">
            <p v-if="mineActive" class="flex">
              <span class="qcm-chip qcm-chip-sm" :class="STATUS_CHIPS[item.status].tone">{{ STATUS_CHIPS[item.status].label }}</span>
            </p>
            <h2 class="line-clamp-2 text-base leading-snug font-extrabold sm:text-lg" :title="item.title">
              <a :href="qcmPath(item)" class="no-underline after:absolute after:inset-0 group-hover:underline">{{ item.title }}</a>
            </h2>
            <p class="truncate text-sm font-medium text-ink-soft" :title="item.chapter">{{ item.chapter }}</p>
            <p class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-bold whitespace-nowrap text-ink-soft">
              <span>
                {{ questionCountLabel(item.question_count) }} ·
                <time :datetime="item.created.replace(' ', 'T')" :title="`Publié le ${longDate(item.created)}`">{{ shortDate(item.created) }}</time>
              </span>
              <span v-if="item.difficulty" class="qcm-chip qcm-chip-sm flex-none bg-selected" :title="DIFFICULTY_DESCRIPTIONS[item.difficulty]">{{ DIFFICULTY_LABELS[item.difficulty] }}</span>
              <span v-if="!mineActive && isRecent(item.created)" class="qcm-chip qcm-chip-sm flex-none bg-primary text-ink">Nouveau</span>
            </p>
            <!-- Note et commentaires : ouvrent directement le panneau « Noter » ou « Commentaires » de la fiche. -->
            <div class="mt-auto -ml-2 flex items-center gap-0.5 pt-1.5">
              <a
                :href="`${qcmPath(item)}#noter`"
                class="qcm-stat relative z-10"
                :aria-label="item.rating_count > 0 ? `Note ${item.rating_avg.toFixed(1)} sur 5, ${item.rating_count} ${item.rating_count > 1 ? 'notes' : 'note'} : voir les avis` : `Pas encore noté : donner une note à ${item.title}`"
                :title="item.rating_count > 0 ? `${item.rating_count} ${item.rating_count > 1 ? 'notes' : 'note'}` : 'Pas encore noté'"
              >
                <UiIcon name="star" :size="16" :stroke="2" class="site-star" :class="item.rating_count > 0 ? 'site-star-on' : ''" />
                <template v-if="item.rating_count > 0">
                  {{ item.rating_avg.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }}
                  <span class="font-semibold text-ink-soft">({{ item.rating_count }})</span>
                </template>
                <span v-else class="font-semibold text-ink-soft">Noter</span>
              </a>
              <a
                :href="`${qcmPath(item)}#commentaires`"
                class="qcm-stat relative z-10"
                :aria-label="(item.comment_count ?? 0) === 0 ? `Aucun commentaire : commenter ${item.title}` : `${item.comment_count} commentaire${(item.comment_count ?? 0) > 1 ? 's' : ''} : les lire`"
                :title="(item.comment_count ?? 0) === 0 ? 'Aucun commentaire' : `${item.comment_count} commentaire${(item.comment_count ?? 0) > 1 ? 's' : ''}`"
              >
                <UiIcon name="comment" :size="16" :stroke="2" />
                <span :class="(item.comment_count ?? 0) === 0 ? 'font-semibold text-ink-soft' : ''">{{ item.comment_count ?? 0 }}</span>
              </a>
              <span class="flex-1" />
              <a v-if="mineActive" :href="`/editeur/?id=${item.id}`" class="qcm-icon-button qcm-icon-button-sm relative z-10 flex-none no-underline" :aria-label="`Modifier ${item.title}`" title="Modifier">
                <UiIcon name="pencil" :size="18" />
              </a>
              <button type="button" class="qcm-icon-button qcm-icon-button-sm relative z-10 flex-none" :aria-label="`Télécharger ${item.title}`" title="Télécharger" @click="downloadQcm(item)">
                <UiIcon name="download" :size="18" />
              </button>
            </div>
          </div>
        </li>
      </ul>

      <nav v-if="totalPages > 1" aria-label="Pages de résultats" class="flex items-center justify-center gap-4">
        <a v-if="page > 1" :href="pageHref(page - 1)" rel="prev" class="qcm-block qcm-block-quiet qcm-block-sm no-underline" @click.prevent="goTo(page - 1)">← Précédente</a>
        <span v-else class="qcm-block qcm-block-quiet qcm-block-sm opacity-50" aria-disabled="true">← Précédente</span>
        <span class="text-base font-bold">Page {{ page }} sur {{ totalPages }}</span>
        <a v-if="page < totalPages" :href="pageHref(page + 1)" rel="next" class="qcm-block qcm-block-quiet qcm-block-sm no-underline" @click.prevent="goTo(page + 1)">Suivante →</a>
        <span v-else class="qcm-block qcm-block-quiet qcm-block-sm opacity-50" aria-disabled="true">Suivante →</span>
      </nav>
    </template>
  </div>
</template>
