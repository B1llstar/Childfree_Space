<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="visible" class="cs-overlay" @click.self="$emit('close')">
        <div class="cs-box" role="dialog" aria-modal="true" aria-labelledby="cs-title">

          <!-- Header -->
          <div class="cs-header">
            <h2 id="cs-title" class="cs-title">Create a Server</h2>
            <p class="cs-subtitle">Give your server a name and a personality.</p>
            <button class="cs-close" @click="$emit('close')" aria-label="Close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <!-- Icon picker -->
          <div class="cs-icon-section">
            <p class="cs-label">Server Icon (emoji)</p>
            <div class="cs-emoji-grid">
              <button
                v-for="emoji in ICON_EMOJIS"
                :key="emoji"
                class="cs-emoji-btn"
                :class="{ selected: selectedEmoji === emoji }"
                @click="selectedEmoji = emoji"
              >{{ emoji }}</button>
            </div>
          </div>

          <!-- Server name -->
          <div class="cs-field">
            <label class="cs-label" for="cs-name-input">Server Name</label>
            <input
              id="cs-name-input"
              ref="nameInputRef"
              v-model="serverName"
              class="cs-input"
              type="text"
              placeholder="My Awesome Server"
              maxlength="64"
              @keydown.enter="submit"
            />
            <span class="cs-char-count">{{ serverName.length }}/64</span>
          </div>

          <!-- Error -->
          <p v-if="error" class="cs-error">{{ error }}</p>

          <!-- Actions -->
          <div class="cs-actions">
            <button class="cs-btn-cancel" @click="$emit('close')">Cancel</button>
            <button
              class="cs-btn-create"
              :disabled="loading || !serverName.trim()"
              @click="submit"
            >
              <span v-if="loading" class="cs-spinner"></span>
              <span v-else>Create Server</span>
            </button>
          </div>

        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue'

const props = defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'created'])

// ── Emoji options ──────────────────────────────────────────────────────────────
const ICON_EMOJIS = [
  '🌟','🔥','💜','🎮','🎵','🌈','🏔️','🌊','🦋','🐉',
  '🚀','⚡','🎯','🌸','🍀','🦁','🐺','🦊','🎪','🏆',
  '💎','🌙','☀️','🎭','🎨','🎸','🎤','🎲','🧩','🌺',
]

const serverName = ref('')
const selectedEmoji = ref('🌟')
const loading = ref(false)
const error = ref('')
const nameInputRef = ref(null)

// Focus input when modal opens
watch(() => props.visible, (val) => {
  if (val) {
    serverName.value = ''
    selectedEmoji.value = '🌟'
    error.value = ''
    loading.value = false
    nextTick(() => nameInputRef.value?.focus())
  }
})

async function submit() {
  const name = serverName.value.trim()
  if (!name) {
    error.value = 'Please enter a server name.'
    return
  }
  if (name.length < 2) {
    error.value = 'Server name must be at least 2 characters.'
    return
  }

  loading.value = true
  error.value = ''

  try {
    emit('created', {
      name,
      iconEmoji: selectedEmoji.value,
    })
  } catch (err) {
    error.value = 'Failed to create server. Please try again.'
    loading.value = false
  }
}
</script>

<style scoped>
/* ── Overlay ── */
.cs-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  padding: 16px;
}

/* ── Box ── */
.cs-box {
  background: #1a1825;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  width: 100%;
  max-width: 440px;
  padding: 28px 28px 24px;
  position: relative;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
}

/* ── Header ── */
.cs-header {
  margin-bottom: 20px;
  padding-right: 32px;
}
.cs-title {
  font-size: 20px;
  font-weight: 700;
  color: #f1f5f9;
  margin: 0 0 4px;
}
.cs-subtitle {
  font-size: 13px;
  color: #94a3b8;
  margin: 0;
}
.cs-close {
  position: absolute;
  top: 20px;
  right: 20px;
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color 0.15s, background 0.15s;
}
.cs-close:hover {
  color: #f1f5f9;
  background: rgba(255, 255, 255, 0.08);
}

/* ── Icon section ── */
.cs-icon-section {
  margin-bottom: 20px;
}
.cs-label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #64748b;
  margin-bottom: 8px;
}
.cs-emoji-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cs-emoji-btn {
  width: 40px;
  height: 40px;
  font-size: 20px;
  border-radius: 10px;
  border: 2px solid transparent;
  background: rgba(255, 255, 255, 0.05);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s, border-color 0.15s, transform 0.1s;
  line-height: 1;
}
.cs-emoji-btn:hover {
  background: rgba(168, 85, 247, 0.15);
  transform: scale(1.1);
}
.cs-emoji-btn.selected {
  border-color: #a855f7;
  background: rgba(168, 85, 247, 0.2);
}

/* ── Name field ── */
.cs-field {
  margin-bottom: 16px;
  position: relative;
}
.cs-input {
  width: 100%;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  padding: 10px 48px 10px 14px;
  font-size: 14px;
  color: #f1f5f9;
  outline: none;
  transition: border-color 0.15s;
  box-sizing: border-box;
}
.cs-input::placeholder { color: #4b5563; }
.cs-input:focus {
  border-color: rgba(168, 85, 247, 0.6);
}
.cs-char-count {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 11px;
  color: #4b5563;
  pointer-events: none;
}

/* ── Error ── */
.cs-error {
  font-size: 12px;
  color: #f87171;
  margin: -8px 0 12px;
}

/* ── Actions ── */
.cs-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 4px;
}
.cs-btn-cancel {
  padding: 9px 18px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: transparent;
  color: #94a3b8;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.cs-btn-cancel:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #f1f5f9;
}
.cs-btn-create {
  padding: 9px 22px;
  border-radius: 8px;
  border: none;
  background: #a855f7;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, opacity 0.15s;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 120px;
  justify-content: center;
}
.cs-btn-create:hover:not(:disabled) {
  background: #9333ea;
}
.cs-btn-create:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* ── Spinner ── */
.cs-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: cs-spin 0.7s linear infinite;
  display: inline-block;
}
@keyframes cs-spin {
  to { transform: rotate(360deg); }
}

/* ── Modal transition ── */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease;
}
.modal-fade-enter-active .cs-box,
.modal-fade-leave-active .cs-box {
  transition: transform 0.2s ease, opacity 0.2s ease;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
.modal-fade-enter-from .cs-box,
.modal-fade-leave-to .cs-box {
  transform: scale(0.95) translateY(8px);
  opacity: 0;
}
</style>
