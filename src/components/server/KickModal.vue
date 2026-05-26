<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="modelValue" class="kick-backdrop" @click.self="$emit('update:modelValue', false)">
        <div class="kick-modal">
          <div class="kick-header">
            <span class="kick-icon">👢</span>
            <div>
              <div class="kick-title">Kick {{ target?.displayName }}</div>
              <div class="kick-subtitle">They'll be removed and can't rejoin until the cooldown expires.</div>
            </div>
            <button class="close-btn" @click="$emit('update:modelValue', false)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          <div class="kick-body">
            <label class="field-label">Reason <span class="optional">(optional)</span></label>
            <input
              v-model="reason"
              class="field-input"
              placeholder="e.g. spamming, off-topic..."
              maxlength="200"
              @keydown.enter.prevent
            />

            <label class="field-label" style="margin-top:16px">Cooldown duration</label>
            <div class="cooldown-options">
              <button
                v-for="opt in cooldownOptions"
                :key="opt.value"
                class="cooldown-btn"
                :class="{ active: cooldownHours === opt.value }"
                @click="cooldownHours = opt.value"
              >{{ opt.label }}</button>
            </div>
            <div class="cooldown-note">
              They can rejoin after <strong>{{ cooldownOptions.find(o => o.value === cooldownHours)?.label }}</strong>.
            </div>
          </div>

          <div class="kick-footer">
            <button class="btn-cancel" @click="$emit('update:modelValue', false)">Cancel</button>
            <button class="btn-kick" :disabled="loading" @click="confirm">
              <span v-if="loading" class="spinner"></span>
              {{ loading ? 'Kicking...' : 'Kick User' }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  modelValue: Boolean,
  target: Object, // { uid, displayName }
})

const emit = defineEmits(['update:modelValue', 'confirm'])

const reason        = ref('')
const cooldownHours = ref(1)
const loading       = ref(false)

const cooldownOptions = [
  { label: '1 Hour',  value: 1   },
  { label: '24 Hours', value: 24 },
  { label: '7 Days',  value: 168 },
]

watch(() => props.modelValue, (open) => {
  if (open) { reason.value = ''; cooldownHours.value = 1 }
})

async function confirm() {
  loading.value = true
  emit('confirm', { reason: reason.value, cooldownHours: cooldownHours.value })
}
</script>

<style scoped>
.kick-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.7);
  backdrop-filter: blur(4px);
  z-index: 9000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.kick-modal {
  background: #1a1825;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 16px;
  width: 100%;
  max-width: 400px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.6);
}

.kick-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 20px 20px 16px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}

.kick-icon { font-size: 24px; flex-shrink: 0; margin-top: 2px; }

.kick-title {
  font-size: 16px;
  font-weight: 700;
  color: #f1f5f9;
}

.kick-subtitle {
  font-size: 13px;
  color: #94a3b8;
  margin-top: 2px;
}

.close-btn {
  margin-left: auto;
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  transition: color 0.15s;
  flex-shrink: 0;
}
.close-btn:hover { color: #f1f5f9; }

.kick-body { padding: 20px; }

.field-label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-bottom: 8px;
}

.optional { font-weight: 400; text-transform: none; color: #64748b; }

.field-input {
  width: 100%;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 10px;
  color: #f1f5f9;
  font-size: 14px;
  padding: 10px 12px;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s;
}
.field-input::placeholder { color: #4b5563; }
.field-input:focus { border-color: rgba(251,191,36,0.4); }

.cooldown-options {
  display: flex;
  gap: 8px;
}

.cooldown-btn {
  flex: 1;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 8px;
  color: #94a3b8;
  font-size: 13px;
  padding: 8px 6px;
  cursor: pointer;
  transition: all 0.15s;
  text-align: center;
}
.cooldown-btn:hover { background: rgba(255,255,255,0.09); color: #f1f5f9; }
.cooldown-btn.active {
  background: rgba(251,191,36,0.12);
  border-color: rgba(251,191,36,0.45);
  color: #fbbf24;
  font-weight: 700;
}

.cooldown-note {
  margin-top: 10px;
  font-size: 12px;
  color: #94a3b8;
}
.cooldown-note strong { color: #fbbf24; }

.kick-footer {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  padding: 16px 20px;
  border-top: 1px solid rgba(255,255,255,0.07);
}

.btn-cancel {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 10px;
  color: #94a3b8;
  font-size: 14px;
  font-weight: 600;
  padding: 9px 18px;
  cursor: pointer;
  transition: all 0.15s;
}
.btn-cancel:hover { background: rgba(255,255,255,0.1); color: #f1f5f9; }

.btn-kick {
  background: #fbbf24;
  border: none;
  border-radius: 10px;
  color: #0e0d10;
  font-size: 14px;
  font-weight: 700;
  padding: 9px 22px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: opacity 0.15s;
}
.btn-kick:hover { opacity: 0.88; }
.btn-kick:disabled { opacity: 0.5; cursor: not-allowed; }

.spinner {
  width: 14px; height: 14px;
  border: 2px solid rgba(0,0,0,0.2);
  border-top-color: #0e0d10;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }
</style>
