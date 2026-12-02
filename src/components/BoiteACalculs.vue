<script setup>
import { computed, ref, watch } from 'vue'
import Swal from 'sweetalert2'
import menuBackground from '@/assets/backgrounds/menu.png'
import background3 from '@/assets/backgrounds/Background_3.png'
import background4 from '@/assets/backgrounds/Background_4.png'
import background5 from '@/assets/backgrounds/Background_5.png'
import background6 from '@/assets/backgrounds/Background_6.png'
import MainMenu from './MainMenu.vue'
import SettingsPanel from './SettingsPanel.vue'
import GameSession from './GameSession.vue'
import ResultsScreen from './ResultsScreen.vue'
import ReviewStage from './ReviewStage.vue'
import {
  ALL_GAME_MODES,
  clone,
  createGame,
  defaultSettings,
  DIFFICULTY_PRESETS,
  formatNumber,
  GRID_DIFFICULTY_PERCENT,
  GRID_DIFFICULTY_TIME,
  isGridGameMode,
  isSettingsPlayable,
  normalizeGame,
  normalizeSettings,
  rand
} from '@/lib/game'

const GAMES_KEY = 'boiteacalculs-games-v2'
const SCORES_KEY = 'boiteacalculs-scores'
const SETTINGS_KEY = 'boiteacalculs-settings-v2'
const MODES_KEY = 'boiteacalculs-modes-v2'

const GAME_BACKGROUNDS = [background3, background4, background5, background6]

function randomGameBackground() {
  return GAME_BACKGROUNDS[rand(0, GAME_BACKGROUNDS.length - 1)]
}

const games = ref(loadGames())
const scores = ref(loadScores())
const draft = ref(loadDraft())
let modePreferences = loadModePreferences()
const showSettings = ref(false)
const view = ref('menu')
const activeGameId = ref(null)
const lastResult = ref(null)

const reviewTarget = ref(null)
const reviewAnswer = ref('')
const reviewFeedback = ref('')
const reviewCorrect = ref(false)
const reviewConfetti = ref(false)

const activeGame = computed(() => games.value.find(game => game.id === activeGameId.value) || null)
const bestScore = computed(() => bestOf(scores.value))
const draftInvalid = computed(() => !isSettingsPlayable(draft.value))

const resultGame = computed(() => lastResult.value ? lastResult.value.game : null)
const resultBestScore = computed(() => lastResult.value ? lastResult.value.previousBest : null)
const resultName = computed(() => lastResult.value && lastResult.value.name ? lastResult.value.name : '')
const resultPercent = computed(() => {
  const game = resultGame.value
  return game && game.total ? Math.round(game.correct / game.total * 100) : 0
})

const activeBackground = computed(() => {
  if (view.value === 'game' && activeGame.value) {
    return activeGame.value.background || GAME_BACKGROUNDS[0]
  }
  if (view.value === 'results' && resultGame.value) {
    return resultGame.value.background || GAME_BACKGROUNDS[0]
  }
  return menuBackground
})

const backgroundStyle = computed(() => ({
  backgroundImage: `linear-gradient(rgba(20, 20, 45, 0.12), rgba(20, 20, 45, 0.12)), url("${activeBackground.value}")`
}))

function bestOf(list) {
  if (!list || list.length === 0) return null
  return list.reduce((best, score) => score.percent > best.percent ? score : best)
}

function loadGames() {
  try {
    const raw = JSON.parse(localStorage.getItem(GAMES_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.map(normalizeGame).filter(Boolean)
  } catch {
    return []
  }
}

function loadScores() {
  try {
    const raw = JSON.parse(localStorage.getItem(SCORES_KEY) || '[]')
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

function loadDraft() {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null'))
  } catch {
    return defaultSettings()
  }
}

function saveDraft() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(draft.value))
  } catch {}
}

function loadModePreferences() {
  try {
    const raw = JSON.parse(localStorage.getItem(MODES_KEY) || '{}')
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    return Object.fromEntries(
      Object.entries(raw).filter(([gameMode, mode]) => (
        ALL_GAME_MODES.includes(gameMode) && (mode === 'flip' || mode === 'input')
      ))
    )
  } catch {
    return {}
  }
}

function saveModePreferences() {
  try {
    localStorage.setItem(MODES_KEY, JSON.stringify(modePreferences))
  } catch {}
}

// La grille impose la saisie ; les autres modes retombent sur « retourner » par défaut.
function modeForGame(gameMode) {
  if (isGridGameMode(gameMode)) return 'input'
  return modePreferences[gameMode] === 'input' ? 'input' : 'flip'
}

function rememberMode(gameMode, mode) {
  if (isGridGameMode(gameMode)) return
  const value = mode === 'input' ? 'input' : 'flip'
  if (modePreferences[gameMode] === value) return
  modePreferences = { ...modePreferences, [gameMode]: value }
  saveModePreferences()
}

watch(games, () => {
  try {
    localStorage.setItem(GAMES_KEY, JSON.stringify(games.value))
  } catch {}
}, { deep: true })

watch(scores, () => {
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(scores.value))
  } catch {}
}, { deep: true })

function openNewGame(mode) {
  const saved = loadDraft()
  if (ALL_GAME_MODES.includes(mode)) saved.gameMode = mode
  saved.mode = modeForGame(saved.gameMode)
  draft.value = saved
  if (isGridGameMode(mode)) updateGameMode(mode)
  reviewTarget.value = null
  reviewFeedback.value = ''
  showSettings.value = true
}

function updateGameMode(mode) {
  rememberMode(draft.value.gameMode, draft.value.mode)
  draft.value.gameMode = mode
  draft.value.mode = modeForGame(mode)
  // Les grilles multiplicatives n'ont aucun intérêt avec un pas de 1 ou une base nulle.
  if (mode === 'grid-multiply') {
    if (Number(draft.value.gridStep) < 2) draft.value.gridStep = 2
    if (Number(draft.value.gridStart) === 0) draft.value.gridStart = 1
  } else if (mode === 'grid-divide') {
    if (Number(draft.value.gridStep) < 2) draft.value.gridStep = 2
    if (Number(draft.value.gridEnd) <= 0) draft.value.gridEnd = 1
  }
  if (isGridGameMode(mode) && GRID_DIFFICULTY_PERCENT[draft.value.difficulty]) {
    const level = draft.value.difficulty
    draft.value.gridPercent = GRID_DIFFICULTY_PERCENT[level]
    draft.value.gridStartTime = GRID_DIFFICULTY_TIME[level].start
    draft.value.gridBonusTime = GRID_DIFFICULTY_TIME[level].bonus
  }
}

function updateMode(mode) {
  const value = mode === 'input' ? 'input' : 'flip'
  draft.value.mode = value
  rememberMode(draft.value.gameMode, value)
}

function toggleDraftOp(op) {
  draft.value.opOptions = { ...draft.value.opOptions, [op]: !draft.value.opOptions[op] }
}

function updateComplementTarget(target) {
  draft.value.complementTarget = target
}

function applyDifficulty(level) {
  draft.value.difficulty = level
  if (GRID_DIFFICULTY_PERCENT[level]) {
    draft.value.gridPercent = GRID_DIFFICULTY_PERCENT[level]
    draft.value.gridStartTime = GRID_DIFFICULTY_TIME[level].start
    draft.value.gridBonusTime = GRID_DIFFICULTY_TIME[level].bonus
  }
  const preset = DIFFICULTY_PRESETS[level]
  if (!preset) return
  draft.value.opOptions = clone(preset.opOptions)
  draft.value.config = clone(preset.config)
}

function handleUpdateConfig({ op, key, val }) {
  draft.value.config[op][key] = val
}

function resetDraft() {
  draft.value = defaultSettings()
}

function startNewGame() {
  if (draftInvalid.value) return
  rememberMode(draft.value.gameMode, draft.value.mode)
  const game = createGame(draft.value)
  game.background = randomGameBackground()
  games.value.push(game)
  saveDraft()
  showSettings.value = false
  lastResult.value = null
  reviewTarget.value = null
  activeGameId.value = game.id
  view.value = 'game'
}

function resumeGame(id) {
  const game = games.value.find(item => item.id === id)
  if (!game) return
  if (!game.background) game.background = randomGameBackground()
  activeGameId.value = id
  view.value = 'game'
}

function deleteGame(id) {
  games.value = games.value.filter(game => game.id !== id)
  if (activeGameId.value === id) {
    activeGameId.value = null
    view.value = 'menu'
  }
}

function exitToMenu() {
  view.value = 'menu'
  activeGameId.value = null
}

async function promptBestScoreName(percent) {
  const result = await Swal.fire({
    title: '🏆 Nouveau meilleur score !',
    html: `Tu as réalisé <b>${percent}%</b>.<br>Quel nom veux-tu donner à ce score ?`,
    input: 'text',
    inputPlaceholder: 'Ton nom...',
    inputAttributes: {
      maxlength: 30,
      autocapitalize: 'off',
      autocomplete: 'off'
    },
    timer: 60000,
    timerProgressBar: true,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showCancelButton: false,
    confirmButtonText: 'Valider',
    confirmButtonColor: '#FF6B6B',
    didOpen: () => {
      const input = Swal.getInput()
      if (input) input.focus()
    }
  })

  if (result.isDismissed) return 'Jordinateur'
  const name = (result.value || '').trim()
  return name || 'Jordinateur'
}

async function handleFinished() {
  const game = activeGame.value
  if (!game) return
  game.status = 'finished'

  const previousBest = bestOf(scores.value)
  const percent = game.total ? Math.round(game.correct / game.total * 100) : 0
  const isNewBest = game.total > 0 && (!previousBest || percent > previousBest.percent)

  const entry = game.total > 0
    ? {
        date: Date.now(),
        correct: game.correct,
        total: game.total,
        percent,
        mode: game.mode,
        gameMode: game.gameMode,
        duration: game.duration,
        finishReason: game.finishReason,
        name: 'Jordinateur'
      }
    : null

  if (entry) scores.value.push(entry)

  lastResult.value = { game: clone(game), previousBest }
  games.value = games.value.filter(item => item.id !== game.id)
  activeGameId.value = null
  view.value = 'results'

  if (isNewBest) {
    const name = await promptBestScoreName(percent)
    const savedIndex = scores.value.findIndex(score => score.date === entry.date)
    if (savedIndex !== -1) {
      scores.value[savedIndex].name = name
    }
    if (lastResult.value) {
      lastResult.value.name = name
    }
  }
}

function backToMenu() {
  view.value = 'menu'
  lastResult.value = null
  reviewTarget.value = null
  reviewFeedback.value = ''
}

function startReview(item) {
  reviewTarget.value = item
  reviewAnswer.value = ''
  reviewFeedback.value = ''
  reviewCorrect.value = false
  reviewConfetti.value = false
}

function submitReview() {
  if (!reviewTarget.value || !resultGame.value) return
  const num = parseInt(reviewAnswer.value, 10)
  if (isNaN(num)) return

  const wasCorrect = num === reviewTarget.value.paper.answer
  reviewTarget.value.wasCorrect = wasCorrect
  reviewTarget.value.corrected = true
  reviewTarget.value.userAnswer = num

  const game = resultGame.value
  if (wasCorrect) {
    game.correct++
    game.total++
    reviewCorrect.value = true
    reviewConfetti.value = true
    reviewFeedback.value = 'Corrigé ! Bravo 👏'
    setTimeout(() => { reviewConfetti.value = false }, 1500)
  } else {
    game.total++
    reviewCorrect.value = false
    reviewFeedback.value = `Encore faux... La réponse était ${formatNumber(reviewTarget.value.paper.answer)} 💪`
  }

  setTimeout(() => { reviewFeedback.value = '' }, 1500)
  setTimeout(() => { reviewTarget.value = null }, 1500)
}

function cancelReview() {
  reviewTarget.value = null
  reviewAnswer.value = ''
  reviewFeedback.value = ''
}
</script>

<template>
  <div
    class="boite-container"
    :class="{ 'grid-view': view === 'game' && activeGame && isGridGameMode(activeGame.gameMode) }"
    :style="backgroundStyle"
  >
    <MainMenu
      v-if="view === 'menu'"
      :games="games"
      :scores="scores"
      :best-score="bestScore"
      @new-game="openNewGame"
      @resume="resumeGame"
      @delete="deleteGame"
    />

    <GameSession
      v-else-if="view === 'game' && activeGame"
      :key="activeGame.id"
      :game="activeGame"
      @exit="exitToMenu"
      @finished="handleFinished"
    />

    <template v-else-if="view === 'results' && resultGame">
      <ReviewStage
        v-if="reviewTarget"
        :review-target="reviewTarget"
        v-model="reviewAnswer"
        @submit-review="submitReview"
        @cancel-review="cancelReview"
      />
      <ResultsScreen
        v-else
        :correct="resultGame.correct"
        :total="resultGame.total"
        :score-percent="resultPercent"
        :best-score="resultBestScore"
        :finish-reason="resultGame.finishReason"
        :player-name="resultName"
        :history="resultGame.history"
        :scores="scores"
        @new-game="openNewGame"
        @back-to-menu="backToMenu"
        @start-review="startReview"
      />
    </template>

    <SettingsPanel
      v-if="showSettings"
      :game-mode="draft.gameMode"
      :complement-target="draft.complementTarget"
      :mode="draft.mode"
      :difficulty="draft.difficulty"
      :duration="draft.duration"
      :local-max-time="draft.maxTimePerCalc"
      :op-options="draft.opOptions"
      :local-config="draft.config"
      :table-ops="draft.tableOps"
      :selected-tables="draft.selectedTables"
      :grid-cols="draft.gridCols"
      :grid-rows="draft.gridRows"
      :grid-percent="draft.gridPercent"
      :grid-start="draft.gridStart"
      :grid-end="draft.gridEnd"
      :grid-step="draft.gridStep"
      :grid-start-time="draft.gridStartTime"
      :grid-bonus-time="draft.gridBonusTime"
      :invalid="draftInvalid"
      @toggle-settings="showSettings = false"
      @update:game-mode="updateGameMode"
      @update:complement-target="updateComplementTarget"
      @update:mode="updateMode"
      @apply-difficulty="applyDifficulty"
      @update:duration="draft.duration = $event"
      @update:local-max-time="draft.maxTimePerCalc = $event"
      @toggle-op="toggleDraftOp"
      @update-config="handleUpdateConfig"
      @update:table-ops="draft.tableOps = $event"
      @update:selected-tables="draft.selectedTables = $event"
      @update:grid-cols="draft.gridCols = $event"
      @update:grid-rows="draft.gridRows = $event"
      @update:grid-percent="draft.gridPercent = $event"
      @update:grid-start="draft.gridStart = $event"
      @update:grid-end="draft.gridEnd = $event"
      @update:grid-step="draft.gridStep = $event"
      @update:grid-start-time="draft.gridStartTime = $event"
      @update:grid-bonus-time="draft.gridBonusTime = $event"
      @reset-config="resetDraft"
      @start-game="startNewGame"
    />

    <div v-if="reviewFeedback" class="feedback" :class="{ correct: reviewCorrect }">
      {{ reviewFeedback }}
    </div>

    <div v-if="reviewConfetti" class="confetti-container">
      <div
        v-for="i in 30"
        :key="i"
        class="confetti-piece"
        :style="{
          left: rand(0, 100) + '%',
          backgroundColor: ['#FF6B6B', '#4ECDC4', '#FFE66D', '#A8E6CF', '#FFB347'][i % 5],
          animationDelay: (i * 0.05) + 's',
          animationDuration: (1 + Math.random()) + 's'
        }"
      />
    </div>
  </div>
</template>

<style scoped>
.boite-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 100dvh;
  padding: 0.8rem;
  user-select: none;
  position: relative;
  overflow-y: auto;
  color: #333;
  background-position: center center;
  background-size: cover;
  background-repeat: no-repeat;
  background-attachment: fixed;
}

/* La vue grille doit tenir dans l'écran : c'est la grille elle-même qui défile. */
.boite-container.grid-view {
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
}

.feedback {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 2rem;
  font-weight: bold;
  color: #333;
  background: #FFE66D;
  padding: 1rem 2rem;
  border-radius: 20px;
  z-index: 100;
  animation: feedbackPop 0.5s ease;
  box-shadow: 0 4px 20px rgba(0,0,0,0.2);
  text-align: center;
  max-width: 90vw;
}

.feedback.correct {
  background: #4ECDC4;
  color: white;
}

@keyframes feedbackPop {
  0% { transform: translate(-50%, -50%) scale(0); opacity: 0; }
  60% { transform: translate(-50%, -50%) scale(1.2); }
  100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
}

.confetti-container {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 200;
}

.confetti-piece {
  position: absolute;
  top: -10px;
  width: 10px;
  height: 10px;
  border-radius: 2px;
  animation: confettiFall 1.5s ease-out forwards;
}

@keyframes confettiFall {
  0% { transform: translateY(-10px) rotate(0deg); opacity: 1; }
  100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
}
</style>
