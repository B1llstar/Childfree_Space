<template>
  <nav class="server-rail" aria-label="Server list">

    <!-- ── Direct Messages button ── -->
    <button
      class="rail-btn dm-btn"
      :class="{ active: activeServerId === null }"
      title="Direct Messages"
      @click="$emit('select-dm')"
    >
      <!-- Chat bubble icon -->
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <span v-if="totalUnread > 0" class="rail-badge">{{ totalUnread > 99 ? '99+' : totalUnread }}</span>
    </button>

    <!-- ── Explore button (below DM, above separator) ── -->
    <button
      class="rail-btn explore-btn"
      :class="{ active: exploring }"
      title="Explore Servers"
      @click="$emit('explore-servers')"
    >
      <!-- Compass / explore icon -->
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
      </svg>
    </button>

    <!-- ── Separator ── -->
    <div class="rail-sep"></div>

    <!-- ── Server icons ── -->
    <TransitionGroup name="rail-server" tag="div" class="rail-servers">
      <button
        v-for="server in servers"
        :key="server.id"
        class="rail-btn server-btn"
        :class="{ active: activeServerId === server.id }"
        :title="server.name"
        @click="$emit('select-server', server)"
      >
        <!-- Server icon: image > emoji > initials -->
        <img
          v-if="server.iconUrl"
          :src="server.iconUrl"
          :alt="server.name"
          class="server-icon-img"
        />
        <span v-else-if="server.iconEmoji" class="server-icon-emoji">{{ server.iconEmoji }}</span>
        <span v-else class="server-icon-initials">{{ serverInitials(server.name) }}</span>

        <!-- Active pill indicator -->
        <span class="rail-pill" :class="{ visible: activeServerId === server.id }"></span>
      </button>
    </TransitionGroup>

    <!-- ── Separator (only when servers exist) ── -->
    <div v-if="servers.length > 0" class="rail-sep"></div>

    <!-- ── Add / Create server button ── -->
    <button
      class="rail-btn add-btn"
      title="Create a Server"
      @click="$emit('create-server')"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <line x1="12" y1="5" x2="12" y2="19"/>
        <line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
    </button>

  </nav>
</template>

<script setup>
defineProps({
  servers: {
    type: Array,
    default: () => [],
  },
  activeServerId: {
    type: String,
    default: null,
  },
  totalUnread: {
    type: Number,
    default: 0,
  },
  exploring: {
    type: Boolean,
    default: false,
  },
})

defineEmits(['select-dm', 'select-server', 'create-server', 'explore-servers'])

function serverInitials(name) {
  if (!name) return '?'
  const words = name.trim().split(/\s+/)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}
</script>

<style scoped>
/* ── Rail container ── */
.server-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 72px;
  min-width: 72px;
  height: 100%;
  background: rgba(0, 0, 0, 0.35);
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  padding: 12px 0;
  gap: 4px;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: none;
  flex-shrink: 0;
  z-index: 10;
}
.server-rail::-webkit-scrollbar { display: none; }

/* ── Separator ── */
.rail-sep {
  width: 32px;
  height: 2px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 1px;
  margin: 4px 0;
  flex-shrink: 0;
}

/* ── Server list group ── */
.rail-servers {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
}

/* ── Base button ── */
.rail-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  transition: border-radius 0.2s ease, background 0.15s ease, transform 0.1s ease;
  flex-shrink: 0;
  outline: none;
  color: #94a3b8;
  background: rgba(255, 255, 255, 0.06);
}

.rail-btn:hover {
  border-radius: 16px;
  background: rgba(168, 85, 247, 0.25);
  color: #e2e8f0;
  transform: scale(1.05);
}

.rail-btn.active {
  border-radius: 16px;
  background: rgba(168, 85, 247, 0.3);
  color: #fff;
}

/* ── DM button specific ── */
.dm-btn {
  background: rgba(168, 85, 247, 0.15);
  color: #a78bfa;
}
.dm-btn:hover,
.dm-btn.active {
  background: rgba(168, 85, 247, 0.35);
  color: #fff;
}

/* ── Explore button ── */
.explore-btn {
  background: rgba(251, 191, 36, 0.1);
  color: #fbbf24;
}
.explore-btn:hover,
.explore-btn.active {
  background: rgba(251, 191, 36, 0.25);
  color: #fff;
  border-radius: 16px;
}

/* ── Add server button ── */
.add-btn {
  background: rgba(34, 197, 94, 0.1);
  color: #4ade80;
}
.add-btn:hover {
  background: rgba(34, 197, 94, 0.25);
  color: #fff;
  border-radius: 16px;
}

/* ── Server icon content ── */
.server-icon-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
}

.server-icon-emoji {
  font-size: 22px;
  line-height: 1;
  user-select: none;
}

.server-icon-initials {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: inherit;
  user-select: none;
}

/* ── Active pill indicator (left edge) ── */
.rail-pill {
  position: absolute;
  left: -8px;
  top: 50%;
  transform: translateY(-50%) scaleY(0);
  width: 4px;
  height: 8px;
  background: #fff;
  border-radius: 0 2px 2px 0;
  transition: transform 0.15s ease, height 0.15s ease;
  pointer-events: none;
}
.rail-btn:hover .rail-pill {
  transform: translateY(-50%) scaleY(1);
  height: 20px;
}
.rail-pill.visible {
  transform: translateY(-50%) scaleY(1);
  height: 40px;
}

/* ── Unread badge ── */
.rail-badge {
  position: absolute;
  bottom: 0;
  right: 0;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  background: #f87171;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #0e0d10;
  pointer-events: none;
}

/* ── TransitionGroup animations ── */
.rail-server-enter-active,
.rail-server-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.rail-server-enter-from,
.rail-server-leave-to {
  opacity: 0;
  transform: scale(0.7);
}
</style>
