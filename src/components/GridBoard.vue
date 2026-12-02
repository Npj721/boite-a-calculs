<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { formatNumber } from '@/lib/game'

const props = defineProps({
  game: { type: Object, required: true }
})

const emit = defineEmits(['solved'])

const MIN_CELL = 34
const MAX_CELL = 76
const GAP = 4

const scrollEl = ref(null)
const inputEl = ref(null)
const cellSize = ref(46)
const activeIndex = ref(null)
const answer = ref('')
const inputError = ref(false)
let resizeObserver = null

const grid = computed(() => props.game.grid)
const cells = computed(() => grid.value?.cells || [])
const step = computed(() => grid.value?.step || 1)
const operation = computed(() => {
  const value = grid.value?.operation
  if (value === '-') return '−'
  return value || '+'
})

const hiddenTotal = computed(() => cells.value.filter(cell => cell.hidden).length)
const hiddenLeft = computed(() => cells.value.filter(cell => cell.hidden && !cell.revealed).length)

const activeCell = computed(() => (
  activeIndex.value === null ? null : cells.value[activeIndex.value] || null
))

const activeCoords = computed(() => {
  if (activeIndex.value === null || !grid.value) return null
  return {
    row: Math.floor(activeIndex.value / grid.value.cols) + 1,
    col: (activeIndex.value % grid.value.cols) + 1
  }
})

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${grid.value.cols}, ${cellSize.value}px)`,
  gridAutoRows: `${cellSize.value}px`,
  gap: `${GAP}px`
}))

function computeCellSize() {
  const el = scrollEl.value
  if (!el || !grid.value) return

  const rect = el.getBoundingClientRect()
  const availableWidth = rect.width - 8 - GAP * (grid.value.cols - 1)
  const availableHeight = rect.height - 8 - GAP * (grid.value.rows - 1)
  const fit = Math.floor(Math.min(availableWidth / grid.value.cols, availableHeight / grid.value.rows))
  const safe = Number.isFinite(fit) ? fit : MIN_CELL
  cellSize.value = Math.max(MIN_CELL, Math.min(MAX_CELL, safe))
}

function openCell(index) {
  const cell = cells.value[index]
  if (!cell || !cell.hidden || cell.revealed) return
  activeIndex.value = index
  answer.value = ''
  inputError.value = false
  nextTick(() => inputEl.value?.focus({ preventScroll: true }))
}

function closeCell() {
  activeIndex.value = null
  answer.value = ''
  inputError.value = false
}

function submit() {
  if (activeIndex.value === null) return
  const raw = String(answer.value ?? '').trim()
  if (raw === '') {
    inputError.value = true
    return
  }

  const num = Number(raw)
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    inputError.value = true
    return
  }

  const index = activeIndex.value
  const cell = cells.value[index]
  const correct = num === cell.value

  cell.revealed = true
  cell.correct = correct
  cell.userAnswer = num

  closeCell()
  emit('solved', {
    index,
    correct,
    value: cell.value,
    userAnswer: num
  })
}

function cellClass(cell, index) {
  return {
    hidden: cell.hidden && !cell.revealed,
    found: cell.hidden && cell.revealed && cell.correct === true,
    wrong: cell.hidden && cell.revealed && cell.correct === false,
    selected: activeIndex.value === index
  }
}

function cellStyle(cell) {
  if (cell.hidden && !cell.revealed) return {}
  const length = formatNumber(cell.value).length
  if (length >= 9) return { fontSize: '0.52rem' }
  if (length >= 7) return { fontSize: '0.6rem' }
  if (length >= 6) return { fontSize: '0.68rem' }
  if (length >= 5) return { fontSize: '0.78rem' }
  if (length >= 4) return { fontSize: '0.88rem' }
  return {}
}

function cellTitle(index) {
  const row = Math.floor(index / grid.value.cols) + 1
  const col = (index % grid.value.cols) + 1
  return `Ligne ${row}, colonne ${col}`
}

onMounted(() => {
  nextTick(computeCellSize)
  if (typeof ResizeObserver !== 'undefined' && scrollEl.value) {
    resizeObserver = new ResizeObserver(computeCellSize)
    resizeObserver.observe(scrollEl.value)
  }
  window.addEventListener('resize', computeCellSize)
})

onBeforeUnmount(() => {
  if (resizeObserver) resizeObserver.disconnect()
  window.removeEventListener('resize', computeCellSize)
})
</script>

<template>
  <div class="grid-board">
    <div ref="scrollEl" class="grid-scroll">
      <div class="grid" :style="gridStyle">
        <button
          v-for="(cell, index) in cells"
          :key="index"
          type="button"
          class="cell"
          :class="cellClass(cell, index)"
          :style="cellStyle(cell)"
          :title="cellTitle(index)"
          :aria-label="cellTitle(index)"
          @click="openCell(index)"
        >
          <span v-if="cell.hidden && !cell.revealed">?</span>
          <span v-else>{{ formatNumber(cell.value) }}</span>
        </button>
      </div>
    </div>

    <div class="grid-bar" :class="{ editing: activeCell }">
      <template v-if="activeCell && activeCoords">
        <span class="bar-coords">L{{ activeCoords.row }} · C{{ activeCoords.col }}</span>
        <input
          ref="inputEl"
          v-model="answer"
          class="grid-input"
          :class="{ shake: inputError }"
          type="number"
          inputmode="numeric"
          placeholder="?"
          @input="inputError = false"
          @keydown.enter.prevent="submit"
          @keydown.esc="closeCell"
        />
        <button class="bar-btn validate" @click="submit">Valider ✅</button>
        <button class="bar-btn cancel" title="Annuler" @click="closeCell">✕</button>
      </template>
      <template v-else>
        <span class="bar-hint">Clique sur un « ? » pour deviner le nombre ({{ operation }}{{ formatNumber(step) }} par case).</span>
        <span class="bar-left">🔎 {{ formatNumber(hiddenLeft) }} / {{ formatNumber(hiddenTotal) }}</span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.grid-board {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.grid-bar {
  position: sticky;
  bottom: 0;
  z-index: 20;
  flex-shrink: 0;
  min-height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  padding: 0.3rem 0.6rem;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  font-weight: bold;
  color: #555;
}

.grid-bar.editing {
  background: rgba(255, 255, 255, 0.97);
}

.bar-hint {
  font-size: 0.9rem;
  color: #777;
}

.bar-left {
  font-size: 0.9rem;
  color: #4ECDC4;
  white-space: nowrap;
}

.bar-coords {
  font-size: 0.9rem;
  color: #555;
  white-space: nowrap;
}

.grid-input {
  width: 130px;
  height: 40px;
  font-size: 1.4rem;
  font-weight: bold;
  text-align: center;
  border: 3px solid #ddd;
  border-radius: 12px;
  outline: none;
  font-family: inherit;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.grid-input:focus {
  border-color: #4ECDC4;
  box-shadow: 0 0 0 4px rgba(78, 205, 196, 0.2);
}

.grid-input.shake {
  animation: shakeInput 0.4s ease;
  border-color: #FF6B6B;
}

@keyframes shakeInput {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-8px); }
  40% { transform: translateX(8px); }
  60% { transform: translateX(-5px); }
  80% { transform: translateX(5px); }
}

.bar-btn {
  border: none;
  border-radius: 10px;
  padding: 0.55rem 0.9rem;
  font-size: 0.9rem;
  font-weight: bold;
  font-family: inherit;
  cursor: pointer;
  transition: filter 0.2s;
}

.bar-btn.validate {
  background: linear-gradient(135deg, #4ECDC4, #44B09E);
  color: white;
}

.bar-btn.cancel {
  background: #f0f0f0;
  color: #777;
}

.bar-btn:hover { filter: brightness(1.07); }

.grid-scroll {
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: auto;
  display: flex;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.35);
  padding: 4px;
  box-sizing: border-box;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

.grid {
  display: grid;
  flex-shrink: 0;
  margin: auto;
}

.cell {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.92);
  color: #333;
  font-family: inherit;
  font-size: 1rem;
  font-weight: bold;
  line-height: 1;
  cursor: default;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
  transition: transform 0.12s, background 0.2s;
}

.cell.hidden {
  cursor: pointer;
  background: linear-gradient(135deg, #7F7FD5, #5B86E5);
  color: white;
  font-size: 1.15rem;
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.35), 0 2px 6px rgba(91, 134, 229, 0.35);
}

.cell.hidden:hover {
  transform: scale(1.08);
}

.cell.selected {
  outline: 3px solid #FFE66D;
  outline-offset: 1px;
}

.cell.found {
  background: linear-gradient(135deg, #4ECDC4, #44B09E);
  color: white;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08);
}

.cell.wrong {
  background: linear-gradient(135deg, #FF6B6B, #ee5a24);
  color: white;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08);
}

@media (max-width: 480px) {
  .grid-bar { min-height: 46px; padding: 0.25rem 0.4rem; gap: 0.35rem; }
  .bar-hint { font-size: 0.78rem; }
  .bar-coords { font-size: 0.78rem; }
  .grid-input { width: 110px; height: 38px; font-size: 1.2rem; }
  .bar-btn { padding: 0.5rem 0.7rem; font-size: 0.82rem; }
}
</style>
