<template>
  <Transition name="vcbar-slide">
    <div v-if="active" class="vc-bar">

      <!-- Left: channel info -->
      <div class="vc-info">
        <svg class="vc-wave-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <rect x="1"  y="8"  width="3" height="8"  rx="1.5"/>
          <rect x="6"  y="4"  width="3" height="16" rx="1.5"/>
          <rect x="11" y="6"  width="3" height="12" rx="1.5"/>
          <rect x="16" y="2"  width="3" height="20" rx="1.5"/>
          <rect x="21" y="7"  width="3" height="10" rx="1.5"/>
        </svg>
        <div class="vc-channel-name">{{ channelName }}</div>
        <div class="vc-status">Voice Connected</div>
      </div>

      <!-- Middle: participant avatars -->
      <div class="vc-participants">
        <div
          v-for="p in participants"
          :key="p.uid"
          class="vc-participant"
          :class="{ muted: p.muted, speaking: speakingUids.has(String(p.uid)) }"
          :title="p.displayName + (p.muted ? ' (muted)' : '')"
        >
          <img :src="p.avatar" :alt="p.displayName" class="vc-avatar" />
          <span v-if="p.muted" class="vc-mute-badge">
            <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23" stroke="currentColor" stroke-width="2"/><line x1="8" y1="23" x2="16" y2="23" stroke="currentColor" stroke-width="2"/><line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" stroke-width="2.5"/></svg>
          </span>
        </div>
        <div v-if="participants.length === 0" class="vc-alone">Just you</div>
      </div>

      <!-- Right: controls -->
      <div class="vc-controls">
        <button
          class="vc-btn"
          :class="{ 'muted-btn': muted }"
          :title="muted ? 'Unmute' : 'Mute'"
          @click="toggleMute"
        >
          <svg v-if="!muted" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="23"/>
            <line x1="8" y1="23" x2="16" y2="23"/>
          </svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="23"/>
            <line x1="8" y1="23" x2="16" y2="23"/>
            <line x1="1" y1="1" x2="23" y2="23"/>
          </svg>
        </button>

        <button class="vc-btn leave-btn" title="Leave voice" @click="$emit('leave')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
        </button>
      </div>

    </div>
  </Transition>
</template>

<script setup>
import { ref, watch } from 'vue'
import { setMuted, isMuted } from '@/services/agoraVoiceService.js'

const props = defineProps({
  active:        Boolean,
  channelName:   String,
  participants:  { type: Array, default: () => [] },
  speakingUids:  { type: Set,   default: () => new Set() },
})

defineEmits(['leave'])

const muted = ref(false)

watch(() => props.active, (v) => { if (v) muted.value = isMuted() })

async function toggleMute() {
  muted.value = !muted.value
  await setMuted(muted.value)
}
</script>

<style scoped>
.vc-bar {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 52px;
  background: rgba(16, 14, 22, 0.97);
  border-top: 1px solid rgba(168, 85, 247, 0.25);
  display: flex;
  align-items: center;
  padding: 0 12px;
  gap: 10px;
  z-index: 50;
  backdrop-filter: blur(12px);
  box-shadow: 0 -4px 24px rgba(0,0,0,0.4);
}

/* ── Channel info ── */
.vc-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex-shrink: 0;
}

.vc-wave-icon {
  color: #22c55e;
  margin-bottom: 2px;
}

.vc-channel-name {
  font-size: 12px;
  font-weight: 700;
  color: #22c55e;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 120px;
}

.vc-status {
  font-size: 10px;
  color: #4b5563;
  white-space: nowrap;
}

/* ── Participants ── */
.vc-participants {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
  padding: 0 8px;
}

.vc-participant {
  position: relative;
  flex-shrink: 0;
}

.vc-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #374151;
  display: block;
  transition: border-color 0.15s;
}

.vc-participant.speaking .vc-avatar {
  border-color: #22c55e;
}

.vc-participant.muted .vc-avatar {
  border-color: #374151;
  opacity: 0.7;
}

.vc-mute-badge {
  position: absolute;
  bottom: -2px;
  right: -2px;
  background: #f87171;
  border-radius: 50%;
  width: 14px;
  height: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid #0e0d10;
  color: #fff;
}

.vc-alone {
  font-size: 12px;
  color: #4b5563;
}

/* ── Controls ── */
.vc-controls {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.vc-btn {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: none;
  background: rgba(255,255,255,0.07);
  color: #94a3b8;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s, color 0.15s;
}
.vc-btn:hover { background: rgba(255,255,255,0.12); color: #f1f5f9; }

.vc-btn.muted-btn {
  background: rgba(248,113,113,0.15);
  color: #f87171;
}
.vc-btn.muted-btn:hover { background: rgba(248,113,113,0.25); }

.leave-btn { color: #f87171; }
.leave-btn:hover { background: rgba(248,113,113,0.15); color: #f87171; }

/* ── Transition ── */
.vcbar-slide-enter-active { transition: transform 0.22s cubic-bezier(0.25,0.46,0.45,0.94), opacity 0.22s; }
.vcbar-slide-leave-active { transition: transform 0.18s ease-in, opacity 0.18s; }
.vcbar-slide-enter-from, .vcbar-slide-leave-to { transform: translateY(100%); opacity: 0; }
</style>
