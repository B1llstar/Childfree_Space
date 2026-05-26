<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="member-ctx-menu"
      :style="{ top: y + 'px', left: x + 'px' }"
      @click.stop
    >
      <div class="ctx-member-header">
        <img :src="member?.avatar || `https://api.dicebear.com/8.x/thumbs/svg?seed=${member?.uid}`" class="ctx-member-avatar" />
        <div class="ctx-member-info">
          <div class="ctx-member-name">{{ member?.displayName }}</div>
          <div class="ctx-member-roles">
            <span
              v-for="role in memberRoles"
              :key="role.id"
              class="ctx-role-chip"
              :style="{ '--role-color': role.color || '#64748b' }"
            >{{ role.name }}</span>
            <span v-if="!memberRoles.length" class="ctx-member-subrole">No roles</span>
          </div>
        </div>
      </div>
      <div class="ctx-divider"></div>
      <button class="ctx-item" @click="emit('manage-roles', member)">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/><path d="M18 14l1.5 1.5L22 13"/></svg>
        Manage Roles
      </button>
      <div class="ctx-divider"></div>
      <button class="ctx-item warning" @click="emit('kick', member)">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        Kick
      </button>
      <button class="ctx-item danger" @click="emit('ban', member)">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
        Ban
      </button>
    </div>
  </Teleport>
</template>

<script setup>
defineProps({
  visible:     Boolean,
  x:           Number,
  y:           Number,
  member:      Object, // { uid, displayName, avatar, roleIds, ... }
  memberRoles: { type: Array, default: () => [] }, // resolved role objects [{ id, name, color }]
})

const emit = defineEmits(['kick', 'ban', 'manage-roles', 'close'])
</script>

<style scoped>
.member-ctx-menu {
  position: fixed;
  z-index: 9100;
  background: #1e1c2a;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 12px;
  padding: 6px;
  min-width: 200px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.5);
}

.ctx-member-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px 10px;
}

.ctx-member-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.ctx-member-info {
  min-width: 0;
}

.ctx-member-name {
  font-size: 13px;
  font-weight: 700;
  color: #f1f5f9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 140px;
}

.ctx-member-roles {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.ctx-role-chip {
  font-size: 10px;
  font-weight: 700;
  color: var(--role-color);
  background: color-mix(in srgb, var(--role-color) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--role-color) 35%, transparent);
  border-radius: 4px;
  padding: 1px 6px;
  white-space: nowrap;
}

.ctx-member-subrole {
  font-size: 11px;
  color: #4b5563;
}

.ctx-divider {
  height: 1px;
  background: rgba(255,255,255,0.07);
  margin: 2px 0;
}

.ctx-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  background: none;
  border: none;
  border-radius: 7px;
  font-size: 13.5px;
  font-weight: 500;
  padding: 8px 10px;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
  text-align: left;
  color: #cbd5e1;
}
.ctx-item:hover { background: rgba(255,255,255,0.06); color: #f1f5f9; }

.ctx-item.warning { color: #fbbf24; }
.ctx-item.warning:hover { background: rgba(251,191,36,0.12); }

.ctx-item.danger { color: #f87171; }
.ctx-item.danger:hover { background: rgba(248,113,113,0.12); }
</style>
