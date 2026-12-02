export const COLORS = ['#FF6B6B', '#4ECDC4', '#FFE66D', '#A8E6CF', '#FFB347', '#E8A0BF', '#95E1D3', '#F38181']

export const COMPLEMENT_TARGETS = [10, 100, 1000, 10000]

export const MIX_MODE = 'mix'
export const PAPERS_PER_GAME = 30

const FR_NUMBER_FORMATTER = new Intl.NumberFormat('fr-FR')

// Formate un nombre à la française (ex. 10000 → « 10 000 »).
export function formatNumber(value) {
  if (value == null || value === '') return ''
  const n = Number(value)
  if (!Number.isFinite(n)) return String(value)
  return FR_NUMBER_FORMATTER.format(n)
}

// Formate les nombres présents dans un texte (ex. « 1234 + 5678 » → « 1 234 + 5 678 »).
export function formatQuestion(question) {
  if (typeof question !== 'string') return question
  return question.replace(/-?\d+/g, match => formatNumber(match))
}

// Chaque mode déclare sa génération : le mode mixte les reprend tous automatiquement.
export const GAME_MODES = [
  {
    id: 'calculs',
    label: 'Calculs',
    icon: '🧮',
    sub: '+ − × ÷',
    className: 'calculs',
    playable: settings => hasNormalOps(settings),
    generate: (settings, count, used) => generateNormalPapers(settings, count, used)
  },
  {
    id: 'table',
    label: 'Tables',
    icon: '📋',
    sub: 'Tables de 1 à 9',
    className: 'table',
    playable: settings => hasTableSelection(settings),
    generate: (settings, count, used) => generateTablePapers(settings, count, used)
  },
  {
    id: 'complements',
    label: 'Compléments',
    icon: '🎯',
    sub: 'Jusqu’à 10, 100, 1000…',
    className: 'complements',
    playable: () => true,
    generate: (settings, count, used) => generateComplementPapers(settings, count, used)
  }
]

export const GRID_MODE_META = {
  id: 'grid',
  label: 'Grille (+)',
  icon: '➕',
  sub: 'Chaque case + le pas',
  className: 'grid'
}

export const GRID_MINUS_MODE_META = {
  id: 'grid-minus',
  label: 'Grille (−)',
  icon: '➖',
  sub: 'Chaque case − le pas',
  className: 'grid-minus'
}

export const GRID_MULTIPLY_MODE_META = {
  id: 'grid-multiply',
  label: 'Grille (×)',
  icon: '✖️',
  sub: 'Chaque case × le pas',
  className: 'grid-multiply'
}

export const GRID_DIVIDE_MODE_META = {
  id: 'grid-divide',
  label: 'Grille (÷)',
  icon: '➗',
  sub: 'Chaque case ÷ le pas',
  className: 'grid-divide'
}

// Toutes les grilles partagent les mêmes réglages, seul le sens de progression change.
export function isGridGameMode(gameMode) {
  return gameMode === 'grid' || gameMode === 'grid-minus' ||
    gameMode === 'grid-multiply' || gameMode === 'grid-divide'
}

// Opérateur appliqué entre deux cases d'une grille.
export function gridOperationForGameMode(gameMode) {
  if (gameMode === 'grid-minus') return '-'
  if (gameMode === 'grid-multiply') return '×'
  if (gameMode === 'grid-divide') return '÷'
  return '+'
}

// Les grilles qui se construisent à partir de la dernière case (opérateurs inverses).
export function gridUsesEndValue(gameMode) {
  return gameMode === 'grid-minus' || gameMode === 'grid-divide'
}

export const MIX_MODE_META = {
  id: MIX_MODE,
  label: 'Mode mixte',
  icon: '🔀',
  sub: 'Tous les modes',
  className: 'mix'
}

// La grille est volontairement hors de GAME_MODES : elle ne participe pas au mode mixte.
export const MENU_MODES = [
  ...GAME_MODES,
  GRID_MODE_META,
  GRID_MINUS_MODE_META,
  GRID_MULTIPLY_MODE_META,
  GRID_DIVIDE_MODE_META,
  MIX_MODE_META
]
export const ALL_GAME_MODES = MENU_MODES.map(mode => mode.id)

// Regroupement du menu principal : les jeux de calculs d'un côté, les grilles de l'autre.
export const MENU_CATEGORIES = [
  {
    id: 'calc',
    label: 'Boîte à calculs',
    icon: '🧮',
    sub: 'Calculs, tables, compléments et mixte',
    className: 'calculs',
    modeIds: [...GAME_MODES.map(mode => mode.id), MIX_MODE]
  },
  {
    id: 'grids',
    label: 'Grilles',
    icon: '🔢',
    sub: 'Nombres cachés',
    className: 'grid',
    modeIds: ['grid', 'grid-minus', 'grid-multiply', 'grid-divide']
  }
]

export function gameModeMeta(id) {
  return MENU_MODES.find(mode => mode.id === id) || MENU_MODES[0]
}

export function gameModeLabel(game) {
  if (game.gameMode === 'complements') {
    return `Compléments à ${formatNumber(game.complementTarget || 10)}`
  }
  if (isGridGameMode(game.gameMode) && game.grid) {
    const step = game.grid.step || 1
    const operation = game.grid.operation === '-' ? '−' : (game.grid.operation || '+')
    const detail = step > 1 || operation !== '+' ? ` · ${operation}${formatNumber(step)}` : ''
    return `Grille ${game.grid.cols} × ${game.grid.rows}${detail}`
  }
  return gameModeMeta(game.gameMode).label
}

export function gameModeIcon(game) {
  return gameModeMeta(game.gameMode).icon
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

export function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function clampInt(value, min, max, fallback) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

function normalizeComplementTarget(value) {
  const n = Number(value)
  return COMPLEMENT_TARGETS.includes(n) ? n : COMPLEMENT_TARGETS[0]
}

export function digitRange(digits) {
  const d = clampInt(digits, 1, 4, 1)
  return [1, 10 ** d - 1]
}

export function randDigits(digits) {
  const [, max] = digitRange(digits)
  return rand(1, max)
}

function digitsFromMax(max) {
  const n = Math.max(1, Math.abs(Number(max) || 1))
  return clampInt(String(Math.floor(n)).length, 1, 4, 1)
}

function normalizeOpConfig(op, raw) {
  const base = DEFAULT_CONFIG[op]
  if (!raw || typeof raw !== 'object') return { ...base }

  if ('aDigits' in raw || 'bDigits' in raw) {
    return {
      aDigits: clampInt(raw.aDigits, 1, 4, base.aDigits),
      bDigits: clampInt(raw.bDigits, 1, 4, base.bDigits)
    }
  }

  // Migration depuis l'ancien format (min/max)
  if (op === '÷') {
    const aDigits = raw.dividendMax != null
      ? digitsFromMax(raw.dividendMax)
      : Math.max(digitsFromMax(raw.divisorMax), digitsFromMax(raw.answerMax))
    const bDigits = digitsFromMax(raw.divisorMax ?? raw.divisorMin)
    return {
      aDigits: clampInt(aDigits, 1, 4, base.aDigits),
      bDigits: clampInt(bDigits, 1, 4, base.bDigits)
    }
  }

  return {
    aDigits: clampInt(digitsFromMax(raw.aMax ?? raw.aMin), 1, 4, base.aDigits),
    bDigits: clampInt(digitsFromMax(raw.bMax ?? raw.bMin), 1, 4, base.bDigits)
  }
}

export const DEFAULT_CONFIG = {
  '+': { aDigits: 2, bDigits: 2 },
  '-': { aDigits: 2, bDigits: 2 },
  '×': { aDigits: 1, bDigits: 1 },
  '÷': { aDigits: 2, bDigits: 1 }
}

export const DIFFICULTY_PRESETS = {
  easy: {
    label: 'Facile',
    icon: '🌱',
    description: 'Nombres jusqu’à 1 chiffre',
    opOptions: { '+': true, '-': true, '×': true, '÷': true },
    config: {
      '+': { aDigits: 1, bDigits: 1 },
      '-': { aDigits: 1, bDigits: 1 },
      '×': { aDigits: 1, bDigits: 1 },
      '÷': { aDigits: 2, bDigits: 1 }
    }
  },
  medium: {
    label: 'Moyen',
    icon: '⚖️',
    description: 'Nombres jusqu’à 2 chiffres',
    opOptions: { '+': true, '-': true, '×': true, '÷': true },
    config: clone(DEFAULT_CONFIG)
  },
  hard: {
    label: 'Difficile',
    icon: '🔥',
    description: 'Nombres jusqu’à 3 chiffres',
    opOptions: { '+': true, '-': true, '×': true, '÷': true },
    config: {
      '+': { aDigits: 3, bDigits: 2 },
      '-': { aDigits: 3, bDigits: 2 },
      '×': { aDigits: 2, bDigits: 1 },
      '÷': { aDigits: 3, bDigits: 1 }
    }
  }
}

export const DIFFICULTY_LEVELS = ['easy', 'medium', 'hard', 'custom']

// Pour la grille, la difficulté correspond au pourcentage de cases masquées.
export const GRID_DIFFICULTY_PERCENT = {
  easy: 5,
  medium: 10,
  hard: 15
}

// Temps de départ et bonus accordé par case trouvée, selon la difficulté.
export const GRID_DIFFICULTY_TIME = {
  easy: { start: 120, bonus: 20 },
  medium: { start: 90, bonus: 12 },
  hard: { start: 60, bonus: 8 }
}

export const GRID_MAX_COLS = 100
export const GRID_MAX_ROWS = 100
export const GRID_MAX_STEP = 1000
export const GRID_MAX_PERCENT = 90

export function defaultSettings() {
  return {
    gameMode: 'calculs',
    complementTarget: COMPLEMENT_TARGETS[0],
    mode: 'flip',
    difficulty: 'custom',
    duration: 120,
    maxTimePerCalc: 30,
    opOptions: { '+': true, '-': true, '×': true, '÷': true },
    config: clone(DEFAULT_CONFIG),
    tableOps: { '×': true, '÷': true },
    selectedTables: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, true])),
    gridCols: 10,
    gridRows: 10,
    gridPercent: 10,
    gridStart: 0,
    gridEnd: 0,
    gridStep: 1,
    gridStartTime: 90,
    gridBonusTime: 12
  }
}

export function normalizeSettings(raw) {
  const base = defaultSettings()
  if (!raw || typeof raw !== 'object') return base

  const gameMode = ALL_GAME_MODES.includes(raw.gameMode) ? raw.gameMode : 'calculs'
  const isGrid = isGridGameMode(gameMode)
  // Migration depuis l'ancienne plage de départ (min/max) : seule la borne basse compte désormais.
  const gridStart = clampInt(raw.gridStart ?? raw.gridStartMin, -99999, 99999, base.gridStart)
  // Pour les grilles (−), la dernière case est la plus petite : elle doit rester positive.
  const gridEnd = clampInt(raw.gridEnd, 0, 99999, base.gridEnd)

  const settings = {
    ...base,
    ...raw,
    gameMode,
    complementTarget: normalizeComplementTarget(raw.complementTarget),
    mode: isGrid ? 'input' : raw.mode === 'input' ? 'input' : 'flip',
    difficulty: DIFFICULTY_LEVELS.includes(raw.difficulty) ? raw.difficulty : 'custom',
    duration: clampInt(raw.duration, 10, 600, base.duration),
    maxTimePerCalc: clampInt(raw.maxTimePerCalc, 5, 120, base.maxTimePerCalc),
    opOptions: { ...base.opOptions, ...(raw.opOptions || {}) },
    tableOps: { ...base.tableOps, ...(raw.tableOps || {}) },
    selectedTables: { ...base.selectedTables, ...(raw.selectedTables || {}) },
    gridCols: clampInt(raw.gridCols, 1, GRID_MAX_COLS, base.gridCols),
    gridRows: clampInt(raw.gridRows, 1, GRID_MAX_ROWS, base.gridRows),
    gridPercent: clampInt(raw.gridPercent, 1, GRID_MAX_PERCENT, base.gridPercent),
    gridStart,
    gridEnd,
    gridStep: clampInt(raw.gridStep, 1, GRID_MAX_STEP, base.gridStep),
    gridStartTime: clampInt(raw.gridStartTime, 10, 3600, base.gridStartTime),
    gridBonusTime: clampInt(raw.gridBonusTime, 0, 120, base.gridBonusTime),
    config: {}
  }

  for (const op of Object.keys(base.config)) {
    settings.config[op] = normalizeOpConfig(op, raw.config && raw.config[op])
  }

  return settings
}

function hasNormalOps(settings) {
  return Object.values(settings.opOptions || {}).some(Boolean)
}

function hasTableSelection(settings) {
  return Object.values(settings.tableOps || {}).some(Boolean) &&
    Object.values(settings.selectedTables || {}).some(Boolean)
}

// Nombre maximal de cases avant de dépasser les entiers sûrs pour base × pas^(n-1).
export function gridMaxSafeCells(base, step) {
  if (!Number.isSafeInteger(base) || !Number.isSafeInteger(step) || step < 1) return 0
  if (base === 0 || step === 1) return GRID_MAX_COLS * GRID_MAX_ROWS
  const absoluteLimit = GRID_MAX_COLS * GRID_MAX_ROWS
  let value = base
  let cells = 1
  while (cells < absoluteLimit) {
    value *= step
    if (!Number.isSafeInteger(value)) break
    cells++
  }
  return cells
}

function isGridSettingsPlayable(settings) {
  const cols = Number(settings.gridCols)
  const rows = Number(settings.gridRows)
  const percent = Number(settings.gridPercent)
  const start = Number(settings.gridStart)
  const end = Number(settings.gridEnd)
  const step = Number(settings.gridStep)
  const startTime = Number(settings.gridStartTime)
  const bonus = Number(settings.gridBonusTime)
  const operation = gridOperationForGameMode(settings.gameMode)
  const multiplicative = operation === '×' || operation === '÷'
  const base = operation === '÷' ? end : start
  const invalidMultiplicative = multiplicative && (
    step < 2 ||
    (operation === '×' ? start === 0 : end <= 0)
  )
  const safeSequence = !multiplicative || gridMaxSafeCells(base, step) >= cols * rows
  return Number.isFinite(cols) && cols >= 1 && cols <= GRID_MAX_COLS &&
    Number.isFinite(rows) && rows >= 1 && rows <= GRID_MAX_ROWS &&
    cols * rows >= 2 &&
    Number.isFinite(percent) && percent >= 1 && percent <= GRID_MAX_PERCENT &&
    Number.isFinite(start) &&
    Number.isFinite(end) && end >= 0 &&
    Number.isFinite(step) && step >= 1 && step <= GRID_MAX_STEP &&
    !invalidMultiplicative &&
    safeSequence &&
    Number.isFinite(startTime) && startTime >= 10 && startTime <= 3600 &&
    Number.isFinite(bonus) && bonus >= 0 && bonus <= 120
}

export function isSettingsPlayable(settings) {
  if (!settings) return false
  const mode = MENU_MODES.find(item => item.id === settings.gameMode)
  if (!mode) return false
  if (mode.id === MIX_MODE) return GAME_MODES.some(item => item.playable(settings))
  if (isGridGameMode(mode.id)) return isGridSettingsPlayable(settings)
  return mode.playable(settings)
}

const MAX_DUPLICATE_RETRIES = 80

function createPaper(settings) {
  const ops = Object.keys(settings.opOptions).filter(op => settings.opOptions[op])
  if (ops.length === 0) return null

  const op = ops[rand(0, ops.length - 1)]
  const cfg = settings.config
  let a, b, answer

  switch (op) {
    case '+': {
      const c = cfg['+']
      a = randDigits(c.aDigits)
      b = randDigits(c.bDigits)
      answer = a + b
      break
    }
    case '-': {
      const c = cfg['-']
      const [, aMax] = digitRange(c.aDigits)
      b = randDigits(c.bDigits)
      if (b > aMax) b = rand(1, aMax)
      a = rand(b, aMax)
      answer = a - b
      break
    }
    case '×': {
      const c = cfg['×']
      a = randDigits(c.aDigits)
      b = randDigits(c.bDigits)
      answer = a * b
      break
    }
    case '÷': {
      const c = cfg['÷']
      const [, aMax] = digitRange(c.aDigits)
      const [, bMaxConfig] = digitRange(c.bDigits)
      for (let attempt = 0; attempt < 40; attempt++) {
        b = rand(1, bMaxConfig)
        const kMax = Math.floor(aMax / b)
        if (kMax >= 1) {
          answer = rand(1, kMax)
          a = b * answer
          break
        }
      }
      if (a == null) {
        b = 1
        a = rand(1, aMax)
        answer = a
      }
      break
    }
  }

  return {
    id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    question: `${a} ${op} ${b}`,
    answer,
    op,
    color: COLORS[rand(0, COLORS.length - 1)]
  }
}

function generatePaper(settings, used) {
  if (!used) return createPaper(settings)

  for (let attempt = 0; attempt < MAX_DUPLICATE_RETRIES; attempt++) {
    const paper = createPaper(settings)
    if (!paper) return null
    if (!used.has(paper.question)) return paper
  }
  return null
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rand(0, i)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

export function generatePapers(settings) {
  const used = new Set()
  const mode = MENU_MODES.find(item => item.id === settings.gameMode) || MENU_MODES[0]

  if (mode.id !== MIX_MODE) return mode.generate(settings, PAPERS_PER_GAME, used)

  const playableModes = GAME_MODES.filter(item => item.playable(settings))
  const modes = playableModes.length ? playableModes : [GAME_MODES[0]]
  const base = Math.floor(PAPERS_PER_GAME / modes.length)
  const remainder = PAPERS_PER_GAME % modes.length
  const papers = modes.flatMap((item, index) => (
    item.generate(settings, base + (index < remainder ? 1 : 0), used)
  ))

  return shuffle(papers)
}

function generateNormalPapers(settings, count, used = new Set()) {
  const papers = []
  for (let i = 0; i < count; i++) {
    const paper = generatePaper(settings, used)
    if (!paper) break
    used.add(paper.question)
    papers.push(paper)
  }
  return papers
}

function generateComplementPapers(settings, count, used = new Set()) {
  const target = normalizeComplementTarget(settings.complementTarget)
  const pool = []
  for (let a = 1; a < target; a++) pool.push(a)
  shuffle(pool)

  const papers = []
  let index = 0
  let cycle = 0
  while (papers.length < count && pool.length > 0) {
    const position = index % pool.length
    if (position === 0 && index > 0) {
      cycle++
      shuffle(pool)
    }
    const a = pool[position]
    index++
    const question = `${a} + ? = ${target}`
    if (cycle === 0 && used.has(question)) continue
    used.add(question)
    papers.push({
      id: `p-${Date.now()}-${papers.length}-${Math.random().toString(36).slice(2, 6)}`,
      question,
      answer: target - a,
      op: '+',
      color: COLORS[rand(0, COLORS.length - 1)]
    })
  }
  return papers
}

function generateTablePapers(settings, limit, used = new Set()) {
  const activeOps = Object.entries(settings.tableOps).filter(([, active]) => active).map(([op]) => op)
  const activeTables = Object.entries(settings.selectedTables)
    .filter(([, active]) => active)
    .map(([n]) => parseInt(n, 10))

  if (activeOps.length === 0 || activeTables.length === 0) return []

  const all = []
  for (const table of activeTables) {
    for (let a = 1; a <= 9; a++) {
      for (const op of activeOps) {
        if (op === '×') {
          all.push({ question: `${a} × ${table}`, answer: a * table, op })
        } else {
          all.push({ question: `${a * table} ÷ ${table}`, answer: a, op })
        }
      }
    }
  }

  shuffle(all)

  const selected = []
  for (const paper of all) {
    if (used.has(paper.question)) continue
    used.add(paper.question)
    selected.push(paper)
    if (selected.length >= limit) break
  }

  return selected.map((paper, i) => ({
    id: `p-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
    ...paper,
    color: COLORS[rand(0, COLORS.length - 1)]
  }))
}

export function gridHiddenCount(cols, rows, percent) {
  const total = Math.max(1, clampInt(cols, 1, GRID_MAX_COLS, 10) * clampInt(rows, 1, GRID_MAX_ROWS, 10))
  const p = clampInt(percent, 1, GRID_MAX_PERCENT, 10)
  // On garde toujours au moins une case visible pour que la grille reste devinable.
  const maxHidden = Math.max(1, total - 1)
  return Math.min(maxHidden, Math.max(1, Math.round(total * p / 100)))
}

function createGrid(settings) {
  const cols = settings.gridCols
  const rows = settings.gridRows
  const total = cols * rows
  const step = settings.gridStep
  const operation = gridOperationForGameMode(settings.gameMode)
  const values = new Array(total)

  if (operation === '×') {
    let value = settings.gridStart
    for (let index = 0; index < total; index++) {
      values[index] = value
      value *= step
    }
  } else if (operation === '÷') {
    // On remonte depuis la dernière case en multipliant : chaque division reste entière.
    let value = settings.gridEnd
    for (let index = total - 1; index >= 0; index--) {
      values[index] = value
      value *= step
    }
  } else if (operation === '-') {
    const start = settings.gridEnd + (total - 1) * step
    for (let index = 0; index < total; index++) {
      values[index] = start - index * step
    }
  } else {
    for (let index = 0; index < total; index++) {
      values[index] = settings.gridStart + index * step
    }
  }

  const start = values[0]
  const end = values[total - 1]
  const cells = values.map(value => ({
    value,
    hidden: false,
    revealed: false,
    correct: null,
    userAnswer: null
  }))

  const hiddenCount = gridHiddenCount(cols, rows, settings.gridPercent)
  const indexes = shuffle(Array.from({ length: total }, (_, index) => index))
  for (let i = 0; i < hiddenCount; i++) {
    cells[indexes[i]].hidden = true
  }

  return {
    cols,
    rows,
    start,
    end,
    operation,
    step,
    percent: settings.gridPercent,
    hiddenCount,
    cells
  }
}

export function isGridComplete(grid) {
  if (!grid || !Array.isArray(grid.cells) || grid.cells.length === 0) return false
  let hasHidden = false
  for (const cell of grid.cells) {
    if (!cell.hidden) continue
    hasHidden = true
    if (!cell.revealed) return false
  }
  return hasHidden
}

export function createGame(settings) {
  const normalized = normalizeSettings(settings)
  const isGrid = isGridGameMode(normalized.gameMode)
  const startTime = isGrid ? normalized.gridStartTime : normalized.duration

  return {
    id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    gameMode: normalized.gameMode,
    complementTarget: normalized.complementTarget,
    mode: normalized.mode,
    duration: startTime,
    maxTimePerCalc: normalized.maxTimePerCalc,
    opOptions: clone(normalized.opOptions),
    config: clone(normalized.config),
    tableOps: clone(normalized.tableOps),
    selectedTables: clone(normalized.selectedTables),
    papers: isGrid ? [] : generatePapers(normalized),
    grid: isGrid ? createGrid(normalized) : null,
    gridBonusTime: isGrid ? normalized.gridBonusTime : 0,
    currentPaper: null,
    phase: isGrid ? 'grid' : 'box',
    answerLocked: false,
    streak: 0,
    total: 0,
    correct: 0,
    history: [],
    timeRemaining: startTime,
    calcTimeLeft: normalized.maxTimePerCalc,
    status: 'playing',
    finishReason: null
  }
}

function uniquePapers(papers, allowDuplicates = false) {
  const seen = new Set()
  return papers.filter(paper => {
    if (!paper || typeof paper.question !== 'string' || !Number.isFinite(paper.answer)) return false
    if (!allowDuplicates && seen.has(paper.question)) return false
    seen.add(paper.question)
    return true
  })
}

function normalizeGrid(raw) {
  if (!raw || !Array.isArray(raw.cells) || raw.cells.length === 0) return null

  const cols = clampInt(raw.cols, 1, GRID_MAX_COLS, 10)
  const rows = clampInt(raw.rows, 1, GRID_MAX_ROWS, 10)
  if (raw.cells.length !== cols * rows) return null

  const cells = raw.cells.map(cell => ({
    value: Number.isFinite(cell?.value) ? cell.value : 0,
    hidden: Boolean(cell?.hidden),
    revealed: Boolean(cell?.revealed),
    correct: typeof cell?.correct === 'boolean' ? cell.correct : null,
    userAnswer: Number.isFinite(cell?.userAnswer) ? cell.userAnswer : null
  }))

  if (!cells.some(cell => cell.hidden)) return null

  const operation = ['+', '-', '×', '÷'].includes(raw.operation) ? raw.operation : '+'

  return {
    cols,
    rows,
    start: Number.isFinite(raw.start) ? raw.start : cells[0].value,
    end: Number.isFinite(raw.end) ? raw.end : cells[cells.length - 1].value,
    operation,
    step: clampInt(raw.step, 1, GRID_MAX_STEP, 1),
    percent: clampInt(raw.percent, 1, GRID_MAX_PERCENT, 10),
    hiddenCount: cells.filter(cell => cell.hidden).length,
    cells
  }
}

export function normalizeGame(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.papers)) return null

  const gameMode = ALL_GAME_MODES.includes(raw.gameMode) ? raw.gameMode : 'calculs'
  const isGrid = isGridGameMode(gameMode)
  const duration = clampInt(raw.duration, 10, isGrid ? 3600 : 600, isGrid ? 90 : 120)
  const maxTimePerCalc = clampInt(raw.maxTimePerCalc, 5, 120, 30)
  const gridBonusTime = isGrid ? clampInt(raw.gridBonusTime, 0, 120, 12) : 0
  const grid = isGrid ? normalizeGrid(raw.grid) : null
  if (isGrid && !grid) return null

  return {
    ...raw,
    id: typeof raw.id === 'string' ? raw.id : `g-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
    gameMode,
    complementTarget: normalizeComplementTarget(raw.complementTarget),
    mode: isGrid ? 'input' : raw.mode === 'input' ? 'input' : 'flip',
    duration,
    maxTimePerCalc,
    papers: uniquePapers(raw.papers, gameMode === 'complements' || gameMode === MIX_MODE),
    grid,
    gridBonusTime,
    phase: isGrid ? 'grid' : raw.phase,
    history: Array.isArray(raw.history) ? raw.history : [],
    answerLocked: Boolean(raw.answerLocked),
    streak: Number.isFinite(raw.streak) ? raw.streak : 0,
    total: Number.isFinite(raw.total) ? raw.total : 0,
    correct: Number.isFinite(raw.correct) ? raw.correct : 0,
    timeRemaining: Number.isFinite(raw.timeRemaining) ? raw.timeRemaining : duration,
    calcTimeLeft: Number.isFinite(raw.calcTimeLeft) ? raw.calcTimeLeft : maxTimePerCalc,
    status: 'playing',
    finishReason: null
  }
}

export function formatTime(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0)
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}
