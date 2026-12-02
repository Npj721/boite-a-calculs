<script setup>
import { computed } from 'vue'
import {
  COMPLEMENT_TARGETS,
  DIFFICULTY_PRESETS,
  formatNumber,
  GRID_DIFFICULTY_PERCENT,
  GRID_DIFFICULTY_TIME,
  GRID_MAX_COLS,
  GRID_MAX_ROWS,
  GRID_MAX_PERCENT,
  GRID_MAX_STEP,
  gridHiddenCount,
  gridMaxSafeCells,
  gridOperationForGameMode,
  gridUsesEndValue,
  isGridGameMode,
  MENU_MODES
} from '@/lib/game'

const props = defineProps({
  gameMode: String,
  complementTarget: { type: Number, default: 10 },
  mode: String,
  difficulty: { type: String, default: 'custom' },
  duration: Number,
  localMaxTime: Number,
  opOptions: Object,
  localConfig: Object,
  tableOps: Object,
  selectedTables: Object,
  gridCols: { type: Number, default: 10 },
  gridRows: { type: Number, default: 10 },
  gridPercent: { type: Number, default: 10 },
  gridStart: { type: Number, default: 0 },
  gridEnd: { type: Number, default: 0 },
  gridStep: { type: Number, default: 1 },
  gridStartTime: { type: Number, default: 90 },
  gridBonusTime: { type: Number, default: 12 },
  invalid: Boolean,
})

const emit = defineEmits([
  'toggle-settings',
  'update:gameMode',
  'update:complementTarget',
  'update:mode',
  'apply-difficulty',
  'update:duration',
  'update:localMaxTime',
  'toggle-op',
  'update-config',
  'update:tableOps',
  'update:selectedTables',
  'update:gridCols',
  'update:gridRows',
  'update:gridPercent',
  'update:gridStart',
  'update:gridEnd',
  'update:gridStep',
  'update:gridStartTime',
  'update:gridBonusTime',
  'reset-config',
  'start-game'
])

const difficultyOptions = [
  ...Object.entries(DIFFICULTY_PRESETS).map(([key, preset]) => ({
    key,
    label: preset.label,
    icon: preset.icon,
    description: preset.description
  })),
  { key: 'custom', label: 'Custom', icon: '🛠️', description: 'Toutes les options de calcul disponibles' }
]

const presetHint = computed(() => {
  const option = difficultyOptions.find(item => item.key === props.difficulty)
  return option ? option.description : ''
})

const gridDifficultyOptions = [
  ...Object.entries(GRID_DIFFICULTY_PERCENT).map(([key, percent]) => ({
    key,
    percent,
    start: GRID_DIFFICULTY_TIME[key].start,
    bonus: GRID_DIFFICULTY_TIME[key].bonus,
    label: DIFFICULTY_PRESETS[key].label,
    icon: DIFFICULTY_PRESETS[key].icon
  })),
  { key: 'custom', percent: null, start: null, bonus: null, label: 'Custom', icon: '🛠️' }
]

const gridSizePresets = [
  { label: '10 × 10', cols: 10, rows: 10 },
  { label: '20 × 10', cols: 20, rows: 10 },
  { label: '25 × 4', cols: 25, rows: 4 },
  { label: '50 × 35', cols: 50, rows: 35 }
]

const isGridSettings = computed(() => isGridGameMode(props.gameMode))
const gridOperation = computed(() => gridOperationForGameMode(props.gameMode))
const gridUsesEnd = computed(() => gridUsesEndValue(props.gameMode))
const gridMultiplicative = computed(() => gridOperation.value === '×' || gridOperation.value === '÷')
const gridStartPresets = computed(() => gridOperation.value === '×' ? [1, 2, 3, 5] : [0, 100, 1000])
const gridEndPresets = computed(() => gridOperation.value === '÷' ? [0, 1, 2, 5] : [0, 99, 999])
const gridStepPresets = computed(() => gridMultiplicative.value ? [2, 3, 5, 10] : [1, 2, 5, 10])
const gridStepMin = computed(() => gridMultiplicative.value ? 2 : 1)
const gridStepSymbol = computed(() => gridOperation.value === '-' ? '−' : gridOperation.value)
const gridStepTitle = computed(() => ({
  '+': 'Mode addition',
  '-': 'Mode soustraction',
  '×': 'Mode multiplication',
  '÷': 'Mode division'
}[gridOperation.value] || 'Pas'))
const gridStepHint = computed(() => ({
  '+': 'Chaque case vaut la précédente + le pas choisi (ex. +2, +7).',
  '-': 'Chaque case vaut la précédente − le pas choisi (ex. −2, −7).',
  '×': 'Chaque case vaut la précédente × le pas choisi (ex. ×2, ×3).',
  '÷': 'Chaque case vaut la précédente ÷ le pas choisi (ex. ÷2, ÷3). Les divisions restent entières.'
}[gridOperation.value] || ''))
const gridForwardHint = computed(() => gridOperation.value === '×'
  ? 'Chaque case est multipliée par le pas défini ci-dessous.'
  : 'Chaque case augmente selon le pas défini ci-dessous.')
const gridEndHint = computed(() => gridOperation.value === '÷'
  ? 'La grille est construite en remontant depuis cette dernière case pour garder des divisions entières.'
  : 'La dernière case reste positive (≥ 0) : le reste de la grille est calculé en remontant.')

const gridCellTotal = computed(() => Math.max(0, Number(props.gridCols) * Number(props.gridRows)))

// Calcule base × pas^exposant sans jamais dépasser les entiers sûrs.
function safeGridProduct(base, step, exponent) {
  if (!Number.isSafeInteger(base) || !Number.isSafeInteger(step)) return null
  if (base === 0 || step === 1) return base
  let value = base
  for (let i = 0; i < exponent; i++) {
    value *= step
    if (!Number.isSafeInteger(value)) return null
  }
  return value
}

const gridPreviewValue = computed(() => {
  const total = gridCellTotal.value
  if (total < 1) return null
  const step = Number(props.gridStep) || 1
  const span = total - 1
  const operation = gridOperation.value

  if (gridMultiplicative.value && step < 2) return null

  if (gridUsesEnd.value) {
    const end = Number(props.gridEnd)
    if (!Number.isFinite(end)) return null
    if (operation === '÷') {
      if (end <= 0) return null
      return safeGridProduct(end, step, span)
    }
    const first = end + span * step
    return Number.isSafeInteger(first) ? first : null
  }

  const start = Number(props.gridStart)
  if (!Number.isFinite(start)) return null
  if (operation === '×') {
    if (start === 0) return null
    return safeGridProduct(start, step, span)
  }
  const last = start + span * step
  return Number.isSafeInteger(last) ? last : null
})

const gridMaxCells = computed(() => {
  if (!gridMultiplicative.value) return GRID_MAX_COLS * GRID_MAX_ROWS
  const step = Number(props.gridStep) || 1
  const base = gridOperation.value === '÷' ? Number(props.gridEnd) : Number(props.gridStart)
  if (!Number.isFinite(base) || !Number.isSafeInteger(step)) return 0
  if (gridOperation.value === '×' && base === 0) return 0
  if (gridOperation.value === '÷' && base <= 0) return 0
  return gridMaxSafeCells(base, step)
})

const gridInvalidBase = computed(() => {
  if (!gridMultiplicative.value) return false
  return gridOperation.value === '×'
    ? Number(props.gridStart) === 0
    : Number(props.gridEnd) <= 0
})

const gridInvalidStep = computed(() => gridMultiplicative.value && (Number(props.gridStep) || 1) < 2)

const gridSizeTooLarge = computed(() =>
  gridMultiplicative.value &&
  gridCellTotal.value > 1 &&
  !gridInvalidBase.value &&
  !gridInvalidStep.value &&
  gridCellTotal.value > gridMaxCells.value
)

const gridPreviewTooLarge = computed(() =>
  gridCellTotal.value > 1 && (gridInvalidBase.value || gridInvalidStep.value || gridSizeTooLarge.value)
)

// Réduit une grille au plus grand format possible sans dépasser maxCells.
function packGridWithin(cols, rows, maxCells) {
  let c = Math.min(GRID_MAX_COLS, Math.max(1, Math.round(cols)))
  let r = Math.min(GRID_MAX_ROWS, Math.max(1, Math.round(rows)))
  if (c * r > maxCells) {
    r = Math.max(1, Math.min(r, Math.floor(maxCells / c)))
    while (c * r > maxCells) c = Math.max(1, c - 1)
  }
  while (c * (r + 1) <= maxCells && r < GRID_MAX_ROWS) r++
  while ((c + 1) * r <= maxCells && c < GRID_MAX_COLS) c++
  if (c * r < 2 && maxCells >= 2) {
    if (c < GRID_MAX_COLS) c = 2
    else r = 2
  }
  return { cols: c, rows: r }
}

// Propositions directes : équilibrée, même largeur, même hauteur.
const gridAutoSizes = computed(() => {
  if (!gridSizeTooLarge.value || gridMaxCells.value < 2) return []
  const maxCells = gridMaxCells.value
  const options = []
  const add = (cols, rows) => {
    const packed = packGridWithin(cols, rows, maxCells)
    const cells = packed.cols * packed.rows
    if (cells < 2 || cells > maxCells) return
    if (options.some(item => item.cols === packed.cols && item.rows === packed.rows)) return
    options.push({
      cols: packed.cols,
      rows: packed.rows,
      cells,
      label: `${formatNumber(packed.cols)} × ${formatNumber(packed.rows)}`
    })
  }
  const total = gridCellTotal.value || 1
  const scale = Math.sqrt(maxCells / total)
  add(props.gridCols * scale, props.gridRows * scale)
  add(props.gridCols, maxCells / Math.max(1, props.gridCols))
  add(maxCells / Math.max(1, props.gridRows), props.gridRows)
  return options.slice(0, 3)
})

const gridHiddenPreview = computed(() => gridHiddenCount(props.gridCols, props.gridRows, props.gridPercent))

function applyGridSize(preset) {
  emit('update:gridCols', preset.cols)
  emit('update:gridRows', preset.rows)
}

function applyGridAutoSize(option) {
  emit('update:gridCols', option.cols)
  emit('update:gridRows', option.rows)
}

function isGridSize(preset) {
  return props.gridCols === preset.cols && props.gridRows === preset.rows
}

function isGridSizeAllowed(preset) {
  if (!gridMultiplicative.value || gridInvalidBase.value || gridInvalidStep.value) return true
  return preset.cols * preset.rows <= gridMaxCells.value
}

function applyGridStart(value) {
  emit('update:gridStart', value)
}

function isGridStart(value) {
  return props.gridStart === value
}

function applyGridEnd(value) {
  emit('update:gridEnd', value)
}

function isGridEnd(value) {
  return props.gridEnd === value
}

function applyGridStep(value) {
  emit('update:gridStep', value)
}

function isGridStep(value) {
  return props.gridStep === value
}

function updateGridStep(value) {
  if (value === '') return
  const n = Number(value)
  if (!Number.isFinite(n)) return
  emit('update:gridStep', Math.min(GRID_MAX_STEP, Math.max(gridStepMin.value, Math.round(n))))
}

function emitGridNumber(field, value, fallback = null) {
  if (value === '') return
  const n = Number(value)
  if (!Number.isFinite(n)) return
  emit(`update:${field}`, n)
  if (fallback !== null) emit('apply-difficulty', fallback)
}

function updateGridPercent(value) {
  if (value === '') return
  const n = Number(value)
  if (!Number.isFinite(n)) return
  emit('update:gridPercent', Math.min(GRID_MAX_PERCENT, Math.max(1, Math.round(n))))
  emit('apply-difficulty', 'custom')
}

function updateGridTime(field, value) {
  emitGridNumber(field, value, 'custom')
}

function u(op, key, val) {
  emit('update-config', { op, key, val })
}
</script>

<template>
  <div class="settings-root">
    <div class="settings-overlay" @click.self="emit('toggle-settings')"></div>
    <div class="settings-panel">
    <div class="settings-header">
      <h2>🚀 Nouvelle partie</h2>
      <button class="settings-close" @click="emit('toggle-settings')">✕</button>
    </div>

    <div class="settings-body">
      <div v-show="false" class="setting-group">
        <div class="mode-selector">
          <button
            v-for="mode in MENU_MODES"
            :key="mode.id"
            :class="{ active: gameMode === mode.id }"
            @click="emit('update:gameMode', mode.id)"
          >{{ mode.icon }} {{ mode.label }}</button>
        </div>
      </div>

      <template v-if="isGridSettings">
        <div class="setting-group">
          <div class="setting-title">Taille de la grille</div>
          <div class="range-row">
            <label>Col.</label>
            <input
              class="range-input range-full"
              type="number"
              min="1"
              :max="GRID_MAX_COLS"
              :value="gridCols"
              @input="emit('update:gridCols', +$event.target.value)"
            >
            <span class="range-sep">×</span>
            <label>Lig.</label>
            <input
              class="range-input range-full"
              type="number"
              min="1"
              :max="GRID_MAX_ROWS"
              :value="gridRows"
              @input="emit('update:gridRows', +$event.target.value)"
            >
          </div>
          <div class="grid-presets">
            <button
              v-for="preset in gridSizePresets"
              :key="preset.label"
              class="grid-preset-btn"
              :class="{ active: isGridSize(preset) }"
              :disabled="!isGridSizeAllowed(preset)"
              @click="applyGridSize(preset)"
            >{{ preset.label }}</button>
          </div>
          <p class="digits-hint">
            {{ formatNumber(gridCellTotal) }} case{{ gridCellTotal > 1 ? 's' : '' }} · la grille est scrollable si elle dépasse l’écran.
          </p>
        </div>

        <div v-if="!gridUsesEnd" class="setting-group">
          <div class="setting-title">Valeur de départ</div>
          <div class="range-row">
            <label>Début</label>
            <input
              class="range-input range-full"
              type="number"
              :value="gridStart"
              @input="emitGridNumber('gridStart', $event.target.value)"
            >
            <span class="range-sep">→</span>
            <span class="range-label">
              dernière case : <strong>{{ gridPreviewValue === null ? '—' : formatNumber(gridPreviewValue) }}</strong>
            </span>
          </div>
          <div class="grid-presets grid-presets-3">
            <button
              v-for="preset in gridStartPresets"
              :key="preset"
              class="grid-preset-btn"
              :class="{ active: isGridStart(preset) }"
              @click="applyGridStart(preset)"
            >{{ formatNumber(preset) }}</button>
          </div>
          <p class="digits-hint">{{ gridForwardHint }}</p>
        </div>

        <div v-else class="setting-group">
          <div class="setting-title">Valeur de la dernière case</div>
          <div class="range-row">
            <label>Fin</label>
            <input
              class="range-input range-full"
              type="number"
              min="0"
              :value="gridEnd"
              @input="emitGridNumber('gridEnd', $event.target.value)"
            >
            <span class="range-sep">←</span>
            <span class="range-label">
              première case : <strong>{{ gridPreviewValue === null ? '—' : formatNumber(gridPreviewValue) }}</strong>
            </span>
          </div>
          <div class="grid-presets grid-presets-3">
            <button
              v-for="preset in gridEndPresets"
              :key="preset"
              class="grid-preset-btn"
              :class="{ active: isGridEnd(preset) }"
              @click="applyGridEnd(preset)"
            >{{ formatNumber(preset) }}</button>
          </div>
          <p class="digits-hint">{{ gridEndHint }}</p>
        </div>

        <p v-if="gridPreviewTooLarge" class="grid-warning">
          <template v-if="gridInvalidStep">
            Pour les grilles × et ÷, choisis un pas d’au moins 2.
          </template>
          <template v-else-if="gridInvalidBase">
            {{ gridOperation === '×'
              ? 'Pour une grille ×, la valeur de départ doit être différente de 0.'
              : 'Pour une grille ÷, la dernière case doit être supérieure à 0.' }}
          </template>
          <template v-else>
            <span>
              Valeurs trop grandes pour cette grille : maximum {{ formatNumber(gridMaxCells) }} cases avec ces réglages. Réduis la taille, ou choisis une valeur de départ/fin ou un pas plus petit.
            </span>
            <span v-if="gridAutoSizes.length" class="grid-warning-suggest">
              Tailles possibles :
              <button
                v-for="option in gridAutoSizes"
                :key="option.label"
                class="grid-suggest-btn"
                :title="`${formatNumber(option.cells)} cases`"
                @click="applyGridAutoSize(option)"
              >{{ option.label }}</button>
            </span>
          </template>
        </p>

        <div class="setting-group">
          <div class="setting-title">{{ gridStepTitle }}</div>
          <p class="digits-hint">{{ gridStepHint }}</p>
          <div class="range-row">
            <label>Pas</label>
            <input
              class="range-input range-full"
              type="number"
              :min="gridStepMin"
              :max="GRID_MAX_STEP"
              :value="gridStep"
              @input="updateGridStep($event.target.value)"
            >
            <span class="range-label">par case</span>
          </div>
          <div class="grid-presets">
            <button
              v-for="step in gridStepPresets"
              :key="step"
              class="grid-preset-btn"
              :class="{ active: isGridStep(step) }"
              @click="applyGridStep(step)"
            >{{ gridStepSymbol }}{{ formatNumber(step) }}</button>
          </div>
        </div>

        <div class="setting-group">
          <div class="setting-title">Cases à trouver</div>
          <div class="difficulty-selector">
            <button
              v-for="option in gridDifficultyOptions"
              :key="option.key"
              class="difficulty-btn"
              :class="{ active: difficulty === option.key }"
              @click="emit('apply-difficulty', option.key)"
            >
              <span class="difficulty-icon">{{ option.icon }}</span>
              <span>{{ option.label }}</span>
              <span class="difficulty-percent">{{ option.percent ? option.percent + ' %' : 'libre' }}</span>
              <span class="difficulty-time">
                {{ option.start != null ? option.start + ' s · +' + option.bonus + ' s/case' : 'temps au choix' }}
              </span>
            </button>
          </div>
          <div class="range-row">
            <label>%</label>
            <input
              class="range-input range-full"
              type="number"
              min="1"
              :max="GRID_MAX_PERCENT"
              :value="gridPercent"
              @input="updateGridPercent($event.target.value)"
            >
            <span class="range-label">≈ {{ formatNumber(gridHiddenPreview) }} case{{ gridHiddenPreview > 1 ? 's' : '' }} à trouver</span>
          </div>
        </div>

        <div class="setting-group">
          <div class="setting-title">Temps</div>
          <p class="digits-hint">Chaque bonne réponse ajoute du temps : indispensable pour finir les grandes grilles.</p>
          <div class="range-row">
            <label>Départ</label>
            <input
              class="range-input range-full"
              type="number"
              min="10"
              max="3600"
              step="10"
              :value="gridStartTime"
              @input="updateGridTime('gridStartTime', $event.target.value)"
            >
            <span class="range-label">secondes</span>
          </div>
          <div class="range-row">
            <label>Bonus</label>
            <input
              class="range-input range-full"
              type="number"
              min="0"
              max="120"
              :value="gridBonusTime"
              @input="updateGridTime('gridBonusTime', $event.target.value)"
            >
            <span class="range-label">secondes par case trouvée</span>
          </div>
        </div>
      </template>

      <div v-if="gameMode === 'mix'" class="settings-section-label">Partie compléments</div>

      <div v-if="gameMode === 'complements' || gameMode === 'mix'" class="setting-group">
        <div class="setting-title">Complément à atteindre</div>
        <p class="digits-hint">On donne le premier terme, tu trouves celui qui manque pour atteindre le complément choisi.</p>
        <div class="target-grid">
          <button
            v-for="target in COMPLEMENT_TARGETS"
            :key="target"
            class="target-btn"
            :class="{ active: complementTarget === target }"
            @click="emit('update:complementTarget', target)"
          >{{ formatNumber(target) }}</button>
        </div>
      </div>

      <div v-if="gameMode === 'calculs'" class="setting-group">
        <div class="setting-title">Niveau de difficulté</div>
        <div class="difficulty-selector">
          <button
            v-for="option in difficultyOptions"
            :key="option.key"
            class="difficulty-btn"
            :class="{ active: difficulty === option.key }"
            @click="emit('apply-difficulty', option.key)"
          >
            <span class="difficulty-icon">{{ option.icon }}</span>
            <span>{{ option.label }}</span>
          </button>
        </div>
        <p v-if="presetHint" class="difficulty-hint">{{ presetHint }}</p>
      </div>

      <div v-if="!isGridSettings" class="setting-group">
        <div class="setting-title">Durée de la partie</div>
        <div class="duration-row">
          <button
            v-for="preset in [60, 120, 180]"
            :key="preset"
            class="duration-btn"
            :class="{ active: duration === preset }"
            @click="emit('update:duration', preset)"
          >{{ preset }} s</button>
          <input
            class="range-input range-full"
            type="number"
            :value="duration"
            @input="emit('update:duration', +$event.target.value)"
            min="10"
            max="600"
            step="10"
          >
        </div>
      </div>

      <div v-if="!isGridSettings" class="setting-group">
        <div class="setting-title">Mode de réponse</div>
        <div class="mode-toggle">
          <span class="mode-label" :class="{ active: mode === 'flip' }" @click="emit('update:mode', 'flip')">🃏 Retourner</span>
          <div class="toggle-track" @click="emit('update:mode', mode === 'flip' ? 'input' : 'flip')">
            <div class="toggle-knob" :class="{ right: mode === 'input' }"></div>
          </div>
          <span class="mode-label" :class="{ active: mode === 'input' }" @click="emit('update:mode', 'input')">✏️ Écrire</span>
        </div>
        <div class="range-row" style="margin-top: 0.5rem">
          <label>⏱️</label>
          <input class="range-input range-full" type="number" :value="localMaxTime" @input="emit('update:localMaxTime', +$event.target.value)" min="5" max="120">
          <span class="range-label">secondes max / calcul</span>
        </div>
      </div>

      <div v-if="gameMode === 'mix'" class="settings-section-label">Partie calculs</div>

      <template v-if="gameMode === 'mix' || (gameMode === 'calculs' && difficulty === 'custom')">
        <div class="setting-group">
          <div class="setting-title">{{ gameMode === 'mix' ? 'Opérations calculs' : 'Opérations' }}</div>
          <div class="op-toggles">
            <button v-for="op in ['+', '-', '×', '÷']" :key="op" class="op-btn" :class="{ active: opOptions[op] }" @click="emit('toggle-op', op)">{{ op }}</button>
          </div>
        </div>

        <div class="setting-group">
          <div class="setting-title">Nombre de chiffres (max)</div>
          <p class="digits-hint">Pour chaque opération, choisis le nombre de chiffres maximum du terme A et du terme B (ex. 4 = jusqu’à 4 chiffres).</p>
        </div>

        <div class="setting-group">
          <div class="setting-title">➕ Addition (A + B)</div>
          <div class="range-row">
            <label>A</label>
            <select class="range-input" :value="localConfig['+'].aDigits" @change="u('+', 'aDigits', +$event.target.value)">
              <option v-for="n in 4" :key="n" :value="n">Jusqu’à {{ n }} chiffre{{ n > 1 ? 's' : '' }}</option>
            </select>
          </div>
          <div class="range-row">
            <label>B</label>
            <select class="range-input" :value="localConfig['+'].bDigits" @change="u('+', 'bDigits', +$event.target.value)">
              <option v-for="n in 4" :key="n" :value="n">Jusqu’à {{ n }} chiffre{{ n > 1 ? 's' : '' }}</option>
            </select>
          </div>
        </div>

        <div class="setting-group">
          <div class="setting-title">➖ Soustraction (A − B)</div>
          <div class="range-row">
            <label>A</label>
            <select class="range-input" :value="localConfig['-'].aDigits" @change="u('-', 'aDigits', +$event.target.value)">
              <option v-for="n in 4" :key="n" :value="n">Jusqu’à {{ n }} chiffre{{ n > 1 ? 's' : '' }}</option>
            </select>
          </div>
          <div class="range-row">
            <label>B</label>
            <select class="range-input" :value="localConfig['-'].bDigits" @change="u('-', 'bDigits', +$event.target.value)">
              <option v-for="n in 4" :key="n" :value="n">Jusqu’à {{ n }} chiffre{{ n > 1 ? 's' : '' }}</option>
            </select>
          </div>
          <p class="digits-note">Le résultat sera toujours ≥ 0.</p>
        </div>

        <div class="setting-group">
          <div class="setting-title">✖️ Multiplication (A × B)</div>
          <div class="range-row">
            <label>A</label>
            <select class="range-input" :value="localConfig['×'].aDigits" @change="u('×', 'aDigits', +$event.target.value)">
              <option v-for="n in 4" :key="n" :value="n">Jusqu’à {{ n }} chiffre{{ n > 1 ? 's' : '' }}</option>
            </select>
          </div>
          <div class="range-row">
            <label>B</label>
            <select class="range-input" :value="localConfig['×'].bDigits" @change="u('×', 'bDigits', +$event.target.value)">
              <option v-for="n in 4" :key="n" :value="n">Jusqu’à {{ n }} chiffre{{ n > 1 ? 's' : '' }}</option>
            </select>
          </div>
        </div>

        <div class="setting-group">
          <div class="setting-title">➗ Division (A ÷ B)</div>
          <div class="range-row">
            <label>A</label>
            <select class="range-input" :value="localConfig['÷'].aDigits" @change="u('÷', 'aDigits', +$event.target.value)">
              <option v-for="n in 4" :key="n" :value="n">Jusqu’à {{ n }} chiffre{{ n > 1 ? 's' : '' }}</option>
            </select>
          </div>
          <div class="range-row">
            <label>B</label>
            <select class="range-input" :value="localConfig['÷'].bDigits" @change="u('÷', 'bDigits', +$event.target.value)">
              <option v-for="n in 4" :key="n" :value="n">Jusqu’à {{ n }} chiffre{{ n > 1 ? 's' : '' }}</option>
            </select>
          </div>
          <p class="digits-note">La division restera toujours entière.</p>
        </div>
      </template>

      <div v-if="gameMode === 'mix'" class="settings-section-label">Partie tables</div>

      <template v-if="gameMode === 'table' || gameMode === 'mix'">
        <div class="setting-group">
          <div class="setting-title">Tables de multiplication</div>
          <div class="table-grid">
            <button v-for="n in 9" :key="n" class="table-btn" :class="{ active: selectedTables[n] }" @click="emit('update:selectedTables', { ...selectedTables, [n]: !selectedTables[n] })">{{ n }}</button>
          </div>
        </div>

        <div class="setting-group">
          <div class="setting-title">{{ gameMode === 'mix' ? 'Opérations tables' : 'Opérations' }}</div>
          <div class="op-toggles">
            <button v-for="op in ['×', '÷']" :key="op" class="op-btn" :class="{ active: tableOps[op] }" @click="emit('update:tableOps', { ...tableOps, [op]: !tableOps[op] })">{{ op }}</button>
          </div>
        </div>
      </template>

      <p v-if="invalid" class="settings-warn">
        {{ gameMode === 'complements' ? 'Choisis un complément.' : gameMode === 'table' ? 'Choisis au moins une table et une opération.' : gameMode === 'mix' ? 'Choisis au moins un mode de jeu.' : isGridSettings ? 'Vérifie la taille, le pas et les valeurs de la grille. Les grilles × et ÷ doivent garder des nombres entiers et pas trop grands.' : 'Choisis au moins une opération.' }}
      </p>
      <button class="btn btn-start-game" :disabled="invalid" @click="emit('start-game')">🏁 Démarrer la partie</button>
      <button class="btn btn-reset-config" @click="emit('reset-config')">↺ Réinitialiser</button>
    </div>
    </div>
  </div>
</template>

<style scoped>
.settings-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.3);
  z-index: 50;
  animation: fadeIn 0.2s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.settings-panel {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 90%;
  max-width: 420px;
  max-height: 85vh;
  background: white;
  border-radius: 20px;
  box-shadow: 0 10px 40px rgba(0,0,0,0.3);
  z-index: 60;
  display: flex;
  flex-direction: column;
  animation: slideIn 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;
}

@keyframes slideIn {
  from { opacity: 0; transform: translate(-50%, -50%) scale(0.9); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}

.settings-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.2rem;
  border-bottom: 2px solid #f0f0f0;
}

.settings-header h2 { font-size: 1.3rem; color: #333; margin: 0; }

.settings-close {
  background: #f0f0f0;
  border: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}

.settings-close:hover { background: #ddd; }

.settings-body {
  padding: 1rem 1.2rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.setting-group {
  background: #f8f8f8;
  border-radius: 12px;
  padding: 0.8rem;
}

.setting-title {
  font-size: 0.85rem;
  font-weight: bold;
  color: #666;
  margin-bottom: 0.5rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.settings-section-label {
  margin-top: 0.2rem;
  padding: 0.35rem 0.7rem;
  border-radius: 8px;
  background: #e6f6f4;
  color: #2f8f84;
  font-size: 0.8rem;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  text-align: center;
}

.difficulty-selector {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.4rem;
}

.difficulty-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0.6rem 0.4rem;
  border: 3px solid #ddd;
  border-radius: 12px;
  background: #f5f5f5;
  font-size: 0.9rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  color: #999;
  font-family: inherit;
}

.difficulty-btn.active {
  border-color: #4ECDC4;
  background: white;
  color: #333;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.difficulty-icon { font-size: 1.1rem; }

.difficulty-hint {
  margin-top: 0.5rem;
  font-size: 0.8rem;
  color: #888;
  font-weight: bold;
  text-align: center;
}

.range-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.3rem;
}

.range-row label {
  width: 2rem;
  font-size: 0.85rem;
  font-weight: bold;
  color: #888;
  text-align: right;
}

.range-input {
  width: 64px;
  height: 36px;
  border: 2px solid #ddd;
  border-radius: 8px;
  text-align: center;
  font-size: 0.95rem;
  font-weight: bold;
  outline: none;
  font-family: inherit;
  transition: border-color 0.2s;
}

.range-input:focus { border-color: #4ECDC4; }
.range-sep { color: #ccc; font-size: 0.9rem; }
.range-input.range-full { width: 80px; }
.range-label { font-size: 0.8rem; color: #999; font-weight: bold; }

select.range-input {
  width: auto;
  min-width: 150px;
  padding: 0 0.4rem;
  text-align: left;
  background: white;
}

.digits-hint, .digits-note {
  font-size: 0.8rem;
  color: #888;
  font-weight: bold;
  margin: 0;
}

.digits-note {
  margin-top: 0.4rem;
  font-style: italic;
  color: #777;
}

.grid-warning {
  margin: 0;
  padding: 0.5rem 0.7rem;
  border-radius: 10px;
  background: rgba(255, 107, 107, 0.12);
  color: #d64545;
  font-size: 0.8rem;
  font-weight: bold;
}

.grid-warning-suggest {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.5rem;
}

.grid-suggest-btn {
  padding: 0.3rem 0.6rem;
  border: 2px solid #d64545;
  border-radius: 999px;
  background: white;
  color: #d64545;
  font-size: 0.8rem;
  font-weight: bold;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.2s;
}

.grid-suggest-btn:hover {
  background: #d64545;
  color: white;
  transform: scale(1.04);
}

.btn-reset-config {
  background: #f0f0f0;
  color: #666;
  font-size: 0.95rem;
  padding: 0.7rem 1.5rem;
  width: 100%;
  border: none;
  border-radius: 50px;
  cursor: pointer;
  font-weight: bold;
  transition: all 0.2s;
  font-family: inherit;
}

.btn-reset-config:hover { background: #e0e0e0; color: #333; }

.duration-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.duration-btn {
  flex: 1;
  min-width: 64px;
  height: 40px;
  border: 3px solid #ddd;
  border-radius: 10px;
  background: #f5f5f5;
  font-size: 0.95rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  color: #999;
  font-family: inherit;
}

.duration-btn.active {
  border-color: #4ECDC4;
  background: white;
  color: #333;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.settings-warn {
  font-size: 0.85rem;
  font-weight: bold;
  color: #FF6B6B;
  text-align: center;
}

.btn-start-game {
  background: linear-gradient(135deg, #FF6B6B, #ee5a24);
  color: white;
  font-size: 1.1rem;
  padding: 1rem 1.5rem;
  width: 100%;
  border: none;
  border-radius: 50px;
  cursor: pointer;
  font-family: inherit;
  box-shadow: 0 6px 25px rgba(255, 107, 107, 0.4);
}

.btn-start-game:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  box-shadow: none;
}

.mode-selector {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.4rem;
}

.mode-selector button {
  width: 100%;
  padding: 0.7rem 0.5rem;
  border: 3px solid #ddd;
  border-radius: 12px;
  background: #f5f5f5;
  font-size: 0.9rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  color: #999;
  font-family: inherit;
}

.mode-selector button.active {
  border-color: #4ECDC4;
  background: white;
  color: #333;
  transform: scale(1.05);
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.mode-toggle {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.mode-label {
  font-size: 0.9rem;
  font-weight: bold;
  color: #999;
  cursor: pointer;
  transition: color 0.2s;
  user-select: none;
}

.mode-label.active { color: #333; }

.toggle-track {
  width: 48px;
  height: 26px;
  background: #ddd;
  border-radius: 13px;
  cursor: pointer;
  position: relative;
  transition: background 0.3s;
}

.toggle-track:has(.right) { background: #4ECDC4; }

.toggle-knob {
  width: 22px;
  height: 22px;
  background: white;
  border-radius: 50%;
  position: absolute;
  top: 2px;
  left: 2px;
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 1px 4px rgba(0,0,0,0.2);
}

.toggle-knob.right { transform: translateX(22px); }

.op-toggles {
  display: flex;
  gap: 0.4rem;
  justify-content: center;
  margin-top: 0.5rem;
}

.op-btn {
  width: 44px;
  height: 44px;
  border: 3px solid #ddd;
  border-radius: 12px;
  background: #f5f5f5;
  font-size: 1.3rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  color: #999;
  font-family: inherit;
}

.op-btn.active {
  border-color: currentColor;
  background: white;
  transform: scale(1.1);
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.op-btn:nth-child(1).active { color: #FFB347; border-color: #FFB347; }
.op-btn:nth-child(2).active { color: #A8E6CF; border-color: #A8E6CF; }

.grid-presets {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.4rem;
  margin-top: 0.5rem;
}

.grid-presets-3 {
  grid-template-columns: repeat(3, 1fr);
}

.grid-preset-btn {
  height: 38px;
  border: 3px solid #ddd;
  border-radius: 10px;
  background: #f5f5f5;
  font-size: 0.9rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  color: #999;
  font-family: inherit;
}

.grid-preset-btn.active {
  border-color: #5B86E5;
  background: white;
  color: #333;
  transform: scale(1.03);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.grid-preset-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.difficulty-percent {
  width: 100%;
  font-size: 0.7rem;
  font-weight: bold;
  color: #999;
}

.difficulty-time {
  width: 100%;
  font-size: 0.62rem;
  font-weight: bold;
  color: #bbb;
  white-space: nowrap;
}

.difficulty-btn.active .difficulty-percent { color: #5B86E5; }
.difficulty-btn.active .difficulty-time { color: #7a8dc4; }

.target-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.4rem;
  margin-top: 0.5rem;
}

.target-btn {
  height: 44px;
  border: 3px solid #ddd;
  border-radius: 12px;
  background: #f5f5f5;
  font-size: 1.1rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  color: #999;
  font-family: inherit;
}

.target-btn.active {
  border-color: #FFB347;
  background: white;
  color: #333;
  transform: scale(1.05);
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.table-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.4rem;
  margin-top: 0.3rem;
}

.table-btn {
  height: 44px;
  border: 3px solid #ddd;
  border-radius: 12px;
  background: #f5f5f5;
  font-size: 1.2rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  color: #999;
  font-family: inherit;
}

.table-btn.active {
  border-color: #4ECDC4;
  background: white;
  color: #333;
  transform: scale(1.05);
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.btn {
  padding: 0.7rem 1.4rem;
  border: none;
  border-radius: 50px;
  font-size: 1rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 4px 15px rgba(0,0,0,0.15);
}

.btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0,0,0,0.2);
}

.btn:active { transform: translateY(0); }
</style>
