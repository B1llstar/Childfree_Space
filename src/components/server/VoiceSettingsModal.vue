<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="modelValue" class="vs-backdrop" @click.self="$emit('update:modelValue', false)">
        <div class="vs-modal">

          <!-- Header -->
          <div class="vs-header">
            <div class="vs-title-wrap">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
              <span class="vs-title">Voice Settings</span>
            </div>
            <button class="vs-close" @click="$emit('update:modelValue', false)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          <div class="vs-body">

            <!-- Input device -->
            <div class="vs-section">
              <label class="vs-label">Input Device (Microphone)</label>
              <select v-model="selectedInput" class="vs-select" @change="applyInputDevice">
                <option value="">Default</option>
                <option v-for="d in inputDevices" :key="d.deviceId" :value="d.deviceId">
                  {{ d.label || 'Microphone ' + d.deviceId.slice(0, 6) }}
                </option>
              </select>

              <!-- Input volume meter -->
              <div class="vs-meter-row">
                <span class="vs-meter-label">Input level</span>
                <div class="vs-meter">
                  <div class="vs-meter-fill" :style="{ width: inputLevel + '%' }"></div>
                </div>
              </div>

              <!-- Test mic -->
              <button class="vs-test-btn" :class="{ active: testing }" @click="toggleTest">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>
                {{ testing ? 'Stop Test' : 'Test Microphone' }}
              </button>
              <p v-if="testing" class="vs-hint">Speak — you should see the input level move.</p>
            </div>

            <!-- Output device -->
            <div class="vs-section">
              <label class="vs-label">Output Device (Speakers / Headphones)</label>
              <select v-model="selectedOutput" class="vs-select" @change="applyOutputDevice">
                <option value="">Default</option>
                <option v-for="d in outputDevices" :key="d.deviceId" :value="d.deviceId">
                  {{ d.label || 'Speaker ' + d.deviceId.slice(0, 6) }}
                </option>
              </select>
            </div>

            <!-- Input volume -->
            <div class="vs-section">
              <label class="vs-label">Input Volume <span class="vs-value">{{ inputVolume }}%</span></label>
              <input type="range" v-model.number="inputVolume" min="0" max="200" class="vs-slider" @input="applyInputVolume" />
            </div>

            <!-- Output volume -->
            <div class="vs-section">
              <label class="vs-label">Output Volume <span class="vs-value">{{ outputVolume }}%</span></label>
              <input type="range" v-model.number="outputVolume" min="0" max="200" class="vs-slider" @input="applyOutputVolume" />
            </div>

            <!-- Processing toggles -->
            <div class="vs-section">
              <label class="vs-label">Voice Processing</label>
              <div class="vs-toggles">
                <label class="vs-toggle-row">
                  <div class="vs-toggle-info">
                    <span class="vs-toggle-name">Noise Suppression</span>
                    <span class="vs-toggle-desc">Reduces background noise like fans and keyboards</span>
                  </div>
                  <button class="vs-toggle" :class="{ on: noiseSuppression }" @click="noiseSuppression = !noiseSuppression; savePrefs()">
                    <span class="vs-toggle-knob"></span>
                  </button>
                </label>
                <label class="vs-toggle-row">
                  <div class="vs-toggle-info">
                    <span class="vs-toggle-name">Echo Cancellation</span>
                    <span class="vs-toggle-desc">Prevents your speakers from feeding back into your mic</span>
                  </div>
                  <button class="vs-toggle" :class="{ on: echoCancellation }" @click="echoCancellation = !echoCancellation; savePrefs()">
                    <span class="vs-toggle-knob"></span>
                  </button>
                </label>
                <label class="vs-toggle-row">
                  <div class="vs-toggle-info">
                    <span class="vs-toggle-name">Auto Gain Control</span>
                    <span class="vs-toggle-desc">Automatically adjusts your mic volume to stay consistent</span>
                  </div>
                  <button class="vs-toggle" :class="{ on: autoGain }" @click="autoGain = !autoGain; savePrefs()">
                    <span class="vs-toggle-knob"></span>
                  </button>
                </label>
              </div>
            </div>

            <!-- Ear monitor -->
            <div class="vs-section">
              <label class="vs-label">Voice Processing</label>
              <div class="vs-toggles">
                <label class="vs-toggle-row">
                  <div class="vs-toggle-info">
                    <span class="vs-toggle-name">Ear Monitor</span>
                    <span class="vs-toggle-desc">Hear yourself through your speakers/headphones for testing</span>
                  </div>
                  <button class="vs-toggle" :class="{ on: earMonitor }" @click="toggleEarMonitor">
                    <span class="vs-toggle-knob"></span>
                  </button>
                </label>
              </div>
              <p v-if="earMonitor" class="vs-hint" style="margin-top:6px">Ear monitor active — you are hearing your own mic.</p>
            </div>

            <!-- Push to talk (future) -->
            <div class="vs-section vs-ptt-section">
              <label class="vs-label">Push to Talk</label>
              <p class="vs-hint" style="margin:0">Coming soon — hold a key to unmute while in voice channels.</p>
            </div>

          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch, onUnmounted } from 'vue'

const props = defineProps({ modelValue: Boolean })
const emit  = defineEmits(['update:modelValue'])

// ── Device lists ───────────────────────────────────────────────────────────────
const inputDevices  = ref([])
const outputDevices = ref([])
const selectedInput  = ref('')
const selectedOutput = ref('')

// ── Levels & volumes ───────────────────────────────────────────────────────────
const inputLevel   = ref(0)
const inputVolume  = ref(100)
const outputVolume = ref(100)

// ── Processing ─────────────────────────────────────────────────────────────────
const noiseSuppression = ref(true)
const echoCancellation  = ref(true)
const autoGain          = ref(true)

// ── Mic test ───────────────────────────────────────────────────────────────────
const testing = ref(false)
let _testStream   = null
let _analyser     = null
let _animFrame    = null
let _audioCtx     = null

// ── Ear monitor ────────────────────────────────────────────────────────────────
const earMonitor = ref(false)
let _earStream    = null
let _earCtx       = null
let _earGain      = null
let _earEl        = null

// ── Prefs key ──────────────────────────────────────────────────────────────────
const PREFS_KEY = 'cfc_voice_prefs'

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return
    const p = JSON.parse(raw)
    if (p.selectedInput)     selectedInput.value     = p.selectedInput
    if (p.selectedOutput)    selectedOutput.value    = p.selectedOutput
    if (p.inputVolume  != null) inputVolume.value  = p.inputVolume
    if (p.outputVolume != null) outputVolume.value = p.outputVolume
    if (p.noiseSuppression != null) noiseSuppression.value = p.noiseSuppression
    if (p.echoCancellation  != null) echoCancellation.value  = p.echoCancellation
    if (p.autoGain != null)  autoGain.value  = p.autoGain
  } catch {}
}

function savePrefs() {
  localStorage.setItem(PREFS_KEY, JSON.stringify({
    selectedInput:     selectedInput.value,
    selectedOutput:    selectedOutput.value,
    inputVolume:       inputVolume.value,
    outputVolume:      outputVolume.value,
    noiseSuppression:  noiseSuppression.value,
    echoCancellation:  echoCancellation.value,
    autoGain:          autoGain.value,
  }))
}

async function enumerateDevices() {
  try {
    // Must request permission first or labels will be blank
    await navigator.mediaDevices.getUserMedia({ audio: true }).then(s => s.getTracks().forEach(t => t.stop()))
    const devices = await navigator.mediaDevices.enumerateDevices()
    inputDevices.value  = devices.filter(d => d.kind === 'audioinput')
    outputDevices.value = devices.filter(d => d.kind === 'audiooutput')
  } catch (e) {
    console.warn('[VoiceSettings] enumerateDevices error:', e)
  }
}

function applyInputDevice()  { savePrefs() }
function applyOutputDevice() { savePrefs() }
function applyInputVolume()  { savePrefs() }
function applyOutputVolume() { savePrefs() }

// ── Mic test ───────────────────────────────────────────────────────────────────
async function toggleTest() {
  if (testing.value) {
    stopTest()
  } else {
    await startTest()
  }
}

async function startTest() {
  try {
    const constraints = {
      audio: {
        deviceId:          selectedInput.value  ? { exact: selectedInput.value  } : undefined,
        noiseSuppression:  noiseSuppression.value,
        echoCancellation:  echoCancellation.value,
        autoGainControl:   autoGain.value,
      }
    }
    _testStream = await navigator.mediaDevices.getUserMedia(constraints)
    _audioCtx   = new AudioContext()
    const src   = _audioCtx.createMediaStreamSource(_testStream)
    _analyser   = _audioCtx.createAnalyser()
    _analyser.fftSize = 256
    src.connect(_analyser)
    testing.value = true
    measureLevel()
  } catch (e) {
    console.warn('[VoiceSettings] mic test error:', e)
  }
}

function measureLevel() {
  if (!_analyser) return
  const data = new Uint8Array(_analyser.frequencyBinCount)
  _analyser.getByteFrequencyData(data)
  const avg = data.reduce((a, b) => a + b, 0) / data.length
  inputLevel.value = Math.min(100, Math.round((avg / 128) * 100 * (inputVolume.value / 100)))
  _animFrame = requestAnimationFrame(measureLevel)
}

function stopTest() {
  cancelAnimationFrame(_animFrame)
  _testStream?.getTracks().forEach(t => t.stop())
  _audioCtx?.close()
  _testStream = null
  _analyser   = null
  _audioCtx   = null
  testing.value  = false
  inputLevel.value = 0
}

async function toggleEarMonitor() {
  if (earMonitor.value) {
    stopEarMonitor()
  } else {
    await startEarMonitor()
  }
}

async function startEarMonitor() {
  try {
    const constraints = {
      audio: {
        deviceId:         selectedInput.value ? { exact: selectedInput.value } : undefined,
        noiseSuppression: noiseSuppression.value,
        echoCancellation: echoCancellation.value,
        autoGainControl:  autoGain.value,
      }
    }
    _earStream = await navigator.mediaDevices.getUserMedia(constraints)
    _earCtx    = new AudioContext()
    const src  = _earCtx.createMediaStreamSource(_earStream)
    _earGain   = _earCtx.createGain()
    _earGain.gain.value = outputVolume.value / 100
    src.connect(_earGain)
    _earGain.connect(_earCtx.destination)

    // Set output device if supported
    if (selectedOutput.value && _earCtx.setSinkId) {
      try { await _earCtx.setSinkId(selectedOutput.value) } catch {}
    }

    earMonitor.value = true
  } catch (e) {
    console.warn('[VoiceSettings] ear monitor error:', e)
  }
}

function stopEarMonitor() {
  _earGain?.disconnect()
  _earCtx?.close()
  _earStream?.getTracks().forEach(t => t.stop())
  _earStream = null
  _earCtx    = null
  _earGain   = null
  earMonitor.value = false
}

// ── Lifecycle ──────────────────────────────────────────────────────────────────
watch(() => props.modelValue, async (open) => {
  if (open) {
    loadPrefs()
    await enumerateDevices()
  } else {
    stopTest()
    stopEarMonitor()
  }
})

onUnmounted(() => {
  stopTest()
  stopEarMonitor()
})
</script>

<style scoped>
.vs-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.72);
  backdrop-filter: blur(5px);
  z-index: 9000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.vs-modal {
  background: #13121a;
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 18px;
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 32px 80px rgba(0,0,0,0.65);
  overflow: hidden;
}

/* Header */
.vs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 22px 16px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
  flex-shrink: 0;
}

.vs-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #a855f7;
}

.vs-title {
  font-size: 16px;
  font-weight: 800;
  color: #f1f5f9;
}

.vs-close {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  transition: color 0.15s;
}
.vs-close:hover { color: #f1f5f9; }

/* Body */
.vs-body {
  overflow-y: auto;
  padding: 20px 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 22px;
  scrollbar-width: thin;
  scrollbar-color: rgba(168,85,247,0.3) transparent;
}

.vs-section { display: flex; flex-direction: column; gap: 10px; }

.vs-label {
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.vs-value {
  font-size: 12px;
  color: #a855f7;
  font-weight: 700;
  text-transform: none;
  letter-spacing: 0;
}

.vs-select {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 10px;
  color: #f1f5f9;
  font-size: 13.5px;
  padding: 10px 12px;
  outline: none;
  width: 100%;
  transition: border-color 0.15s;
}
.vs-select:focus { border-color: rgba(168,85,247,0.5); }
.vs-select option { background: #1e1c2a; }

/* Meter */
.vs-meter-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.vs-meter-label { font-size: 12px; color: #64748b; flex-shrink: 0; }
.vs-meter {
  flex: 1;
  height: 6px;
  background: rgba(255,255,255,0.07);
  border-radius: 4px;
  overflow: hidden;
}
.vs-meter-fill {
  height: 100%;
  background: linear-gradient(90deg, #22c55e, #a3e635);
  border-radius: 4px;
  transition: width 0.05s;
}

/* Test mic button */
.vs-test-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: rgba(168,85,247,0.12);
  border: 1px solid rgba(168,85,247,0.3);
  border-radius: 9px;
  color: #a855f7;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 16px;
  cursor: pointer;
  align-self: flex-start;
  transition: all 0.15s;
}
.vs-test-btn:hover { background: rgba(168,85,247,0.2); }
.vs-test-btn.active {
  background: rgba(248,113,113,0.12);
  border-color: rgba(248,113,113,0.35);
  color: #f87171;
}

/* Slider */
.vs-slider {
  width: 100%;
  appearance: none;
  height: 4px;
  border-radius: 4px;
  background: rgba(255,255,255,0.1);
  outline: none;
  cursor: pointer;
}
.vs-slider::-webkit-slider-thumb {
  appearance: none;
  width: 16px; height: 16px;
  border-radius: 50%;
  background: #a855f7;
  cursor: pointer;
  box-shadow: 0 0 0 3px rgba(168,85,247,0.2);
}
.vs-slider::-moz-range-thumb {
  width: 16px; height: 16px;
  border-radius: 50%;
  background: #a855f7;
  border: none;
  cursor: pointer;
}

/* Toggles */
.vs-toggles { display: flex; flex-direction: column; gap: 4px; }

.vs-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 14px;
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.06);
  border-radius: 10px;
  cursor: pointer;
}
.vs-toggle-row:hover { background: rgba(255,255,255,0.05); }

.vs-toggle-info { flex: 1; min-width: 0; }
.vs-toggle-name { font-size: 13.5px; font-weight: 600; color: #f1f5f9; display: block; }
.vs-toggle-desc { font-size: 12px; color: #64748b; display: block; margin-top: 2px; }

.vs-toggle {
  width: 40px; height: 22px;
  border-radius: 11px;
  border: none;
  background: rgba(255,255,255,0.1);
  cursor: pointer;
  position: relative;
  flex-shrink: 0;
  transition: background 0.2s;
}
.vs-toggle.on { background: #a855f7; }
.vs-toggle-knob {
  position: absolute;
  top: 3px; left: 3px;
  width: 16px; height: 16px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.2s;
  display: block;
}
.vs-toggle.on .vs-toggle-knob { transform: translateX(18px); }

/* PTT placeholder */
.vs-ptt-section { opacity: 0.5; }

.vs-hint { font-size: 12px; color: #64748b; margin-top: 2px; }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }
</style>
