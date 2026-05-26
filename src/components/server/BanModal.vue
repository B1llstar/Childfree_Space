<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="modelValue" class="ban-backdrop" @click.self="$emit('update:modelValue', false)">
        <div class="ban-modal">
          <div class="ban-header">
            <span class="ban-icon">🔨</span>
            <div>
              <div class="ban-title">Ban {{ target?.displayName }}</div>
              <div class="ban-subtitle">This will remove them and prevent rejoining.</div>
            </div>
            <button class="close-btn" @click="$emit('update:modelValue', false)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          <div class="ban-body">
            <!-- Reason -->
            <label class="field-label">Reason <span class="optional">(optional)</span></label>
            <input
              v-model="reason"
              class="field-input"
              placeholder="e.g. harassment, spam..."
              maxlength="200"
              @keydown.enter.prevent
            />

            <!-- Message purge -->
            <label class="field-label" style="margin-top:16px">Delete message history</label>
            <div class="purge-options">
              <button
                v-for="opt in purgeOptions"
                :key="opt.value"
                class="purge-btn"
                :class="{ active: purgeHours === opt.value }"
                @click="purgeHours = opt.value"
              >{{ opt.label }}</button>
            </div>

            <div v-if="purgeHours > 0" class="purge-warn">
              Messages sent in the last {{ purgeOptions.find(o => o.value === purgeHours)?.label.toLowerCase() }} will be permanently deleted.
            </div>
          </div>

          <div class="ban-footer">
            <button class="btn-cancel" @click="$emit('update:modelValue', false)">Cancel</button>
            <button class="btn-ban" :disabled="loading" @click="confirm">
              <span v-if="loading" class="spinner"></span>
              {{ loading ? 'Banning...' : 'Ban User' }}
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
  target: Object, // { uid, displayName, ip? }
})

const emit = defineEmits(['update:modelValue', 'confirm'])

const reason     = ref('')
const purgeHours = ref(0)
const loading    = ref(false)

const purgeOptions = [
  { label: 'None',  value: 0   },
  { label: '1 Hour', value: 1  },
  { label: '24 Hours', value: 24 },
  { label: '7 Days', value: 168 },
]

watch(() => props.modelValue, (open) => {
  if (open) { reason.value = ''; purgeHours.value = 0 }
})

async function confirm() {
  loading.value = true
  emit('confirm', { reason: reason.value, purgeHours: purgeHours.value })
}
</script>

<style scoped>
.ban-backdrop {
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

.ban-modal {
  background: #1a1825;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 16px;
  width: 100%;
  max-width: 420px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.6);
}

.ban-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 20px 20px 16px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}

.ban-icon { font-size: 24px; flex-shrink: 0; margin-top: 2px; }

.ban-title {
  font-size: 16px;
  font-weight: 700;
  color: #f1f5f9;
}

.ban-subtitle {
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

.ban-body { padding: 20px; }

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
.field-input:focus { border-color: rgba(248,113,113,0.5); }

.purge-options {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.purge-btn {
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 8px;
  color: #94a3b8;
  font-size: 13px;
  padding: 6px 14px;
  cursor: pointer;
  transition: all 0.15s;
}
.purge-btn:hover { background: rgba(255,255,255,0.09); color: #f1f5f9; }
.purge-btn.active {
  background: rgba(248,113,113,0.15);
  border-color: rgba(248,113,113,0.5);
  color: #f87171;
  font-weight: 600;
}

.purge-warn {
  margin-top: 10px;
  font-size: 12px;
  color: #f87171;
  background: rgba(248,113,113,0.08);
  border: 1px solid rgba(248,113,113,0.2);
  border-radius: 8px;
  padding: 8px 12px;
}

.ban-footer {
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

.btn-ban {
  background: #f87171;
  border: none;
  border-radius: 10px;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  padding: 9px 22px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: opacity 0.15s;
}
.btn-ban:hover { opacity: 0.88; }
.btn-ban:disabled { opacity: 0.5; cursor: not-allowed; }

.spinner {
  width: 14px; height: 14px;
  border: 2px solid rgba(255,255,255,0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }
</style>
