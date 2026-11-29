<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import atlas from '@/assets/BunnyMath/texture.json'
import textureUrl from '@/assets/BunnyMath/texture.png'

const props = defineProps({
  ambient: { type: String, default: 'idle' }
})

const FRAME_MS = 125
const SOURCE_SIZE = 512

function buildAnimations() {
  const groups = {}
  for (const [file, data] of Object.entries(atlas.frames)) {
    const match = /^([A-Za-z]+)_(\d+)\.png$/.exec(file)
    if (!match) continue
    const name = match[1].toLowerCase()
    if (!groups[name]) groups[name] = []
    groups[name].push({ index: Number(match[2]), ...data })
  }
  for (const frames of Object.values(groups)) {
    frames.sort((a, b) => a.index - b.index)
  }
  return groups
}

const animations = buildAnimations()
const fallbackFrames = animations.idle || Object.values(animations)[0] || []
const atlasSize = atlas.meta.size

function hasAnimation(name) {
  return Boolean(animations[name] && animations[name].length)
}

function spriteHeight() {
  if (typeof window === 'undefined') return 150
  if (window.innerWidth < 480) return 120
  if (window.innerWidth < 768) return 150
  return 180
}

const height = ref(spriteHeight())
const currentName = ref(hasAnimation(props.ambient) ? props.ambient : 'idle')
const currentIndex = ref(0)
const oneShot = ref(false)
let timer = null

const currentFrame = computed(() => {
  const frames = hasAnimation(currentName.value) ? animations[currentName.value] : fallbackFrames
  return frames[Math.min(currentIndex.value, frames.length - 1)] || null
})

const canvasStyle = computed(() => {
  const scale = height.value / SOURCE_SIZE
  return {
    width: `${SOURCE_SIZE * scale}px`,
    height: `${SOURCE_SIZE * scale}px`
  }
})

const frameStyle = computed(() => {
  const frame = currentFrame.value
  if (!frame) return {}
  const scale = height.value / SOURCE_SIZE
  return {
    width: `${frame.frame.w * scale}px`,
    height: `${frame.frame.h * scale}px`,
    left: `${frame.spriteSourceSize.x * scale}px`,
    top: `${frame.spriteSourceSize.y * scale}px`,
    backgroundImage: `url("${textureUrl}")`,
    backgroundSize: `${atlasSize.w * scale}px ${atlasSize.h * scale}px`,
    backgroundPosition: `${-frame.frame.x * scale}px ${-frame.frame.y * scale}px`
  }
})

function step() {
  const frames = hasAnimation(currentName.value) ? animations[currentName.value] : fallbackFrames
  if (!frames.length) return

  if (currentIndex.value < frames.length - 1) {
    currentIndex.value++
    return
  }

  if (oneShot.value) {
    oneShot.value = false
    currentName.value = hasAnimation(props.ambient) ? props.ambient : 'idle'
    currentIndex.value = 0
    return
  }

  currentIndex.value = 0
}

function playOnce(name) {
  if (!hasAnimation(name)) return
  currentName.value = name
  currentIndex.value = 0
  oneShot.value = true
}

function onResize() {
  height.value = spriteHeight()
}

defineExpose({ playOnce })

watch(() => props.ambient, name => {
  if (oneShot.value) return
  currentName.value = hasAnimation(name) ? name : 'idle'
  currentIndex.value = 0
})

onMounted(() => {
  timer = setInterval(step, FRAME_MS)
  if (typeof window !== 'undefined') window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  clearInterval(timer)
  timer = null
  if (typeof window !== 'undefined') window.removeEventListener('resize', onResize)
})
</script>

<template>
  <div class="bunny-canvas" :style="canvasStyle" aria-hidden="true">
    <div class="bunny-frame" :style="frameStyle"></div>
  </div>
</template>

<style scoped>
.bunny-canvas {
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  pointer-events: none;
  filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.18));
}

.bunny-frame {
  position: absolute;
  background-repeat: no-repeat;
}
</style>
