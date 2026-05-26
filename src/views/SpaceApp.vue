<template>
  <div
    class="dmv3-page"
    :class="{ 'mobile': isMobile, [`density-${density}`]: true, [`own-style-${ownStyle}`]: true, 'embedded': isEmbedded }"
    :style="themeVars"
  >

    <!-- Ambient background glows -->
    <div class="ambient-background" aria-hidden="true">
      <div class="glow glow-1"></div>
      <div class="glow glow-2"></div>
      <div class="glow glow-3"></div>
    </div>

    <div class="dmv3-layout">

      <!-- ══════════════════════════════════════════════════
           SERVER RAIL (far left — hidden on mobile, shown via overlay)
      ══════════════════════════════════════════════════ -->
      <ServerListSidebar
        v-if="!isMobile"
        :servers="userServers"
        :active-server-id="activeServerId"
        :total-unread="totalDMUnread"
        :exploring="showExplorePanel"
        @select-dm="selectDM"
        @select-server="selectServer"
        @create-server="showCreateServerModal = true"
        @explore-servers="toggleExplorePanel"
      />

      <!-- ══════════════════════════════════════════════════
           MOBILE SERVER RAIL OVERLAY (slide in from left)
      ══════════════════════════════════════════════════ -->
      <Teleport to="body">
        <Transition name="mobile-rail-overlay">
          <div
            v-if="isMobile && showMobileServerRail"
            class="mobile-rail-overlay-backdrop"
            @click.self="showMobileServerRail = false"
          >
            <div class="mobile-rail-overlay-panel">
              <ServerListSidebar
                :servers="userServers"
                :active-server-id="activeServerId"
                :total-unread="totalDMUnread"
                :exploring="showExplorePanel"
                @select-dm="selectDM"
                @select-server="selectServer"
                @create-server="showCreateServerModal = true; showMobileServerRail = false"
                @explore-servers="toggleExplorePanel(); showMobileServerRail = false"
              />
            </div>
          </div>
        </Transition>
      </Teleport>

      <!-- ══════════════════════════════════════════════════
           CHANNEL LIST (server mode only)
      ══════════════════════════════════════════════════ -->
      <aside
        v-if="activeServerId !== null"
        class="dmv3-sidebar channel-sidebar"
        :class="{ 'mobile-slide-out': isMobile && activeChannelId }"
        @contextmenu.prevent="openChannelContextMenu"
      >
        <!-- Channel sidebar header -->
        <div class="sidebar-header">
          <div class="sidebar-title-row">
            <!-- Mobile: back chevron opens server rail overlay -->
            <button v-if="isMobile" class="icon-btn mobile-back-btn" title="Servers" @click="showMobileServerRail = true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <span class="sidebar-title">
              {{ userServers.find(s => s.id === activeServerId)?.name || 'Server' }}
            </span>
            <div v-if="isServerAdmin" style="display:flex;gap:4px;align-items:center">
              <button
                class="icon-btn accent-hover"
                title="Create channel"
                @click.stop="openCreateChannelModal"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              </button>
              <button
                class="icon-btn accent-hover"
                title="Server settings"
                @click.stop="showServerSettings = true"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Channel list -->
        <!-- Channel list — categorized + draggable -->
        <div class="conv-list channel-list-scroll" @contextmenu.prevent="openChannelContextMenu($event)">

          <!-- Uncategorized channels (always at top, no header) -->
          <draggable
            :list="channelGroups.find(g => g.id === null)?.channels ?? []"
            item-key="id"
            group="channels"
            ghost-class="drag-ghost"
            handle=".ch-drag-handle"
            class="uncategorized-channels"
            @end="onChannelDragEndEvent($event, null)"
          >
            <template #item="{ element: ch }">
              <div
                class="channel-row"
                :class="{
                  active: ch.type === 'text' ? activeChannelId === ch.id : (voiceChannelId === ch.id && voiceActive),
                  'voice-channel-row': ch.type === 'voice',
                }"
                @click="ch.type === 'text' ? (activeChannelId = ch.id) : joinOrLeaveVoice(ch)"
                @contextmenu.prevent.stop="isServerAdmin && openChannelRowCtxMenu($event, ch)"
              >
                <svg v-if="isServerAdmin" class="ch-drag-handle" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="19" r="1.5"/></svg>
                <svg v-if="ch.type === 'voice'" class="channel-voice-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="1" y="8" width="3" height="8" rx="1.5"/><rect x="6" y="4" width="3" height="16" rx="1.5"/><rect x="11" y="6" width="3" height="12" rx="1.5"/><rect x="16" y="2" width="3" height="20" rx="1.5"/><rect x="20" y="7" width="3" height="10" rx="1.5"/></svg>
                <span v-else class="channel-hash">#</span>
                <template v-if="renamingChannelId === ch.id">
                  <input :id="`rename-channel-input-${ch.id}`" v-model="renameText" class="inline-rename-input" @keydown.enter.prevent="submitRenameChannel(ch.id)" @keydown.escape="cancelRename" @blur="cancelRename" @click.stop />
                </template>
                <span v-else class="channel-name">{{ ch.name }}</span>
                <div v-if="ch.type === 'voice'" class="voice-presence-pips">
                  <img v-for="p in voicePresenceByChannel[ch.id]?.slice(0,3)" :key="p.uid" :src="p.avatar" :title="p.displayName" class="voice-pip" />
                  <span v-if="(voicePresenceByChannel[ch.id]?.length ?? 0) > 3" class="voice-pip-more">+{{ voicePresenceByChannel[ch.id].length - 3 }}</span>
                </div>
              </div>
            </template>
          </draggable>

          <!-- Categories (draggable to reorder) -->
          <draggable
            :list="activeServerCategories"
            item-key="id"
            handle=".cat-drag-handle"
            ghost-class="drag-ghost"
            @end="onCategoryDragEnd"
          >
            <template #item="{ element: group }">
              <div class="channel-category">

                <!-- Category header -->
                <div
                  class="cat-header"
                  @click="toggleCategoryCollapsed(group)"
                  @contextmenu.prevent.stop="isServerAdmin && openCategoryCtxMenu($event, group)"
                >
                  <svg v-if="isServerAdmin" class="cat-drag-handle" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" @click.stop><circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="19" r="1.5"/></svg>
                  <svg class="cat-collapse-arrow" :class="{ collapsed: group.collapsed }" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                  <template v-if="renamingCategoryId === group.id">
                    <input :id="`rename-category-input-${group.id}`" v-model="renameText" class="inline-rename-input cat-rename-input" @keydown.enter.prevent="submitRenameCategory(group.id)" @keydown.escape="cancelRename" @blur="cancelRename" @click.stop />
                  </template>
                  <span v-else class="cat-name">{{ group.name }}</span>
                  <button v-if="isServerAdmin" class="cat-add-btn" title="Add channel" @click.stop="openCreateChannelModal('text', group.id)">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  </button>
                </div>

                <!-- Channels in this category -->
                <draggable
                  v-if="!group.collapsed"
                  :list="group.channels"
                  item-key="id"
                  group="channels"
                  ghost-class="drag-ghost"
                  handle=".ch-drag-handle"
                  @end="onChannelDragEndEvent($event, group.id)"
                >
                  <template #item="{ element: ch }">
                    <div
                      class="channel-row"
                      :class="{
                        active: ch.type === 'text' ? activeChannelId === ch.id : (voiceChannelId === ch.id && voiceActive),
                        'voice-channel-row': ch.type === 'voice',
                      }"
                      @click="ch.type === 'text' ? (activeChannelId = ch.id) : joinOrLeaveVoice(ch)"
                      @contextmenu.prevent.stop="isServerAdmin && openChannelRowCtxMenu($event, ch)"
                    >
                      <svg v-if="isServerAdmin" class="ch-drag-handle" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="19" r="1.5"/></svg>
                      <svg v-if="ch.type === 'voice'" class="channel-voice-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="1" y="8" width="3" height="8" rx="1.5"/><rect x="6" y="4" width="3" height="16" rx="1.5"/><rect x="11" y="6" width="3" height="12" rx="1.5"/><rect x="16" y="2" width="3" height="20" rx="1.5"/><rect x="20" y="7" width="3" height="10" rx="1.5"/></svg>
                      <span v-else class="channel-hash">#</span>
                      <template v-if="renamingChannelId === ch.id">
                        <input :id="`rename-channel-input-${ch.id}`" v-model="renameText" class="inline-rename-input" @keydown.enter.prevent="submitRenameChannel(ch.id)" @keydown.escape="cancelRename" @blur="cancelRename" @click.stop />
                      </template>
                      <span v-else class="channel-name">{{ ch.name }}</span>
                      <div v-if="ch.type === 'voice'" class="voice-presence-pips">
                        <img v-for="p in voicePresenceByChannel[ch.id]?.slice(0,3)" :key="p.uid" :src="p.avatar" :title="p.displayName" class="voice-pip" />
                        <span v-if="(voicePresenceByChannel[ch.id]?.length ?? 0) > 3" class="voice-pip-more">+{{ voicePresenceByChannel[ch.id].length - 3 }}</span>
                      </div>
                    </div>
                  </template>
                </draggable>

              </div>
            </template>
          </draggable>

          <div v-if="activeServerChannels.length === 0" class="list-empty">
            <p>No channels yet</p>
          </div>
        </div>

        <!-- User panel (Discord-style bottom strip) -->
        <div class="user-panel">
          <div class="user-panel-identity">
            <div class="user-panel-avatar-wrap">
              <img
                class="user-panel-avatar"
                :src="currentUserAvatar || `https://api.dicebear.com/8.x/thumbs/svg?seed=${currentUserId}`"
                :alt="currentUserName"
              />
              <span class="user-panel-status-dot"></span>
            </div>
            <div class="user-panel-names">
              <span class="user-panel-name">{{ currentUserName }}</span>
              <span class="user-panel-tag">#{{ currentUserId?.slice(0,4) }}</span>
            </div>
          </div>
          <div class="user-panel-actions">
            <button
              class="user-panel-btn"
              :class="{ active: selfMuted }"
              :title="selfMuted ? 'Unmute' : 'Mute'"
              @click="toggleSelfMute"
            >
              <svg v-if="!selfMuted" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
              <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            </button>
            <button
              class="user-panel-btn"
              :class="{ active: selfDeafened }"
              title="Deafen"
              @click="toggleDeafen"
            >
              <svg v-if="!selfDeafened" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
              <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            </button>
            <button class="user-panel-btn" title="Voice Settings" @click="showVoiceSettings = true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
            <button class="user-panel-btn" title="Space Settings" @click="showSpaceSettings = true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
            </button>
          </div>
        </div>

        <!-- Voice channel bar (bottom of sidebar, slides up over user panel when active) -->
        <VoiceChannelBar
          :active="voiceActive"
          :channel-name="voiceChannelName"
          :participants="voiceParticipants"
          :speaking-uids="voiceSpeakingUids"
          @leave="leaveVoice"
        />
      </aside>

      <!-- ══════════════════════════════════════════════════
           CHANNEL SIDEBAR BACKGROUND CONTEXT MENU
      ══════════════════════════════════════════════════ -->
      <Teleport to="body">
        <div
          v-if="channelCtxMenu.visible && isServerAdmin"
          class="channel-ctx-menu"
          :style="{ top: channelCtxMenu.y + 'px', left: channelCtxMenu.x + 'px' }"
          @click.stop
        >
          <button class="channel-ctx-item" @click="openCreateChannelModal('text', channelCtxMenu.categoryId)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Create Text Channel
          </button>
          <button class="channel-ctx-item" @click="openCreateChannelModal('voice', channelCtxMenu.categoryId)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="1" y="8" width="3" height="8" rx="1.5"/><rect x="6" y="4" width="3" height="16" rx="1.5"/><rect x="11" y="6" width="3" height="12" rx="1.5"/><rect x="16" y="2" width="3" height="20" rx="1.5"/><rect x="20" y="7" width="3" height="10" rx="1.5"/></svg>
            Create Voice Channel
          </button>
          <div class="channel-ctx-divider"></div>
          <button class="channel-ctx-item" @click="openCreateCategoryModal">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Create Category
          </button>
        </div>
      </Teleport>

      <!-- ══════════════════════════════════════════════════
           CHANNEL ROW CONTEXT MENU (right-click on a channel)
      ══════════════════════════════════════════════════ -->
      <Teleport to="body">
        <div
          v-if="channelRowCtxMenu.visible && isServerAdmin"
          class="channel-ctx-menu"
          :style="{ top: channelRowCtxMenu.y + 'px', left: channelRowCtxMenu.x + 'px' }"
          @click.stop
        >
          <button class="channel-ctx-item" @click="startRenameChannel(channelRowCtxMenu.channel)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            Rename
          </button>
          <div class="channel-ctx-divider"></div>
          <button class="channel-ctx-item danger" @click="deleteChannel(channelRowCtxMenu.channel.id)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            Delete Channel
          </button>
        </div>
      </Teleport>

      <!-- ══════════════════════════════════════════════════
           CATEGORY CONTEXT MENU (right-click on a category)
      ══════════════════════════════════════════════════ -->
      <Teleport to="body">
        <div
          v-if="categoryCtxMenu.visible && isServerAdmin"
          class="channel-ctx-menu"
          :style="{ top: categoryCtxMenu.y + 'px', left: categoryCtxMenu.x + 'px' }"
          @click.stop
        >
          <button class="channel-ctx-item" @click="openCreateChannelModal('text', categoryCtxMenu.category.id)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Create Text Channel
          </button>
          <button class="channel-ctx-item" @click="openCreateChannelModal('voice', categoryCtxMenu.category.id)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="1" y="8" width="3" height="8" rx="1.5"/><rect x="6" y="4" width="3" height="16" rx="1.5"/><rect x="11" y="6" width="3" height="12" rx="1.5"/><rect x="16" y="2" width="3" height="20" rx="1.5"/><rect x="20" y="7" width="3" height="10" rx="1.5"/></svg>
            Create Voice Channel
          </button>
          <div class="channel-ctx-divider"></div>
          <button class="channel-ctx-item" @click="startRenameCategory(categoryCtxMenu.category)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            Rename Category
          </button>
          <button class="channel-ctx-item danger" @click="deleteCategory(categoryCtxMenu.category.id)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            Delete Category
          </button>
        </div>
      </Teleport>

      <!-- ══════════════════════════════════════════════════
           CREATE CHANNEL MODAL
      ══════════════════════════════════════════════════ -->
      <Teleport to="body">
        <Transition name="modal-fade">
          <div
            v-if="showCreateChannelModal"
            class="channel-modal-backdrop"
            @click.self="closeCreateChannelModal"
          >
            <div class="create-channel-modal" @click.stop>
              <div class="create-channel-header">
                <h3 class="create-channel-title">Create {{ newChannelType === 'voice' ? 'Voice' : 'Text' }} Channel</h3>
                <button class="icon-btn" @click="closeCreateChannelModal" aria-label="Close">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
              <div class="create-channel-body">
                <label class="create-channel-label">CHANNEL NAME</label>
                <div class="create-channel-input-wrap">
                  <span class="create-channel-hash">{{ newChannelType === 'voice' ? '🔊' : '#' }}</span>
                  <input
                    ref="createChannelInputRef"
                    v-model="newChannelName"
                    class="create-channel-input"
                    placeholder="new-channel"
                    maxlength="64"
                    @keydown.enter.prevent="submitCreateChannel"
                    @keydown.escape="closeCreateChannelModal"
                    @input="newChannelName = newChannelName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9\-]/g, '')"
                  />
                </div>
                <p class="create-channel-hint">Use lowercase letters, numbers, and hyphens.</p>
              </div>
              <div class="create-channel-footer">
                <button class="ghost-btn" @click="closeCreateChannelModal">Cancel</button>
                <button
                  class="accent-btn"
                  :disabled="!newChannelName.trim() || isCreatingChannel"
                  @click="submitCreateChannel"
                >
                  <span v-if="isCreatingChannel">Creating…</span>
                  <span v-else>Create Channel</span>
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </Teleport>

      <!-- ══════════════════════════════════════════════════
           CREATE CATEGORY MODAL
      ══════════════════════════════════════════════════ -->
      <Teleport to="body">
        <Transition name="modal-fade">
          <div
            v-if="showCreateCategoryModal"
            class="channel-modal-backdrop"
            @click.self="closeCreateCategoryModal"
          >
            <div class="create-channel-modal" @click.stop>
              <div class="create-channel-header">
                <h3 class="create-channel-title">Create Category</h3>
                <button class="icon-btn" @click="closeCreateCategoryModal" aria-label="Close">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
              <div class="create-channel-body">
                <label class="create-channel-label">CATEGORY NAME</label>
                <div class="create-channel-input-wrap">
                  <input
                    ref="createCategoryInputRef"
                    v-model="newCategoryName"
                    class="create-channel-input"
                    placeholder="NEW CATEGORY"
                    maxlength="64"
                    @keydown.enter.prevent="submitCreateCategory"
                    @keydown.escape="closeCreateCategoryModal"
                  />
                </div>
              </div>
              <div class="create-channel-footer">
                <button class="ghost-btn" @click="closeCreateCategoryModal">Cancel</button>
                <button
                  class="accent-btn"
                  :disabled="!newCategoryName.trim() || isCreatingCategory"
                  @click="submitCreateCategory"
                >
                  <span v-if="isCreatingCategory">Creating…</span>
                  <span v-else>Create Category</span>
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </Teleport>

      <!-- ══════════════════════════════════════════════════
           DM SIDEBAR (DM mode only)
      ══════════════════════════════════════════════════ -->
      <aside
        v-if="activeServerId === null"
        class="dmv3-sidebar"
        :class="{ 'mobile-slide-out': isMobile && activeConversation }"
      >

        <!-- Sidebar header -->
        <div class="sidebar-header">
          <div class="sidebar-title-row">
            <button v-if="isMobile" class="icon-btn mobile-back-btn" title="Servers" @click="showMobileServerRail = true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <span class="sidebar-title">Messages</span>
            <div class="sidebar-header-actions">
              <!-- Density toggle -->
              <button
                class="icon-btn density-btn"
                :title="`Density: ${density}`"
                @click="cycleDensity"
              >
                <svg v-if="density === 'comfortable'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
                <svg v-else-if="density === 'compact'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="4" x2="21" y2="4"/><line x1="3" y1="8" x2="21" y2="8"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="16" x2="21" y2="16"/><line x1="3" y1="20" x2="21" y2="20"/></svg>
                <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="5" x2="21" y2="5"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="19" x2="21" y2="19"/></svg>
              </button>
              <!-- Own message style toggle -->
              <button
                class="icon-btn"
                :class="{ 'active-setting': true }"
                :title="`Your messages: ${ownStyle === 'flair' ? 'Flair (border only)' : 'Highlight (border + tint)'}`"
                @click="toggleOwnStyle"
              >
                <svg v-if="ownStyle === 'flair'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="7" y2="9" stroke-width="3"/></svg>
                <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" fill="currentColor" opacity="0.2"/><line x1="3" y1="9" x2="7" y2="9" stroke-width="3"/></svg>
              </button>
              <!-- New message -->
              <button class="icon-btn accent-hover" title="New message" @click="showNewMessageModal = true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              </button>
            </div>
          </div>

          <div class="sidebar-search-wrap">
            <svg class="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              v-model="searchQuery"
              class="sidebar-search"
              placeholder="Find a conversation…"
              type="text"
            />
          </div>
        </div>

        <!-- Tabs -->
        <!-- Friends button (opens full-pane view like Discord) -->
        <div class="sidebar-friends-btn-wrap">
          <button
            class="sidebar-friends-btn"
            :class="{ active: activeTab === 'friends' }"
            @click="activeTab = 'friends'; activeConversation = null; loadFriendsData()"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            Friends
            <span v-if="incomingFriendRequests.length > 0" class="sidebar-friends-badge">{{ incomingFriendRequests.length }}</span>
          </button>
        </div>

        <!-- DM list label -->
        <div class="sidebar-dm-label">DIRECT MESSAGES</div>

        <!-- ── Conversations list ── -->
        <div class="conv-list" ref="convListEl">
          <TransitionGroup name="conv-slide" tag="div">
            <div
              v-for="conv in filteredConversations"
              :key="conv.id"
              class="conv-row"
              :class="{ active: activeConversation?.id === conv.id }"
              @click="openConversation(conv)"
            >
              <div class="conv-avatar-wrap">
                <img class="conv-avatar" :src="getConvAvatar(conv)" :alt="getConvName(conv)" />
                <span v-if="isOnline(conv)" class="online-dot"></span>
              </div>
              <div class="conv-meta">
                <div class="conv-top-row">
                  <span class="conv-name" :class="{ 'has-unread': conv.unreadCount > 0 }" :style="{ color: getConvColor(conv) }">{{ getConvName(conv) }}</span>
                  <span class="conv-time">{{ formatTime(conv.lastMessageTime) }}</span>
                </div>
                <div v-if="getConvUsername(conv)" class="conv-username">{{ getConvUsername(conv) }}</div>
                <div class="conv-bottom-row">
                  <span class="conv-preview" :class="{ 'unread-preview': conv.unreadCount > 0 }">
                    <span v-if="conv.lastMessageSenderId === currentUserId" class="you-prefix">You: </span>{{ conv.lastMessage || ' ' }}
                  </span>
                  <span v-if="conv.unreadCount > 0" class="conv-unread">{{ conv.unreadCount > 99 ? '99+' : conv.unreadCount }}</span>
                </div>
              </div>
            </div>
          </TransitionGroup>

          <div v-if="filteredConversations.length === 0" class="list-empty">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            <p>{{ searchQuery ? 'No results' : 'No conversations yet' }}</p>
          </div>
        </div>

        <!-- ── User panel (Discord-style bottom strip) ── -->
        <div class="user-panel">
          <div class="user-panel-identity">
            <div class="user-panel-avatar-wrap">
              <img
                class="user-panel-avatar"
                :src="currentUserAvatar || `https://api.dicebear.com/8.x/thumbs/svg?seed=${currentUserId}`"
                :alt="currentUserName"
              />
              <span class="user-panel-status-dot"></span>
            </div>
            <div class="user-panel-names">
              <span class="user-panel-name">{{ currentUserName }}</span>
              <span class="user-panel-tag">#{{ currentUserId?.slice(0,4) }}</span>
            </div>
          </div>
          <div class="user-panel-actions">
            <!-- Mute toggle -->
            <button
              class="user-panel-btn"
              :class="{ active: selfMuted }"
              :title="selfMuted ? 'Unmute' : 'Mute'"
              @click="toggleSelfMute"
            >
              <svg v-if="!selfMuted" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
              <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            </button>
            <!-- Deafen toggle -->
            <button
              class="user-panel-btn"
              :class="{ active: selfDeafened }"
              title="Deafen"
              @click="toggleDeafen"
            >
              <svg v-if="!selfDeafened" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
              <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            </button>
            <!-- Voice settings -->
            <button class="user-panel-btn" title="Voice Settings" @click="showVoiceSettings = true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
          </div>
        </div>

      </aside>

      <!-- ══════════════════════════════════════════════════
           RIGHT PANE
      ══════════════════════════════════════════════════ -->
      <main
        class="dmv3-pane"
        :class="{ 'mobile-slide-in': isMobile && (activeConversation || activeChannelId) }"
      >

        <!-- ── Server channel view ── -->
        <template v-if="activeServerId !== null">

          <!-- No channel selected yet -->
          <div v-if="!activeChannelId" class="pane-empty">
            <div class="pane-empty-inner">
              <div class="pane-empty-icon">
                <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              </div>
              <h3>Pick a channel</h3>
              <p>Select a channel from the list on the left.</p>
            </div>
          </div>

          <!-- Channel pane -->
          <template v-else>
            <!-- Channel header -->
            <div class="pane-header">
              <button v-if="isMobile" class="icon-btn" @click="activeChannelId = null" aria-label="Back">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <div class="pane-header-info">
                <span class="pane-header-name">
                  <span style="color: var(--text-muted); font-weight: 400; margin-right: 2px">#</span>{{ activeServerChannels.find(c => c.id === activeChannelId)?.name || 'channel' }}
                </span>
                <span class="pane-header-status">Text Channel</span>
              </div>
              <div class="pane-header-actions">
                <!-- Pinned messages -->
                <button
                  class="icon-btn"
                  :class="{ 'active-icon': showPinnedPanel }"
                  title="Pinned Messages"
                  @click="showPinnedPanel = !showPinnedPanel"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1v3.76z"/></svg>
                  <span v-if="pinnedMessages.length > 0" class="header-badge">{{ pinnedMessages.length }}</span>
                </button>
                <!-- Invite people -->
                <button
                  v-if="isServerAdmin"
                  class="icon-btn"
                  title="Invite People"
                  @click="openInviteModal"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
                </button>
                <!-- Mobile: members toggle -->
                <button
                  v-if="isMobile"
                  class="icon-btn"
                  :class="{ 'active-icon': showMobileMembers }"
                  title="Members"
                  @click="showMobileMembers = !showMobileMembers"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                </button>
              </div>
            </div>

            <!-- Pinned messages panel (slides in from right, overlays messages) -->
            <Transition name="pins-slide">
              <div v-if="showPinnedPanel" class="pins-panel">
                <div class="pins-panel-header">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1v3.76z"/></svg>
                  <span>Pinned Messages</span>
                  <button class="icon-btn sm" @click="showPinnedPanel = false">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
                <div class="pins-panel-body">
                  <div v-if="pinnedMessages.length === 0" class="pins-empty">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color:#4b5563;margin-bottom:8px"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1v3.76z"/></svg>
                    <p>No pins yet. Right-click a message to pin it.</p>
                  </div>
                  <div v-for="pin in pinnedMessages" :key="pin.id" class="pin-card">
                    <div class="pin-card-header">
                      <img class="pin-avatar" :src="pin.senderAvatar || `https://api.dicebear.com/8.x/thumbs/svg?seed=${pin.senderId}`" :alt="pin.senderName" />
                      <span class="pin-sender">{{ pin.senderName }}</span>
                      <span class="pin-date">{{ formatPinDate(pin.pinnedAt) }}</span>
                      <button v-if="isServerAdmin" class="pin-unpin-btn icon-btn sm" title="Unpin" @click="unpinMsg(pin)">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </div>
                    <div class="pin-text">{{ pin.text || (pin.attachments?.length ? `[${pin.attachments.length} attachment(s)]` : '') }}</div>
                  </div>
                </div>
              </div>
            </Transition>

            <!-- Channel messages area -->
            <div class="messages-area" ref="channelMessagesArea" @scroll="handleChannelScroll">
              <div v-if="channelMessages.length === 0" class="channel-welcome">
                <div class="channel-welcome-hash">#</div>
                <h3 class="channel-welcome-name">{{ activeServerChannels.find(c => c.id === activeChannelId)?.name || 'channel' }}</h3>
                <p class="channel-welcome-sub">This is the beginning of the <strong>#{{ activeServerChannels.find(c => c.id === activeChannelId)?.name || 'channel' }}</strong> channel.</p>
              </div>

              <TransitionGroup name="msg-slide" tag="div" class="channel-msg-list">
              <template v-for="(item, idx) in channelMessagesWithDividers" :key="item.id ?? item.message?.id">
                <div v-if="item.type === 'divider'" class="date-divider">
                  <div class="divider-line"></div>
                  <span class="divider-label">{{ item.label }}</span>
                  <div class="divider-line"></div>
                </div>
                <div
                  v-else-if="item.type === 'message'"
                  class="msg-row"
                  :class="{
                    'own': item.message.senderId === currentUserId,
                    'grouped': !item.showAvatar,
                  }"
                  :data-msg-id="item.message.id"
                >
                  <div class="msg-avatar-col">
                    <img
                      v-if="item.showAvatar"
                      class="msg-avatar"
                      :src="getUserAvatar(item.message.senderId)"
                      :alt="item.message.senderName"
                    />
                    <div v-else class="msg-avatar-spacer">
                      <span class="grouped-time">{{ formatMsgTime(item.message.timestamp) }}</span>
                    </div>
                  </div>
                  <div class="msg-content">
                    <div v-if="item.showAvatar" class="msg-header">
                      <span class="msg-sender-name" :style="{ color: userColor(item.message.senderId) }">{{ item.message.senderName }}</span>
                      <span class="msg-time">{{ formatMsgTime(item.message.timestamp) }}</span>
                    </div>
                    <div v-if="item.message.text" class="msg-text">{{ item.message.text }}</div>

                    <!-- Attachments -->
                    <div v-if="item.message.attachments?.length" class="msg-attachments">
                      <template v-for="(att, ai) in item.message.attachments" :key="ai">
                        <!-- IMAGE attachment -->
                        <div v-if="att.type === 'image'" class="att-image-wrap" @click="openImage(att.url)" :title="att.name">
                          <img :src="att.url" :alt="att.name" class="att-image" loading="lazy" />
                          <div class="att-image-overlay">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                          </div>
                        </div>
                        <!-- VIDEO attachment -->
                        <div v-else-if="att.type === 'video'" class="att-video-wrap">
                          <video :src="att.url" controls preload="metadata" class="att-video" :title="att.name"></video>
                          <div class="att-media-label">{{ att.name }}</div>
                        </div>
                        <!-- AUDIO attachment -->
                        <div v-else-if="att.type === 'audio'" class="att-audio-wrap">
                          <div class="att-audio-icon">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                          </div>
                          <div class="att-audio-info">
                            <span class="att-audio-name">{{ att.name }}</span>
                            <span v-if="att.size" class="att-audio-size">{{ formatFileSize(att.size) }}</span>
                          </div>
                          <audio :src="att.url" controls preload="none" class="att-audio-player"></audio>
                        </div>
                        <!-- GENERIC FILE attachment -->
                        <a v-else :href="att.url" :download="att.name" target="_blank" rel="noopener noreferrer" class="att-file-wrap" :title="`Download ${att.name}`">
                          <div class="att-file-icon">
                            <svg v-if="att.name?.match(/\.(zip|tar|gz|7z|rar)$/i)" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                            <svg v-else width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                          </div>
                          <div class="att-file-info">
                            <span class="att-file-name">{{ att.name }}</span>
                            <span v-if="att.size" class="att-file-size">{{ formatFileSize(att.size) }}</span>
                          </div>
                        </a>
                      </template>
                    </div>
                  </div>
                </div>
              </template>
              </TransitionGroup>

              <!-- Channel typing indicator -->
              <Transition name="typing-fade">
                <div v-if="channelTypingUsers.length > 0" class="typing-row">
                  <div class="typing-avatars">
                    <img
                      v-for="u in channelTypingUsers.slice(0, 3)"
                      :key="u.id"
                      class="typing-avatar"
                      :src="u.avatar"
                      :alt="u.name"
                      :style="{ borderColor: userColor(u.id) }"
                    />
                  </div>
                  <div class="typing-content">
                    <div class="typing-bubble">
                      <span class="dot"></span><span class="dot"></span><span class="dot"></span>
                    </div>
                    <span class="typing-label">{{ channelTypingLabel }}</span>
                  </div>
                </div>
              </Transition>
            </div>

            <!-- Channel message input -->
            <div class="msg-input-area" :class="{ 'keyboard-open': isKeyboardOpen }">

              <!-- Hidden file input -->
              <input
                ref="channelFileInputRef"
                type="file"
                accept="image/*,video/*,audio/*,.gif,.webp,.heic,.heif,.avif,.mp4,.webm,.mov,.avi,.mkv,.m4v,.mp3,.wav,.ogg,.m4a,.aac,.flac,.wma,.pdf,.zip,.tar,.gz,.7z,.rar,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.json,.xml"
                multiple
                style="display:none"
                @change="handleChannelFileSelect"
              />

              <!-- Upload progress bar -->
              <div v-if="channelUploadProgress > 0 && channelUploadProgress < 100" class="upload-progress-bar-wrap">
                <div class="upload-progress-bar-fill" :style="{ width: channelUploadProgress + '%' }"></div>
                <span class="upload-progress-label">Uploading… {{ channelUploadProgress }}%</span>
              </div>

              <!-- Attachment preview strip -->
              <div v-if="channelAttachments.length > 0" class="attachment-preview-strip">
                <div
                  v-for="(att, idx) in channelAttachments"
                  :key="idx"
                  class="att-preview-item"
                  :class="{ 'att-preview-image': att.detectedType === 'image', 'att-preview-audio': att.detectedType === 'audio', 'att-preview-video': att.detectedType === 'video' }"
                >
                  <!-- Image preview -->
                  <div v-if="att.detectedType === 'image'" class="att-thumb att-thumb-image">
                    <img :src="att.preview" alt="preview" />
                  </div>
                  <!-- Video preview -->
                  <div v-else-if="att.detectedType === 'video'" class="att-thumb att-thumb-video">
                    <video :src="att.preview" muted></video>
                    <div class="att-thumb-video-icon">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    </div>
                  </div>
                  <!-- Audio preview -->
                  <div v-else-if="att.detectedType === 'audio'" class="att-thumb att-thumb-audio">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                    <span v-if="att.audioDuration" class="att-audio-dur">{{ formatAudioDuration(att.audioDuration) }}</span>
                  </div>
                  <!-- Generic file preview -->
                  <div v-else class="att-thumb att-thumb-file">
                    <svg v-if="att.name?.match(/\.(zip|tar|gz|7z|rar)$/i)" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                    <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  </div>
                  <!-- File info -->
                  <div class="att-preview-info">
                    <span class="att-preview-name">{{ att.name }}</span>
                    <span class="att-preview-size">{{ formatFileSize(att.size) }}</span>
                  </div>
                  <!-- Remove button -->
                  <button class="att-remove-btn" @click="removeChannelAttachment(idx)" title="Remove">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              </div>

              <!-- Input row -->
              <div class="msg-input-row">
                <button class="input-side-btn" title="Attach file" @click="triggerChannelFileInput">
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                </button>

                <div class="input-wrap">
                  <textarea
                    ref="channelInputRef"
                    v-model="channelMessageText"
                    class="msg-input"
                    :placeholder="canSendInActiveChannel ? `Message #${activeServerChannels.find(c => c.id === activeChannelId)?.name || 'channel'}` : 'You do not have permission to send messages here'"
                    :disabled="!canSendInActiveChannel"
                    rows="1"
                    @input="handleChannelInput"
                    @keydown.enter.exact.prevent="sendChannelMessage"
                    @keydown.enter.shift.exact="channelMessageText += '\n'"
                    @paste="handleChannelPaste"
                  ></textarea>
                  <button class="input-emoji-btn" title="Emoji" @click.stop="openChannelInputEmojiPicker($event)">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
                  </button>
                </div>

                <button
                  class="send-btn"
                  :disabled="!channelMessageText.trim() && channelAttachments.length === 0"
                  @click="sendChannelMessage"
                  title="Send"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                </button>
              </div>
            </div>
          </template>

        </template>

        <!-- ── DM mode ── -->
        <template v-else>

        <!-- ── Friends view (full right-pane, like Discord) ── -->
        <div v-if="activeTab === 'friends'" class="friends-pane">

          <!-- Friends pane header (matches Discord's top bar) -->
          <div class="friends-pane-header">
            <div class="friends-pane-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              <span>Friends</span>
            </div>
            <div class="friends-pane-tabs">
              <button class="friends-pane-tab" :class="{ active: friendsSubTab === 'online' }" @click="friendsSubTab = 'online'">Online</button>
              <button class="friends-pane-tab" :class="{ active: friendsSubTab === 'all' }" @click="friendsSubTab = 'all'">All</button>
              <button class="friends-pane-tab" :class="{ active: friendsSubTab === 'pending' }" @click="friendsSubTab = 'pending'">
                Pending
                <span v-if="incomingFriendRequests.length > 0" class="friends-pane-badge">{{ incomingFriendRequests.length }}</span>
              </button>
              <button class="friends-pane-tab" :class="{ active: friendsSubTab === 'blocked' }" @click="friendsSubTab = 'blocked'">Blocked</button>
              <div class="friends-pane-tab-divider"></div>
              <button class="friends-pane-tab add-friend-tab" :class="{ active: friendsSubTab === 'add' }" @click="friendsSubTab = 'add'">Add Friend</button>
            </div>
          </div>

          <!-- Add Friend sub-page -->
          <div v-if="friendsSubTab === 'add'" class="friends-pane-body add-friend-page">
            <h2 class="add-friend-page-title">ADD FRIEND</h2>
            <p class="add-friend-page-sub">You can add friends with their username.</p>
            <div class="add-friend-page-input-wrap">
              <input
                v-model="addFriendInput"
                class="add-friend-page-input"
                placeholder="You can add friends with their username."
                maxlength="64"
                @keydown.enter.prevent="submitAddFriend"
              />
              <button
                class="add-friend-page-btn"
                :disabled="!addFriendInput.trim() || addFriendLoading"
                @click="submitAddFriend"
              >
                <span v-if="addFriendLoading">Sending…</span>
                <span v-else>Send Friend Request</span>
              </button>
            </div>
            <div v-if="addFriendStatus" class="add-friend-page-status" :class="addFriendStatusType">{{ addFriendStatus }}</div>
          </div>

          <!-- Online tab -->
          <div v-else-if="friendsSubTab === 'online'" class="friends-pane-body">
            <div class="friends-pane-section-label">ONLINE — {{ onlineFriends.length }}</div>
            <div v-if="onlineFriends.length === 0" class="friends-pane-empty">
              <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              <p>No one's around to play with Wumpus.</p>
              <span>When your friends are online, you'll see them here!</span>
            </div>
            <div v-for="friend in onlineFriends" :key="friend.id" class="friend-row"
              @contextmenu.prevent="openUserCtxMenu($event, { uid: friend.id, displayName: friend.displayName, avatar: friend.photoURL, username: friend.username })">
              <div class="friend-avatar-wrap">
                <img class="friend-avatar" :src="friend.photoURL || `https://api.dicebear.com/8.x/thumbs/svg?seed=${friend.id}`" :alt="friend.displayName" />
                <span class="friend-status-dot online"></span>
              </div>
              <div class="friend-info">
                <span class="friend-name">{{ friend.displayName }}</span>
                <span class="friend-username">Online</span>
              </div>
              <div class="friend-actions">
                <button class="friend-action-btn" title="Send Message" @click="startDMWithUser(friend)">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </button>
                <button class="friend-action-btn" title="More" @click.stop="openUserCtxMenu($event, { uid: friend.id, displayName: friend.displayName, avatar: friend.photoURL, username: friend.username })">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/></svg>
                </button>
              </div>
            </div>
          </div>

          <!-- All friends tab -->
          <div v-else-if="friendsSubTab === 'all'" class="friends-pane-body">
            <div class="friends-pane-section-label">ALL FRIENDS — {{ friendsList.length }}</div>
            <div v-if="friendsList.length === 0" class="friends-pane-empty">
              <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              <p>No friends yet.</p>
              <span>Add someone with the "Add Friend" tab!</span>
            </div>
            <div v-for="friend in friendsList" :key="friend.id" class="friend-row"
              @contextmenu.prevent="openUserCtxMenu($event, { uid: friend.id, displayName: friend.displayName, avatar: friend.photoURL, username: friend.username })">
              <div class="friend-avatar-wrap">
                <img class="friend-avatar" :src="friend.photoURL || `https://api.dicebear.com/8.x/thumbs/svg?seed=${friend.id}`" :alt="friend.displayName" />
                <span class="friend-status-dot"></span>
              </div>
              <div class="friend-info">
                <span class="friend-name">{{ friend.displayName }}</span>
                <span class="friend-username">{{ friend.username ? '@' + friend.username : 'Offline' }}</span>
              </div>
              <div class="friend-actions">
                <button class="friend-action-btn" title="Send Message" @click="startDMWithUser(friend)">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </button>
                <button class="friend-action-btn" title="More" @click.stop="openUserCtxMenu($event, { uid: friend.id, displayName: friend.displayName, avatar: friend.photoURL, username: friend.username })">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/></svg>
                </button>
              </div>
            </div>
          </div>

          <!-- Pending tab -->
          <div v-else-if="friendsSubTab === 'pending'" class="friends-pane-body">
            <template v-if="incomingFriendRequests.length > 0">
              <div class="friends-pane-section-label">INCOMING — {{ incomingFriendRequests.length }}</div>
              <div v-for="req in incomingFriendRequests" :key="req.id" class="friend-row pending-row">
                <div class="friend-avatar-wrap">
                  <img class="friend-avatar" :src="req.senderInfo?.photoURL || `https://api.dicebear.com/8.x/thumbs/svg?seed=${req.fromUserId}`" :alt="req.senderInfo?.displayName" />
                </div>
                <div class="friend-info">
                  <span class="friend-name">{{ req.senderInfo?.displayName || req.fromUsername }}</span>
                  <span class="friend-username">Incoming Friend Request</span>
                </div>
                <div class="friend-actions">
                  <button class="friend-action-btn accept-btn" title="Accept" @click="acceptRequest(req)">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  </button>
                  <button class="friend-action-btn decline-btn" title="Decline" @click="declineRequest(req)">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              </div>
            </template>
            <template v-if="outgoingFriendRequests.length > 0">
              <div class="friends-pane-section-label">OUTGOING — {{ outgoingFriendRequests.length }}</div>
              <div v-for="req in outgoingFriendRequests" :key="req.id" class="friend-row pending-row">
                <div class="friend-avatar-wrap">
                  <img class="friend-avatar" :src="req.recipientInfo?.photoURL || `https://api.dicebear.com/8.x/thumbs/svg?seed=${req.toUserId}`" :alt="req.recipientInfo?.displayName" />
                </div>
                <div class="friend-info">
                  <span class="friend-name">{{ req.recipientInfo?.displayName || req.toUsername }}</span>
                  <span class="friend-username">Outgoing Friend Request</span>
                </div>
                <div class="friend-actions">
                  <button class="friend-action-btn decline-btn" title="Cancel" @click="cancelRequest(req)">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              </div>
            </template>
            <div v-if="incomingFriendRequests.length === 0 && outgoingFriendRequests.length === 0" class="friends-pane-empty">
              <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
              <p>No pending requests.</p>
              <span>You're all caught up!</span>
            </div>
          </div>

          <!-- Blocked tab -->
          <div v-else-if="friendsSubTab === 'blocked'" class="friends-pane-body">
            <div class="friends-pane-section-label">BLOCKED — {{ blockedUsersList.length }}</div>
            <div v-if="blockedUsersList.length === 0" class="friends-pane-empty">
              <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
              <p>You can't unblock the heart.</p>
              <span>Nobody is blocked.</span>
            </div>
            <div v-for="blocked in blockedUsersList" :key="blocked.id" class="friend-row">
              <div class="friend-avatar-wrap">
                <img class="friend-avatar blocked-avatar" :src="blocked.photoURL || `https://api.dicebear.com/8.x/thumbs/svg?seed=${blocked.blockedUid}`" :alt="blocked.blockedUsername" />
              </div>
              <div class="friend-info">
                <span class="friend-name">{{ blocked.blockedUsername }}</span>
                <span class="friend-username blocked-label">Blocked</span>
              </div>
              <div class="friend-actions">
                <button class="friend-action-btn unblock-btn" @click="unblockUser(blocked)">Unblock</button>
              </div>
            </div>
          </div>

        </div>

        <!-- Empty state -->
        <div v-else-if="!activeConversation" class="pane-empty">
          <div class="pane-empty-inner">
            <div class="pane-empty-icon">
              <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            </div>
            <h3>Your messages</h3>
            <p>Select a conversation or start a new one.</p>
            <button class="accent-btn" @click="showNewMessageModal = true">Start a conversation</button>
          </div>
        </div>

        <template v-else>

          <!-- Pane header -->
          <div class="pane-header">
            <button v-if="isMobile" class="icon-btn" @click="backToList" aria-label="Back">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <div class="pane-header-avatar-wrap">
              <img class="pane-header-avatar" :src="getConvAvatar(activeConversation)" :alt="getConvName(activeConversation)" />
              <span v-if="isOnline(activeConversation)" class="online-dot"></span>
            </div>
            <div class="pane-header-info">
              <span class="pane-header-name" :style="{ color: getConvColor(activeConversation) }">{{ getConvName(activeConversation) }}</span>
              <span v-if="getConvUsername(activeConversation)" class="pane-header-username">{{ getConvUsername(activeConversation) }}</span>
              <span class="pane-header-status" :class="{ online: isOnline(activeConversation) }">
                {{ isOnline(activeConversation) ? 'Active now' : 'Offline' }}
              </span>
            </div>
            <div class="pane-header-actions">
              <!-- DEV: typing tester — remove before launch -->
              <button class="icon-btn dev-btn" title="[DEV] Cycle typing users" @click="cycleTypingTest">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              </button>
              <button
                class="icon-btn"
                :class="{ 'active-icon': showSearch }"
                title="Search in conversation"
                @click="toggleSearch"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              </button>
              <button
                ref="moreMenuBtnRef"
                class="icon-btn"
                :class="{ 'active-icon': showMoreMenu }"
                title="More options"
                @click.stop="toggleMoreMenu"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/></svg>
              </button>
            </div>
          </div>

          <!-- In-conversation search bar -->
          <Transition name="search-bar">
            <div v-if="showSearch" class="conv-search-bar">
              <svg class="conv-search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input
                ref="searchInputRef"
                v-model="convSearchQuery"
                class="conv-search-input"
                placeholder="Search messages…"
                type="text"
                @keydown.escape="closeSearch"
                @keydown.enter="jumpToNextMatch"
              />
              <div v-if="convSearchQuery" class="search-match-info">
                <span v-if="searchMatches.length === 0">No results</span>
                <span v-else>{{ searchMatchIndex + 1 }} / {{ searchMatches.length }}</span>
              </div>
              <div class="search-nav-btns" v-if="searchMatches.length > 1">
                <button class="icon-btn sm" title="Previous" @click="jumpToPrevMatch">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
                </button>
                <button class="icon-btn sm" title="Next" @click="jumpToNextMatch">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
              </div>
              <button class="icon-btn" @click="closeSearch">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </Transition>

          <!-- Messages area -->
          <div
            class="messages-area"
            ref="messagesArea"
            @scroll="handleScroll"
            @dragover.prevent="isDragging = true"
            @dragleave.self="isDragging = false"
            @drop.prevent="handleDrop"
          >
            <!-- Drag-and-drop overlay -->
            <Transition name="drag-overlay">
              <div v-if="isDragging" class="drag-overlay" @dragleave.self="isDragging = false">
                <div class="drag-overlay-inner">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                  <span>Drop files to attach</span>
                </div>
              </div>
            </Transition>

            <div v-if="hasMoreMessages" class="load-more-row">
              <button class="ghost-btn" @click="loadMore">Load earlier messages</button>
            </div>

            <template v-for="(item, idx) in messagesWithDividers" :key="item.id ?? item.message?.id">

              <!-- Date divider -->
              <div v-if="item.type === 'divider'" class="date-divider">
                <div class="divider-line"></div>
                <span class="divider-label">{{ item.label }}</span>
                <div class="divider-line"></div>
              </div>

              <!-- Message row -->
              <div
                v-else-if="item.type === 'message'"
                class="msg-row"
                :class="{
                  'own': item.message.senderId === currentUserId,
                  'grouped': !item.showAvatar,
                  'msg-new': item.isNew,
                  'search-match': searchMatches.includes(item.message.id),
                  'search-match-active': searchMatches[searchMatchIndex] === item.message.id,
                }"
                :data-msg-id="item.message.id"
                @contextmenu.prevent="openContextMenu($event, item.message)"
              >
                <!-- Avatar column -->
                <div class="msg-avatar-col">
                  <img
                    v-if="item.showAvatar"
                    class="msg-avatar"
                    :class="{ 'msg-avatar-clickable': item.message.senderId !== currentUserId }"
                    :src="getUserAvatar(item.message.senderId)"
                    :alt="item.message.senderName"
                    @click="item.message.senderId !== currentUserId && openUserCtxMenu($event, { uid: item.message.senderId, displayName: item.message.senderName, avatar: getUserAvatar(item.message.senderId), username: '' })"
                  />
                  <div v-else class="msg-avatar-spacer">
                    <span class="grouped-time">{{ formatMsgTime(item.message.timestamp) }}</span>
                  </div>
                </div>

                <!-- Content -->
                <div class="msg-content">
                  <!-- Header -->
                  <div v-if="item.showAvatar" class="msg-header">
                    <span class="msg-sender-name" :style="{ color: userColor(item.message.senderId) }">{{ item.message.senderName }}</span>
                    <span v-if="item.message.senderId === currentUserId" class="you-pill" :style="{ color: userColor(currentUserId), background: userColor(currentUserId) + '22', borderColor: userColor(currentUserId) + '66' }">You</span>
                    <span class="msg-timestamp">{{ formatMsgTime(item.message.timestamp) }}</span>
                  </div>

                  <!-- Reply quote -->
                  <div v-if="item.message.replyTo" class="reply-quote" @click="scrollToMsg(item.message.replyTo.messageId)">
                    <div class="reply-quote-bar" :style="{ background: userColor(item.message.replyTo.senderId) }"></div>
                    <div class="reply-quote-body">
                      <span class="reply-quote-sender" :style="{ color: userColor(item.message.replyTo.senderId) }">{{ item.message.replyTo.senderName }}</span>
                      <span class="reply-quote-text">{{ item.message.replyTo.contentPreview }}</span>
                    </div>
                  </div>

                  <!-- Blocked message placeholder -->
                  <div v-if="isMessageBlocked(item.message)" class="msg-blocked">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                    <em>Message from a blocked user</em>
                    <button class="msg-blocked-show" @click="toggleShowBlocked(item.message.id)">Show</button>
                  </div>

                  <!-- Deleted -->
                  <div v-else-if="item.message.deleted" class="msg-deleted">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                    <em>This message was deleted</em>
                  </div>

                  <!-- Edit mode -->
                  <div v-else-if="editingId === item.message.id" class="msg-edit-area">
                    <textarea
                      v-model="editText"
                      class="msg-edit-input"
                      @keydown.enter.exact.prevent="saveEdit(item.message)"
                      @keydown.escape="cancelEdit"
                      rows="1"
                      autofocus
                    ></textarea>
                    <div class="msg-edit-actions">
                      <button class="ghost-btn sm" @click="cancelEdit">Cancel</button>
                      <button class="accent-btn sm" @click="saveEdit(item.message)">Save</button>
                    </div>
                  </div>

                  <!-- Text -->
                  <div v-else-if="item.message.text" class="msg-text">{{ item.message.text }}<span v-if="item.message.edited" class="msg-edited"> (edited)</span></div>

                  <!-- Images (legacy field) -->
                  <div v-if="item.message.images?.length" class="msg-images">
                    <img v-for="(img, i) in item.message.images" :key="i" :src="img" class="msg-image" @click="openImage(img)" />
                  </div>

                  <!-- Attachments (new pipeline) -->
                  <div v-if="item.message.attachments?.length" class="msg-attachments">
                    <template v-for="(att, ai) in item.message.attachments" :key="ai">

                      <!-- IMAGE attachment -->
                      <div
                        v-if="att.type === 'image'"
                        class="att-image-wrap"
                        @click="openImage(att.url)"
                        :title="att.name"
                      >
                        <img :src="att.url" :alt="att.name" class="att-image" loading="lazy" />
                        <div class="att-image-overlay">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                        </div>
                      </div>

                      <!-- VIDEO attachment -->
                      <div v-else-if="att.type === 'video'" class="att-video-wrap">
                        <video
                          :src="att.url"
                          controls
                          preload="metadata"
                          class="att-video"
                          :title="att.name"
                        ></video>
                        <div class="att-media-label">{{ att.name }}</div>
                      </div>

                      <!-- AUDIO attachment -->
                      <div v-else-if="att.type === 'audio'" class="att-audio-wrap">
                        <div class="att-audio-icon">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                        </div>
                        <div class="att-audio-info">
                          <span class="att-audio-name">{{ att.name }}</span>
                          <span v-if="att.size" class="att-audio-size">{{ formatFileSize(att.size) }}</span>
                        </div>
                        <audio :src="att.url" controls preload="none" class="att-audio-player"></audio>
                      </div>

                      <!-- GENERIC FILE attachment -->
                      <a
                        v-else
                        :href="att.url"
                        :download="att.name"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="att-file-wrap"
                        :title="`Download ${att.name}`"
                      >
                        <div class="att-file-icon">
                          <!-- ZIP/archive icon -->
                          <svg v-if="att.name?.match(/\.(zip|tar|gz|7z|rar)$/i)" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                          <!-- Generic file icon -->
                          <svg v-else width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                        </div>
                        <div class="att-file-info">
                          <span class="att-file-name">{{ att.name }}</span>
                          <span v-if="att.size" class="att-file-size">{{ formatFileSize(att.size) }}</span>
                        </div>
                        <div class="att-file-download-icon">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                        </div>
                      </a>

                    </template>
                  </div>

                  <!-- Reactions -->
                  <div v-if="item.message.reactions?.length" class="msg-reactions">
                    <button
                      v-for="r in item.message.reactions"
                      :key="r.emoji"
                      class="reaction-pill"
                      :class="{ reacted: r.reactedByMe }"
                      @click="toggleReaction(item.message, r.emoji)"
                    >{{ r.emoji }} {{ r.count }}</button>
                  </div>
                </div>

                <!-- Hover actions -->
                <div class="msg-actions-bar">
                  <button class="msg-action-btn" title="Reply" @click="startReply(item.message)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>
                  </button>
                  <button class="msg-action-btn" title="React" @click.stop="openEmojiPicker($event, item.message)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
                  </button>
                  <button v-if="item.message.senderId === currentUserId" class="msg-action-btn" title="More" @click="openContextMenu($event, item.message)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/></svg>
                  </button>
                </div>
              </div>

            </template>

            <!-- Typing indicator -->
            <Transition name="typing-fade">
              <div v-if="typingUsers.length > 0" class="typing-row">
                <!-- Stack up to 3 avatars -->
                <div class="typing-avatars">
                  <img
                    v-for="u in typingUsers.slice(0, 3)"
                    :key="u.id"
                    class="typing-avatar"
                    :src="u.avatar"
                    :alt="u.name"
                    :style="{ borderColor: userColor(u.id) }"
                  />
                </div>
                <div class="typing-content">
                  <div class="typing-bubble">
                    <span class="dot"></span><span class="dot"></span><span class="dot"></span>
                  </div>
                  <span class="typing-label">{{ typingLabel }}</span>
                </div>
              </div>
            </Transition>

          </div>

          <!-- Scroll FAB -->
          <Transition name="fab">
            <button v-if="isScrolledUp" class="scroll-fab" @click="scrollToBottom">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
              <span v-if="unreadWhileScrolled > 0" class="fab-badge">{{ unreadWhileScrolled }}</span>
            </button>
          </Transition>

          <!-- Reply preview bar -->
          <Transition name="slide-up">
            <div v-if="replyingTo" class="reply-preview-bar">
              <div class="reply-bar-accent"></div>
              <div class="reply-bar-content">
                <span class="reply-bar-to">Replying to <strong :style="{ color: userColor(replyingTo.senderId) }">{{ replyingTo.senderName }}</strong></span>
                <span class="reply-bar-text">{{ replyingTo.text }}</span>
              </div>
              <button class="icon-btn reply-cancel" @click="cancelReply">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </Transition>

          <!-- Input area -->
          <div class="msg-input-area" :class="{ 'keyboard-open': isKeyboardOpen }">

            <!-- Hidden file input -->
            <input
              ref="fileInputRef"
              type="file"
              accept="image/*,video/*,audio/*,.gif,.webp,.heic,.heif,.avif,.mp4,.webm,.mov,.avi,.mkv,.m4v,.mp3,.wav,.ogg,.m4a,.aac,.flac,.wma,.pdf,.zip,.tar,.gz,.7z,.rar,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.json,.xml"
              multiple
              style="display:none"
              @change="handleFileSelect"
            />

            <!-- Upload progress bar -->
            <div v-if="uploadProgress > 0 && uploadProgress < 100" class="upload-progress-bar-wrap">
              <div class="upload-progress-bar-fill" :style="{ width: uploadProgress + '%' }"></div>
              <span class="upload-progress-label">Uploading… {{ uploadProgress }}%</span>
            </div>

            <!-- Attachment preview strip -->
            <div v-if="attachments.length > 0" class="attachment-preview-strip">
              <div
                v-for="(att, idx) in attachments"
                :key="idx"
                class="att-preview-item"
                :class="{ 'att-preview-image': att.detectedType === 'image', 'att-preview-audio': att.detectedType === 'audio', 'att-preview-video': att.detectedType === 'video' }"
              >
                <!-- Image preview -->
                <div v-if="att.detectedType === 'image'" class="att-thumb att-thumb-image">
                  <img :src="att.preview" alt="preview" />
                </div>
                <!-- Video preview -->
                <div v-else-if="att.detectedType === 'video'" class="att-thumb att-thumb-video">
                  <video :src="att.preview" muted></video>
                  <div class="att-thumb-video-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                  </div>
                </div>
                <!-- Audio preview -->
                <div v-else-if="att.detectedType === 'audio'" class="att-thumb att-thumb-audio">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                  <span v-if="att.audioDuration" class="att-audio-dur">{{ formatAudioDuration(att.audioDuration) }}</span>
                </div>
                <!-- Generic file preview -->
                <div v-else class="att-thumb att-thumb-file">
                  <svg v-if="att.name?.match(/\.(zip|tar|gz|7z|rar)$/i)" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                  <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                </div>
                <!-- File info -->
                <div class="att-preview-info">
                  <span class="att-preview-name">{{ att.name }}</span>
                  <span class="att-preview-size">{{ formatFileSize(att.size) }}</span>
                </div>
                <!-- Remove button -->
                <button class="att-remove-btn" @click="removeAttachment(idx)" title="Remove">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            </div>

            <!-- Input row -->
            <div class="msg-input-row">
              <button class="input-side-btn" title="Attach file" @click="triggerFileInput">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
              </button>

              <div class="input-wrap">
                <textarea
                  ref="msgInputRef"
                  v-model="messageText"
                  class="msg-input"
                  :placeholder="`Message ${getConvName(activeConversation)}`"
                  rows="1"
                  @keydown.enter.exact.prevent="sendMessage"
                  @keydown.enter.shift.exact="messageText += '\n'"
                  @input="handleInput"
                  @paste="handlePaste"
                ></textarea>
                <button class="input-emoji-btn" title="Emoji" @click.stop="openInputEmojiPicker($event)">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
                </button>
              </div>

              <button
                class="send-btn"
                :disabled="!messageText.trim() && attachments.length === 0"
                @click="sendMessage"
                title="Send"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
              </button>
            </div>
          </div>

        </template>

        </template><!-- end DM mode -->
      </main>

      <!-- ══════════════════════════════════════════════════
           MEMBER LIST (server mode only, right side — desktop)
      ══════════════════════════════════════════════════ -->
      <aside v-if="activeServerId !== null && !isMobile" class="member-list-panel">
        <div class="member-list-header">
          <span class="member-list-title">Members — {{ activeServerMembers.length }}</span>
        </div>
        <div class="member-list-scroll">
          <template v-for="group in hoistedMemberGroups" :key="group.roleId ?? 'online'">
            <div v-if="group.label" class="member-group-header">{{ group.label }} — {{ group.members.length }}</div>
            <div
              v-for="member in group.members"
              :key="member.id"
              class="member-row"
              @contextmenu.prevent="handleMemberRowRightClick($event, member)"
              @click="member.uid !== currentUserId && openUserCtxMenu($event, { uid: member.uid, displayName: member.displayName, avatar: member.avatar, username: member.username })"
            >
              <div class="member-avatar-wrap">
                <img
                  class="member-avatar"
                  :src="member.avatar || `https://api.dicebear.com/8.x/thumbs/svg?seed=${member.uid}`"
                  :alt="member.displayName"
                />
                <span class="member-status-dot" :class="getMemberStatus(member.uid)"></span>
                <span v-if="member.role === 'owner'" class="member-owner-crown" title="Server Owner">👑</span>
                <span v-else-if="member.isBot" class="member-owner-crown" title="Test Bot">🤖</span>
              </div>
              <div class="member-info">
                <span class="member-name" :style="{ color: topRoleColor(member) || '' }">{{ member.displayName }}</span>
                <div class="member-role-chips">
                  <span
                    v-for="role in memberRoleObjects(member).slice(0, 2)"
                    :key="role.id"
                    class="member-role-chip"
                    :style="{ '--chip-color': role.color || '#64748b' }"
                  >{{ role.name }}</span>
                </div>
                <span v-if="member.username && memberRoleObjects(member).length === 0" class="member-username">@{{ member.username }}</span>
              </div>
            </div>
          </template>
          <div v-if="activeServerMembers.length === 0" class="list-empty">
            <p>No members yet</p>
          </div>
        </div>
      </aside>

    </div>

    <!-- ══════════════════════════════════════════════════
         MOBILE MEMBER LIST OVERLAY (slide in from right)
    ══════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="mobile-members-slide">
        <div
          v-if="isMobile && showMobileMembers && activeServerId !== null"
          class="mobile-members-overlay"
        >
          <div class="mobile-members-panel">
            <div class="mobile-members-header">
              <button class="icon-btn" @click="showMobileMembers = false" aria-label="Close members">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
              <span class="member-list-title">Members — {{ activeServerMembers.length }}</span>
            </div>
            <div class="member-list-scroll">
              <template v-for="group in hoistedMemberGroups" :key="'mob-' + (group.roleId ?? 'online')">
                <div v-if="group.label" class="member-group-header">{{ group.label }} — {{ group.members.length }}</div>
                <div
                  v-for="member in group.members"
                  :key="member.id"
                  class="member-row"
                  @contextmenu.prevent="handleMemberRowRightClick($event, member)"
                  @click="member.uid !== currentUserId && openUserCtxMenu($event, { uid: member.uid, displayName: member.displayName, avatar: member.avatar, username: member.username })"
                >
                  <div class="member-avatar-wrap">
                    <img
                      class="member-avatar"
                      :src="member.avatar || `https://api.dicebear.com/8.x/thumbs/svg?seed=${member.uid}`"
                      :alt="member.displayName"
                    />
                    <span class="member-status-dot" :class="getMemberStatus(member.uid)"></span>
                    <span v-if="member.role === 'owner'" class="member-owner-crown" title="Server Owner">👑</span>
                    <span v-else-if="member.isBot" class="member-owner-crown" title="Test Bot">🤖</span>
                  </div>
                  <div class="member-info">
                    <span class="member-name" :style="{ color: topRoleColor(member) || '' }">{{ member.displayName }}</span>
                    <div class="member-role-chips">
                      <span
                        v-for="role in memberRoleObjects(member).slice(0, 2)"
                        :key="role.id"
                        class="member-role-chip"
                        :style="{ '--chip-color': role.color || '#64748b' }"
                      >{{ role.name }}</span>
                    </div>
                    <span v-if="member.username && memberRoleObjects(member).length === 0" class="member-username">@{{ member.username }}</span>
                  </div>
                </div>
              </template>
              <div v-if="activeServerMembers.length === 0" class="list-empty">
                <p>No members yet</p>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══════════════════════════════════════════════════
         SERVER MODERATION MODALS & MENUS
    ══════════════════════════════════════════════════ -->

    <VoiceSettingsModal v-model="showVoiceSettings" />

    <!-- ══════════════════════════════════════════════════
         SPACE SETTINGS MODAL
    ══════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="showSpaceSettings" class="modal-backdrop" @click.self="showSpaceSettings = false">
          <div class="space-settings-modal" @click.stop>
            <div class="ssm-header">
              <span class="ssm-title">Space Settings</span>
              <button class="icon-btn" @click="showSpaceSettings = false">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div class="ssm-body">
              <!-- Karma sync section -->
              <div class="ssm-section">
                <div class="ssm-section-label">CHILDFREE CONNECTION</div>
                <div class="ssm-row">
                  <div class="ssm-row-info">
                    <span class="ssm-row-title">Earn CFC karma for community activity</span>
                    <span class="ssm-row-desc">Posting, voice time, and reactions in Space will award karma on Childfree Connection. Your CFC profile will show "Community participation" — no Space content crosses over.</span>
                  </div>
                  <button
                    class="ssm-toggle"
                    :class="{ on: karmaSync }"
                    :title="karmaSync ? 'Disable karma sync' : 'Enable karma sync'"
                    @click="toggleKarmaSync"
                  >
                    <span class="ssm-toggle-knob"></span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <ServerSettingsModal
      v-model="showServerSettings"
      :server="activeServerData"
      :active-channel-id="activeChannelId"
      :member-count="activeServerMembers.length"
      :channel-count="activeServerChannels.length"
      :actor="actorProfile"
      :members="activeServerMembers"
    />

    <BanModal
      v-model="showBanModal"
      :target="modTarget"
      @confirm="confirmBan"
    />

    <KickModal
      v-model="showKickModal"
      :target="modTarget"
      @confirm="confirmKick"
    />

    <MemberContextMenu
      :visible="memberCtxMenu.visible"
      :x="memberCtxMenu.x"
      :y="memberCtxMenu.y"
      :member="memberCtxMenu.member"
      :member-roles="memberCtxMenuRoles"
      @kick="initiateKick"
      @ban="initiateBan"
      @manage-roles="openManageRoles"
    />

    <!-- ══════════════════════════════════════════════════
         MANAGE ROLES MODAL
    ══════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="showManageRolesModal" class="channel-modal-backdrop" @click.self="showManageRolesModal = false">
          <div class="manage-roles-modal" @click.stop>
            <div class="create-channel-header">
              <div>
                <h3 class="create-channel-title">Manage Roles</h3>
                <p class="manage-roles-member-name">{{ manageRolesMember?.displayName }}</p>
              </div>
              <button class="icon-btn" @click="showManageRolesModal = false" aria-label="Close">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div class="manage-roles-body">
              <div v-if="activeServerRoles.length === 0" class="manage-roles-empty">
                No roles created yet. Create roles in Server Settings → Roles.
              </div>
              <div
                v-for="role in activeServerRoles"
                :key="role.id"
                class="manage-role-row"
                @click="toggleMemberRole(manageRolesMember, role)"
              >
                <span class="manage-role-dot" :style="{ background: role.color || '#64748b' }"></span>
                <span class="manage-role-name" :style="{ color: role.color || '#f1f5f9' }">{{ role.name }}</span>
                <span
                  class="manage-role-check"
                  :class="{ active: (manageRolesMember?.roleIds ?? []).includes(role.id) }"
                >
                  <svg v-if="(manageRolesMember?.roleIds ?? []).includes(role.id)" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </span>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══════════════════════════════════════════════════
         INVITE PEOPLE MODAL
    ══════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="showInviteModal" class="invite-modal-backdrop" @click.self="showInviteModal = false">
          <div class="invite-modal">
            <div class="invite-modal-header">
              <div>
                <h3 class="invite-modal-title">Invite People</h3>
                <p class="invite-modal-sub">Share a link to let others join <strong>{{ activeServerData?.name }}</strong></p>
              </div>
              <button class="icon-btn" @click="showInviteModal = false">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <!-- Generate new link -->
            <div class="invite-gen-row">
              <div class="invite-option-group">
                <label class="invite-opt-label">EXPIRE AFTER</label>
                <select v-model="inviteExpiresIn" class="invite-select">
                  <option :value="0">Never</option>
                  <option :value="1">1 hour</option>
                  <option :value="24">24 hours</option>
                  <option :value="168">7 days</option>
                </select>
              </div>
              <div class="invite-option-group">
                <label class="invite-opt-label">MAX USES</label>
                <select v-model="inviteMaxUses" class="invite-select">
                  <option :value="0">No limit</option>
                  <option :value="1">1 use</option>
                  <option :value="5">5 uses</option>
                  <option :value="10">10 uses</option>
                  <option :value="25">25 uses</option>
                  <option :value="100">100 uses</option>
                </select>
              </div>
              <button class="invite-gen-btn" :disabled="generatingInvite" @click="generateInviteLink">
                <span v-if="generatingInvite" class="spinner" style="border-color:rgba(255,255,255,.25);border-top-color:#fff;width:12px;height:12px"></span>
                {{ generatingInvite ? 'Generating…' : 'Generate Link' }}
              </button>
            </div>

            <!-- Active invite links -->
            <div v-if="activeInviteLinks.length > 0" class="invite-links-list">
              <div class="invite-links-label">ACTIVE INVITE LINKS</div>
              <div v-for="link in activeInviteLinks" :key="link.id" class="invite-link-row">
                <div class="invite-link-info">
                  <span class="invite-link-code">{{ getInviteUrl(link.code) }}</span>
                  <span class="invite-link-meta">
                    {{ link.uses }}/{{ link.maxUses === 0 ? '∞' : link.maxUses }} uses
                    <span v-if="link.expiresAt"> · expires {{ formatInviteExpiry(link.expiresAt) }}</span>
                  </span>
                </div>
                <div class="invite-link-actions">
                  <button class="invite-copy-btn" @click="copyInviteLink(link)">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    {{ copiedCode === link.code ? 'Copied!' : 'Copy' }}
                  </button>
                  <button class="invite-revoke-btn icon-btn sm" title="Revoke" @click="revokeInviteLink(link)">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              </div>
            </div>
            <div v-else-if="!generatingInvite" class="invite-links-empty">No active links. Generate one above.</div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══════════════════════════════════════════════════
         USER CONTEXT MENU (right-click member / click avatar)
    ══════════════════════════════════════════════════ -->
    <Teleport to="body">
      <div v-if="userCtxMenu.visible" class="ctx-backdrop" @click="userCtxMenu.visible = false"></div>
      <div
        v-if="userCtxMenu.visible"
        class="user-profile-card"
        :style="{ top: userCtxMenu.y + 'px', left: userCtxMenu.x + 'px' }"
        @click.stop
      >
        <!-- Banner + avatar -->
        <div class="upc-banner">
          <div class="upc-banner-bg"></div>
          <img
            class="upc-avatar"
            :src="userCtxMenu.user?.avatar || `https://api.dicebear.com/8.x/thumbs/svg?seed=${userCtxMenu.user?.uid}`"
            :alt="userCtxMenu.user?.displayName"
          />
        </div>

        <!-- Identity -->
        <div class="upc-body">
          <div class="upc-names">
            <span class="upc-display-name">{{ userCtxMenu.user?.displayName }}</span>
            <span v-if="userCtxMenu.user?.username" class="upc-username">@{{ userCtxMenu.user.username }}</span>
          </div>

          <!-- Badges -->
          <div class="upc-badges">
            <template v-if="userCtxMenu.loadingBadges">
              <span class="upc-badge-loading">loading…</span>
            </template>
            <template v-else-if="userCtxMenu.badges">
              <span v-if="userCtxMenu.badges.cfVerified" class="upc-badge upc-badge-verified" title="Verified Childfree">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                Verified CF
              </span>
              <span v-if="userCtxMenu.badges.karmaTier" class="upc-badge upc-badge-karma" :title="`Karma tier: ${userCtxMenu.badges.karmaTier}`">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                {{ userCtxMenu.badges.karmaTier }}
              </span>
            </template>
          </div>

          <!-- Member since -->
          <div v-if="userCtxMenu.memberSince" class="upc-meta">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            Member since {{ new Date(userCtxMenu.memberSince.toMillis?.() ?? userCtxMenu.memberSince).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) }}
          </div>

          <div class="upc-divider"></div>

          <!-- Actions -->
          <div class="upc-actions">
            <button class="upc-action-btn primary" @click="startDMWithUserCtx(); userCtxMenu.visible = false">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              Message
            </button>
            <button
              v-if="!userCtxMenu.isFriend && !userCtxMenu.isBlocked && !userCtxMenu.requestSent"
              class="upc-action-btn"
              @click="sendFriendRequestCtx(); userCtxMenu.visible = false"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
              Add Friend
            </button>
            <button
              v-if="userCtxMenu.isFriend"
              class="upc-action-btn danger"
              @click="removeFriendCtx(); userCtxMenu.visible = false"
            >
              Remove Friend
            </button>
            <!-- Connect on CFC — placeholder, not yet wired -->
            <button class="upc-action-btn cfc-connect" title="Coming soon" disabled>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              Connect on CFC
            </button>
          </div>

          <!-- Danger zone -->
          <div class="upc-danger">
            <button v-if="!userCtxMenu.isBlocked" class="upc-text-btn danger" @click="blockUserCtx(); userCtxMenu.visible = false">Block</button>
            <button v-else class="upc-text-btn" @click="unblockUserCtx(); userCtxMenu.visible = false">Unblock</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ══════════════════════════════════════════════════
         OVERLAYS
    ══════════════════════════════════════════════════ -->

    <!-- Context menu -->
    <Teleport to="body">
      <div
        v-if="contextMenu.visible"
        class="ctx-backdrop"
        @click="contextMenu.visible = false"
      ></div>
      <div
        v-if="contextMenu.visible"
        class="ctx-menu"
        :style="{ top: contextMenu.y + 'px', left: contextMenu.x + 'px' }"
      >
        <button class="ctx-item" @click="startReply(contextMenu.message); contextMenu.visible = false">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>Reply
        </button>
        <button
          v-if="contextMenu.message?.senderId === currentUserId"
          class="ctx-item"
          @click="startEdit(contextMenu.message); contextMenu.visible = false"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>Edit
        </button>
        <button class="ctx-item" @click="copyMessage(contextMenu.message); contextMenu.visible = false">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Copy
        </button>
        <button
          v-if="contextMenu.mode === 'channel' && isServerAdmin"
          class="ctx-item"
          @click="pinMsg(contextMenu.message); contextMenu.visible = false"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1v3.76z"/></svg>{{ isPinnedMessage(contextMenu.message?.id) ? 'Unpin Message' : 'Pin Message' }}
        </button>
        <div class="ctx-divider"></div>
        <button
          v-if="contextMenu.message?.senderId === currentUserId || (contextMenu.mode === 'channel' && isServerAdmin)"
          class="ctx-item danger"
          @click="deleteMessage(contextMenu.message); contextMenu.visible = false"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>Delete
        </button>
      </div>
    </Teleport>

    <!-- Image modal -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="imageModal.visible" class="image-modal-overlay" @click="imageModal.visible = false">
          <img class="image-modal-img" :src="imageModal.url" @click.stop />
          <button class="image-modal-close icon-btn" @click="imageModal.visible = false">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </Transition>
    </Teleport>

    <!-- Emoji picker popover -->
    <Teleport to="body">
      <Transition name="emoji-picker">
        <div
          v-if="emojiPicker.visible"
          class="emoji-picker-popover"
          :class="{ 'ep-input-mode': emojiPicker.mode === 'input' || emojiPicker.mode === 'channel-input' }"
          :style="{ top: emojiPicker.y + 'px', left: emojiPicker.x + 'px' }"
          @click.stop
        >
          <!-- Header: search -->
          <div class="ep-header">
            <div class="ep-search-wrap">
              <svg class="ep-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input
                v-model="emojiSearch"
                class="ep-search"
                placeholder="Search emoji"
                @click.stop
                ref="emojiSearchRef"
              />
            </div>
          </div>

          <!-- Category tabs -->
          <div v-if="!emojiSearch" class="ep-cats">
            <button
              v-for="cat in EMOJI_CATEGORIES"
              :key="cat.id"
              class="ep-cat-btn"
              :class="{ active: emojiActiveCat === cat.id }"
              :title="cat.label"
              @click.stop="emojiActiveCat = cat.id"
            >{{ cat.icon }}</button>
          </div>

          <!-- Emoji grid -->
          <div class="ep-grid-wrap" ref="emojiGridRef">
            <!-- Recently used -->
            <template v-if="!emojiSearch && emojiActiveCat === 'recent'">
              <div v-if="recentEmojis.length === 0" class="ep-empty">No recently used emojis</div>
              <div v-else class="ep-grid">
                <button v-for="emoji in recentEmojis" :key="'r'+emoji" class="ep-emoji-btn" @click.stop="pickEmoji(emoji)">{{ emoji }}</button>
              </div>
            </template>

            <!-- Search results -->
            <template v-else-if="emojiSearch">
              <div v-if="emojiSearchResults.length === 0" class="ep-empty">No results for "{{ emojiSearch }}"</div>
              <div v-else class="ep-grid">
                <button v-for="emoji in emojiSearchResults" :key="'s'+emoji.char" class="ep-emoji-btn" @click.stop="pickEmoji(emoji.char)">{{ emoji.char }}</button>
              </div>
            </template>

            <!-- Category grid -->
            <template v-else>
              <div v-for="cat in visibleCategories" :key="cat.id">
                <div class="ep-cat-label">{{ cat.label }}</div>
                <div class="ep-grid">
                  <button v-for="emoji in cat.emojis" :key="cat.id+emoji" class="ep-emoji-btn" @click.stop="pickEmoji(emoji)">{{ emoji }}</button>
                </div>
              </div>
            </template>
          </div>
        </div>
      </Transition>
      <div v-if="emojiPicker.visible" class="ctx-backdrop" @click="emojiPicker.visible = false"></div>
    </Teleport>

    <!-- New message modal -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="showNewMessageModal" class="modal-overlay" @click.self="showNewMessageModal = false">
          <div class="modal-box">
            <div class="modal-header">
              <h3>New Message</h3>
              <button class="icon-btn" @click="showNewMessageModal = false">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div class="modal-body">
              <input type="text" class="modal-search" placeholder="Search people…" />
              <div class="modal-friend-list">
                <div
                  v-for="u in sampleUsers.filter(u => u.id !== currentUserId)"
                  :key="u.id"
                  class="modal-friend-row"
                  @click="startNewConversation(u)"
                >
                  <div class="conv-avatar-wrap">
                    <img class="conv-avatar" :src="u.avatar" :alt="u.name" />
                    <span v-if="u.online" class="online-dot"></span>
                  </div>
                  <div class="modal-friend-info">
                    <span class="conv-name">{{ u.name }}</span>
                    <span class="conv-preview">{{ u.online ? 'Online' : 'Offline' }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- More menu (teleported to escape backdrop-filter stacking context) -->
    <Teleport to="body">
      <Transition name="more-menu">
        <div
          v-if="showMoreMenu"
          ref="moreMenuRef"
          class="more-menu"
          :style="{ top: moreMenuPos.top + 'px', left: moreMenuPos.left + 'px' }"
          @click.stop
        >
          <button class="more-menu-item" @click="showMoreMenu = false">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
            Close conversation
          </button>
          <button class="more-menu-item" @click="showMoreMenu = false">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>
            Mute notifications
          </button>
          <button class="more-menu-item" @click="showMoreMenu = false">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            View profile
          </button>
          <div class="more-menu-divider"></div>
          <button
            v-if="activeConversation && !isConvPartnerBlocked"
            class="more-menu-item"
            @click="sendFriendRequestFromConv(); showMoreMenu = false"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
            Add Friend
          </button>
          <button
            v-if="activeConversation && !isConvPartnerBlocked"
            class="more-menu-item danger"
            @click="blockConvPartner(); showMoreMenu = false"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
            Block user
          </button>
          <button
            v-if="activeConversation && isConvPartnerBlocked"
            class="more-menu-item"
            @click="unblockConvPartner(); showMoreMenu = false"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="9 12 11 14 15 10"/></svg>
            Unblock user
          </button>
        </div>
      </Transition>
    </Teleport>

    <!-- Explore Servers Panel -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="showExplorePanel" class="explore-overlay" @click.self="showExplorePanel = false">
          <div class="explore-box" role="dialog" aria-modal="true" aria-labelledby="explore-title">
            <div class="explore-header">
              <div>
                <h2 id="explore-title" class="explore-title">Explore Servers</h2>
                <p class="explore-sub">Discover public servers and join your community.</p>
              </div>
              <button class="explore-close" @click="showExplorePanel = false" aria-label="Close">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div v-if="publicServers.length === 0" class="explore-empty">
              No public servers yet. Create one and set it to Public!
            </div>

            <div v-else class="explore-grid">
              <div
                v-for="srv in publicServers"
                :key="srv.id"
                class="explore-card"
              >
                <div class="explore-card-icon">
                  <img v-if="srv.iconUrl" :src="srv.iconUrl" :alt="srv.name" class="explore-icon-img" />
                  <span v-else-if="srv.iconEmoji" class="explore-icon-emoji">{{ srv.iconEmoji }}</span>
                  <span v-else class="explore-icon-initials">{{ srv.name.slice(0,2).toUpperCase() }}</span>
                </div>
                <div class="explore-card-info">
                  <span class="explore-card-name">{{ srv.name }}</span>
                  <span class="explore-card-members">{{ srv.memberIds?.length ?? 0 }} member{{ srv.memberIds?.length !== 1 ? 's' : '' }}</span>
                </div>
                <button
                  v-if="userServers.some(s => s.id === srv.id)"
                  class="explore-joined-badge"
                  disabled
                >Joined</button>
                <button
                  v-else
                  class="explore-join-btn"
                  :disabled="joiningServerId === srv.id"
                  @click="joinPublicServer(srv)"
                >
                  <span v-if="joiningServerId === srv.id" class="explore-spinner"></span>
                  <span v-else>Join</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Create Server Modal -->
    <CreateServerModal
      :visible="showCreateServerModal"
      @close="showCreateServerModal = false"
      @created="handleCreateServer"
    />

  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useGlobalTheme } from '@/composables/useGlobalTheme.js'
import { useTopBar } from '@/composables/useTopBar.js'

// ─── Firebase ─────────────────────────────────────────────────────────────────
import { auth, db, storage } from '@/firebase.js'
import { onAuthStateChanged } from 'firebase/auth'
import {
  collection, doc, query, where, orderBy, limit,
  onSnapshot, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteField,
  serverTimestamp as fsServerTimestamp
} from 'firebase/firestore'
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage'

// ─── DM Service (shared singleton — handles Firestore reaction writes) ─────────
import dmService from '@/services/dmService.js'

// ─── Friend & Block Services ──────────────────────────────────────────────────
import {
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
  cancelFriendRequest,
  removeFriend,
  getIncomingFriendRequests,
  getOutgoingFriendRequests,
  getFriends,
  areFriends,
  getFriendRequestStatus,
} from '@/services/friendService.js'
import { blockService } from '@/services/blockService.js'

// ─── Server Service ───────────────────────────────────────────────────────────
import serverService from '@/services/serverService.js'

// ─── Server / Channel components ─────────────────────────────────────────────
import ServerListSidebar from '@/components/ServerListSidebar.vue'
import CreateServerModal from '@/components/CreateServerModal.vue'
import ServerSettingsModal from '@/components/server/ServerSettingsModal.vue'
import BanModal from '@/components/server/BanModal.vue'
import KickModal from '@/components/server/KickModal.vue'
import MemberContextMenu from '@/components/server/MemberContextMenu.vue'
import VoiceChannelBar from '@/components/server/VoiceChannelBar.vue'
import VoiceSettingsModal from '@/components/server/VoiceSettingsModal.vue'
import agoraVoice from '@/services/agoraVoiceService.js'
import spaceUserService from '@/services/spaceUserService.js'
import draggable from 'vuedraggable'

// ─── Embed detection ─────────────────────────────────────────────────────────
// When loaded inside CFC via iframe (?embedded=true), hide Space chrome.
// CFC passes a Firebase ID token via postMessage for auto-authentication.
const isEmbedded = new URLSearchParams(window.location.search).get('embedded') === 'true'

window.addEventListener('message', async (event) => {
  if (!isEmbedded) return
  if (event.data?.type === 'cfc-auth-token' && event.data.token) {
    const { signInWithCustomToken } = await import('firebase/auth')
    try {
      await signInWithCustomToken(auth, event.data.token)
    } catch (e) {
      console.warn('[CFS embed] token sign-in failed', e)
    }
  }
})

// ─── Feature flag ─────────────────────────────────────────────────────────────
// Set to true to use hardcoded sample data (offline dev mode)
const USE_SAMPLE_DATA = false

// ─── Theme ────────────────────────────────────────────────────────────────────
const { themeVars, initGlobalTheme, cleanupGlobalTheme } = useGlobalTheme()
const { setHideTopBar } = useTopBar()

// ─── Sample data ─────────────────────────────────────────────────────────────

const SAMPLE_CURRENT_USER_ID = 'user-me'
const SAMPLE_CURRENT_USER_NAME = 'John'

const sampleUsers = [
  { id: 'user-me',  name: 'You',          avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=me&backgroundColor=a855f7',    online: true  },
  { id: 'user-1',   name: 'Alex Rivera',  avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=alex&backgroundColor=3b82f6',  online: true  },
  { id: 'user-2',   name: 'Jordan Kim',   avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=jordan&backgroundColor=10b981',online: false },
  { id: 'user-3',   name: 'Sam Chen',     avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=sam&backgroundColor=f59e0b',   online: true  },
  { id: 'user-4',   name: 'Morgan Davis', avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=morgan&backgroundColor=ec4899',online: false },
]

const sampleRequests = ref([])

const T = Date.now()
const MIN = 60000, HR = 3600000, DAY = 86400000

const sampleConversations = ref([
  { id: 'conv-1', participantId: 'user-1', lastMessage: 'Are you free this weekend?',    lastMessageSenderId: 'user-1',   lastMessageTime: new Date(T - 8  * MIN), unreadCount: 2 },
  { id: 'conv-2', participantId: 'user-2', lastMessage: 'That hike sounds amazing ✨',    lastMessageSenderId: 'user-me',  lastMessageTime: new Date(T - 2  * HR),  unreadCount: 0 },
  { id: 'conv-3', participantId: 'user-3', lastMessage: 'lol same, totally agree',        lastMessageSenderId: 'user-3',   lastMessageTime: new Date(T - 24 * HR),  unreadCount: 0 },
  { id: 'conv-4', participantId: 'user-4', lastMessage: 'Thanks for sharing that article',lastMessageSenderId: 'user-me',  lastMessageTime: new Date(T - 3  * DAY), unreadCount: 0 },
])

const sampleMessages = {
  'conv-1': [
    { id: 'm1', senderId: 'user-1',  senderName: 'Alex Rivera', text: 'Hey! Saw your profile and thought we might have a lot in common 😊',                                                timestamp: new Date(T - 35 * MIN),          deleted: false },
    { id: 'm2', senderId: 'user-me', senderName: 'John',          text: 'Hey Alex! Yeah, I noticed you love hiking too. Where have you been lately?',                                         timestamp: new Date(T - 30 * MIN),          deleted: false },
    { id: 'm3', senderId: 'user-1',  senderName: 'Alex Rivera', text: 'Just got back from Big Sur last month — absolutely incredible. Thinking of doing the lost coast trail next.',        timestamp: new Date(T - 28 * MIN),          deleted: false },
    { id: 'm4', senderId: 'user-1',  senderName: 'Alex Rivera', text: 'Have you done anything like that?',                                                                                  timestamp: new Date(T - 28 * MIN + 8000),   deleted: false },
    { id: 'm5', senderId: 'user-me', senderName: 'John',          text: "Not yet! That sounds epic. I've been doing mostly day hikes around here.",                                          timestamp: new Date(T - 20 * MIN),          deleted: false },
    { id: 'm6', senderId: 'user-me', senderName: 'John',          text: 'Are you free this weekend?',                                                                                        timestamp: new Date(T - 8  * MIN),          deleted: false, reactions: [{ emoji: '❤️', count: 1, reactedByMe: false }] },
  ],
  'conv-2': [
    { id: 'c2m1', senderId: 'user-me', senderName: 'John',        text: 'Just booked a camping trip for next month, so stoked!',                   timestamp: new Date(T - 5   * HR), deleted: false },
    { id: 'c2m2', senderId: 'user-2',  senderName: 'Jordan Kim', text: 'Oh wow which spot?',                                                       timestamp: new Date(T - 4.5 * HR), deleted: false },
    { id: 'c2m3', senderId: 'user-me', senderName: 'John',        text: 'Yosemite! Managed to snag a permit.',                                     timestamp: new Date(T - 4   * HR), deleted: false },
    { id: 'c2m4', senderId: 'user-2',  senderName: 'Jordan Kim', text: 'That hike sounds amazing ✨',                                              timestamp: new Date(T - 2   * HR), deleted: false },
  ],
  'conv-3': [
    { id: 'c3m1', senderId: 'user-3',  senderName: 'Sam Chen',   text: 'Did you see that article about childfree travel trends?',                 timestamp: new Date(T - 25 * HR), deleted: false },
    { id: 'c3m2', senderId: 'user-me', senderName: 'John',        text: 'Yes! Finally some mainstream recognition lol',                            timestamp: new Date(T - 24.5 * HR), deleted: false },
    { id: 'c3m3', senderId: 'user-3',  senderName: 'Sam Chen',   text: 'lol same, totally agree',                                                 timestamp: new Date(T - 24 * HR), deleted: false },
  ],
  'conv-4': [
    { id: 'c4m1', senderId: 'user-me', senderName: 'John',         text: 'Thanks for sharing that article',                                        timestamp: new Date(T - 3 * DAY), deleted: false },
    { id: 'c4m2', senderId: 'user-4',  senderName: 'Morgan Davis',text: 'Of course! Let me know what you think.',                                  timestamp: new Date(T - 2.9 * DAY), deleted: false, replyTo: { messageId: 'c4m1', senderId: 'user-me', senderName: 'John', contentPreview: 'Thanks for sharing that article' } },
  ],
}

// ─── Auth + current user (real) ───────────────────────────────────────────────

const currentUserId   = ref(USE_SAMPLE_DATA ? SAMPLE_CURRENT_USER_ID : null)
const currentUserName = ref(USE_SAMPLE_DATA ? SAMPLE_CURRENT_USER_NAME : '')
const currentUserAvatar = ref('')

// Firestore unsubscribe handles
let _unsubConversations = null
const _unsubMessages = {}      // { conversationId: unsubFn }
const _unsubAvatars  = {}      // { userId: unsubFn }

// Profile cache: { userId: { avatar, displayName, username } }
const participantProfiles = ref({})

// ─── State ────────────────────────────────────────────────────────────────────

const activeConversation = ref(null)
const activeMessages = ref([])
const messageText = ref('')
const searchQuery = ref('')
const activeTab = ref('conversations')
const replyingTo = ref(null)
const editingId = ref(null)
const editText = ref('')
const isScrolledUp = ref(false)
const unreadWhileScrolled = ref(0)
const hasMoreMessages = ref(false)
const showNewMessageModal = ref(false)
const typingUsers = ref([])
const isKeyboardOpen = ref(false)
const density = ref('spacious') // 'compact' | 'comfortable' | 'spacious'
const ownStyle = ref('flair')     // 'flair' | 'highlight'

// ─── Server / Channel state ───────────────────────────────────────────────────
// null = DM mode; string = active server id
const activeServerId = ref(null)
const userServers = ref([])
const activeServerChannels = ref([])
const activeServerMembers = ref([])
const activeServerCategories = ref([])
const activeServerRoles = ref([])
const activeChannelId = ref(null)
const showCreateServerModal = ref(false)

// ─── Explore Servers state ────────────────────────────────────────────────────
const showExplorePanel = ref(false)
const publicServers    = ref([])
const joiningServerId  = ref(null)
let _unsubPublicServers = null

// ─── Create-channel state ─────────────────────────────────────────────────────
const showCreateChannelModal = ref(false)
const newChannelName = ref('')
const newChannelType = ref('text')
const newChannelCategoryId = ref(null)  // which category to put new channel in
const isCreatingChannel = ref(false)
const createChannelInputRef = ref(null)

// ─── Create-category state ────────────────────────────────────────────────────
const showCreateCategoryModal = ref(false)
const newCategoryName = ref('')
const isCreatingCategory = ref(false)
const createCategoryInputRef = ref(null)

// ─── Inline rename state ──────────────────────────────────────────────────────
const renamingChannelId = ref(null)   // channel being renamed inline
const renamingCategoryId = ref(null)  // category being renamed inline
const renameText = ref('')

// ─── Channel / category context menus ────────────────────────────────────────
// Background right-click (existing) — now also carries targetCategoryId
const channelCtxMenu = ref({ visible: false, x: 0, y: 0, categoryId: null })
// Right-click on a specific channel row
const channelRowCtxMenu = ref({ visible: false, x: 0, y: 0, channel: null })
// Right-click on a category header
const categoryCtxMenu = ref({ visible: false, x: 0, y: 0, category: null })

// Firestore unsub handles for server listeners
let _unsubServers = null
let _unsubChannels = null
let _unsubMembers = null
let _unsubCategories = null
let _unsubRoles = null
let _unsubPins = null
let _unsubInviteLinks = null
let _unsubPresence = null

// ─── File attachment state ────────────────────────────────────────────────────
const attachments = ref([])          // pending attachments before send
const fileInputRef = ref(null)       // hidden <input type="file">
const uploadProgress = ref(0)        // 0-100
const isDragging = ref(false)        // drag-over state

const MAX_IMAGE_SIZE  = 25  * 1024 * 1024  // 25 MB
const MAX_VIDEO_SIZE  = 200 * 1024 * 1024  // 200 MB
const MAX_AUDIO_SIZE  = 10  * 1024 * 1024  // 10 MB
const MAX_FILE_SIZE   = 50  * 1024 * 1024  // 50 MB generic
const MAX_FILES       = 10

const SUPPORTED_IMAGE_TYPES = [
  'image/jpeg','image/jpg','image/png','image/gif','image/webp',
  'image/heic','image/heif','image/avif','image/bmp','image/svg+xml',
]
const SUPPORTED_VIDEO_TYPES = [
  'video/mp4','video/webm','video/quicktime','video/x-msvideo',
  'video/x-matroska','video/x-m4v','video/ogg','video/3gpp','video/3gpp2',
]
const SUPPORTED_AUDIO_TYPES = [
  'audio/mpeg','audio/mp3','audio/wav','audio/wave','audio/x-wav',
  'audio/ogg','audio/webm','audio/mp4','audio/m4a','audio/x-m4a',
  'audio/aac','audio/flac','audio/x-flac','audio/x-ms-wma',
]

const messagesArea = ref(null)
const msgInputRef = ref(null)
const convListEl = ref(null)
const searchInputRef = ref(null)
const moreMenuRef = ref(null)
const moreMenuBtnRef = ref(null)
const moreMenuPos = ref({ top: 0, left: 0 })

const contextMenu = ref({ visible: false, x: 0, y: 0, message: null, mode: null })
const imageModal = ref({ visible: false, url: '' })
const emojiPicker = ref({ visible: false, x: 0, y: 0, message: null, mode: 'reaction' })

// ─── Emoji catalog ────────────────────────────────────────────────────────────
const EMOJI_CATEGORIES = [
  { id: 'recent',      icon: '🕐', label: 'Recently Used' },
  { id: 'smileys',    icon: '😀', label: 'Smileys & Emotion' },
  { id: 'people',     icon: '👋', label: 'People & Body' },
  { id: 'nature',     icon: '🐶', label: 'Animals & Nature' },
  { id: 'food',       icon: '🍎', label: 'Food & Drink' },
  { id: 'activities', icon: '⚽', label: 'Activities' },
  { id: 'travel',     icon: '✈️', label: 'Travel & Places' },
  { id: 'objects',    icon: '💡', label: 'Objects' },
  { id: 'symbols',    icon: '❤️', label: 'Symbols' },
]

const EMOJI_DATA = {
  smileys:    { label: 'Smileys & Emotion', emojis: ['😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','😉','😊','😇','🥰','😍','🤩','😘','😗','😚','😙','🥲','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','🤨','😐','😑','😶','😏','😒','🙄','😬','🤥','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢','🤮','🤧','🥵','🥶','🥴','😵','🤯','🤠','🥳','🥸','😎','🤓','🧐','😕','😟','🙁','☹️','😮','😯','😲','😳','🥺','😦','😧','😨','😰','😥','😢','😭','😱','😖','😣','😞','😓','😩','😫','🥱','😤','😡','😠','🤬','😈','👿','💀','☠️','💩','🤡','👹','👺','👻','👽','👾','🤖'] },
  people:     { label: 'People & Body',     emojis: ['👋','🤚','🖐️','✋','🖖','👌','🤌','🤏','✌️','🤞','🤟','🤘','🤙','👈','👉','👆','🖕','👇','☝️','👍','👎','✊','👊','🤛','🤜','👏','🙌','👐','🤲','🤝','🙏','✍️','💅','🤳','💪','🦾','🦿','🦵','🦶','👂','🦻','👃','🧠','🦷','🦴','👀','👁️','👅','👄','💋','🫦','👶','🧒','👦','👧','🧑','👱','👨','🧔','👩','🧓','👴','👵','🙍','🙎','🙅','🙆','💁','🙋','🧏','🙇','🤦','🤷'] },
  nature:     { label: 'Animals & Nature',  emojis: ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🙈','🙉','🙊','🐔','🐧','🐦','🐤','🦆','🦅','🦉','🦇','🐺','🐗','🐴','🦄','🐝','🐛','🦋','🐌','🐞','🐜','🦟','🦗','🕷️','🦂','🐢','🐍','🦎','🦖','🦕','🐙','🦑','🦐','🦞','🦀','🐡','🐠','🐟','🐬','🐳','🐋','🦈','🐊','🐅','🐆','🦓','🦍','🦧','🦣','🐘','🦛','🦏','🐪','🐫','🦒','🦘','🦬','🐃','🐂','🐄','🐎','🐖','🐏','🐑','🦙','🐐','🦌','🐕','🐩','🦮','🐕‍🦺','🐈','🐈‍⬛','🪶','🐓','🦃','🦤','🦚','🦜','🦢','🦩','🕊️','🐇','🦝','🦨','🦡','🦫','🦦','🦥','🐁','🐀','🐿️','🦔','🌵','🎄','🌲','🌳','🌴','🪵','🌱','🌿','☘️','🍀','🎍','🎋','🍃','🍂','🍁','🍄','🌾','💐','🌷','🌹','🥀','🌺','🌸','🌼','🌻','🌞','🌝','🌛','🌜','🌚','🌕','🌖','🌗','🌘','🌑','🌒','🌓','🌔','🌙','🌟','⭐','🌠','🌌','☁️','⛅','🌤️','🌈','🌂','☂️','❄️','⛄','🌊','💧','💦','🌀'] },
  food:       { label: 'Food & Drink',      emojis: ['🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍈','🍒','🍑','🥭','🍍','🥥','🥝','🍅','🍆','🥑','🥦','🥬','🥒','🌶️','🫑','🧄','🧅','🥔','🍠','🥐','🥯','🍞','🥖','🥨','🧀','🥚','🍳','🧈','🥞','🧇','🥓','🥩','🍗','🍖','🌭','🍔','🍟','🍕','🫓','🥪','🥙','🧆','🌮','🌯','🫔','🥗','🥘','🫕','🥫','🍝','🍜','🍲','🍛','🍣','🍱','🥟','🦪','🍤','🍙','🍚','🍘','🍥','🥮','🍢','🧁','🍰','🎂','🍮','🍭','🍬','🍫','🍿','🍩','🍪','🌰','🥜','🍯','🧃','🥤','🧋','☕','🍵','🫖','🍺','🍻','🥂','🍷','🥃','🍸','🍹','🧉','🍾','🧊','🥄','🍴','🍽️'] },
  activities: { label: 'Activities',        emojis: ['⚽','🏀','🏈','⚾','🥎','🎾','🏐','🏉','🥏','🎱','🪀','🏓','🏸','🏒','🏑','🥍','🏏','🪃','🥅','⛳','🪁','🏹','🎣','🤿','🥊','🥋','🎽','🛹','🛼','🛷','⛸️','🥌','🎿','⛷️','🏂','🪂','🏋️','🤼','🤸','⛹️','🤺','🏇','🧘','🏄','🏊','🤽','🚣','🧗','🚵','🚴','🏆','🥇','🥈','🥉','🏅','🎖️','🏵️','🎗️','🎫','🎟️','🎪','🤹','🎭','🩰','🎨','🎬','🎤','🎧','🎼','🎹','🥁','🪘','🎷','🎺','🎸','🪕','🎻','🎲','♟️','🎯','🎳','🎮','🎰','🧩'] },
  travel:     { label: 'Travel & Places',   emojis: ['🚗','🚕','🚙','🚌','🚎','🏎️','🚓','🚑','🚒','🚐','🛻','🚚','🚛','🚜','🏍️','🛵','🛺','🚲','🛴','🛹','🛼','🚏','🛣️','🛤️','⛽','🚨','🚥','🚦','🛑','🚧','⚓','🛟','⛵','🚤','🛥️','🛳️','⛴️','🚢','✈️','🛩️','🛫','🛬','🪂','💺','🚁','🚟','🚠','🚡','🛰️','🚀','🛸','🪐','🌍','🌎','🌏','🗺️','🧭','🏔️','⛰️','🌋','🗻','🏕️','🏖️','🏜️','🏝️','🏞️','🏟️','🏛️','🏗️','🧱','🪨','🪵','🛖','🏘️','🏚️','🏠','🏡','🏢','🏣','🏤','🏥','🏦','🏨','🏩','🏪','🏫','🏬','🏭','🏯','🏰','💒','🗼','🗽','⛪','🕌','🛕','🕍','⛩️','🕋','⛲','⛺','🌁','🌃','🏙️','🌄','🌅','🌆','🌇','🌉','♨️','🎠','🛝','🎡','🎢','💈','🎪'] },
  objects:    { label: 'Objects',           emojis: ['⌚','📱','📲','💻','⌨️','🖥️','🖨️','🖱️','🖲️','🕹️','🗜️','💽','💾','💿','📀','📼','📷','📸','📹','🎥','📽️','🎞️','📞','☎️','📟','📠','📺','📻','🧭','⏱️','⏲️','⏰','🕰️','⌛','⏳','📡','🔋','🪫','🔌','💡','🔦','🕯️','🪔','🧯','🛢️','💰','💴','💵','💶','💷','💸','💳','🪙','💹','📈','📉','📊','📋','🗒️','🗓️','📆','📅','🗑️','📁','📂','🗂️','🗃️','🗄️','📌','📍','✂️','🖊️','🖋️','✒️','🖌️','🖍️','📝','✏️','🔍','🔎','🔏','🔐','🔒','🔓','🧲','🪜','🧰','🪛','🔧','🔨','⚒️','🛠️','⛏️','🪚','🔩','⚙️','🪤','🧪','🧫','🧬','🔭','🔬','🩺','🩻','💊','🩹','🩼','🚪','🛗','🪞','🪟','🛏️','🛋️','🪑','🚽','🪠','🚿','🛁','🧴','🧷','🧹','🧺','🧻','🪣','🧼','🫧','🪥','🧽','🧯','🛒'] },
  symbols:    { label: 'Symbols',           emojis: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❤️‍🔥','❤️‍🩹','❣️','💕','💞','💓','💗','💖','💘','💝','💟','☮️','✝️','☪️','🕉️','☸️','✡️','🔯','🕎','☯️','☦️','🛐','⛎','♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓','🆔','⚛️','🉑','☢️','☣️','📴','📳','🈶','🈚','🈸','🈺','🈷️','✴️','🆚','💮','🉐','㊙️','㊗️','🈴','🈵','🈹','🈲','🅰️','🅱️','🆎','🆑','🅾️','🆘','❌','⭕','🛑','⛔','📛','🚫','💯','💢','♨️','🚷','🚯','🚳','🚱','🔞','📵','🚭','❗','❕','❓','❔','‼️','⁉️','🔅','🔆','〽️','⚠️','🚸','🔱','⚜️','🔰','♻️','✅','🈯','💹','❎','🌐','💠','Ⓜ️','🌀','💤','🏧','🚾','♿','🅿️','🛗','🈳','🈹','🚺','🚹','🚼','⚧️','🚻','🚮','🎦','📶','🈁','🔣','ℹ️','🔤','🔡','🔠','🆖','🆗','🆙','🆒','🆕','🆓','0️⃣','1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟','🔢','#️⃣','*️⃣','⏏️','▶️','⏸️','⏹️','⏺️','⏭️','⏮️','⏩','⏪','⏫','⏬','◀️','🔼','🔽','➡️','⬅️','⬆️','⬇️','↗️','↘️','↙️','↖️','↕️','↔️','↪️','↩️','⤴️','⤵️','🔀','🔁','🔂','🔃','🎵','🎶','➕','➖','➗','✖️','♾️','💲','💱','™️','©️','®️','〰️','➰','➿','🔚','🔙','🔛','🔜','🔝','✔️','☑️','🔘','🔴','🟠','🟡','🟢','🔵','🟣','⚫','⚪','🟤','🔺','🔻','🔷','🔶','🔹','🔸','🔲','🔳','▪️','▫️','◾','◽','◼️','◻️','🟥','🟧','🟨','🟩','🟦','🟪','⬛','⬜','🟫','🔈','🔇','🔉','🔊','🔔','🔕','📣','📢','💬','💭','🗯️','♠️','♣️','♥️','♦️','🃏','🀄','🎴'] },
}

// ─── Keyword search index (merged from old DirectMessagesPage emojiCatalog) ───
// Maps emoji char → array of searchable keywords so search finds e.g. "heart",
// "love", "laugh" etc. rather than only matching the category name.
const EMOJI_KEYWORDS = {
  '😀':['grinning','smile','happy'],'😃':['smiley','happy','joy'],'😄':['smile','happy','joy'],
  '😁':['grin','happy'],'😆':['laughing','satisfied','happy'],'😅':['sweat','smile','relief'],
  '🤣':['rofl','rolling','laughing','lol'],'😂':['tears','joy','crying','laugh','lol'],
  '🙂':['slight','smile','happy'],'🙃':['upside','down','silly'],'😉':['wink','flirt'],
  '😊':['blush','happy','smile'],'😇':['angel','halo','innocent'],'🥰':['hearts','love','adore'],
  '😍':['heart','eyes','love'],'🤩':['star','eyes','excited'],'😘':['kiss','love','blow'],
  '😗':['kiss'],'😚':['kiss','blush'],'😙':['kiss','smile'],'🥲':['tears','happy','sad'],
  '😋':['yum','delicious','food'],'😛':['tongue','playful'],'😜':['wink','tongue','playful'],
  '🤪':['crazy','wild','goofy'],'😝':['tongue','squint'],'🤑':['money','rich','dollar'],
  '🤗':['hug','embrace'],'🤭':['oops','giggle','secret'],'🤫':['shush','quiet','secret'],
  '🤔':['thinking','hmm','wonder'],'😐':['neutral','meh'],'😑':['expressionless','blank'],
  '😶':['no','mouth','silent'],'😏':['smirk','confident'],'😒':['unamused','meh'],
  '🙄':['eye','roll','annoyed'],'😬':['grimace','awkward'],'😮':['wow','surprised','open','mouth'],
  '😯':['hushed','surprised'],'😲':['astonished','shocked'],'😳':['flushed','embarrassed'],
  '🥺':['pleading','puppy','eyes','sad'],'😦':['frowning','sad'],'😧':['anguished','sad'],
  '😨':['fearful','scared'],'😰':['anxious','nervous','sweat'],'😥':['sad','sweat'],
  '😢':['cry','sad','tears'],'😭':['sob','crying','sad'],'😱':['scream','fear','shocked'],
  '😖':['confounded','frustrated'],'😣':['persevere','struggle'],'😞':['disappointed','sad'],
  '😓':['downcast','sweat','sad'],'😩':['weary','tired'],'😫':['tired','exhausted'],
  '🥱':['yawn','tired','bored'],'😤':['triumph','proud','steam'],'😡':['rage','angry','mad'],
  '😠':['angry','mad'],'🤬':['curse','swear','angry'],'😈':['devil','evil','horns'],
  '👿':['devil','angry','imp'],'💀':['skull','dead','death'],'☠️':['skull','crossbones','danger'],
  '💩':['poop','shit','pile'],'🤡':['clown','funny','joker'],'👻':['ghost','boo'],
  '👽':['alien','ufo'],'👾':['alien','game','invader'],'🤖':['robot','bot'],
  '👋':['wave','hello','hi'],'✋':['hand','stop','high five'],'👌':['ok','perfect','good'],
  '✌️':['peace','victory','two'],'🤞':['fingers','crossed','luck'],'👍':['thumbs','up','good','like'],
  '👎':['thumbs','down','bad','dislike'],'✊':['fist','power'],'👏':['clap','applause','bravo'],
  '🙌':['raised','hands','celebrate'],'🤝':['handshake','deal','agree'],'🙏':['pray','please','thanks'],
  '💪':['muscle','strong','flex'],'❤️':['heart','love','red'],'🧡':['heart','orange','love'],
  '💛':['heart','yellow','love'],'💚':['heart','green','love'],'💙':['heart','blue','love'],
  '💜':['heart','purple','love'],'🖤':['heart','black','dark'],'🤍':['heart','white','pure'],
  '🤎':['heart','brown','love'],'💔':['broken','heart','sad'],'❣️':['heart','exclamation'],
  '💕':['hearts','love','two'],'💞':['hearts','revolving','love'],'💓':['beating','heart','love'],
  '💗':['growing','heart','love'],'💖':['sparkling','heart','love'],'💘':['heart','arrow','love'],
  '💝':['heart','ribbon','love'],'🔥':['fire','hot','flame','lit'],'✨':['sparkles','magic','stars'],
  '🎉':['party','celebrate','tada'],'🎊':['confetti','celebrate','party'],'🎈':['balloon','party'],
  '🎂':['birthday','cake','celebrate'],'🎁':['gift','present','wrap'],'🏆':['trophy','win','award'],
  '⭐':['star','favorite','gold'],'🌟':['glowing','star','shine'],'💫':['dizzy','star','spin'],
  '🌈':['rainbow','colorful','pride'],'☀️':['sun','sunny','bright'],'🌙':['moon','night','crescent'],
  '⚡':['lightning','bolt','electric','fast'],'❄️':['snowflake','cold','winter','ice'],
  '🌊':['wave','ocean','water','sea'],'🌸':['cherry','blossom','flower','spring'],
  '🌺':['hibiscus','flower','tropical'],'🌻':['sunflower','flower','yellow'],
  '🌹':['rose','flower','love'],'🍀':['four','leaf','clover','luck'],
  '🐶':['dog','puppy','pet'],'🐱':['cat','kitty','pet'],'🐭':['mouse','rodent'],
  '🐹':['hamster','pet'],'🐰':['rabbit','bunny','hop'],'🦊':['fox','clever'],
  '🐻':['bear','teddy'],'🐼':['panda','bear','china'],'🐨':['koala','australia'],
  '🐯':['tiger','stripe'],'🦁':['lion','king','roar'],'🐮':['cow','moo','farm'],
  '🐷':['pig','oink','farm'],'🐸':['frog','green','ribbit'],'🐵':['monkey','ape'],
  '🐔':['chicken','bird','farm'],'🐧':['penguin','cold','bird'],'🐦':['bird','tweet'],
  '🦆':['duck','quack','bird'],'🦅':['eagle','bird','fly'],'🦉':['owl','wise','bird'],
  '🐺':['wolf','howl'],'🐴':['horse','pony','ride'],'🦄':['unicorn','magic','rainbow'],
  '🐝':['bee','honey','sting'],'🦋':['butterfly','transform','pretty'],'🐌':['snail','slow'],
  '🐞':['ladybug','bug','red'],'🐢':['turtle','slow','shell'],'🐍':['snake','slither'],
  '🦎':['lizard','reptile'],'🐙':['octopus','tentacle','sea'],'🦑':['squid','sea'],
  '🐠':['fish','tropical','sea'],'🐬':['dolphin','smart','sea'],'🐳':['whale','big','sea'],
  '🦈':['shark','danger','sea'],'🐊':['crocodile','reptile'],'🐘':['elephant','big','trunk'],
  '🦒':['giraffe','tall','neck'],'🦓':['zebra','stripe'],'🦍':['gorilla','ape','strong'],
  '🍎':['apple','red','fruit'],'🍐':['pear','green','fruit'],'🍊':['orange','citrus','fruit'],
  '🍋':['lemon','yellow','sour'],'🍌':['banana','yellow','fruit'],'🍉':['watermelon','summer'],
  '🍇':['grapes','purple','fruit'],'🍓':['strawberry','red','fruit'],'🍒':['cherry','red','fruit'],
  '🍑':['peach','fruit'],'🥭':['mango','tropical','fruit'],'🍍':['pineapple','tropical'],
  '🥥':['coconut','tropical'],'🥝':['kiwi','green','fruit'],'🍅':['tomato','red'],
  '🍆':['eggplant','purple','vegetable'],'🥑':['avocado','green','healthy'],
  '🥦':['broccoli','green','vegetable'],'🌽':['corn','yellow','vegetable'],
  '🍕':['pizza','cheese','italian'],'🍔':['burger','hamburger','fast food'],
  '🍟':['fries','potato','fast food'],'🌮':['taco','mexican'],'🌯':['burrito','wrap','mexican'],
  '🍜':['noodles','ramen','soup'],'🍣':['sushi','japanese','fish'],'🍦':['ice cream','soft serve'],
  '🍰':['cake','slice','dessert'],'🎂':['birthday','cake'],'🍩':['donut','sweet'],
  '🍪':['cookie','sweet','bake'],'🍫':['chocolate','sweet','candy'],'🍬':['candy','sweet'],
  '🍭':['lollipop','candy','sweet'],'☕':['coffee','hot','drink'],'🍵':['tea','hot','drink'],
  '🍺':['beer','drink','alcohol'],'🍻':['beers','cheers','drink'],'🥂':['champagne','celebrate'],
  '🍷':['wine','red','drink'],'🥃':['whiskey','drink'],'🍸':['cocktail','drink'],
  '⚽':['soccer','football','sport'],'🏀':['basketball','sport'],'🏈':['football','american','sport'],
  '⚾':['baseball','sport'],'🎾':['tennis','sport'],'🏐':['volleyball','sport'],
  '🎱':['billiards','pool','8ball'],'🏆':['trophy','win','champion'],'🥇':['gold','medal','first'],
  '🥈':['silver','medal','second'],'🥉':['bronze','medal','third'],'🎯':['target','bullseye','aim'],
  '🎮':['game','controller','video'],'🎲':['dice','game','random'],'🧩':['puzzle','piece'],
  '🚗':['car','drive','vehicle'],'🚕':['taxi','cab','yellow'],'✈️':['plane','fly','travel'],
  '🚀':['rocket','space','launch'],'🛸':['ufo','alien','space'],'🚢':['ship','boat','cruise'],
  '🚂':['train','rail','travel'],'🚲':['bike','bicycle','ride'],'🏠':['house','home'],
  '🏖️':['beach','sand','vacation'],'🏔️':['mountain','peak','hike'],'🌍':['earth','world','globe'],
  '💡':['idea','light','bulb'],'🔑':['key','lock','access'],'🔒':['lock','secure','closed'],
  '🔓':['unlock','open','access'],'📱':['phone','mobile','cell'],'💻':['laptop','computer'],
  '⌨️':['keyboard','type','computer'],'🖥️':['monitor','screen','desktop'],'📷':['camera','photo'],
  '🎵':['music','note','song'],'🎶':['music','notes','melody'],'🎤':['microphone','sing','karaoke'],
  '🎧':['headphones','music','listen'],'🎸':['guitar','music','rock'],'🎹':['piano','music','keys'],
  '🎺':['trumpet','music','brass'],'🎻':['violin','music','strings'],'🥁':['drums','music','beat'],
  '📚':['books','read','study'],'📖':['book','read','open'],'✏️':['pencil','write','edit'],
  '📝':['memo','note','write'],'📌':['pin','location','mark'],'📍':['pin','location','map'],
  '💰':['money','cash','rich'],'💵':['dollar','money','cash'],'💳':['credit','card','pay'],
  '🎀':['ribbon','bow','gift'],'🎗️':['ribbon','awareness'],'🏅':['medal','award','sport'],
  '🌐':['globe','internet','world'],'📡':['satellite','signal','broadcast'],
  '⚙️':['gear','settings','cog'],'🔧':['wrench','tool','fix'],'🔨':['hammer','tool','build'],
  '🧲':['magnet','attract'],'🧪':['test','tube','science'],'🔬':['microscope','science','research'],
  '🔭':['telescope','space','stars'],'💊':['pill','medicine','drug'],'🩺':['stethoscope','doctor'],
  '🚨':['alarm','emergency','police'],'⚠️':['warning','caution','alert'],'🚫':['no','forbidden','ban'],
  '✅':['check','done','yes','correct'],'❌':['cross','no','wrong','cancel'],
  '❓':['question','ask','help'],'❗':['exclamation','important','alert'],
  '💯':['hundred','perfect','score'],'🆕':['new','fresh'],'🆓':['free'],
  '🔴':['red','circle','dot'],'🟠':['orange','circle'],'🟡':['yellow','circle'],
  '🟢':['green','circle'],'🔵':['blue','circle'],'🟣':['purple','circle'],
  '⚫':['black','circle'],'⚪':['white','circle'],'🔺':['red','triangle','up'],
  '♻️':['recycle','green','eco'],'☮️':['peace','sign'],'✝️':['cross','christian'],
  '☪️':['crescent','moon','islam'],'✡️':['star','david','jewish'],'☯️':['yin','yang','balance'],
  '🆗':['ok','okay','good'],'🆙':['up','upgrade'],'🆒':['cool'],'🆘':['sos','help','emergency'],
  '💬':['speech','bubble','chat','message'],'💭':['thought','bubble','think'],
  '🗯️':['anger','bubble','mad'],'📢':['loudspeaker','announce'],'📣':['megaphone','cheer'],
  '🔔':['bell','notification','alert'],'🔕':['bell','mute','silent'],
  '👑':['crown','king','queen','royal'],'💎':['diamond','gem','jewel','rich'],
  '🌴':['palm','tree','tropical'],'🌵':['cactus','desert'],'🍁':['maple','leaf','canada','fall'],
  '🍂':['fallen','leaf','autumn'],'🍃':['leaf','green','nature'],'🌾':['wheat','grain','farm'],
  '💐':['bouquet','flowers','gift'],'🌷':['tulip','flower','pink'],'🌼':['blossom','flower','yellow'],
}

// Flat list for search — includes both category-name matching AND keyword matching
const EMOJI_SEARCH_INDEX = Object.entries(EMOJI_DATA).flatMap(([cat, { emojis }]) =>
  emojis.map(char => ({ char, cat, keywords: EMOJI_KEYWORDS[char] ?? [] }))
)

// Emoji picker state
const emojiSearch = ref('')
const emojiActiveCat = ref('smileys')
const recentEmojis = ref([])
const emojiSearchRef = ref(null)
const emojiGridRef = ref(null)

const emojiSearchResults = computed(() => {
  if (!emojiSearch.value) return []
  const q = emojiSearch.value.toLowerCase().trim()
  // Match against: category name, keywords (from old emojiCatalog), or exact emoji char
  return EMOJI_SEARCH_INDEX.filter(e =>
    e.char === q ||
    e.cat.includes(q) ||
    e.keywords.some(kw => kw.includes(q))
  ).slice(0, 48)
})

const visibleCategories = computed(() => {
  if (emojiActiveCat.value === 'recent') return []
  const cat = EMOJI_DATA[emojiActiveCat.value]
  return cat ? [{ id: emojiActiveCat.value, label: cat.label, emojis: cat.emojis }] : []
})

// ─── Search ───────────────────────────────────────────────────────────────────
const showSearch = ref(false)
const convSearchQuery = ref('')
const searchMatchIndex = ref(0)

// ─── More menu ────────────────────────────────────────────────────────────────
const showMoreMenu = ref(false)

// ─── Mobile ───────────────────────────────────────────────────────────────────

const isMobile = ref(window.innerWidth < 768)
function checkMobile() { isMobile.value = window.innerWidth < 768 }

// Discord-style mobile panel stack (derived from existing state):
//   server-rail overlay → channel/DM list → chat pane → member list overlay
// No explicit panel state ref needed — we derive visibility from activeConversation /
// activeChannelId / showMobileServerRail / showMobileMembers.
const showMobileServerRail = ref(false)
const showMobileMembers    = ref(false)


// ─── Density ─────────────────────────────────────────────────────────────────

const DENSITIES = ['comfortable', 'compact', 'spacious']
function cycleDensity() {
  const i = DENSITIES.indexOf(density.value)
  density.value = DENSITIES[(i + 1) % DENSITIES.length]
}

function toggleOwnStyle() {
  ownStyle.value = ownStyle.value === 'flair' ? 'highlight' : 'flair'
}

// ─── Computed ─────────────────────────────────────────────────────────────────

// Builds the grouped channel structure for the sidebar:
// [ { id, name, position, collapsed, channels: [...] }, ... ]
// Channels with no category go into a virtual "uncategorized" group at the top.
const visibleServerChannels = computed(() => {
  if (isServerAdmin.value) return activeServerChannels.value
  const member = activeServerMembers.value.find(m => m.uid === currentUserId.value)
  const roleIds = member?.roleIds ?? []
  return activeServerChannels.value.filter(ch => {
    const overwrites = ch.permissionOverwrites ?? {}
    // Check @everyone overwrite deny
    const everyoneDeny = overwrites['@everyone']?.deny ?? []
    if (everyoneDeny.includes('viewChannels')) return false
    // Check role overwrites — if any role allows, grant
    const roleAllow = activeServerRoles.value.some(r =>
      roleIds.includes(r.id) &&
      (overwrites[r.id]?.allow ?? []).includes('viewChannels')
    )
    if (roleAllow) return true
    // Check role overwrites — if any role denies, block
    const roleDeny = activeServerRoles.value.some(r =>
      roleIds.includes(r.id) &&
      (overwrites[r.id]?.deny ?? []).includes('viewChannels')
    )
    if (roleDeny) return false
    // Fall back to role permission or @everyone defaults
    return currentMemberHasPerm('viewChannels')
  })
})

const channelGroups = computed(() => {
  const channels = visibleServerChannels.value
  const categories = activeServerCategories.value

  const grouped = []

  // Uncategorized channels first (categoryId null/undefined)
  const uncategorized = channels.filter(c => !c.categoryId)
  if (uncategorized.length > 0 || categories.length === 0) {
    grouped.push({ id: null, name: null, position: -1, collapsed: false, channels: uncategorized })
  }

  // Then each real category in order
  for (const cat of categories) {
    grouped.push({
      ...cat,
      channels: channels.filter(c => c.categoryId === cat.id),
    })
  }

  return grouped
})

// ─── Conversations source (sample vs real) ────────────────────────────────────
// When USE_SAMPLE_DATA=false, firestoreConversations is populated by the listener
const firestoreConversations = ref([])

const conversations = computed(() =>
  USE_SAMPLE_DATA ? sampleConversations.value : firestoreConversations.value
)

const filteredConversations = computed(() => {
  const q = searchQuery.value.toLowerCase().trim()
  if (!q) return conversations.value
  return conversations.value.filter(c => getConvName(c).toLowerCase().includes(q))
})

const pendingCount = computed(() => incomingFriendRequests.value.length)

// ─── Friends & Block state ────────────────────────────────────────────────────
const friendsSubTab = ref('online')          // 'online' | 'all' | 'pending' | 'blocked'
const friendsList = ref([])                  // Array of friend objects
const incomingFriendRequests = ref([])       // Incoming pending requests
const outgoingFriendRequests = ref([])       // Outgoing pending requests
const blockedUsersList = ref([])             // Users blocked by current user
const blockedUserIds = ref(new Set())        // Set of blocked UIDs for fast lookup
const shownBlockedMessages = ref(new Set())  // Message IDs the user chose to reveal
const friendsLoading = ref(false)

// Add friend input state
const addFriendInput = ref('')
const addFriendLoading = ref(false)
const addFriendStatus = ref('')
const addFriendStatusType = ref('') // 'success' | 'error'

// User context menu state
const userCtxMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  user: null,       // { uid, displayName, avatar, username }
  isFriend: false,
  isBlocked: false,
  requestSent: false,
  badges: null,     // { cfVerified, karmaTier, accountCreatedAt } from CFC
  memberSince: null, // spaceUsers createdAt
  loadingBadges: false,
})

// Computed: online friends (placeholder — real presence not wired yet)
const ONLINE_THRESHOLD_MS = 5 * 60 * 1000
const onlineFriends = computed(() =>
  friendsList.value.filter(f => {
    if (!f.lastActive) return false
    const ts = f.lastActive?.toMillis?.() ?? (f.lastActive instanceof Date ? f.lastActive.getTime() : Number(f.lastActive))
    return Date.now() - ts < ONLINE_THRESHOLD_MS
  })
)

// Computed: is the active conversation partner blocked by current user?
const isConvPartnerBlocked = computed(() => {
  if (!activeConversation.value) return false
  const uid = currentUserId.value
  const otherId = activeConversation.value.participantId ||
    activeConversation.value.participantIds?.find(id => id !== uid)
  return otherId ? blockedUserIds.value.has(otherId) : false
})

// ─── Friends & Block helpers ──────────────────────────────────────────────────

function isMessageBlocked(msg) {
  if (!msg || msg.senderId === currentUserId.value) return false
  if (shownBlockedMessages.value.has(msg.id)) return false
  return blockedUserIds.value.has(msg.senderId)
}

function toggleShowBlocked(msgId) {
  const s = new Set(shownBlockedMessages.value)
  if (s.has(msgId)) s.delete(msgId)
  else s.add(msgId)
  shownBlockedMessages.value = s
}

async function loadFriendsData() {
  if (!currentUserId.value || friendsLoading.value) return
  friendsLoading.value = true
  try {
    const [friends, incoming, outgoing, blocked] = await Promise.all([
      getFriends(currentUserId.value),
      getIncomingFriendRequests(currentUserId.value),
      getOutgoingFriendRequests(currentUserId.value),
      blockService.getBlockedByUser(currentUserId.value),
    ])
    friendsList.value = friends
    incomingFriendRequests.value = incoming
    outgoingFriendRequests.value = outgoing
    blockedUsersList.value = blocked
    blockedUserIds.value = new Set(blocked.map(b => b.blockedUid))
  } catch (err) {
    console.error('[V3] loadFriendsData error:', err)
  } finally {
    friendsLoading.value = false
  }
}

async function loadBlockedIds() {
  if (!currentUserId.value) return
  try {
    const blocked = await blockService.getBlockedByUser(currentUserId.value)
    blockedUserIds.value = new Set(blocked.map(b => b.blockedUid))
    blockedUsersList.value = blocked
  } catch (err) {
    console.error('[V3] loadBlockedIds error:', err)
  }
}

// ─── Add Friend ───────────────────────────────────────────────────────────────
async function submitAddFriend() {
  const username = addFriendInput.value.trim()
  if (!username || !currentUserId.value) return
  addFriendLoading.value = true
  addFriendStatus.value = ''
  try {
    // Look up user by username (usernames collection: doc ID = username, data.uid = userId)
    const usernamesSnap = await getDocs(query(collection(db, 'usernames'), where('__name__', '==', username)))
    if (usernamesSnap.empty) {
      addFriendStatus.value = `No user found with username "${username}"`
      addFriendStatusType.value = 'error'
      return
    }
    const docData = usernamesSnap.docs[0].data()
    const targetUid = docData.uid || usernamesSnap.docs[0].id
    if (targetUid === currentUserId.value) {
      addFriendStatus.value = "You can't add yourself!"
      addFriendStatusType.value = 'error'
      return
    }
    const result = await sendFriendRequest(currentUserId.value, targetUid)
    if (result.success) {
      addFriendStatus.value = `Friend request sent to ${username}!`
      addFriendStatusType.value = 'success'
      addFriendInput.value = ''
      await loadFriendsData()
    } else {
      addFriendStatus.value = result.error || 'Failed to send request'
      addFriendStatusType.value = 'error'
    }
  } catch (err) {
    addFriendStatus.value = 'Error sending request'
    addFriendStatusType.value = 'error'
    console.error('[V3] submitAddFriend error:', err)
  } finally {
    addFriendLoading.value = false
    setTimeout(() => { addFriendStatus.value = '' }, 4000)
  }
}

// ─── Accept / Decline / Cancel requests ──────────────────────────────────────
async function acceptRequest(req) {
  try {
    await acceptFriendRequest(req.id, currentUserId.value)
    await loadFriendsData()
  } catch (err) {
    console.error('[V3] acceptRequest error:', err)
  }
}

async function declineRequest(req) {
  try {
    await declineFriendRequest(req.id, currentUserId.value)
    await loadFriendsData()
  } catch (err) {
    console.error('[V3] declineRequest error:', err)
  }
}

async function cancelRequest(req) {
  try {
    await cancelFriendRequest(req.id, currentUserId.value)
    await loadFriendsData()
  } catch (err) {
    console.error('[V3] cancelRequest error:', err)
  }
}

// ─── Unblock from blocked list ────────────────────────────────────────────────
async function unblockUser(blocked) {
  try {
    await blockService.unblockUser(currentUserId.value, blocked.blockedUid)
    await loadFriendsData()
  } catch (err) {
    console.error('[V3] unblockUser error:', err)
  }
}

// ─── Start DM with a friend from the Friends panel ───────────────────────────
async function startDMWithUser(friend) {
  if (!currentUserId.value) return
  activeTab.value = 'conversations'
  // Check if conversation already exists
  const existing = firestoreConversations.value.find(c => {
    const uid = currentUserId.value
    const otherId = c.participantId || c.participantIds?.find(id => id !== uid)
    return otherId === friend.id
  })
  if (existing) {
    openConversation(existing)
    return
  }
  // Create new conversation via dmService
  try {
    const convId = await dmService.getOrCreateConversation(currentUserId.value, friend.id)
    await new Promise(r => setTimeout(r, 600))
    const conv = firestoreConversations.value.find(c => c.id === convId)
    if (conv) openConversation(conv)
  } catch (err) {
    console.error('[V3] startDMWithUser error:', err)
  }
}

// ─── User context menu ────────────────────────────────────────────────────────
async function openUserCtxMenu(event, user) {
  if (!user?.uid || user.uid === currentUserId.value) return
  event.preventDefault?.()
  const menuW = 260, menuH = 340
  const x = Math.min(event.clientX, window.innerWidth - menuW - 8)
  const y = Math.min(event.clientY, window.innerHeight - menuH - 8)

  // Show immediately, load badges async
  userCtxMenu.value = {
    visible: true,
    x: Math.max(8, x),
    y: Math.max(8, y),
    user,
    isFriend: false,
    isBlocked: false,
    requestSent: false,
    badges: null,
    memberSince: null,
    loadingBadges: true,
  }

  const [friendStatus, blockDoc, reqStatus, badges, spaceSnap] = await Promise.all([
    areFriends(currentUserId.value, user.uid),
    blockService.getBlock(currentUserId.value, user.uid),
    getFriendRequestStatus(currentUserId.value, user.uid),
    spaceUserService.getCFCBadges(user.uid),
    getDoc(doc(db, 'spaceUsers', user.uid)),
  ])

  if (!userCtxMenu.value.visible) return // closed while loading
  userCtxMenu.value = {
    ...userCtxMenu.value,
    isFriend: friendStatus,
    isBlocked: !!blockDoc,
    requestSent: reqStatus?.direction === 'sent',
    badges,
    memberSince: spaceSnap.exists() ? spaceSnap.data().createdAt : null,
    loadingBadges: false,
  }
}

function closeUserCtxMenu() {
  userCtxMenu.value.visible = false
}

async function startDMWithUserCtx() {
  const user = userCtxMenu.value.user
  if (!user) return
  await startDMWithUser({ id: user.uid, displayName: user.displayName, photoURL: user.avatar, username: user.username })
}

async function sendFriendRequestCtx() {
  const user = userCtxMenu.value.user
  if (!user || !currentUserId.value) return
  try {
    const result = await sendFriendRequest(currentUserId.value, user.uid)
    if (result.success) {
      userCtxMenu.value = { ...userCtxMenu.value, requestSent: true }
    }
  } catch (err) {
    console.error('[V3] sendFriendRequestCtx error:', err)
  }
}

async function removeFriendCtx() {
  const user = userCtxMenu.value.user
  if (!user || !currentUserId.value) return
  try {
    await removeFriend(currentUserId.value, user.uid)
    userCtxMenu.value = { ...userCtxMenu.value, isFriend: false }
    await loadFriendsData()
  } catch (err) {
    console.error('[V3] removeFriendCtx error:', err)
  }
}

async function blockUserCtx() {
  const user = userCtxMenu.value.user
  if (!user || !currentUserId.value) return
  try {
    const profile = participantProfiles.value[currentUserId.value]
    await blockService.blockUser(
      currentUserId.value,
      user.uid,
      profile?.username || currentUserName.value,
      user.username || user.displayName
    )
    userCtxMenu.value = { ...userCtxMenu.value, isBlocked: true }
    await loadBlockedIds()
  } catch (err) {
    console.error('[V3] blockUserCtx error:', err)
  }
}

async function unblockUserCtx() {
  const user = userCtxMenu.value.user
  if (!user || !currentUserId.value) return
  try {
    await blockService.unblockUser(currentUserId.value, user.uid)
    userCtxMenu.value = { ...userCtxMenu.value, isBlocked: false }
    await loadBlockedIds()
  } catch (err) {
    console.error('[V3] unblockUserCtx error:', err)
  }
}

// ─── Block/Unblock from DM header more menu ───────────────────────────────────
async function blockConvPartner() {
  if (!activeConversation.value || !currentUserId.value) return
  const uid = currentUserId.value
  const otherId = activeConversation.value.participantId ||
    activeConversation.value.participantIds?.find(id => id !== uid)
  if (!otherId) return
  const profile = participantProfiles.value[uid]
  const otherProfile = participantProfiles.value[otherId]
  try {
    await blockService.blockUser(
      uid,
      otherId,
      profile?.username || currentUserName.value,
      otherProfile?.username || otherProfile?.displayName || otherId
    )
    await loadBlockedIds()
  } catch (err) {
    console.error('[V3] blockConvPartner error:', err)
  }
}

async function unblockConvPartner() {
  if (!activeConversation.value || !currentUserId.value) return
  const uid = currentUserId.value
  const otherId = activeConversation.value.participantId ||
    activeConversation.value.participantIds?.find(id => id !== uid)
  if (!otherId) return
  try {
    await blockService.unblockUser(uid, otherId)
    await loadBlockedIds()
  } catch (err) {
    console.error('[V3] unblockConvPartner error:', err)
  }
}

async function sendFriendRequestFromConv() {
  if (!activeConversation.value || !currentUserId.value) return
  const uid = currentUserId.value
  const otherId = activeConversation.value.participantId ||
    activeConversation.value.participantIds?.find(id => id !== uid)
  if (!otherId) return
  try {
    await sendFriendRequest(uid, otherId)
  } catch (err) {
    console.error('[V3] sendFriendRequestFromConv error:', err)
  }
}

// Discord-style typing label: "Alex is typing", "Alex and Jordan are typing", "Alex, Jordan and Sam are typing", "Several people are typing"
const typingLabel = computed(() => {
  const n = typingUsers.value.length
  if (n === 0) return ''
  if (n === 1) return `${typingUsers.value[0].name} is typing`
  if (n === 2) return `${typingUsers.value[0].name} and ${typingUsers.value[1].name} are typing`
  if (n === 3) return `${typingUsers.value[0].name}, ${typingUsers.value[1].name} and ${typingUsers.value[2].name} are typing`
  return 'Several people are typing'
})

const searchMatches = computed(() => {
  const q = convSearchQuery.value.toLowerCase().trim()
  if (!q) return []
  return activeMessages.value
    .filter(m => !m.deleted && m.text?.toLowerCase().includes(q))
    .map(m => m.id)
})

const messagesWithDividers = computed(() => {
  const msgs = activeMessages.value
  if (!msgs.length) return []

  const result = []
  let lastDateKey = null
  let lastSenderId = null
  let lastTimestamp = null
  const GROUP_GAP = 5 * 60 * 1000

  for (const msg of msgs) {
    const ts = msg.timestamp instanceof Date ? msg.timestamp : new Date(msg.timestamp)
    const dateKey = ts.toDateString()

    if (dateKey !== lastDateKey) {
      result.push({ type: 'divider', id: 'div-' + dateKey, label: formatDateLabel(ts) })
      lastDateKey = dateKey
      lastSenderId = null
      lastTimestamp = null
    }

    const timeDiff = lastTimestamp ? ts - lastTimestamp : Infinity
    const showAvatar = msg.senderId !== lastSenderId || timeDiff > GROUP_GAP

    result.push({ type: 'message', id: msg.id, message: msg, showAvatar, isNew: false })

    lastSenderId = msg.senderId
    lastTimestamp = ts
  }

  return result
})

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Curated palette — all readable on dark backgrounds
const USER_COLORS = [
  '#a78bfa', // violet
  '#60a5fa', // blue
  '#34d399', // emerald
  '#f472b6', // pink
  '#fb923c', // orange
  '#facc15', // yellow
  '#38bdf8', // sky
  '#4ade80', // green
  '#e879f9', // fuchsia
  '#f87171', // rose
]

function userColor(id) {
  if (!id) return USER_COLORS[0]
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return USER_COLORS[hash % USER_COLORS.length]
}

function getUserById(id) { return sampleUsers.find(u => u.id === id) }

// ─── Avatar resolution (multi-field fallback chain) ───────────────────────────
// profilePicture → photoURL → photos[0] → DiceBear
function resolveAvatarFromProfile(data, uid) {
  if (!data) return `https://api.dicebear.com/8.x/thumbs/svg?seed=${uid}`
  if (data.profilePicture) {
    if (Array.isArray(data.profilePicture)) {
      const url = data.profilePicture[0] || data.profilePicture[1]
      if (url) return url
    } else {
      return data.profilePicture
    }
  }
  if (data.photoURL) return data.photoURL
  if (Array.isArray(data.photos) && data.photos[0]) {
    return data.photos[0]?.url || data.photos[0]
  }
  return `https://api.dicebear.com/8.x/thumbs/svg?seed=${uid}`
}

// Subscribe to a participant's Space profile, with CFC fallback for avatar
// Resolution order: spaceUsers/{uid} → users/{uid} avatar → DiceBear
async function subscribeParticipantAvatar(uid) {
  if (!uid || _unsubAvatars[uid]) return
  const spaceRef = doc(db, 'spaceUsers', uid)

  _unsubAvatars[uid] = onSnapshot(spaceRef, async (spaceSnap) => {
    if (spaceSnap.exists()) {
      const data = spaceSnap.data()
      let avatar = data.avatar || ''
      // Fall back to CFC avatar if Space avatar not set
      if (!avatar) {
        try {
          const cfcSnap = await getDoc(doc(db, 'users', uid))
          if (cfcSnap.exists()) avatar = resolveAvatarFromProfile(cfcSnap.data(), uid)
        } catch {}
      }
      if (!avatar) avatar = `https://api.dicebear.com/8.x/thumbs/svg?seed=${uid}`
      participantProfiles.value = {
        ...participantProfiles.value,
        [uid]: {
          avatar,
          displayName: data.displayName || data.spaceUsername || uid.slice(0, 8) + '…',
          username: data.spaceUsername || '',
        },
      }
    } else {
      // No Space profile — fall back to CFC users doc
      try {
        const cfcSnap = await getDoc(doc(db, 'users', uid))
        const data = cfcSnap.exists() ? cfcSnap.data() : {}
        participantProfiles.value = {
          ...participantProfiles.value,
          [uid]: {
            avatar: resolveAvatarFromProfile(data, uid),
            displayName: data.displayName || uid.slice(0, 8) + '…',
            username: data.username || '',
          },
        }
      } catch (err) {
        console.warn(`[Space] profile fallback error for ${uid}:`, err)
      }
    }
  }, (err) => {
    console.warn(`[Space] profile listener error for ${uid}:`, err)
  })
}

function getUserAvatar(id) {
  if (USE_SAMPLE_DATA) {
    return getUserById(id)?.avatar ?? `https://api.dicebear.com/8.x/thumbs/svg?seed=${id}`
  }
  // Real mode: use cached profile or trigger subscription
  if (id && !_unsubAvatars[id]) subscribeParticipantAvatar(id)
  return participantProfiles.value[id]?.avatar ?? `https://api.dicebear.com/8.x/thumbs/svg?seed=${id}`
}

function getConvParticipantId(conv) {
  if (!conv) return ''
  const uid = currentUserId.value
  return conv.participantId || conv.participantIds?.find(id => id !== uid) || ''
}

function getConvColor(conv) {
  return userColor(getConvParticipantId(conv))
}

function getConvName(conv) {
  if (!conv) return ''
  if (USE_SAMPLE_DATA) {
    return getUserById(conv.participantId)?.name ?? 'Unknown'
  }
  // Real mode: use cached displayName from participantProfiles
  const uid = currentUserId.value
  const otherId = conv.participantId || conv.participantIds?.find(id => id !== uid)
  if (otherId && participantProfiles.value[otherId]?.displayName) {
    return participantProfiles.value[otherId].displayName
  }
  // Fallback: participantNames map stored on the conversation doc
  if (conv.participantNames && otherId && conv.participantNames[otherId]) {
    return conv.participantNames[otherId]
  }
  return otherId ? otherId.slice(0, 8) + '…' : 'Unknown'
}

function getConvUsername(conv) {
  if (!conv) return ''
  if (USE_SAMPLE_DATA) return ''
  const uid = currentUserId.value
  const otherId = conv.participantId || conv.participantIds?.find(id => id !== uid)
  const username = otherId ? participantProfiles.value[otherId]?.username : ''
  return username ? `@${username}` : ''
}

function getConvAvatar(conv) {
  if (!conv) return ''
  const uid = currentUserId.value
  const otherId = USE_SAMPLE_DATA
    ? conv.participantId
    : (conv.participantId || conv.participantIds?.find(id => id !== uid))
  return getUserAvatar(otherId)
}

function isOnline(conv) {
  if (!conv) return false
  if (USE_SAMPLE_DATA) return getUserById(conv.participantId)?.online ?? false
  const otherId = conv.participantId ?? conv.participantIds?.find(id => id !== currentUserId.value)
  const friend = friendsList.value.find(f => f.id === otherId)
  if (!friend?.lastActive) return false
  const ts = friend.lastActive?.toMillis?.() ?? (friend.lastActive instanceof Date ? friend.lastActive.getTime() : Number(friend.lastActive))
  return Date.now() - ts < ONLINE_THRESHOLD_MS
}

function formatTime(ts) {
  if (!ts) return ''
  const d = ts instanceof Date ? ts : new Date(ts)
  const diffMin = Math.floor((Date.now() - d) / 60000)
  if (diffMin < 1)  return 'now'
  if (diffMin < 60) return `${diffMin}m`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24)  return `${diffHr}h`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 7)  return d.toLocaleDateString([], { weekday: 'short' })
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function formatMsgTime(ts) {
  if (!ts) return ''
  const d = ts instanceof Date ? ts : new Date(ts)
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function formatDateLabel(d) {
  const today = new Date()
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString())     return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
}

// ─── Conversation actions ──────────────────────────────────────────────────────

// ─── Firestore: load messages for a conversation ──────────────────────────────
function loadConversationMessages(convId) {
  // Unsubscribe any existing listener for this conversation
  if (_unsubMessages[convId]) {
    _unsubMessages[convId]()
    delete _unsubMessages[convId]
  }

  const messagesRef = collection(db, 'dmConversations', convId, 'messages')
  const q = query(messagesRef, orderBy('timestamp', 'asc'), limit(100))

  _unsubMessages[convId] = onSnapshot(q, (snapshot) => {
    const uid = currentUserId.value
    const msgs = snapshot.docs.map(docSnap => {
      const data = docSnap.data()

      // ── Normalize reactions ──────────────────────────────────────────────────
      // Old format (Firestore, from DirectMessagesPage):
      //   reactions: { "❤️": ["uid1", "uid2"], "😂": ["uid3"] }
      // New V3 format (array):
      //   reactions: [{ emoji, count, reactedByMe }]
      // We support both so existing reaction data is always visible.
      let reactions = []
      const raw = data.reactions
      if (raw) {
        if (Array.isArray(raw)) {
          // Already in V3 array format — normalise reactedByMe against current user
          reactions = raw.map(r => ({
            emoji: r.emoji,
            count: r.count ?? 1,
            reactedByMe: Array.isArray(r.userIds)
              ? r.userIds.includes(uid)
              : (r.reactedByMe ?? false),
          })).filter(r => r.count > 0)
        } else if (typeof raw === 'object') {
          // Old object format: { emoji: [userIds] }
          reactions = Object.entries(raw)
            .filter(([, userIds]) => Array.isArray(userIds) && userIds.length > 0)
            .map(([emoji, userIds]) => ({
              emoji,
              count: userIds.length,
              reactedByMe: userIds.includes(uid),
            }))
        }
      }

      return {
        id: docSnap.id,
        senderId:    data.senderId  ?? '',
        senderName:  data.senderUsername ?? data.senderName ?? '',
        text:        data.text      ?? '',
        timestamp:   data.timestamp?.toDate?.() ?? new Date(),
        deleted:     data.deleted   ?? false,
        replyTo:     data.replyTo   ?? null,
        reactions,
        edited:      data.edited    ?? false,
        attachments: Array.isArray(data.attachments) ? data.attachments : [],
        images:      Array.isArray(data.images) ? data.images : [],
      }
    })
    activeMessages.value = msgs
    nextTick(() => { if (!isScrolledUp.value) scrollToBottom() })
  }, (err) => {
    console.warn('[V3] messages listener error:', err)
  })
}

function openConversation(conv) {
  activeConversation.value = conv
  activeTab.value = 'conversations'
  conv.unreadCount = 0
  isScrolledUp.value = false
  unreadWhileScrolled.value = 0

  if (USE_SAMPLE_DATA) {
    activeMessages.value = (sampleMessages[conv.id] ?? []).map(m => ({ ...m }))
    nextTick(() => scrollToBottom())
  } else {
    activeMessages.value = []
    loadConversationMessages(conv.id)
  }
}

function backToList() {
  activeConversation.value = null
  activeMessages.value = []
  showMobileMembers.value = false
  if (isMobile.value) setHideTopBar(false)
}

// ─── DEV: typing tester ───────────────────────────────────────────────────────
const otherUsers = sampleUsers.filter(u => u.id !== SAMPLE_CURRENT_USER_ID)
let typingTestTimer = null
let typingTestStep = 0

function cycleTypingTest() {
  if (typingTestTimer) { clearTimeout(typingTestTimer); typingTestTimer = null }
  // Steps: 1 user → 2 users → 3 users → 4 users (several) → clear → repeat
  const steps = [
    [otherUsers[0]],
    [otherUsers[0], otherUsers[1]],
    [otherUsers[0], otherUsers[1], otherUsers[2]],
    [otherUsers[0], otherUsers[1], otherUsers[2], otherUsers[3]],
    [],
  ]
  typingUsers.value = steps[typingTestStep % steps.length]
  typingTestStep++
  nextTick(() => { if (typingUsers.value.length) scrollToBottom() })
  // Auto-clear after 4s so it doesn't get forgotten on screen
  if (typingUsers.value.length > 0) {
    typingTestTimer = setTimeout(() => { typingUsers.value = []; typingTestStep = 0 }, 4000)
  }
}

function startNewConversation(user) {
  if (USE_SAMPLE_DATA) {
    let conv = sampleConversations.value.find(c => c.participantId === user.id)
    if (!conv) {
      conv = { id: 'conv-' + user.id, participantId: user.id, lastMessage: '', lastMessageSenderId: null, lastMessageTime: new Date(), unreadCount: 0 }
      sampleConversations.value.unshift(conv)
      sampleMessages[conv.id] = []
    }
    showNewMessageModal.value = false
    openConversation(conv)
  } else {
    // Real mode: just close modal — full send-to-new-user flow is a separate task
    showNewMessageModal.value = false
  }
}

// ─── Message actions ──────────────────────────────────────────────────────────

async function sendMessage() {
  const text = messageText.value.trim()
  if (!text && attachments.value.length === 0) return
  if (!activeConversation.value) return

  const uid  = currentUserId.value
  const name = currentUserName.value

  if (USE_SAMPLE_DATA) {
    // ── Sample mode: local only ──────────────────────────────────────────────
    const msg = {
      id: 'msg-' + Date.now(),
      senderId: uid,
      senderName: name,
      text,
      timestamp: new Date(),
      deleted: false,
      attachments: [],
      images: [],
      replyTo: replyingTo.value ? {
        messageId: replyingTo.value.id,
        senderId: replyingTo.value.senderId,
        senderName: replyingTo.value.senderName,
        contentPreview: replyingTo.value.text?.slice(0, 80) ?? '',
      } : null,
    }
    activeMessages.value.push(msg)
    const conv = activeConversation.value
    conv.lastMessage = text || '[attachment]'
    conv.lastMessageSenderId = uid
    conv.lastMessageTime = new Date()
    const idx = sampleConversations.value.findIndex(c => c.id === conv.id)
    if (idx > 0) { sampleConversations.value.splice(idx, 1); sampleConversations.value.unshift(conv) }
    simulateReply()
    messageText.value = ''
    attachments.value = []
    replyingTo.value = null
    if (msgInputRef.value) { msgInputRef.value.style.height = 'auto' }
    nextTick(() => scrollToBottom())
    return
  }

  // ── Real mode: upload attachments then write to Firestore via dmService ──
  try {
    let uploadedAttachments = []
    if (attachments.value.length > 0) {
      uploadedAttachments = await uploadAttachments()
    }

    const replyTo = replyingTo.value || null

    // Build fallback text for clients that don't support attachments
    let finalText = text
    if (!finalText && uploadedAttachments.length > 0) {
      finalText = uploadedAttachments.map(a => {
        if (a.type === 'image') return `🖼️ Image: ${a.name}`
        if (a.type === 'video') return `🎬 Video: ${a.name}`
        if (a.type === 'audio') return `🎵 Audio: ${a.name}`
        return `📎 File: ${a.name}`
      }).join('\n')
    }

    messageText.value = ''
    attachments.value = []
    uploadProgress.value = 0
    replyingTo.value = null
    if (msgInputRef.value) { msgInputRef.value.style.height = 'auto' }

    await dmService.sendMessage(activeConversation.value.id, finalText, uploadedAttachments, replyTo)
    nextTick(() => scrollToBottom())
  } catch (err) {
    console.error('[V3] sendMessage error:', err)
    alert('Failed to send message. Please try again.')
  }
}

// ─── File upload helpers ──────────────────────────────────────────────────────

function isValidFileType(file) {
  const type = file.type.toLowerCase()
  const ext  = file.name.split('.').pop()?.toLowerCase() ?? ''

  if (SUPPORTED_IMAGE_TYPES.includes(type)) return 'image'
  if (SUPPORTED_VIDEO_TYPES.includes(type)) return 'video'
  if (SUPPORTED_AUDIO_TYPES.includes(type)) return 'audio'

  const imageExts = ['jpg','jpeg','png','gif','webp','heic','heif','avif','bmp','svg']
  const videoExts = ['mp4','webm','mov','avi','mkv','m4v','ogv','3gp','3g2']
  const audioExts = ['mp3','wav','ogg','oga','m4a','aac','flac','wma']

  if (imageExts.includes(ext)) return 'image'
  if (videoExts.includes(ext)) return 'video'
  if (audioExts.includes(ext)) return 'audio'

  // Accept generic files (pdf, zip, doc, etc.)
  return 'file'
}

function processFiles(files) {
  const currentCount = attachments.value.length
  if (currentCount + files.length > MAX_FILES) {
    alert(`You can only attach up to ${MAX_FILES} files per message.`)
    return
  }

  for (const file of files) {
    const fileType = isValidFileType(file)

    // Size check
    let maxSize = MAX_FILE_SIZE, maxLabel = '50MB'
    if (fileType === 'image') { maxSize = MAX_IMAGE_SIZE; maxLabel = '25MB' }
    else if (fileType === 'video') { maxSize = MAX_VIDEO_SIZE; maxLabel = '200MB' }
    else if (fileType === 'audio') { maxSize = MAX_AUDIO_SIZE; maxLabel = '10MB' }

    if (file.size > maxSize) {
      alert(`${file.name} exceeds the ${maxLabel} limit for ${fileType} files.`)
      continue
    }

    if (fileType === 'audio') {
      const audioUrl = URL.createObjectURL(file)
      const audio = new Audio(audioUrl)
      const entry = { file, name: file.name, size: file.size, type: file.type, detectedType: 'audio', preview: null, audioDuration: 0, audioUrl }
      audio.onloadedmetadata = () => { entry.audioDuration = audio.duration }
      attachments.value.push(entry)
    } else if (fileType === 'image' || fileType === 'video') {
      // Use createObjectURL for synchronous preview — avoids Vue 3 reactivity issues
      // with async FileReader mutations on already-pushed plain objects
      const previewUrl = URL.createObjectURL(file)
      attachments.value.push({ file, name: file.name, size: file.size, type: file.type, detectedType: fileType, preview: previewUrl, _objectUrl: previewUrl })
    } else {
      // Generic file — no preview needed
      attachments.value.push({ file, name: file.name, size: file.size, type: file.type, detectedType: 'file', preview: null })
    }
  }

  if (fileInputRef.value) fileInputRef.value.value = ''
}

function removeAttachment(index) {
  const att = attachments.value[index]
  if (att?.audioUrl) URL.revokeObjectURL(att.audioUrl)
  if (att?._objectUrl) URL.revokeObjectURL(att._objectUrl)
  attachments.value.splice(index, 1)
}

function formatFileSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function formatAudioDuration(seconds) {
  if (!seconds) return '0:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

async function uploadAttachments() {
  const uploaded = []
  const total = attachments.value.length
  let done = 0

  for (const att of attachments.value) {
    const ts = Date.now()
    const fileName = `${ts}_${att.file.name}`
    const fileRef = storageRef(storage, `dmConversations/${activeConversation.value.id}/messages/${fileName}`)
    const task = uploadBytesResumable(fileRef, att.file)

    await new Promise((resolve, reject) => {
      task.on(
        'state_changed',
        (snap) => {
          const filePct = snap.bytesTransferred / snap.totalBytes
          uploadProgress.value = Math.round(((done + filePct) / total) * 100)
        },
        reject,
        async () => {
          const url = await getDownloadURL(task.snapshot.ref)
          const entry = { url, name: att.name, type: att.detectedType, size: att.size }
          if (att.detectedType === 'audio' && att.audioDuration) {
            entry.duration = att.audioDuration
          }
          uploaded.push(entry)
          done++
          if (att.audioUrl) URL.revokeObjectURL(att.audioUrl)
          resolve()
        }
      )
    })
  }

  uploadProgress.value = 100
  return uploaded
}

function triggerFileInput() {
  fileInputRef.value?.click()
}

function handleFileSelect(e) {
  processFiles(Array.from(e.target.files))
}

function handleDrop(e) {
  isDragging.value = false
  processFiles(Array.from(e.dataTransfer.files))
}

function handlePaste(e) {
  const files = []
  for (const item of Array.from(e.clipboardData?.items ?? [])) {
    if (item.kind === 'file') {
      const f = item.getAsFile()
      if (f) files.push(f)
    }
  }
  if (files.length > 0) {
    e.preventDefault()
    processFiles(files)
  }
}

const AUTO_REPLIES = [
  "haha yeah totally",
  "that's actually really interesting",
  "omg same 😂",
  "wait really??",
  "lol no way",
  "honestly I've been thinking about that too",
  "okay but hear me out",
  "I feel that",
  "ngl that's kind of a vibe",
  "right?? exactly what I was thinking",
  "okay yeah fair point",
  "wait what did I miss",
]

let replyTimer = null

function simulateReply() {
  if (!activeConversation.value) return
  const conv = activeConversation.value
  const otherId = conv.participantId
  if (!otherId || otherId === currentUserId.value) return
  const otherUser = getUserById(otherId)
  if (!otherUser) return

  // Clear any pending reply from a previous message
  if (replyTimer) { clearTimeout(replyTimer); replyTimer = null }

  const typingDelay = 800 + Math.random() * 1200
  const replyDelay = typingDelay + 1000 + Math.random() * 800

  replyTimer = setTimeout(() => {
    typingUsers.value = [otherUser]
    nextTick(() => scrollToBottom())

    replyTimer = setTimeout(() => {
      typingUsers.value = []
      const replyText = AUTO_REPLIES[Math.floor(Math.random() * AUTO_REPLIES.length)]
      const msg = {
        id: 'msg-' + Date.now(),
        senderId: otherId,
        senderName: otherUser.name,
        text: replyText,
        timestamp: new Date(),
        deleted: false,
        replyTo: null,
      }
      activeMessages.value.push(msg)
      conv.lastMessage = replyText
      conv.lastMessageSenderId = otherId
      conv.lastMessageTime = new Date()
      if (isScrolledUp.value) unreadWhileScrolled.value++
      nextTick(() => { if (!isScrolledUp.value) scrollToBottom() })
      replyTimer = null
    }, replyDelay - typingDelay)
  }, typingDelay)
}

function startReply(msg)  { replyingTo.value = msg; nextTick(() => msgInputRef.value?.focus()) }
function cancelReply()    { replyingTo.value = null }

function startEdit(msg)   { editingId.value = msg.id; editText.value = msg.text ?? '' }
function cancelEdit()     { editingId.value = null; editText.value = '' }
function saveEdit(msg)    {
  if (!editText.value.trim()) return
  msg.text = editText.value.trim()
  msg.edited = true
  editingId.value = null
  editText.value = ''
}

function deleteMessage(msg)  { msg.deleted = true; msg.text = '' }
function copyMessage(msg)    { if (msg.text) navigator.clipboard?.writeText(msg.text) }

function toggleReaction(msg, emoji) {
  // ── Optimistic local update (instant UI feedback) ──────────────────────────
  const idx = activeMessages.value.findIndex(m => m.id === msg.id)
  if (idx === -1) return
  const m = activeMessages.value[idx]
  const reactions = m.reactions ? [...m.reactions] : []
  const ri = reactions.findIndex(x => x.emoji === emoji)
  if (ri !== -1) {
    const updated = { ...reactions[ri], reactedByMe: !reactions[ri].reactedByMe }
    updated.count += updated.reactedByMe ? 1 : -1
    if (updated.count <= 0) reactions.splice(ri, 1)
    else reactions[ri] = updated
  } else {
    reactions.push({ emoji, count: 1, reactedByMe: true })
  }
  activeMessages.value[idx] = { ...m, reactions }

  // ── Persist to Firestore via dmService (real mode only) ───────────────────
  if (!USE_SAMPLE_DATA && activeConversation.value?.id) {
    dmService.toggleReaction(activeConversation.value.id, msg.id, emoji).catch(err => {
      console.warn('[V3] toggleReaction Firestore error:', err)
    })
  }
}

// Picker dimensions for the full Discord-style picker
const EP_W = 352, EP_H = 420

function openEmojiPicker(e, msg) {
  // Reaction mode: small picker anchored near the hover action button
  emojiSearch.value = ''
  emojiActiveCat.value = recentEmojis.value.length ? 'recent' : 'smileys'
  const x = Math.min(e.clientX, window.innerWidth - EP_W - 8)
  const y = Math.min(e.clientY - EP_H - 8, window.innerHeight - EP_H - 8)
  emojiPicker.value = { visible: true, x: Math.max(8, x), y: Math.max(8, y), message: msg, mode: 'reaction' }
  nextTick(() => emojiSearchRef.value?.focus())
}

function openInputEmojiPicker(e) {
  // Input mode: picker anchored above the input emoji button, bottom-right
  emojiSearch.value = ''
  emojiActiveCat.value = recentEmojis.value.length ? 'recent' : 'smileys'
  const btn = e.currentTarget
  const rect = btn.getBoundingClientRect()
  const x = Math.max(8, Math.min(rect.right - EP_W, window.innerWidth - EP_W - 8))
  const y = Math.max(8, rect.top - EP_H - 8)
  emojiPicker.value = { visible: true, x, y, message: null, mode: 'input' }
  nextTick(() => emojiSearchRef.value?.focus())
}

function pickEmoji(emoji) {
  // Track recently used (max 24, deduplicated, most recent first)
  recentEmojis.value = [emoji, ...recentEmojis.value.filter(e => e !== emoji)].slice(0, 24)

  if (emojiPicker.value.mode === 'input') {
    // Insert emoji at cursor position in the DM message input
    const el = msgInputRef.value
    if (el) {
      const start = el.selectionStart ?? el.value.length
      const end = el.selectionEnd ?? el.value.length
      messageText.value = messageText.value.slice(0, start) + emoji + messageText.value.slice(end)
      nextTick(() => {
        el.focus()
        el.setSelectionRange(start + emoji.length, start + emoji.length)
      })
    } else {
      messageText.value += emoji
    }
    // Keep picker open in input mode (Discord behavior)
    return
  }

  if (emojiPicker.value.mode === 'channel-input') {
    // Insert emoji at cursor position in the channel message input
    const el = channelInputRef.value
    if (el) {
      const start = el.selectionStart ?? el.value.length
      const end = el.selectionEnd ?? el.value.length
      channelMessageText.value = channelMessageText.value.slice(0, start) + emoji + channelMessageText.value.slice(end)
      nextTick(() => {
        el.focus()
        el.setSelectionRange(start + emoji.length, start + emoji.length)
      })
    } else {
      channelMessageText.value += emoji
    }
    // Keep picker open in input mode (Discord behavior)
    return
  }

  // Reaction mode: toggle reaction on the message
  if (emojiPicker.value.message) toggleReaction(emojiPicker.value.message, emoji)
  emojiPicker.value.visible = false
}

function openContextMenu(e, msg, mode) {
  // Clamp menu to viewport
  const menuW = 180, menuH = 160
  const x = Math.min(e.clientX, window.innerWidth  - menuW - 8)
  const y = Math.min(e.clientY, window.innerHeight - menuH - 8)
  contextMenu.value = { visible: true, x, y, message: msg, mode: mode ?? null }
}

// ─── Scroll ───────────────────────────────────────────────────────────────────

function scrollToBottom() {
  const el = messagesArea.value
  if (!el) return
  el.scrollTop = el.scrollHeight
  isScrolledUp.value = false
  unreadWhileScrolled.value = 0
}

function handleScroll() {
  const el = messagesArea.value
  if (!el) return
  const scrolledUp = el.scrollHeight - el.scrollTop - el.clientHeight > 150
  isScrolledUp.value = scrolledUp
  if (!scrolledUp) unreadWhileScrolled.value = 0
}

function scrollToMsg(id) {
  const el = document.querySelector(`[data-msg-id="${id}"]`)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  // Flash highlight after scroll settles
  setTimeout(() => {
    el.classList.add('msg-highlight')
    el.addEventListener('animationend', () => el.classList.remove('msg-highlight'), { once: true })
  }, 350)
}

function loadMore() { /* hook to real data later */ }

// ─── In-conversation search ───────────────────────────────────────────────────

function toggleSearch() {
  showSearch.value = !showSearch.value
  if (showSearch.value) {
    convSearchQuery.value = ''
    searchMatchIndex.value = 0
    nextTick(() => searchInputRef.value?.focus())
  }
}

function closeSearch() {
  showSearch.value = false
  convSearchQuery.value = ''
  searchMatchIndex.value = 0
}

function jumpToNextMatch() {
  if (!searchMatches.value.length) return
  searchMatchIndex.value = (searchMatchIndex.value + 1) % searchMatches.value.length
  scrollToMatchedMsg()
}

function jumpToPrevMatch() {
  if (!searchMatches.value.length) return
  searchMatchIndex.value = (searchMatchIndex.value - 1 + searchMatches.value.length) % searchMatches.value.length
  scrollToMatchedMsg()
}

function scrollToMatchedMsg() {
  const id = searchMatches.value[searchMatchIndex.value]
  if (!id) return
  document.querySelector(`[data-msg-id="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

// Reset match index when query changes
watch(convSearchQuery, () => { searchMatchIndex.value = 0; nextTick(scrollToMatchedMsg) })

// Hide TopBar on mobile when a conversation is open, restore when back to list
watch(activeConversation, (conv) => {
  if (isMobile.value) setHideTopBar(!!conv)
})

// ─── More menu ────────────────────────────────────────────────────────────────

function toggleMoreMenu() {
  if (showMoreMenu.value) {
    showMoreMenu.value = false
    return
  }
  const btn = moreMenuBtnRef.value
  if (!btn) return
  const rect = btn.getBoundingClientRect()
  moreMenuPos.value = {
    top: rect.bottom + 6,
    left: Math.min(rect.right - 180, window.innerWidth - 188),
  }
  showMoreMenu.value = true
}

function closeMoreMenu(e) {
  if (
    showMoreMenu.value &&
    moreMenuRef.value && !moreMenuRef.value.contains(e.target) &&
    moreMenuBtnRef.value && !moreMenuBtnRef.value.contains(e.target)
  ) {
    showMoreMenu.value = false
  }
}

// ─── Input ────────────────────────────────────────────────────────────────────

function handleInput() {
  const el = msgInputRef.value
  if (!el) return
  el.style.height = 'auto'
  // Max ~5 lines (Discord-style). Line height ~22px + padding = ~40px base
  el.style.height = Math.min(el.scrollHeight, 160) + 'px'
}

// ─── Misc ─────────────────────────────────────────────────────────────────────

function openImage(url) { imageModal.value = { visible: true, url } }

function handleViewportResize() {
  if (!window.visualViewport) return
  isKeyboardOpen.value = window.innerHeight - window.visualViewport.height > 100
}

// ─── Firestore: conversations listener ───────────────────────────────────────
function startConversationsListener(uid) {
  if (_unsubConversations) {
    _unsubConversations()
    _unsubConversations = null
  }

  const q = query(
    collection(db, 'dmConversations'),
    where('participantIds', 'array-contains', uid),
    orderBy('lastMessageTime', 'desc')
  )

  _unsubConversations = onSnapshot(q, (snapshot) => {
    const convs = []
    snapshot.forEach((docSnap) => {
      const data = docSnap.data()
      // Skip conversations hidden by this user
      if (data.hiddenBy?.[uid]) return

      const unreadCount = data.unreadCounts?.[uid] ?? 0
      // Determine the other participant for 1:1 conversations
      const otherId = data.participantIds?.find(id => id !== uid) ?? null

      convs.push({
        id: docSnap.id,
        participantId: otherId,
        participantIds: data.participantIds ?? [],
        participantNames: data.participantNames ?? {},
        lastMessage: data.lastMessage ?? '',
        lastMessageSenderId: data.lastMessageSenderId ?? null,
        lastMessageTime: data.lastMessageTime?.toDate?.() ?? null,
        unreadCount,
        isGroup: (data.participantIds?.length ?? 0) > 2,
        groupName: data.groupName ?? null,
      })

      // Kick off avatar subscription for the other participant
      if (otherId) subscribeParticipantAvatar(otherId)
    })

    firestoreConversations.value = convs

    // On desktop, auto-open first conversation if none active
    if (!isMobile.value && !activeConversation.value && convs.length > 0) {
      openConversation(convs[0])
    }
  }, (err) => {
    console.warn('[V3] conversations listener error:', err)
  })
}

// ─── Firestore: cleanup all listeners ────────────────────────────────────────
function cleanupFirestoreListeners() {
  if (_unsubConversations) { _unsubConversations(); _unsubConversations = null }
  Object.values(_unsubMessages).forEach(fn => fn())
  Object.keys(_unsubMessages).forEach(k => delete _unsubMessages[k])
  Object.values(_unsubAvatars).forEach(fn => fn())
  Object.keys(_unsubAvatars).forEach(k => delete _unsubAvatars[k])
}

// ─── Server functions ─────────────────────────────────────────────────────────

function selectDM() {
  activeServerId.value = null
  showMobileServerRail.value = false
  showMobileMembers.value    = false
  // Clean up server-specific listeners
  if (_unsubChannels)   { _unsubChannels();   _unsubChannels   = null }
  if (_unsubMembers)    { _unsubMembers();     _unsubMembers    = null }
  if (_unsubCategories) { _unsubCategories();  _unsubCategories = null }
  activeServerChannels.value   = []
  activeServerMembers.value    = []
  activeServerCategories.value = []
  activeChannelId.value        = null
}

function selectServer(server) {
  if (activeServerId.value === server.id) {
    showMobileServerRail.value = false
    return
  }
  activeServerId.value = server.id
  showMobileServerRail.value = false
  showMobileMembers.value    = false

  // Clean up previous server listeners
  if (_unsubChannels)    { _unsubChannels();    _unsubChannels    = null }
  if (_unsubMembers)     { _unsubMembers();     _unsubMembers     = null }
  if (_unsubCategories)  { _unsubCategories();  _unsubCategories  = null }
  if (_unsubRoles)       { _unsubRoles();       _unsubRoles       = null }
  if (_unsubPins)        { _unsubPins();        _unsubPins        = null }
  if (_unsubInviteLinks) { _unsubInviteLinks(); _unsubInviteLinks = null }
  if (_unsubPresence)    { _unsubPresence();    _unsubPresence    = null }
  showPinnedPanel.value = false
  pinnedMessages.value  = []
  activeConversation.value     = null
  activeMessages.value         = []
  activeChannelId.value        = null
  activeServerCategories.value = []
  activeServerRoles.value      = []

  // Subscribe to categories
  _unsubCategories = serverService.subscribeServerCategories(server.id, (cats) => {
    activeServerCategories.value = cats
  })

  // Subscribe to channels
  _unsubChannels = serverService.subscribeServerChannels(server.id, (channels) => {
    activeServerChannels.value = channels
    // Auto-select first text channel if none selected
    if (!activeChannelId.value) {
      const first = channels.find(c => c.type === 'text')
      if (first) activeChannelId.value = first.id
    }
  })

  // Subscribe to members
  _unsubMembers = serverService.subscribeServerMembers(server.id, (members) => {
    activeServerMembers.value = members
  })

  // Subscribe to roles
  _unsubRoles = serverService.subscribeServerRoles(server.id, (roles) => {
    activeServerRoles.value = roles
  })

  // Subscribe to voice presence for this server
  startVoicePresenceListener(server.id)
}

async function handleCreateServer(payload) {
  if (!currentUserId.value) return
  try {
    const profile = {
      displayName: currentUserName.value,
      username: participantProfiles.value[currentUserId.value]?.username || '',
      avatar: currentUserAvatar.value || `https://api.dicebear.com/8.x/thumbs/svg?seed=${currentUserId.value}`,
    }
    const serverId = await serverService.createServer(
      currentUserId.value,
      profile,
      payload.name,
      payload.iconEmoji
    )
    showCreateServerModal.value = false
    // Auto-select the new server
    const newServer = { id: serverId, name: payload.name, iconEmoji: payload.iconEmoji, iconUrl: null }
    selectServer(newServer)
  } catch (err) {
    console.error('[V3] createServer error:', err)
  }
}

// ─── Explore Servers ──────────────────────────────────────────────────────────

function toggleExplorePanel() {
  showExplorePanel.value = !showExplorePanel.value
  if (showExplorePanel.value && !_unsubPublicServers) {
    _unsubPublicServers = serverService.subscribePublicServers((servers) => {
      publicServers.value = servers
    })
  } else if (!showExplorePanel.value && _unsubPublicServers) {
    _unsubPublicServers()
    _unsubPublicServers = null
  }
}

async function joinPublicServer(srv) {
  if (!currentUserId.value || joiningServerId.value) return
  joiningServerId.value = srv.id
  try {
    const profile = {
      displayName: currentUserName.value,
      username: participantProfiles.value[currentUserId.value]?.username || '',
      avatar: currentUserAvatar.value || `https://api.dicebear.com/8.x/thumbs/svg?seed=${currentUserId.value}`,
    }
    await serverService.joinServer(srv.id, currentUserId.value, profile)
    showExplorePanel.value = false
    // userServers listener will auto-update; immediately navigate there
    selectServer(srv)
  } catch (err) {
    console.error('[V3] joinPublicServer error:', err)
  } finally {
    joiningServerId.value = null
  }
}

function startServersListener(uid) {
  if (_unsubServers) { _unsubServers(); _unsubServers = null }
  _unsubServers = serverService.subscribeUserServers(uid, (servers) => {
    userServers.value = servers
    // If we have an active server that was just loaded, re-select to wire listeners
    if (activeServerId.value) {
      const found = servers.find(s => s.id === activeServerId.value)
      if (found && !_unsubChannels) selectServer(found)
    }
  })
}

function cleanupServerListeners() {
  if (_unsubServers)         { _unsubServers();         _unsubServers         = null }
  if (_unsubChannels)        { _unsubChannels();        _unsubChannels        = null }
  if (_unsubMembers)         { _unsubMembers();         _unsubMembers         = null }
  if (_unsubCategories)      { _unsubCategories();      _unsubCategories      = null }
  if (_unsubRoles)           { _unsubRoles();           _unsubRoles           = null }
  if (_unsubChannelMessages) { _unsubChannelMessages(); _unsubChannelMessages = null }
  if (_unsubPublicServers)   { _unsubPublicServers();   _unsubPublicServers   = null }
  if (_unsubPins)            { _unsubPins();            _unsubPins            = null }
  if (_unsubPresence)        { _unsubPresence();        _unsubPresence        = null }
  stopPresenceHeartbeat()
  stopVoicePresenceListener()
  leaveVoice()
}

// ─── Admin check ──────────────────────────────────────────────────────────────
// True when the current user is the server owner or has role 'admin'
const isServerAdmin = computed(() => {
  if (!currentUserId.value || !activeServerId.value) return false
  // Fast path: server owner
  const server = userServers.value.find(s => s.id === activeServerId.value)
  if (server?.ownerId === currentUserId.value) return true
  // Legacy role field
  const member = activeServerMembers.value.find(m => m.uid === currentUserId.value)
  if (member?.role === 'owner' || member?.role === 'admin') return true
  // New role-based check: any assigned role with manageServer or manageRoles
  const roleIds = member?.roleIds ?? []
  return activeServerRoles.value.some(r =>
    roleIds.includes(r.id) &&
    (r.permissions?.manageServer || r.permissions?.manageRoles)
  )
})

// Permissions that default to true when everyonePermissions is not explicitly configured
const DEFAULT_ALLOW_PERMS = new Set(['viewChannels', 'sendMessages', 'readMessageHistory', 'embedLinks', 'attachFiles', 'connect', 'speak'])

function currentMemberHasPerm(perm) {
  if (!currentUserId.value || !activeServerId.value) return false
  if (isServerAdmin.value) return true
  const member = activeServerMembers.value.find(m => m.uid === currentUserId.value)
  if (!member) return false
  const roleIds = member.roleIds ?? []
  // Check @everyone defaults on server doc
  const server = userServers.value.find(s => s.id === activeServerId.value)
  const everyone = server?.everyonePermissions ?? {}
  // If everyonePermissions has been explicitly configured, use it
  // Otherwise fall back to sensible defaults (viewChannels etc. are on by default)
  const hasExplicitConfig = Object.keys(everyone).length > 0
  if (hasExplicitConfig) {
    if (everyone[perm]) return true
  } else {
    if (DEFAULT_ALLOW_PERMS.has(perm)) return true
  }
  // Check assigned roles
  return activeServerRoles.value.some(r => roleIds.includes(r.id) && r.permissions?.[perm])
}

const canSendInActiveChannel = computed(() => {
  if (!activeServerId.value) return true
  return currentMemberHasPerm('sendMessages')
})

const canViewChannel = computed(() => {
  if (!activeServerId.value) return true
  return currentMemberHasPerm('viewChannels')
})

// ─── Server Settings / Moderation ────────────────────────────────────────────
const showServerSettings = ref(false)

const showBanModal  = ref(false)
const showKickModal = ref(false)
const modTarget     = ref(null) // { uid, displayName, ip? }

const memberCtxMenu = ref({ visible: false, x: 0, y: 0, member: null })

const activeServerData = computed(() =>
  userServers.value.find(s => s.id === activeServerId.value) ?? null
)

const actorProfile = computed(() => ({
  uid:         currentUserId.value,
  displayName: currentUserName.value,
}))

function openMemberContextMenu(event, member) {
  if (!isServerAdmin.value) return
  if (member.uid === currentUserId.value) return // can't act on yourself
  if (member.role === 'owner') return            // can't act on owner
  event.preventDefault()
  memberCtxMenu.value = { visible: true, x: event.clientX, y: event.clientY, member }
}

function handleMemberRowRightClick(event, member) {
  if (isServerAdmin.value && member.uid !== currentUserId.value && member.role !== 'owner') {
    openMemberContextMenu(event, member)
  } else if (member.uid !== currentUserId.value) {
    openUserCtxMenu(event, { uid: member.uid, displayName: member.displayName, avatar: member.avatar, username: member.username })
  }
}

// ─── Role helpers ─────────────────────────────────────────────────────────────

function memberRoleObjects(member) {
  const ids = member.roleIds ?? []
  return activeServerRoles.value
    .filter(r => ids.includes(r.id))
    .sort((a, b) => (b.position ?? 0) - (a.position ?? 0))
}

function topRoleColor(member) {
  const roles = memberRoleObjects(member)
  return roles.find(r => r.color && r.color !== '#000000')?.color ?? null
}

const memberCtxMenuRoles = computed(() => {
  if (!memberCtxMenu.value.member) return []
  return memberRoleObjects(memberCtxMenu.value.member)
})

// Members grouped by hoisted roles (Discord-style)
const hoistedMemberGroups = computed(() => {
  const members = activeServerMembers.value
  const hoisted = activeServerRoles.value
    .filter(r => r.hoist)
    .sort((a, b) => (b.position ?? 0) - (a.position ?? 0))

  const assigned = new Set()
  const groups = []

  for (const role of hoisted) {
    const roleMembers = members.filter(m => (m.roleIds ?? []).includes(role.id))
    if (roleMembers.length > 0) {
      roleMembers.forEach(m => assigned.add(m.uid))
      groups.push({ roleId: role.id, label: role.name, color: role.color, members: roleMembers })
    }
  }

  const rest = members.filter(m => !assigned.has(m.uid))
  if (rest.length > 0) {
    groups.push({ roleId: null, label: hoisted.length > 0 ? 'Members' : null, members: rest })
  }

  return groups
})

// ─── Manage Roles Modal ───────────────────────────────────────────────────────

const showManageRolesModal = ref(false)
const manageRolesMemberId  = ref(null)

const manageRolesMember = computed(() =>
  activeServerMembers.value.find(m => m.uid === manageRolesMemberId.value) ?? null
)

function openManageRoles(member) {
  closeMemberContextMenu()
  manageRolesMemberId.value = member.uid
  showManageRolesModal.value = true
}

async function toggleMemberRole(member, role) {
  if (!member || !activeServerId.value) return
  const has = (member.roleIds ?? []).includes(role.id)
  try {
    if (has) {
      await serverService.removeRoleFromMember(activeServerId.value, member.uid, role.id, actorProfile.value)
    } else {
      await serverService.assignRoleToMember(activeServerId.value, member.uid, role.id, actorProfile.value)
    }
  } catch (e) {
    console.error('[V3] toggleMemberRole error:', e)
  }
}

function closeMemberContextMenu() {
  memberCtxMenu.value.visible = false
}

// ─── Pinned Messages ──────────────────────────────────────────────────────────

const showPinnedPanel   = ref(false)
const pinnedMessages    = ref([])

function isPinnedMessage(messageId) {
  return pinnedMessages.value.some(p => p.id === messageId)
}

async function pinMsg(message) {
  if (!activeServerId.value || !activeChannelId.value || !message) return
  try {
    if (isPinnedMessage(message.id)) {
      await serverService.unpinMessage(activeServerId.value, activeChannelId.value, message.id, actorProfile.value)
    } else {
      const senderAvatar = getUserAvatar(message.senderId)
      await serverService.pinMessage(activeServerId.value, activeChannelId.value, { ...message, senderAvatar }, actorProfile.value)
      showPinnedPanel.value = true
    }
  } catch (e) {
    console.error('[V3] pinMsg error:', e)
  }
}

async function unpinMsg(pin) {
  if (!activeServerId.value || !activeChannelId.value) return
  try {
    await serverService.unpinMessage(activeServerId.value, activeChannelId.value, pin.id, actorProfile.value)
  } catch (e) {
    console.error('[V3] unpinMsg error:', e)
  }
}

function formatPinDate(ts) {
  if (!ts) return ''
  const d = ts?.toDate?.() ?? new Date(ts)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

// ─── Invite Links ─────────────────────────────────────────────────────────────

const showInviteModal   = ref(false)
const inviteExpiresIn   = ref(24)
const inviteMaxUses     = ref(0)
const generatingInvite  = ref(false)
const activeInviteLinks = ref([])
const copiedCode        = ref(null)

function openInviteModal() {
  showInviteModal.value = true
  if (activeServerId.value && !_unsubInviteLinks) {
    _unsubInviteLinks = serverService.subscribeInviteLinks(activeServerId.value, (links) => {
      activeInviteLinks.value = links
    })
  }
}

watch(showInviteModal, (open) => {
  if (!open) {
    if (_unsubInviteLinks) { _unsubInviteLinks(); _unsubInviteLinks = null }
    activeInviteLinks.value = []
    copiedCode.value = null
  }
})

async function generateInviteLink() {
  if (!activeServerId.value || !currentUserId.value || generatingInvite.value) return
  generatingInvite.value = true
  try {
    const code = await serverService.createInviteLink(activeServerId.value, {
      createdBy: currentUserId.value,
      createdByName: currentUserName.value,
      channelId: activeChannelId.value,
      maxUses: inviteMaxUses.value,
      expiresInHours: inviteExpiresIn.value,
    })
    await serverService.createTopLevelInviteCode(activeServerId.value, code, currentUserId.value, currentUserName.value)
  } catch (e) {
    console.error('[V3] generateInviteLink error:', e)
  } finally {
    generatingInvite.value = false
  }
}

function getInviteUrl(code) {
  return `${window.location.origin}/invite/${code}`
}

async function copyInviteLink(link) {
  try {
    await navigator.clipboard.writeText(getInviteUrl(link.code))
    copiedCode.value = link.code
    setTimeout(() => { copiedCode.value = null }, 2000)
  } catch (e) {
    console.error('[V3] copyInviteLink error:', e)
  }
}

async function revokeInviteLink(link) {
  if (!activeServerId.value) return
  try {
    await serverService.deleteInviteLink(activeServerId.value, link.code)
    await serverService.deleteTopLevelInviteCode(link.code)
  } catch (e) {
    console.error('[V3] revokeInviteLink error:', e)
  }
}

function formatInviteExpiry(ts) {
  if (!ts) return 'never'
  const d = ts?.toDate?.() ?? new Date(ts)
  const diff = d - Date.now()
  if (diff < 0) return 'expired'
  const h = Math.floor(diff / 3600000)
  if (h < 1) return 'soon'
  if (h < 24) return `${h}h`
  return `${Math.floor(h / 24)}d`
}

// ─── User Presence / Status ───────────────────────────────────────────────────
// We use Firestore lastSeen on the user doc for presence.
// Online = seen in last 3 min, Idle = 3–10 min, Offline = beyond.

const presenceMap = ref({})           // uid → { lastSeen: Timestamp, status: string }
const ONLINE_MS   = 3  * 60 * 1000   // 3 min
const IDLE_MS     = 10 * 60 * 1000   // 10 min
let _presenceHeartbeat = null

function getMemberStatus(uid) {
  const entry = presenceMap.value[uid]
  if (!entry?.lastSeen) return 'offline'
  const ts = entry.lastSeen?.toMillis?.() ?? Number(entry.lastSeen)
  const age = Date.now() - ts
  if (age < ONLINE_MS) return 'online'
  if (age < IDLE_MS)   return 'idle'
  return 'offline'
}

async function writePresenceHeartbeat() {
  if (!currentUserId.value) return
  try {
    await updateDoc(doc(db, 'spaceUsers', currentUserId.value), { lastSeen: fsServerTimestamp() })
  } catch (_) {}
}

function startPresenceHeartbeat() {
  writePresenceHeartbeat()
  _presenceHeartbeat = setInterval(writePresenceHeartbeat, 60 * 1000)
}

function stopPresenceHeartbeat() {
  if (_presenceHeartbeat) { clearInterval(_presenceHeartbeat); _presenceHeartbeat = null }
}

// Watch server members and subscribe to their lastSeen in batches
watch(activeServerMembers, (members) => {
  if (_unsubPresence) { _unsubPresence(); _unsubPresence = null }
  presenceMap.value = {}
  const uids = members.map(m => m.uid).slice(0, 30)
  if (!uids.length) return
  const q = query(collection(db, 'spaceUsers'), where('__name__', 'in', uids))
  _unsubPresence = onSnapshot(q, (snap) => {
    const map = { ...presenceMap.value }
    snap.docs.forEach(d => { map[d.id] = { lastSeen: d.data().lastSeen ?? null } })
    presenceMap.value = map
  }, () => {})
}, { immediate: false })

function initiateBan(member) {
  modTarget.value   = member
  showBanModal.value = true
  closeMemberContextMenu()
}

function initiateKick(member) {
  modTarget.value    = member
  showKickModal.value = true
  closeMemberContextMenu()
}

async function confirmBan({ reason, purgeHours }) {
  if (!modTarget.value || !activeServerId.value) return
  try {
    await serverService.banMember(
      activeServerId.value,
      modTarget.value,
      actorProfile.value,
      reason,
      purgeHours
    )
  } catch (e) {
    console.error('[V3] banMember error:', e)
  } finally {
    showBanModal.value = false
  }
}

async function confirmKick({ reason, cooldownHours }) {
  if (!modTarget.value || !activeServerId.value) return
  try {
    await serverService.kickMember(
      activeServerId.value,
      modTarget.value,
      actorProfile.value,
      reason,
      cooldownHours
    )
  } catch (e) {
    console.error('[V3] kickMember error:', e)
  } finally {
    showKickModal.value = false
  }
}

// ─── Voice channels ───────────────────────────────────────────────────────────
const showVoiceSettings = ref(false)
const showSpaceSettings = ref(false)
const karmaSync = ref(false)

async function loadKarmaSync() {
  if (!currentUserId.value) return
  const snap = await getDoc(doc(db, 'spaceUsers', currentUserId.value))
  if (snap.exists()) karmaSync.value = !!snap.data().karmaSync
}

async function toggleKarmaSync() {
  if (!currentUserId.value) return
  const next = !karmaSync.value
  karmaSync.value = next
  await updateDoc(doc(db, 'spaceUsers', currentUserId.value), { karmaSync: next })
}
const selfMuted         = ref(false)
const selfDeafened      = ref(false)
const voiceActive       = ref(false)
const voiceChannelId    = ref(null)
const voiceChannelName  = ref('')
const voiceParticipants = ref([])
const voiceSpeakingUids = ref(new Set())
const voicePresence     = ref([])  // all voice presence docs for active server
let _unsubVoicePresence = null

const voicePresenceByChannel = computed(() => {
  const map = {}
  for (const p of voicePresence.value) {
    if (!map[p.channelId]) map[p.channelId] = []
    map[p.channelId].push(p)
  }
  return map
})

async function joinOrLeaveVoice(channel) {
  if (voiceActive.value && voiceChannelId.value === channel.id) {
    await leaveVoice()
    return
  }
  if (voiceActive.value) await leaveVoice()

  voiceChannelId.value   = channel.id
  voiceChannelName.value = channel.name
  voiceActive.value      = true

  try {
    await agoraVoice.joinVoiceChannel({
      serverId:    activeServerId.value,
      channelId:   channel.id,
      uid:         currentUserId.value,
      displayName: currentUserName.value,
      avatar:      currentUserAvatar.value,
      onParticipantsChange: (participants) => {
        voiceParticipants.value = participants
      },
      onSpeakingChange: (speakingSet) => {
        voiceSpeakingUids.value = speakingSet
      },
    })
  } catch (e) {
    console.error('[V3] joinVoiceChannel error:', e)
    voiceActive.value = false
  }
}

async function leaveVoice() {
  await agoraVoice.leaveVoiceChannel()
  voiceActive.value       = false
  voiceChannelId.value    = null
  voiceChannelName.value  = ''
  voiceParticipants.value = []
  voiceSpeakingUids.value = new Set()
}

async function toggleSelfMute() {
  selfMuted.value = !selfMuted.value
  if (voiceActive.value) await agoraVoice.setMuted(selfMuted.value)
}

async function toggleDeafen() {
  selfDeafened.value = !selfDeafened.value
  // Deafen also mutes mic (like Discord)
  if (selfDeafened.value && !selfMuted.value) {
    selfMuted.value = true
    if (voiceActive.value) await agoraVoice.setMuted(true)
  } else if (!selfDeafened.value && selfMuted.value) {
    selfMuted.value = false
    if (voiceActive.value) await agoraVoice.setMuted(false)
  }
}

function startVoicePresenceListener(serverId) {
  _unsubVoicePresence?.()
  _unsubVoicePresence = agoraVoice.subscribeVoicePresence(serverId, (docs) => {
    voicePresence.value = docs
  })
}

function stopVoicePresenceListener() {
  _unsubVoicePresence?.()
  _unsubVoicePresence = null
  voicePresence.value = []
}

// ─── Channel sidebar background context menu (right-click on empty area) ──────
function openChannelContextMenu(event, categoryId = null) {
  if (!isServerAdmin.value) return
  closeAllChannelMenus()
  channelCtxMenu.value = { visible: true, x: event.clientX, y: event.clientY, categoryId }
}
function closeChannelContextMenu() { channelCtxMenu.value.visible = false }

// ─── Channel row context menu (right-click on a specific channel) ─────────────
function openChannelRowCtxMenu(event, channel) {
  event.preventDefault()
  event.stopPropagation()
  closeAllChannelMenus()
  channelRowCtxMenu.value = { visible: true, x: event.clientX, y: event.clientY, channel }
}
function closeChannelRowCtxMenu() { channelRowCtxMenu.value.visible = false }

// ─── Category header context menu ─────────────────────────────────────────────
function openCategoryCtxMenu(event, category) {
  event.preventDefault()
  event.stopPropagation()
  closeAllChannelMenus()
  categoryCtxMenu.value = { visible: true, x: event.clientX, y: event.clientY, category }
}
function closeCategoryCtxMenu() { categoryCtxMenu.value.visible = false }

function closeAllChannelMenus() {
  channelCtxMenu.value.visible     = false
  channelRowCtxMenu.value.visible  = false
  categoryCtxMenu.value.visible    = false
  renamingChannelId.value          = null
  renamingCategoryId.value         = null
}

// ─── Create channel modal ─────────────────────────────────────────────────────
function openCreateChannelModal(type = 'text', categoryId = null) {
  closeAllChannelMenus()
  newChannelName.value     = ''
  newChannelType.value     = type
  newChannelCategoryId.value = categoryId
  showCreateChannelModal.value = true
  nextTick(() => createChannelInputRef.value?.focus())
}

function closeCreateChannelModal() {
  showCreateChannelModal.value = false
  newChannelName.value = ''
  newChannelType.value = 'text'
  newChannelCategoryId.value = null
}

async function submitCreateChannel() {
  const name = newChannelName.value.trim()
  if (!name || !activeServerId.value || isCreatingChannel.value) return
  isCreatingChannel.value = true
  try {
    await serverService.createChannel(activeServerId.value, name, newChannelType.value, newChannelCategoryId.value)
    closeCreateChannelModal()
  } catch (err) {
    console.error('[V3] createChannel error:', err)
  } finally {
    isCreatingChannel.value = false
  }
}

// ─── Create category modal ────────────────────────────────────────────────────
function openCreateCategoryModal() {
  closeAllChannelMenus()
  newCategoryName.value = ''
  showCreateCategoryModal.value = true
  nextTick(() => createCategoryInputRef.value?.focus())
}

function closeCreateCategoryModal() {
  showCreateCategoryModal.value = false
  newCategoryName.value = ''
}

async function submitCreateCategory() {
  const name = newCategoryName.value.trim()
  if (!name || !activeServerId.value || isCreatingCategory.value) return
  isCreatingCategory.value = true
  try {
    await serverService.createCategory(activeServerId.value, name)
    closeCreateCategoryModal()
  } catch (err) {
    console.error('[V3] createCategory error:', err)
  } finally {
    isCreatingCategory.value = false
  }
}

// ─── Inline rename ────────────────────────────────────────────────────────────
function startRenameChannel(channel) {
  closeAllChannelMenus()
  renamingChannelId.value = channel.id
  renameText.value = channel.name
  nextTick(() => document.getElementById('rename-channel-input-' + channel.id)?.focus())
}

async function submitRenameChannel(channelId) {
  const name = renameText.value.trim()
  if (!name || !activeServerId.value) { cancelRename(); return }
  try {
    await serverService.renameChannel(activeServerId.value, channelId, name)
  } catch (err) {
    console.error('[V3] renameChannel error:', err)
  } finally {
    cancelRename()
  }
}

function startRenameCategory(category) {
  closeAllChannelMenus()
  renamingCategoryId.value = category.id
  renameText.value = category.name
  nextTick(() => document.getElementById('rename-category-input-' + category.id)?.focus())
}

async function submitRenameCategory(categoryId) {
  const name = renameText.value.trim()
  if (!name || !activeServerId.value) { cancelRename(); return }
  try {
    await serverService.renameCategory(activeServerId.value, categoryId, name)
  } catch (err) {
    console.error('[V3] renameCategory error:', err)
  } finally {
    cancelRename()
  }
}

function cancelRename() {
  renamingChannelId.value  = null
  renamingCategoryId.value = null
  renameText.value = ''
}

// ─── Delete channel / category ────────────────────────────────────────────────
async function deleteChannel(channelId) {
  closeAllChannelMenus()
  if (!activeServerId.value) return
  if (activeChannelId.value === channelId) activeChannelId.value = null
  try {
    await serverService.deleteChannel(activeServerId.value, channelId)
  } catch (err) {
    console.error('[V3] deleteChannel error:', err)
  }
}

async function deleteCategory(categoryId) {
  closeAllChannelMenus()
  if (!activeServerId.value) return
  try {
    await serverService.deleteCategory(activeServerId.value, categoryId)
  } catch (err) {
    console.error('[V3] deleteCategory error:', err)
  }
}

async function toggleCategoryCollapsed(category) {
  if (!activeServerId.value) return
  try {
    await serverService.toggleCategoryCollapsed(activeServerId.value, category.id, !category.collapsed)
  } catch (err) {
    console.error('[V3] toggleCategoryCollapsed error:', err)
  }
}

// ─── Drag-and-drop reorder ────────────────────────────────────────────────────
// Channel drag: fires on the DESTINATION list with the Sortable event.
// destinationCategoryId = the category the item was dropped into (null = uncategorized).
async function onChannelDragEndEvent(evt, destinationCategoryId) {
  if (!activeServerId.value) return

  // vuedraggable already mutated group.channels / uncategorized in-place.
  // Rebuild a flat ordered list from channelGroups to get the new visual order.
  const groups = channelGroups.value
  const flatOrdered = []
  for (const g of groups) {
    for (const ch of g.channels) {
      flatOrdered.push({ ...ch, categoryId: g.id ?? null })
    }
  }

  // If a channel moved into a different category, update its categoryId in our local state
  // so channelGroups stays in sync before Firestore responds.
  const movedChannel = evt.item?.__draggable_context?.element
  if (movedChannel) {
    const idx = activeServerChannels.value.findIndex(c => c.id === movedChannel.id)
    if (idx !== -1) {
      const sourceCategoryId = activeServerChannels.value[idx].categoryId ?? null
      if (sourceCategoryId !== (destinationCategoryId ?? null)) {
        activeServerChannels.value[idx] = { ...activeServerChannels.value[idx], categoryId: destinationCategoryId ?? null }
        await serverService.moveChannelToCategory(activeServerId.value, movedChannel.id, destinationCategoryId)
      }
    }
  }

  // Persist the new position order for all channels
  await serverService.reorderChannels(activeServerId.value, flatOrdered.map(c => c.id))
}

async function onCategoryDragEnd() {
  if (!activeServerId.value) return
  // vuedraggable already mutated activeServerCategories in-place
  await serverService.reorderCategories(activeServerId.value, activeServerCategories.value.map(c => c.id))
}

// Computed: total unread DM count for the rail badge
const totalDMUnread = computed(() =>
  firestoreConversations.value.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
)

// When embedded in CFC, post unread count up to the parent frame
watch(totalDMUnread, (count) => {
  if (!isEmbedded) return
  window.parent.postMessage({ type: 'cfs-unread-count', count }, '*')
}, { immediate: true })

// ─── Channel messages state ───────────────────────────────────────────────────
const channelMessages = ref([])
const channelMessageText = ref('')
const channelMessagesArea = ref(null)
const channelInputRef = ref(null)
const channelFileInputRef = ref(null)
const channelAttachments = ref([])
const channelUploadProgress = ref(0)
let _unsubChannelMessages = null

// ─── Channel typing state ─────────────────────────────────────────────────────
// { userId: { name, avatar, expiresAt } }
const channelTypingState = ref({})
let _unsubChannelTyping = null
let _channelTypingTimer = null
let _channelTypingActive = false

const channelTypingUsers = computed(() =>
  Object.entries(channelTypingState.value)
    .filter(([uid]) => uid !== currentUserId.value)
    .map(([uid, info]) => ({ id: uid, name: info.name, avatar: info.avatar }))
)

const channelTypingLabel = computed(() => {
  const n = channelTypingUsers.value.length
  if (n === 0) return ''
  if (n === 1) return `${channelTypingUsers.value[0].name} is typing`
  if (n === 2) return `${channelTypingUsers.value[0].name} and ${channelTypingUsers.value[1].name} are typing`
  if (n === 3) return `${channelTypingUsers.value[0].name}, ${channelTypingUsers.value[1].name} and ${channelTypingUsers.value[2].name} are typing`
  return 'Several people are typing'
})

const channelMessagesWithDividers = computed(() => {
  const msgs = channelMessages.value
  if (!msgs.length) return []
  const result = []
  let lastDateKey = null
  let lastSenderId = null
  let lastTimestamp = null
  const GROUP_GAP = 5 * 60 * 1000
  for (const msg of msgs) {
    const ts = msg.timestamp instanceof Date ? msg.timestamp : new Date(msg.timestamp)
    const dateKey = ts.toDateString()
    if (dateKey !== lastDateKey) {
      result.push({ type: 'divider', id: 'cdiv-' + dateKey, label: formatDateLabel(ts) })
      lastDateKey = dateKey
      lastSenderId = null
      lastTimestamp = null
    }
    const timeDiff = lastTimestamp ? ts - lastTimestamp : Infinity
    const showAvatar = msg.senderId !== lastSenderId || timeDiff > GROUP_GAP
    result.push({ type: 'message', id: msg.id, message: msg, showAvatar })
    lastSenderId = msg.senderId
    lastTimestamp = ts
  }
  return result
})

function loadChannelMessages(serverId, channelId) {
  if (_unsubChannelMessages) { _unsubChannelMessages(); _unsubChannelMessages = null }
  const q = query(
    collection(db, 'servers', serverId, 'channels', channelId, 'messages'),
    orderBy('timestamp', 'asc'),
    limit(100)
  )
  _unsubChannelMessages = onSnapshot(q, (snap) => {
    channelMessages.value = snap.docs.map(d => {
      const data = d.data()
      return {
        id: d.id,
        senderId: data.senderId ?? '',
        senderName: data.senderName ?? '',
        text: data.text ?? '',
        timestamp: data.timestamp?.toDate?.() ?? new Date(),
      }
    })
    nextTick(() => {
      if (channelMessagesArea.value) {
        channelMessagesArea.value.scrollTop = channelMessagesArea.value.scrollHeight
      }
    })
  }, (err) => {
    console.warn('[V3] channel messages listener error:', err)
  })
}

async function sendChannelMessage() {
  const text = channelMessageText.value.trim()
  if (!text && channelAttachments.value.length === 0) return
  if (!activeServerId.value || !activeChannelId.value) return
  if (!canSendInActiveChannel.value) return

  clearChannelTyping()
  channelMessageText.value = ''
  if (channelInputRef.value) channelInputRef.value.style.height = 'auto'

  try {
    let uploadedAttachments = []
    if (channelAttachments.value.length > 0) {
      uploadedAttachments = await uploadChannelAttachments()
    }

    channelAttachments.value = []
    channelUploadProgress.value = 0

    await addDoc(
      collection(db, 'servers', activeServerId.value, 'channels', activeChannelId.value, 'messages'),
      {
        senderId: currentUserId.value,
        senderName: currentUserName.value,
        text: text || (uploadedAttachments.length > 0 ? '[attachment]' : ''),
        timestamp: fsServerTimestamp(),
        attachments: uploadedAttachments,
      }
    )
  } catch (err) {
    console.error('[V3] sendChannelMessage error:', err)
    alert('Failed to send message. Please try again.')
  }
}

async function uploadChannelAttachments() {
  const uploaded = []
  const total = channelAttachments.value.length
  let done = 0

  for (const att of channelAttachments.value) {
    const ts = Date.now()
    const fileName = `${ts}_${att.file.name}`
    const fileRef = storageRef(storage, `servers/${activeServerId.value}/channels/${activeChannelId.value}/messages/${fileName}`)
    const task = uploadBytesResumable(fileRef, att.file)

    await new Promise((resolve, reject) => {
      task.on(
        'state_changed',
        (snap) => {
          const filePct = snap.bytesTransferred / snap.totalBytes
          channelUploadProgress.value = Math.round(((done + filePct) / total) * 100)
        },
        reject,
        async () => {
          const url = await getDownloadURL(task.snapshot.ref)
          const entry = { url, name: att.name, type: att.detectedType, size: att.size }
          if (att.detectedType === 'audio' && att.audioDuration) {
            entry.duration = att.audioDuration
          }
          uploaded.push(entry)
          done++
          if (att.audioUrl) URL.revokeObjectURL(att.audioUrl)
          resolve()
        }
      )
    })
  }

  channelUploadProgress.value = 100
  return uploaded
}

function triggerChannelFileInput() {
  channelFileInputRef.value?.click()
}

function handleChannelFileSelect(e) {
  processChannelFiles(Array.from(e.target.files))
}

function processChannelFiles(files) {
  const currentCount = channelAttachments.value.length
  if (currentCount + files.length > MAX_FILES) {
    alert(`You can only attach up to ${MAX_FILES} files per message.`)
    return
  }

  for (const file of files) {
    const fileType = isValidFileType(file)

    let maxSize = MAX_FILE_SIZE, maxLabel = '50MB'
    if (fileType === 'image') { maxSize = MAX_IMAGE_SIZE; maxLabel = '25MB' }
    else if (fileType === 'video') { maxSize = MAX_VIDEO_SIZE; maxLabel = '200MB' }
    else if (fileType === 'audio') { maxSize = MAX_AUDIO_SIZE; maxLabel = '10MB' }

    if (file.size > maxSize) {
      alert(`${file.name} exceeds the ${maxLabel} limit for ${fileType} files.`)
      continue
    }

    if (fileType === 'audio') {
      const audioUrl = URL.createObjectURL(file)
      const audio = new Audio(audioUrl)
      const entry = { file, name: file.name, size: file.size, type: file.type, detectedType: 'audio', preview: null, audioDuration: 0, audioUrl }
      audio.onloadedmetadata = () => { entry.audioDuration = audio.duration }
      channelAttachments.value.push(entry)
    } else if (fileType === 'image' || fileType === 'video') {
      // Use createObjectURL for synchronous preview — avoids Vue 3 reactivity issues
      // with async FileReader mutations on already-pushed plain objects
      const previewUrl = URL.createObjectURL(file)
      channelAttachments.value.push({ file, name: file.name, size: file.size, type: file.type, detectedType: fileType, preview: previewUrl, _objectUrl: previewUrl })
    } else {
      channelAttachments.value.push({ file, name: file.name, size: file.size, type: file.type, detectedType: 'file', preview: null })
    }
  }

  if (channelFileInputRef.value) channelFileInputRef.value.value = ''
}

function removeChannelAttachment(index) {
  const att = channelAttachments.value[index]
  if (att?.audioUrl) URL.revokeObjectURL(att.audioUrl)
  if (att?._objectUrl) URL.revokeObjectURL(att._objectUrl)
  channelAttachments.value.splice(index, 1)
}

function handleChannelPaste(e) {
  const items = e.clipboardData?.items
  if (!items) return
  const files = []
  for (const item of items) {
    if (item.kind === 'file') {
      const file = item.getAsFile()
      if (file) files.push(file)
    }
  }
  if (files.length > 0) {
    e.preventDefault()
    processChannelFiles(files)
  }
}

function openChannelInputEmojiPicker(e) {
  // Input mode: picker anchored above the input emoji button, bottom-right
  emojiSearch.value = ''
  emojiActiveCat.value = recentEmojis.value.length ? 'recent' : 'smileys'
  const btn = e.currentTarget
  const rect = btn.getBoundingClientRect()
  const x = Math.max(8, Math.min(rect.right - EP_W, window.innerWidth - EP_W - 8))
  const y = Math.max(8, rect.top - EP_H - 8)
  emojiPicker.value = { visible: true, x, y, message: null, mode: 'channel-input' }
  nextTick(() => emojiSearchRef.value?.focus())
}

function handleChannelInput() {
  const el = channelInputRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 160) + 'px'
  broadcastChannelTyping()
}

function handleChannelScroll() {}

// ─── Channel typing: broadcast ────────────────────────────────────────────────
async function broadcastChannelTyping() {
  if (!activeServerId.value || !activeChannelId.value || !currentUserId.value) return
  const typingRef = doc(db, 'servers', activeServerId.value, 'channels', activeChannelId.value, 'typing', 'current')
  try {
    await setDoc(typingRef, {
      [currentUserId.value]: {
        name: currentUserName.value || 'Someone',
        avatar: currentUserAvatar.value || `https://api.dicebear.com/8.x/thumbs/svg?seed=${currentUserId.value}`,
        at: fsServerTimestamp(),
      }
    }, { merge: true })
    _channelTypingActive = true
    // Auto-clear after 5s of no input (like Discord)
    clearTimeout(_channelTypingTimer)
    _channelTypingTimer = setTimeout(() => clearChannelTyping(), 5000)
  } catch {}
}

async function clearChannelTyping() {
  clearTimeout(_channelTypingTimer)
  _channelTypingTimer = null
  if (!_channelTypingActive) return
  _channelTypingActive = false
  if (!activeServerId.value || !activeChannelId.value || !currentUserId.value) return
  const typingRef = doc(db, 'servers', activeServerId.value, 'channels', activeChannelId.value, 'typing', 'current')
  try {
    await updateDoc(typingRef, { [currentUserId.value]: deleteField() })
  } catch {}
}

// ─── Channel typing: subscribe/unsubscribe ────────────────────────────────────
function subscribeChannelTyping(serverId, channelId) {
  if (_unsubChannelTyping) { _unsubChannelTyping(); _unsubChannelTyping = null }
  channelTypingState.value = {}
  const typingRef = doc(db, 'servers', serverId, 'channels', channelId, 'typing', 'current')
  _unsubChannelTyping = onSnapshot(typingRef, (snap) => {
    if (!snap.exists()) { channelTypingState.value = {}; return }
    const data = snap.data()
    const now = Date.now()
    const fresh = {}
    for (const [uid, val] of Object.entries(data)) {
      const ts = val?.at?.toMillis?.() ?? val?.at ?? 0
      if (now - ts < 7000) fresh[uid] = val
    }
    channelTypingState.value = fresh
  })
}

function unsubscribeChannelTyping() {
  if (_unsubChannelTyping) { _unsubChannelTyping(); _unsubChannelTyping = null }
  channelTypingState.value = {}
}

// Watch activeChannelId to load messages when channel changes
watch(activeChannelId, (channelId) => {
  clearChannelTyping()
  unsubscribeChannelTyping()
  if (_unsubPins) { _unsubPins(); _unsubPins = null }
  pinnedMessages.value = []
  showPinnedPanel.value = false
  if (channelId && activeServerId.value) {
    channelMessages.value = []
    loadChannelMessages(activeServerId.value, channelId)
    subscribeChannelTyping(activeServerId.value, channelId)
    _unsubPins = serverService.subscribePinnedMessages(activeServerId.value, channelId, (pins) => {
      pinnedMessages.value = pins
    })
  } else {
    if (_unsubChannelMessages) { _unsubChannelMessages(); _unsubChannelMessages = null }
    channelMessages.value = []
  }
})

// ─── Lifecycle ────────────────────────────────────────────────────────────────

let _unsubAuth = null

onMounted(() => {
  window.addEventListener('resize', checkMobile)
  window.visualViewport?.addEventListener('resize', handleViewportResize)
  document.addEventListener('click', closeMoreMenu)
  document.addEventListener('click', closeAllChannelMenus)
  document.addEventListener('click', closeMemberContextMenu)
  document.addEventListener('click', closeUserCtxMenu)
  // Lock the app shell scroll so only the messages area scrolls
  document.querySelector('.main-content')?.classList.add('overflow-hidden')
  initGlobalTheme()

  if (USE_SAMPLE_DATA) {
    // Sample data mode: use hardcoded values
    currentUserId.value   = SAMPLE_CURRENT_USER_ID
    currentUserName.value = SAMPLE_CURRENT_USER_NAME
    if (!isMobile.value && sampleConversations.value.length > 0) {
      openConversation(sampleConversations.value[0])
    }
  } else {
    // Real mode: listen for auth state, then wire Firestore
    _unsubAuth = onAuthStateChanged(auth, async (authUser) => {
      if (authUser) {
        currentUserId.value = authUser.uid

        // Fetch display name + avatar from Space profile, fall back to CFC
        try {
          const spaceSnap = await getDoc(doc(db, 'spaceUsers', authUser.uid))
          if (spaceSnap.exists()) {
            const data = spaceSnap.data()
            currentUserName.value = data.displayName || data.spaceUsername || authUser.displayName || 'You'
            if (data.avatar) {
              currentUserAvatar.value = data.avatar
            } else {
              const cfcSnap = await getDoc(doc(db, 'users', authUser.uid))
              currentUserAvatar.value = cfcSnap.exists()
                ? resolveAvatarFromProfile(cfcSnap.data(), authUser.uid)
                : `https://api.dicebear.com/8.x/thumbs/svg?seed=${authUser.uid}`
            }
          } else {
            currentUserName.value = authUser.displayName || 'You'
          }
        } catch (e) {
          console.warn('[Space] could not fetch current user profile:', e)
          currentUserName.value = authUser.displayName || 'You'
        }

        // Subscribe to own avatar changes
        subscribeParticipantAvatar(authUser.uid)
        loadKarmaSync()

        // Start presence heartbeat
        startPresenceHeartbeat()

        // Start conversations listener
        startConversationsListener(authUser.uid)
        // Start servers listener
        startServersListener(authUser.uid)
        // Load blocked user IDs for message filtering
        loadBlockedIds()
      } else {
        // Not logged in — clear state
        currentUserId.value   = null
        currentUserName.value = ''
        firestoreConversations.value = []
        activeConversation.value = null
        activeMessages.value = []
        userServers.value = []
        activeServerId.value = null
        activeServerChannels.value = []
        activeServerMembers.value = []
        cleanupFirestoreListeners()
        cleanupServerListeners()
      }
    })
  }
})

onUnmounted(() => {
  window.removeEventListener('resize', checkMobile)
  window.visualViewport?.removeEventListener('resize', handleViewportResize)
  document.removeEventListener('click', closeMoreMenu)
  document.removeEventListener('click', closeAllChannelMenus)
  document.removeEventListener('click', closeMemberContextMenu)
  document.removeEventListener('click', closeUserCtxMenu)
  document.querySelector('.main-content')?.classList.remove('overflow-hidden')
  if (replyTimer) clearTimeout(replyTimer)
  if (typingTestTimer) clearTimeout(typingTestTimer)
  clearChannelTyping()
  unsubscribeChannelTyping()
  setHideTopBar(false)
  cleanupGlobalTheme()

  // Unsubscribe all Firestore listeners
  if (_unsubAuth) { _unsubAuth(); _unsubAuth = null }
  cleanupFirestoreListeners()
  cleanupServerListeners()
})
</script>

<style scoped>
/* ═══════════════════════════════════════════════════════════
   CSS CUSTOM PROPERTIES (defaults — overridden by themeVars)
═══════════════════════════════════════════════════════════ */
.dmv3-page {
  --accent:          #a855f7;
  --accent-dim:      rgba(168, 85, 247, 0.12);
  --accent-border:   rgba(168, 85, 247, 0.6);

  --bg-page:         #0e0d10;
  --bg-sidebar:      rgba(255,255,255,0.03);
  --bg-pane:         transparent;
  --bg-header:       rgba(255,255,255,0.025);
  --bg-input:        rgba(255,255,255,0.06);
  --bg-hover:        rgba(255,255,255,0.05);
  --bg-active:       rgba(168, 85, 247, 0.12);
  --bg-card:         rgba(255,255,255,0.04);

  --border:          rgba(255,255,255,0.07);
  --border-strong:   rgba(255,255,255,0.12);

  --text-primary:    #f1f5f9;
  --text-secondary:  #94a3b8;
  --text-muted:      #4b5563;
  --text-accent:     #a855f7;

  --online-green:    #22c55e;
  --danger:          #f87171;
}

/* Theme overrides */
.dmv3-page[style*="--primary-color"] {
  --accent:        var(--primary-color);
  --accent-dim:    color-mix(in srgb, var(--primary-color) 12%, transparent);
  --accent-border: color-mix(in srgb, var(--primary-color) 60%, transparent);
  --text-accent:   var(--primary-color);
}
.dmv3-page[style*="--bg-start"] {
  --bg-page: var(--bg-start);
}

/* ═══════════════════════════════════════════════════════════
   PAGE ROOT
═══════════════════════════════════════════════════════════ */
.dmv3-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: linear-gradient(160deg, #0a0a0f 0%, #12121a 40%, #1a1525 100%);
  color: var(--text-primary);
  font-family: inherit;
  overflow: hidden;
  position: relative;
}
.dmv3-page[style*="--bg-start"] {
  background: linear-gradient(160deg, var(--bg-start) 0%, var(--bg-end, #1a1525) 100%);
}

/* ─── Ambient glows ──────────────────────────────────────── */
.ambient-background {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}
.glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.35;
  animation: dmv3Float 22s ease-in-out infinite;
}
.glow-1 {
  width: 420px; height: 420px;
  background: radial-gradient(circle, rgba(150,119,252,0.28) 0%, transparent 70%);
  top: -120px; right: -80px;
}
.glow-2 {
  width: 320px; height: 320px;
  background: radial-gradient(circle, rgba(236,72,153,0.2) 0%, transparent 70%);
  bottom: 10%; left: -60px;
  animation-delay: -8s;
}
.glow-3 {
  width: 260px; height: 260px;
  background: radial-gradient(circle, rgba(139,92,246,0.18) 0%, transparent 70%);
  top: 45%; right: 8%;
  animation-delay: -15s;
}
.dmv3-page[style*="--primary-color"] .glow-1 { background: radial-gradient(circle, color-mix(in srgb, var(--primary-color) 28%, transparent) 0%, transparent 70%); }
.dmv3-page[style*="--primary-color"] .glow-2 { background: radial-gradient(circle, color-mix(in srgb, var(--accent-color, #ec4899) 20%, transparent) 0%, transparent 70%); }
.dmv3-page[style*="--primary-color"] .glow-3 { background: radial-gradient(circle, color-mix(in srgb, var(--primary-color) 18%, transparent) 0%, transparent 70%); }

@keyframes dmv3Float {
  0%,100% { transform: translate(0,0) scale(1); }
  33%      { transform: translate(28px,-24px) scale(1.08); }
  66%      { transform: translate(-18px,18px) scale(0.93); }
}

/* ─── Layout ─────────────────────────────────────────────── */
.dmv3-layout {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1;
  overflow: hidden;
}
/* On mobile the layout is a stacking context for the absolute panels */
.dmv3-page.mobile .dmv3-layout {
  position: relative;
  overflow: hidden;
}
/* Embedded in CFC iframe — hide the server rail, Space provides only the chat pane */
.dmv3-page.embedded .server-rail,
.dmv3-page.embedded .mobile-rail-overlay-backdrop {
  display: none !important;
}

/* Mobile back button in channel sidebar header */
.mobile-back-btn {
  flex-shrink: 0;
  margin-right: 4px;
}

/* ─── Bottom nav padding override ────────────────────────── */
/* The app shell adds padding-bottom to .main-content when the bottom nav
   is visible. Since .dmv3-page locks overflow:hidden on .main-content,
   that padding creates dead space. Cancel it when on the DM page. */
:global(.main-content:has(.dmv3-page)) {
  padding-bottom: 0 !important;
}

/* ═══════════════════════════════════════════════════════════
   SIDEBAR
═══════════════════════════════════════════════════════════ */
.dmv3-sidebar {
  width: 288px;
  flex-shrink: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-sidebar);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-right: 1px solid var(--border);
  overflow: hidden;
}
.dmv3-page.mobile .dmv3-sidebar {
  width: 100%;
  position: absolute;
  inset: 0;
  z-index: 2;
  transform: translateX(0);
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
  padding-top: env(safe-area-inset-top);
}
.dmv3-page.mobile .mobile-slide-out {
  transform: translateX(-100%);
  pointer-events: none;
}

/* Sidebar header */
.sidebar-header {
  padding: 16px 14px 10px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sidebar-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.sidebar-title {
  font-size: 16px;
  font-weight: 800;
  color: var(--text-primary);
  letter-spacing: -0.01em;
}
.sidebar-header-actions { display: flex; gap: 4px; }

/* ─── User panel (Discord-style bottom strip) ────────────── */
.user-panel {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  background: rgba(0,0,0,0.25);
  border-top: 1px solid var(--border);
  gap: 6px;
}

.user-panel-identity {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.user-panel-avatar-wrap {
  position: relative;
  flex-shrink: 0;
}

.user-panel-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.user-panel-status-dot {
  position: absolute;
  bottom: 0; right: 0;
  width: 10px; height: 10px;
  background: #22c55e;
  border-radius: 50%;
  border: 2px solid #0e0d10;
}

.user-panel-names {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.user-panel-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-panel-tag {
  font-size: 11px;
  color: var(--text-muted);
}

.user-panel-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.user-panel-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 6px;
  background: none;
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.12s, color 0.12s;
}
.user-panel-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
.user-panel-btn.active {
  color: #f87171;
  background: rgba(248,113,113,0.1);
}

.sidebar-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.search-icon {
  position: absolute;
  left: 11px;
  color: var(--text-muted);
  pointer-events: none;
  flex-shrink: 0;
}
.sidebar-search {
  width: 100%;
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: 10px;
  color: var(--text-primary);
  font-size: 13.5px;
  padding: 8px 12px 8px 34px;
  outline: none;
  transition: border-color 0.18s, background 0.18s;
}
.sidebar-search::placeholder { color: var(--text-muted); }
.sidebar-search:focus { border-color: var(--accent-border); background: var(--bg-card); }

/* Tabs */
.sidebar-tabs {
  display: flex;
  gap: 2px;
  padding: 0 12px 8px;
  flex-shrink: 0;
}
.sidebar-tab {
  flex: 1;
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 500;
  padding: 6px 10px;
  cursor: pointer;
  border-radius: 8px;
  transition: color 0.15s, background 0.15s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.sidebar-tab:hover { color: var(--text-secondary); background: var(--bg-hover); }
.sidebar-tab.active { color: var(--accent); background: var(--accent-dim); font-weight: 700; }

.tab-badge {
  background: var(--accent);
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 8px;
  min-width: 16px;
  text-align: center;
}

/* Conversation list */
.conv-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 8px 8px;
}
.conv-list { scrollbar-width: thin; scrollbar-color: var(--accent-border) transparent; }
.conv-list::-webkit-scrollbar { width: 3px; }
.conv-list::-webkit-scrollbar-track { background: transparent; }
.conv-list::-webkit-scrollbar-thumb { background: var(--accent-border); border-radius: 3px; }

/* Density variants */
.density-compact  .conv-row { padding: 5px 8px; }
.density-comfortable .conv-row { padding: 8px 10px; }
.density-spacious .conv-row { padding: 12px 10px; }

.density-compact  .conv-avatar { width: 34px; height: 34px; }
.density-comfortable .conv-avatar { width: 40px; height: 40px; }
.density-spacious .conv-avatar { width: 44px; height: 44px; }

.conv-row {
  display: flex;
  align-items: center;
  gap: 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.12s;
  position: relative;
}
.conv-row:hover { background: var(--bg-hover); }
.conv-row.active {
  background: var(--bg-active);
  border-left: 2px solid var(--accent);
  padding-left: 8px;
}

.conv-avatar-wrap { position: relative; flex-shrink: 0; }
.conv-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}
.online-dot {
  position: absolute;
  bottom: 1px; right: 1px;
  width: 10px; height: 10px;
  background: var(--online-green);
  border-radius: 50%;
  border: 2px solid #12121a;
  box-shadow: 0 0 0 1px rgba(34,197,94,0.3);
}

.conv-meta { flex: 1; min-width: 0; }
.conv-top-row { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; margin-bottom: 2px; }
.conv-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.conv-name.has-unread { color: var(--text-primary); font-weight: 700; }
.conv-username { font-size: 11px; color: #64748b; margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.conv-time { font-size: 11px; color: #64748b; flex-shrink: 0; }
.conv-bottom-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.conv-preview {
  font-size: 12.5px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}
.conv-preview.unread-preview { color: var(--text-primary); font-weight: 500; }
.you-prefix { color: var(--text-muted); }
.conv-unread {
  background: var(--accent);
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 8px;
  min-width: 16px;
  text-align: center;
  flex-shrink: 0;
  box-shadow: 0 0 8px var(--accent-dim);
}

.list-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 20px;
  color: var(--text-muted);
  text-align: center;
}
.list-empty p { margin: 0; font-size: 13px; }

/* Requests */
.request-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  margin-bottom: 6px;
}
.request-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.request-actions { display: flex; gap: 6px; flex-shrink: 0; }
.req-btn {
  font-size: 12px;
  font-weight: 700;
  padding: 5px 12px;
  border-radius: 7px;
  border: none;
  cursor: pointer;
  transition: opacity 0.15s, transform 0.1s;
}
.req-btn:hover { opacity: 0.85; transform: scale(0.98); }
.req-btn.accept { background: var(--accent); color: #fff; }
.req-btn.ignore { background: var(--bg-hover); color: var(--text-secondary); }

/* Transition: conv slide */
.conv-slide-enter-active { transition: all 0.2s ease; }
.conv-slide-enter-from   { opacity: 0; transform: translateX(-8px); }

/* ═══════════════════════════════════════════════════════════
   MESSAGE PANE
═══════════════════════════════════════════════════════════ */
.dmv3-pane {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-pane);
  overflow: hidden;
  position: relative;
}
.dmv3-page.mobile .dmv3-pane {
  width: 100%;
  position: absolute;
  inset: 0;
  z-index: 1;
  transform: translateX(100%);
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
  pointer-events: none;
}
.dmv3-page.mobile .mobile-slide-in {
  transform: translateX(0);
  pointer-events: auto;
}

/* ═══════════════════════════════════════════════════════════
   MOBILE SERVER RAIL OVERLAY
═══════════════════════════════════════════════════════════ */
.mobile-rail-overlay-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.mobile-rail-overlay-panel {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  display: flex;
}
.mobile-rail-overlay-enter-active,
.mobile-rail-overlay-leave-active {
  transition: opacity 0.22s ease;
}
.mobile-rail-overlay-enter-active .mobile-rail-overlay-panel,
.mobile-rail-overlay-leave-active .mobile-rail-overlay-panel {
  transition: transform 0.26s cubic-bezier(0.4, 0, 0.2, 1);
}
.mobile-rail-overlay-enter-from,
.mobile-rail-overlay-leave-to {
  opacity: 0;
}
.mobile-rail-overlay-enter-from .mobile-rail-overlay-panel,
.mobile-rail-overlay-leave-to .mobile-rail-overlay-panel {
  transform: translateX(-100%);
}

/* ═══════════════════════════════════════════════════════════
   MOBILE MEMBER LIST OVERLAY
═══════════════════════════════════════════════════════════ */
.mobile-members-overlay {
  position: fixed;
  inset: 0;
  z-index: 9997;
  display: flex;
  justify-content: flex-end;
}
.mobile-members-panel {
  width: min(280px, 82vw);
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-sidebar, #1a1a24);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-left: 1px solid var(--border);
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.5);
  padding-top: env(safe-area-inset-top);
}
.mobile-members-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.mobile-members-slide-enter-active,
.mobile-members-slide-leave-active {
  transition: opacity 0.22s ease;
}
.mobile-members-slide-enter-active .mobile-members-panel,
.mobile-members-slide-leave-active .mobile-members-panel {
  transition: transform 0.26s cubic-bezier(0.4, 0, 0.2, 1);
}
.mobile-members-slide-enter-from,
.mobile-members-slide-leave-to {
  opacity: 0;
}
.mobile-members-slide-enter-from .mobile-members-panel,
.mobile-members-slide-leave-to .mobile-members-panel {
  transform: translateX(100%);
}

/* Empty state */
.pane-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
}
.pane-empty-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  max-width: 280px;
  text-align: center;
}
.pane-empty-icon { color: var(--text-muted); opacity: 0.6; }
.pane-empty-inner h3 { margin: 0; font-size: 20px; font-weight: 700; color: var(--text-primary); }
.pane-empty-inner p  { margin: 0; font-size: 14px; color: var(--text-muted); line-height: 1.5; }

/* Pane header */
.pane-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  background: var(--bg-header);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.pane-header-avatar-wrap { position: relative; flex-shrink: 0; }
.pane-header-avatar { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block; }
.pane-header-info { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.pane-header-name { font-size: 15px; font-weight: 700; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pane-header-username { font-size: 12px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pane-header-status { font-size: 12px; color: var(--text-muted); }
.pane-header-status.online { color: var(--online-green); }
.pane-header-actions { display: flex; gap: 2px; align-items: center; }

/* Active icon state */
.icon-btn.active-icon { color: var(--accent); background: var(--accent-dim); }

/* ─── More menu ──────────────────────────────────────────── */
.more-menu {
  position: fixed;
  background: color-mix(in srgb, #1c1c24 94%, transparent);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 5px;
  min-width: 190px;
  z-index: 9999;
  box-shadow: 0 12px 40px rgba(0,0,0,0.5);
}
.more-menu-enter-active, .more-menu-leave-active { transition: opacity 0.15s, transform 0.15s; }
.more-menu-enter-from, .more-menu-leave-to { opacity: 0; transform: translateY(-6px) scale(0.97); }

.more-menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  background: none;
  border: none;
  color: var(--text-secondary);
  font-size: 13.5px;
  padding: 9px 12px;
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
  transition: background 0.1s, color 0.1s;
}
.more-menu-item:hover { background: var(--bg-hover); color: var(--text-primary); }
.more-menu-item.danger { color: var(--danger); }
.more-menu-item.danger:hover { background: rgba(248,113,113,0.1); }
.more-menu-divider { height: 1px; background: var(--border); margin: 4px 0; }

/* ─── In-conversation search bar ─────────────────────────── */
.conv-search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  background: var(--bg-header);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.search-bar-enter-active, .search-bar-leave-active { transition: max-height 0.2s ease, opacity 0.2s; max-height: 60px; overflow: hidden; }
.search-bar-enter-from, .search-bar-leave-to { max-height: 0; opacity: 0; }

.conv-search-icon { color: var(--text-muted); flex-shrink: 0; }
.conv-search-input {
  flex: 1;
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-primary);
  font-size: 13.5px;
  padding: 6px 12px;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.conv-search-input::placeholder { color: var(--text-muted); }
.conv-search-input:focus { border-color: var(--accent-border); box-shadow: 0 0 0 2px var(--accent-dim); }

.search-match-info {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  flex-shrink: 0;
  min-width: 48px;
  text-align: center;
}
.search-nav-btns { display: flex; gap: 2px; flex-shrink: 0; }
.icon-btn.sm { padding: 4px; border-radius: 6px; }

/* Search match highlighting in messages */
/* Search match — !important to beat own/hover specificity */
.msg-row.search-match { background: rgba(250, 204, 21, 0.08) !important; }
.msg-row.search-match-active { background: rgba(250, 204, 21, 0.2) !important; }
.msg-row.search-match .msg-text,
.msg-row.search-match-active .msg-text { color: #fde68a; }

/* Messages area */
.messages-area {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 0 4px;
  scroll-behavior: smooth;
}
.messages-area { scrollbar-width: thin; scrollbar-color: var(--accent-border) transparent; }
.messages-area::-webkit-scrollbar { width: 4px; }
.messages-area::-webkit-scrollbar-track { background: transparent; }
.messages-area::-webkit-scrollbar-thumb { background: var(--accent-border); border-radius: 4px; }

/* Load more */
.load-more-row { text-align: center; padding: 8px 0; }

/* Date divider */
.date-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
}
.divider-line {
  flex: 1;
  height: 1px;
  background: var(--border);
}
.divider-label {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  padding: 3px 10px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 20px;
}

/* ─── Channel message slide-in animation ─────────────────── */
.channel-msg-list {
  display: contents;
}

.msg-slide-enter-active {
  animation: msgSlideIn 0.22s cubic-bezier(0.25, 0.46, 0.45, 0.94) both;
}

@keyframes msgSlideIn {
  from {
    opacity: 0;
    transform: translateX(-18px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

/* ─── Message row ─────────────────────────────────────────── */
.msg-row {
  display: flex;
  align-items: flex-start;
  padding: 2px 16px 2px 12px;
  position: relative;
  transition: background 0.1s;
}
.msg-row:hover { background: var(--bg-hover); }
.msg-row.grouped { padding-top: 1px; padding-bottom: 1px; }

/* Own message — flair mode (default): pill only, no row styling */
.msg-row.own { background: transparent; }
.msg-row.own:hover { background: var(--bg-hover); }

/* Own message — highlight mode: subtle tint */
.own-style-highlight .msg-row.own { background: var(--accent-dim); }
.own-style-highlight .msg-row.own:hover { background: color-mix(in srgb, var(--accent) 9%, transparent); }

/* "You" pill */
.you-pill {
  display: inline-flex;
  align-items: center;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  border-radius: 20px;
  padding: 1px 7px;
  line-height: 1.6;
  flex-shrink: 0;
}

/* Density message spacing */
/* ── Message row density ───────────────────────────────── */
/* compact */
.density-compact .msg-row { padding-top: 1px; padding-bottom: 1px; }
.density-compact .msg-row:not(.grouped) { padding-top: 6px; }
.density-compact .msg-avatar { width: 30px; height: 30px; }
.density-compact .msg-avatar-col { width: 34px; margin-right: 8px; }
.density-compact .msg-avatar-spacer { width: 30px; }
.density-compact .msg-sender-name { font-size: 13px; }
.density-compact .msg-text { font-size: 13.5px; line-height: 1.45; }
.density-compact .msg-timestamp { font-size: 10px; }

/* comfortable (default — no overrides needed, base styles apply) */

/* spacious */
.density-spacious .msg-row { padding-top: 3px; padding-bottom: 3px; }
.density-spacious .msg-row:not(.grouped) { padding-top: 14px; }
.density-spacious .msg-avatar { width: 42px; height: 42px; }
.density-spacious .msg-avatar-col { width: 46px; margin-right: 12px; }
.density-spacious .msg-avatar-spacer { width: 42px; }
.density-spacious .msg-sender-name { font-size: 15px; }
.density-spacious .msg-text { font-size: 15.5px; line-height: 1.65; }
.density-spacious .msg-timestamp { font-size: 12px; }
.density-spacious .msg-header { margin-bottom: 4px; }

/* Avatar column */
.msg-avatar-col {
  width: 40px;
  flex-shrink: 0;
  padding-top: 2px;
  margin-right: 10px;
  display: flex;
  align-items: flex-start;
  justify-content: center;
}
.msg-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
  box-shadow: 0 2px 8px rgba(0,0,0,0.3);
}
.msg-avatar-spacer {
  width: 36px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 2px;
}
.grouped-time {
  font-size: 10px;
  color: transparent;
  white-space: nowrap;
  transition: color 0.15s;
  line-height: 1;
}
.msg-row:hover .grouped-time { color: var(--text-muted); }

/* Content */
.msg-content { flex: 1; min-width: 0; }

.msg-header {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 2px;
}
.msg-sender-name {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.2;
}
.msg-timestamp {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 400;
}

.msg-text {
  font-size: 14.5px;
  color: var(--text-primary);
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
}
.msg-edited {
  font-size: 11px;
  color: var(--text-muted);
  font-style: italic;
}
.msg-deleted {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-muted);
  font-size: 13.5px;
  font-style: italic;
}

/* Reply quote */
.reply-quote {
  display: flex;
  align-items: stretch;
  gap: 10px;
  margin-bottom: 6px;
  cursor: pointer;
  max-width: 480px;
  padding: 7px 12px 7px 10px;
  background: rgba(255,255,255,0.06);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  transition: background 0.15s;
  overflow: hidden;
}
.reply-quote:hover { background: rgba(255,255,255,0.09); }
.reply-quote-bar {
  width: 3px;
  border-radius: 3px;
  flex-shrink: 0;
}
.reply-quote-body { display: flex; flex-direction: column; gap: 3px; min-width: 0; flex: 1; }
.reply-quote-sender { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
.reply-quote-text { font-size: 13px; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: 0.75; }

/* Images */
.msg-images { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.msg-image { max-width: 260px; max-height: 200px; border-radius: 10px; object-fit: cover; cursor: pointer; transition: opacity 0.15s, transform 0.15s; border: 1px solid var(--border); }
.msg-image:hover { opacity: 0.9; transform: scale(1.01); }

/* Reactions */
.msg-reactions { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px; }
.reaction-pill {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 3px 9px;
  font-size: 13px;
  cursor: pointer;
  color: var(--text-secondary);
  transition: background 0.15s, border-color 0.15s, transform 0.1s;
  display: flex;
  align-items: center;
  gap: 4px;
}
.reaction-pill:hover { background: var(--bg-hover); transform: scale(1.05); }
.reaction-pill.reacted { background: var(--accent-dim); border-color: var(--accent-border); color: var(--accent); }

/* Edit area */
.msg-edit-area { margin-top: 2px; }
.msg-edit-input {
  width: 100%;
  background: var(--bg-input);
  border: 1px solid var(--accent-border);
  border-radius: 8px;
  color: var(--text-primary);
  font-size: 14.5px;
  padding: 8px 12px;
  resize: none;
  outline: none;
  line-height: 1.5;
  box-shadow: 0 0 0 2px var(--accent-dim);
}
.msg-edit-actions { display: flex; gap: 8px; margin-top: 5px; }

/* Hover action bar */
.msg-actions-bar {
  position: absolute;
  right: 12px;
  top: -18px;
  display: flex;
  gap: 2px;
  background: var(--bg-sidebar);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  padding: 3px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s, transform 0.15s;
  transform: translateY(4px);
  z-index: 10;
  box-shadow: 0 4px 20px rgba(0,0,0,0.35);
}
.msg-row:hover .msg-actions-bar {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(0);
}
.msg-action-btn {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 5px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  transition: color 0.12s, background 0.12s;
}
.msg-action-btn:hover { color: var(--text-primary); background: var(--bg-hover); }

/* Typing indicator */
.typing-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 16px 8px 16px;
}
.typing-avatars {
  display: flex;
  align-items: center;
}
.typing-avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid;
  margin-left: -6px;
  flex-shrink: 0;
}
.typing-avatars .typing-avatar:first-child { margin-left: 0; }
.typing-content {
  display: flex;
  align-items: center;
  gap: 8px;
}
.typing-bubble {
  display: flex;
  gap: 4px;
  align-items: center;
  padding: 7px 12px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 14px;
  flex-shrink: 0;
}
.typing-label {
  font-size: 12px;
  color: var(--text-muted);
  font-style: italic;
  white-space: nowrap;
}
.dot {
  width: 5px; height: 5px;
  background: var(--text-muted);
  border-radius: 50%;
  animation: dmv3Bounce 1.3s ease-in-out infinite;
}
.dot:nth-child(2) { animation-delay: 0.18s; }
.dot:nth-child(3) { animation-delay: 0.36s; }
@keyframes dmv3Bounce {
  0%,60%,100% { transform: translateY(0); }
  30%          { transform: translateY(-4px); }
}
.typing-fade-enter-active, .typing-fade-leave-active { transition: opacity 0.2s, transform 0.2s; }
.typing-fade-enter-from, .typing-fade-leave-to { opacity: 0; transform: translateY(6px); }

/* Scroll FAB */
.scroll-fab {
  position: absolute;
  bottom: 80px;
  right: 18px;
  width: 38px;
  height: 38px;
  background: var(--bg-sidebar);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border-strong);
  border-radius: 50%;
  color: var(--text-primary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 20px rgba(0,0,0,0.4);
  transition: background 0.15s, transform 0.15s;
  z-index: 20;
}
.scroll-fab:hover { background: var(--bg-hover); transform: scale(1.05); }
.fab-badge {
  position: absolute;
  top: -6px; right: -6px;
  background: var(--accent);
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 8px;
  min-width: 16px;
  text-align: center;
  box-shadow: 0 0 8px var(--accent-dim);
}
.fab-enter-active, .fab-leave-active { transition: opacity 0.2s, transform 0.2s; }
.fab-enter-from, .fab-leave-to { opacity: 0; transform: translateY(8px) scale(0.9); }

/* Reply preview bar */
.reply-preview-bar {
  display: flex;
  align-items: stretch;
  background: var(--bg-header);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-top: 1px solid var(--border);
  flex-shrink: 0;
  overflow: hidden;
}
.reply-bar-accent { width: 3px; background: var(--accent); flex-shrink: 0; }
.reply-bar-content { flex: 1; padding: 8px 12px; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.reply-bar-to { font-size: 12px; color: var(--text-secondary); font-weight: 600; }
.reply-bar-text { font-size: 12px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: 0.8; }
.reply-cancel { padding: 0 14px; }

.slide-up-enter-active, .slide-up-leave-active { transition: max-height 0.2s ease, opacity 0.2s; max-height: 60px; }
.slide-up-enter-from, .slide-up-leave-to { max-height: 0; opacity: 0; }

/* Input area — now a flex column; padding lives in .msg-input-row */
.msg-input-area {
  display: flex;
  align-items: stretch;
  background: var(--bg-header);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-top: 1px solid var(--border);
  flex-shrink: 0;
}

.input-side-btn {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  transition: color 0.15s, background 0.15s;
}
.input-side-btn:hover { color: var(--accent); background: var(--accent-dim); }

.input-wrap {
  flex: 1;
  position: relative;
  display: flex;
  align-items: flex-end;
}
.msg-input {
  flex: 1;
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: 12px;
  color: var(--text-primary);
  font-size: 14.5px;
  padding: 9px 36px 9px 14px;
  resize: none;
  outline: none;
  line-height: 1.5;
  min-height: 42px;   /* exactly one line */
  max-height: 160px;  /* ~5 lines before scrolling */
  height: 42px;       /* start collapsed */
  overflow-y: auto;
  transition: border-color 0.18s, box-shadow 0.18s, background 0.18s, height 0.1s ease;
  font-family: inherit;
  display: block;
}
.msg-input::placeholder { color: var(--text-muted); }
.msg-input:focus {
  border-color: var(--accent-border);
  background: var(--bg-card);
  box-shadow: 0 0 0 3px var(--accent-dim);
}
/* Theme-aware scrollbar */
.msg-input::-webkit-scrollbar { width: 3px; }
.msg-input::-webkit-scrollbar-track { background: transparent; }
.msg-input::-webkit-scrollbar-thumb { background: var(--accent-border); border-radius: 3px; }
.msg-input { scrollbar-width: thin; scrollbar-color: var(--accent-border) transparent; }

.input-emoji-btn {
  position: absolute;
  right: 6px;
  bottom: 7px;
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  transition: color 0.15s;
}
.input-emoji-btn:hover { color: var(--accent); }

.send-btn {
  background: var(--accent);
  border: none;
  border-radius: 10px;
  color: #fff;
  cursor: pointer;
  padding: 9px 11px;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  transition: background 0.15s, transform 0.1s, opacity 0.15s;
  box-shadow: 0 2px 12px var(--accent-dim);
}
.send-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 80%, #000); transform: scale(1.04); }
.send-btn:disabled { background: var(--bg-hover); color: var(--text-muted); cursor: not-allowed; opacity: 0.6; box-shadow: none; }

/* ═══════════════════════════════════════════════════════════
   SHARED UTILITIES
═══════════════════════════════════════════════════════════ */
.icon-btn {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: color 0.15s, background 0.15s;
}
.icon-btn:hover { color: var(--text-primary); background: var(--bg-hover); }
.icon-btn.accent-hover:hover { color: var(--accent); background: var(--accent-dim); }
.icon-btn.dev-btn { color: #f97316; opacity: 0.6; }
.icon-btn.dev-btn:hover { color: #f97316; background: rgba(249,115,22,0.15); opacity: 1; }

.accent-btn {
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: 10px;
  padding: 10px 20px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s, transform 0.1s;
  box-shadow: 0 2px 12px var(--accent-dim);
}
.accent-btn:hover { background: color-mix(in srgb, var(--accent) 80%, #000); transform: scale(1.02); }
.accent-btn.sm { padding: 5px 12px; font-size: 13px; border-radius: 7px; }

.ghost-btn {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-secondary);
  font-size: 13px;
  padding: 6px 14px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.ghost-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
.ghost-btn.sm { padding: 4px 10px; font-size: 12px; border-radius: 6px; }

/* ═══════════════════════════════════════════════════════════
   CONTEXT MENU
═══════════════════════════════════════════════════════════ */
.ctx-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
}

/* ─── Discord-style Emoji Picker ─────────────────────────────────────────── */
.emoji-picker-popover {
  position: fixed;
  z-index: 9999;
  width: 352px;
  height: 420px;
  display: flex;
  flex-direction: column;
  background: #1e1f22;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  box-shadow: 0 8px 40px rgba(0,0,0,0.6);
  overflow: hidden;
  user-select: none;
}

/* Header: search */
.ep-header {
  padding: 12px 12px 8px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--border);
}
.ep-search-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #111214;
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 6px 10px;
}
.ep-search-icon { color: var(--text-muted); flex-shrink: 0; }
.ep-search {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  color: var(--text-primary);
  font-size: 13.5px;
  line-height: 1.4;
}
.ep-search::placeholder { color: var(--text-muted); }

/* Category tabs */
.ep-cats {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.ep-cats::-webkit-scrollbar { display: none; }
.ep-cat-btn {
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  padding: 5px 6px;
  border-radius: 6px;
  line-height: 1;
  transition: background 0.1s;
  flex-shrink: 0;
  opacity: 0.6;
}
.ep-cat-btn:hover { background: var(--bg-hover); opacity: 1; }
.ep-cat-btn.active { background: var(--accent-dim); opacity: 1; }

/* Emoji grid */
.ep-grid-wrap {
  flex: 1;
  overflow-y: auto;
  padding: 8px 8px 12px;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}
.ep-grid-wrap::-webkit-scrollbar { width: 6px; }
.ep-grid-wrap::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
.ep-cat-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 6px 4px 4px;
}
.ep-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 2px;
}
.ep-emoji-btn {
  background: none;
  border: none;
  font-size: 22px;
  cursor: pointer;
  padding: 4px 2px;
  border-radius: 6px;
  line-height: 1.2;
  text-align: center;
  transition: background 0.08s, transform 0.08s;
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ep-emoji-btn:hover { background: var(--bg-hover); transform: scale(1.2); }
.ep-empty {
  color: var(--text-muted);
  font-size: 13px;
  text-align: center;
  padding: 24px 16px;
}

.emoji-picker-enter-active, .emoji-picker-leave-active { transition: opacity 0.15s, transform 0.15s; }
.emoji-picker-enter-from, .emoji-picker-leave-to { opacity: 0; transform: scale(0.95) translateY(6px); }
.ctx-menu {
  position: fixed;
  background: color-mix(in srgb, #1c1c24 90%, transparent);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 5px;
  z-index: 9999;
  box-shadow: 0 12px 40px rgba(0,0,0,0.55);
  min-width: 160px;
  animation: ctxIn 0.12s ease;
}
@keyframes ctxIn {
  from { opacity: 0; transform: scale(0.95) translateY(-4px); }
  to   { opacity: 1; transform: scale(1) translateY(0); }
}
.ctx-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  background: none;
  border: none;
  color: var(--text-secondary);
  font-size: 13.5px;
  padding: 8px 12px;
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
  transition: background 0.1s, color 0.1s;
}
.ctx-item:hover { background: var(--bg-hover); color: var(--text-primary); }
.ctx-item.danger { color: var(--danger); }
.ctx-item.danger:hover { background: rgba(248,113,113,0.1); }
.ctx-divider { height: 1px; background: var(--border); margin: 4px 0; }

/* ═══════════════════════════════════════════════════════════
   IMAGE MODAL
═══════════════════════════════════════════════════════════ */
.image-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.88);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}
.image-modal-img { max-width: 90vw; max-height: 90vh; border-radius: 12px; object-fit: contain; box-shadow: 0 20px 60px rgba(0,0,0,0.6); }
.image-modal-close {
  position: absolute;
  top: 20px;
  right: 20px;
  background: rgba(0,0,0,0.5);
  border-radius: 50%;
  width: 40px; height: 40px;
  color: #fff;
}
.image-modal-close:hover { background: rgba(0,0,0,0.75); color: #fff; }

/* ═══════════════════════════════════════════════════════════
   MODALS
═══════════════════════════════════════════════════════════ */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9998;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.modal-box {
  background: color-mix(in srgb, #1c1c24 92%, transparent);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--border-strong);
  border-radius: 18px;
  width: 90vw;
  max-width: 400px;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(0,0,0,0.55);
  animation: modalIn 0.2s ease;
}
@keyframes modalIn {
  from { opacity: 0; transform: scale(0.96) translateY(8px); }
  to   { opacity: 1; transform: scale(1) translateY(0); }
}
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px;
  border-bottom: 1px solid var(--border);
}
.modal-header h3 { margin: 0; font-size: 16px; font-weight: 800; color: var(--text-primary); }
.modal-body { padding: 14px 18px 18px; }
.modal-search {
  width: 100%;
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: 10px;
  color: var(--text-primary);
  font-size: 14px;
  padding: 9px 13px;
  outline: none;
  margin-bottom: 12px;
  box-sizing: border-box;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.modal-search::placeholder { color: var(--text-muted); }
.modal-search:focus { border-color: var(--accent-border); box-shadow: 0 0 0 3px var(--accent-dim); }
.modal-friend-list { display: flex; flex-direction: column; gap: 3px; max-height: 320px; overflow-y: auto; }
.modal-friend-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.12s;
}
.modal-friend-row:hover { background: var(--bg-hover); }
.modal-friend-info { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }

/* ═══════════════════════════════════════════════════════════
   MODAL TRANSITION
═══════════════════════════════════════════════════════════ */
.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }

/* ═══════════════════════════════════════════════════════════
   SPACE SETTINGS MODAL
═══════════════════════════════════════════════════════════ */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.55);
  z-index: 9000;
  display: flex;
  align-items: center;
  justify-content: center;
}
.space-settings-modal {
  background: var(--bg-secondary, #1e1e2e);
  border: 1px solid var(--border-color, rgba(255,255,255,0.08));
  border-radius: 14px;
  width: 420px;
  max-width: 95vw;
  box-shadow: 0 16px 48px rgba(0,0,0,0.5);
  overflow: hidden;
}
.ssm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px;
  border-bottom: 1px solid var(--border-color, rgba(255,255,255,0.07));
}
.ssm-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary, #f0f0f0);
}
.ssm-body {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.ssm-section-label {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--text-muted, #888);
  margin-bottom: 10px;
}
.ssm-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.ssm-row-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}
.ssm-row-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary, #f0f0f0);
}
.ssm-row-desc {
  font-size: 12px;
  color: var(--text-muted, #888);
  line-height: 1.5;
}
.ssm-toggle {
  flex-shrink: 0;
  width: 42px;
  height: 24px;
  border-radius: 12px;
  background: rgba(255,255,255,0.1);
  border: none;
  cursor: pointer;
  position: relative;
  transition: background 0.2s;
  margin-top: 2px;
}
.ssm-toggle.on { background: var(--primary-color, #7c3aed); }
.ssm-toggle-knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.2s;
  box-shadow: 0 1px 4px rgba(0,0,0,0.3);
}
.ssm-toggle.on .ssm-toggle-knob { transform: translateX(18px); }

/* ═══════════════════════════════════════════════════════════
   NEW MESSAGE ANIMATION
═══════════════════════════════════════════════════════════ */
.msg-new { animation: msgPop 0.22s ease; }
@keyframes msgPop {
  from { opacity: 0; transform: translateY(5px); }
  to   { opacity: 1; transform: translateY(0); }
}

/* Reply jump highlight — flashes like Discord */
.msg-highlight {
  animation: msgHighlight 1.4s ease forwards;
}
@keyframes msgHighlight {
  0%   { background: color-mix(in srgb, var(--accent) 20%, transparent); }
  40%  { background: color-mix(in srgb, var(--accent) 14%, transparent); }
  100% { background: transparent; }
}

/* ═══════════════════════════════════════════════════════════
   DRAG-AND-DROP OVERLAY
═══════════════════════════════════════════════════════════ */
.drag-overlay {
  position: absolute;
  inset: 0;
  z-index: 50;
  background: rgba(0,0,0,0.72);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px dashed var(--accent-border);
  border-radius: 12px;
  pointer-events: none;
}
.drag-overlay-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  color: var(--accent);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.drag-overlay-enter-active, .drag-overlay-leave-active { transition: opacity 0.15s; }
.drag-overlay-enter-from, .drag-overlay-leave-to { opacity: 0; }

/* ═══════════════════════════════════════════════════════════
   INPUT AREA — RESTRUCTURED
═══════════════════════════════════════════════════════════ */
/* Wrap the whole input area in a column */
.msg-input-area {
  flex-direction: column;
  gap: 0;
  padding: 0;
}
.msg-input-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 10px 14px;
  padding-bottom: max(10px, env(safe-area-inset-bottom));
}
.msg-input-area.keyboard-open .msg-input-row { padding-bottom: 10px; }

/* ═══════════════════════════════════════════════════════════
   UPLOAD PROGRESS BAR
═══════════════════════════════════════════════════════════ */
.upload-progress-bar-wrap {
  position: relative;
  height: 28px;
  background: var(--bg-card);
  border-top: 1px solid var(--border);
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  padding: 0 14px;
}
.upload-progress-bar-fill {
  position: absolute;
  left: 0; top: 0; bottom: 0;
  background: linear-gradient(90deg, var(--accent) 0%, color-mix(in srgb, var(--accent) 70%, #fff) 100%);
  transition: width 0.2s ease;
  opacity: 0.35;
}
.upload-progress-label {
  position: relative;
  z-index: 1;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

/* ═══════════════════════════════════════════════════════════
   ATTACHMENT PREVIEW STRIP (above input)
═══════════════════════════════════════════════════════════ */
.attachment-preview-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 14px 6px;
  border-top: 1px solid var(--border);
  background: var(--bg-header);
  flex-shrink: 0;
}

.att-preview-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 6px 8px 6px 6px;
  max-width: 220px;
  transition: border-color 0.15s;
}
.att-preview-item:hover { border-color: var(--accent-border); }

/* Thumbnail containers */
.att-thumb {
  width: 48px;
  height: 48px;
  border-radius: 7px;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-input);
}
.att-thumb-image img,
.att-thumb-video video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.att-thumb-video {
  position: relative;
}
.att-thumb-video-icon {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0,0,0,0.45);
  color: #fff;
}
.att-thumb-audio {
  flex-direction: column;
  gap: 3px;
  background: rgba(168,85,247,0.12);
  color: var(--accent);
}
.att-audio-dur {
  font-size: 10px;
  font-weight: 700;
  color: var(--accent);
}
.att-thumb-file {
  background: rgba(255,255,255,0.06);
  color: var(--text-secondary);
}

/* File info */
.att-preview-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.att-preview-name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.att-preview-size {
  font-size: 11px;
  color: var(--text-muted);
}

/* Remove button */
.att-remove-btn {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 18px;
  height: 18px;
  background: #ef4444;
  border: none;
  border-radius: 50%;
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s, transform 0.1s;
  z-index: 2;
}
.att-remove-btn:hover { background: #dc2626; transform: scale(1.1); }

/* ═══════════════════════════════════════════════════════════
   MESSAGE ATTACHMENTS (rendered in chat)
═══════════════════════════════════════════════════════════ */
.msg-attachments {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
  max-width: 420px;
}

/* ── Image attachment ── */
.att-image-wrap {
  position: relative;
  display: inline-block;
  cursor: zoom-in;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--border);
  max-width: 360px;
  line-height: 0;
}
.att-image {
  display: block;
  max-width: 360px;
  max-height: 280px;
  width: 100%;
  height: auto;
  object-fit: cover;
  border-radius: 10px;
  transition: filter 0.15s;
}
.att-image-wrap:hover .att-image { filter: brightness(0.88); }
.att-image-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0,0,0,0);
  color: #fff;
  opacity: 0;
  transition: opacity 0.15s, background 0.15s;
  border-radius: 10px;
}
.att-image-wrap:hover .att-image-overlay {
  opacity: 1;
  background: rgba(0,0,0,0.28);
}

/* ── Video attachment ── */
.att-video-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 420px;
}
.att-video {
  display: block;
  width: 100%;
  max-width: 420px;
  max-height: 300px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: #000;
  outline: none;
}
.att-media-label {
  font-size: 11px;
  color: var(--text-muted);
  padding-left: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ── Audio attachment ── */
.att-audio-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px 14px;
  max-width: 380px;
  flex-wrap: wrap;
}
.att-audio-icon {
  color: var(--accent);
  flex-shrink: 0;
  display: flex;
  align-items: center;
}
.att-audio-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.att-audio-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.att-audio-size {
  font-size: 11px;
  color: var(--text-muted);
}
.att-audio-player {
  width: 100%;
  height: 32px;
  margin-top: 4px;
  accent-color: var(--accent);
  border-radius: 8px;
  outline: none;
}
/* Style the audio player in Webkit */
.att-audio-player::-webkit-media-controls-panel {
  background: var(--bg-input);
  border-radius: 8px;
}

/* ── Generic file attachment ── */
.att-file-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px 14px;
  max-width: 380px;
  text-decoration: none;
  color: inherit;
  transition: background 0.15s, border-color 0.15s;
  cursor: pointer;
}
.att-file-wrap:hover {
  background: var(--bg-hover);
  border-color: var(--accent-border);
}
.att-file-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background: var(--bg-input);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  flex-shrink: 0;
}
.att-file-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.att-file-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.att-file-size {
  font-size: 11.5px;
  color: var(--text-muted);
}
.att-file-download-icon {
  color: var(--text-muted);
  flex-shrink: 0;
  transition: color 0.15s;
}
.att-file-wrap:hover .att-file-download-icon { color: var(--accent); }

/* ═══════════════════════════════════════════════════════════
   CHANNEL SIDEBAR (server mode)
═══════════════════════════════════════════════════════════ */
.channel-sidebar {
  width: 240px;
}

.channel-section-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
  padding: 8px 12px 4px;
  flex-shrink: 0;
}

.channel-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
  color: var(--text-secondary);
  margin: 1px 4px;
}
.channel-row:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}
.channel-row.active {
  background: var(--bg-active);
  color: var(--accent);
  font-weight: 600;
}
.channel-hash {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-muted);
  flex-shrink: 0;
  line-height: 1;
}
.channel-row.active .channel-hash {
  color: var(--accent);
}
.channel-name {
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ─── Voice channel rows ──────────────────────────────────── */
.voice-channel-row { gap: 7px; }

.channel-voice-icon {
  color: var(--text-muted);
  flex-shrink: 0;
  transition: color 0.15s;
}
.channel-row.active .channel-voice-icon,
.voice-channel-row:hover .channel-voice-icon { color: #22c55e; }

.voice-presence-pips {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.voice-pip {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  object-fit: cover;
  border: 1.5px solid #22c55e;
}

.voice-pip-more {
  font-size: 10px;
  color: #22c55e;
  font-weight: 700;
  padding-left: 2px;
}

/* ═══════════════════════════════════════════════════════════
   CHANNEL CATEGORIES + DRAG-AND-DROP
═══════════════════════════════════════════════════════════ */
.channel-list-scroll {
  overflow-y: auto;
  overflow-x: hidden;
  flex: 1;
  scrollbar-width: thin;
  scrollbar-color: var(--accent-border) transparent;
}

.channel-category {
  margin-top: 4px;
}

/* Category header row */
.cat-header {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px 2px;
  cursor: pointer;
  user-select: none;
  color: var(--text-muted);
  border-radius: 6px;
  transition: background 0.1s, color 0.1s;
}
.cat-header:hover {
  background: var(--bg-hover);
  color: var(--text-secondary);
}
.cat-header:hover .cat-add-btn { opacity: 1; }

.cat-drag-handle {
  opacity: 0;
  cursor: grab;
  flex-shrink: 0;
  color: var(--text-muted);
  transition: opacity 0.1s;
}
.cat-header:hover .cat-drag-handle { opacity: 0.5; }
.cat-drag-handle:active { cursor: grabbing; }

.cat-collapse-arrow {
  flex-shrink: 0;
  transition: transform 0.18s;
  color: var(--text-muted);
}
.cat-collapse-arrow.collapsed { transform: rotate(-90deg); }

.cat-name {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cat-add-btn {
  opacity: 0;
  transition: opacity 0.1s, color 0.1s;
  background: none;
  border: none;
  padding: 2px 4px;
  cursor: pointer;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  border-radius: 4px;
  flex-shrink: 0;
}
.cat-add-btn:hover { color: var(--text-primary); }

/* Drag handle on channel rows */
.ch-drag-handle {
  opacity: 0;
  cursor: grab;
  flex-shrink: 0;
  color: var(--text-muted);
  transition: opacity 0.1s;
}
.channel-row:hover .ch-drag-handle { opacity: 0.4; }
.ch-drag-handle:active { cursor: grabbing; }

/* Drag ghost */
.drag-ghost {
  opacity: 0.4;
  background: var(--accent-dim) !important;
  border-radius: 8px;
}

/* Inline rename input */
.inline-rename-input {
  flex: 1;
  min-width: 0;
  background: var(--bg-input, rgba(255,255,255,0.08));
  border: 1px solid var(--accent);
  border-radius: 4px;
  color: var(--text-primary);
  font-size: 13px;
  padding: 2px 6px;
  outline: none;
}
.cat-rename-input {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

/* Context menu divider */
.channel-ctx-divider {
  height: 1px;
  background: var(--border);
  margin: 4px 0;
}
.channel-ctx-item.danger { color: var(--danger, #f87171); }
.channel-ctx-item.danger:hover { background: rgba(248,113,113,0.12); }

/* Uncategorized group — no top margin for the first group */
.uncategorized-channels { margin-top: 4px; }

/* ═══════════════════════════════════════════════════════════
   MEMBER LIST PANEL (right side, server mode)
═══════════════════════════════════════════════════════════ */
.member-list-panel {
  width: 240px;
  min-width: 240px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: rgba(0, 0, 0, 0.2);
  border-left: 1px solid var(--border);
  overflow: hidden;
}

/* Hide member list on narrow screens */
@media (max-width: 1100px) {
  .member-list-panel {
    display: none;
  }
}

.member-list-header {
  padding: 16px 14px 10px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--border);
}
.member-list-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.member-list-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 8px 8px;
  scrollbar-width: thin;
  scrollbar-color: var(--accent-border) transparent;
}
.member-list-scroll::-webkit-scrollbar { width: 3px; }
.member-list-scroll::-webkit-scrollbar-track { background: transparent; }
.member-list-scroll::-webkit-scrollbar-thumb { background: var(--accent-border); border-radius: 3px; }

.member-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 8px;
  cursor: default;
  transition: background 0.12s;
}
.member-row:hover {
  background: var(--bg-hover);
}

.member-avatar-wrap {
  position: relative;
  flex-shrink: 0;
}
.member-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}
.member-owner-crown {
  position: absolute;
  bottom: -4px;
  right: -4px;
  font-size: 12px;
  line-height: 1;
  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.6));
}

.member-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.member-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.member-username {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.member-role-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 1px;
}

.member-role-chip {
  font-size: 10px;
  font-weight: 700;
  color: var(--chip-color);
  background: color-mix(in srgb, var(--chip-color) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--chip-color) 30%, transparent);
  border-radius: 4px;
  padding: 1px 5px;
  white-space: nowrap;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.member-group-header {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--text-muted);
  padding: 8px 8px 4px;
  margin-top: 6px;
}

/* Manage Roles Modal */
.manage-roles-modal {
  background: #1a1825;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 16px;
  width: 340px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.6);
  overflow: hidden;
}

.manage-roles-member-name {
  font-size: 12px;
  color: #64748b;
  margin: 2px 0 0;
}

.manage-roles-body {
  padding: 8px 8px 12px;
  max-height: 360px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(168,85,247,0.2) transparent;
}

.manage-roles-empty {
  font-size: 13px;
  color: #4b5563;
  text-align: center;
  padding: 20px 16px;
}

.manage-role-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 9px;
  cursor: pointer;
  transition: background 0.12s;
}
.manage-role-row:hover { background: rgba(255,255,255,0.05); }

.manage-role-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
}

.manage-role-name {
  flex: 1;
  font-size: 13.5px;
  font-weight: 600;
}

.manage-role-check {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 2px solid rgba(255,255,255,0.15);
  background: rgba(255,255,255,0.04);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: background 0.15s, border-color 0.15s;
  color: #fff;
}
.manage-role-check.active {
  background: #a855f7;
  border-color: #a855f7;
}

/* ═══════════════════════════════════════════════════════════
   USER STATUS DOTS
═══════════════════════════════════════════════════════════ */
.member-status-dot {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid var(--bg-sidebar, #13121a);
  background: #4b5563;
  z-index: 1;
}
.member-status-dot.online  { background: #22c55e; }
.member-status-dot.idle    { background: #f59e0b; }
.member-status-dot.offline { background: #4b5563; }

/* ═══════════════════════════════════════════════════════════
   PINNED MESSAGES PANEL
═══════════════════════════════════════════════════════════ */
.pins-panel {
  position: absolute;
  top: 57px;
  right: 0;
  width: 340px;
  max-height: calc(100% - 57px);
  background: #1a1825;
  border-left: 1px solid rgba(255,255,255,0.07);
  display: flex;
  flex-direction: column;
  z-index: 200;
  overflow: hidden;
}

.pins-panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  font-size: 14px;
  font-weight: 700;
  color: #f1f5f9;
  border-bottom: 1px solid rgba(255,255,255,0.07);
  flex-shrink: 0;
}
.pins-panel-header span { flex: 1; }

.pins-panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  scrollbar-width: thin;
  scrollbar-color: rgba(168,85,247,0.2) transparent;
}

.pins-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  color: #4b5563;
  font-size: 13px;
  text-align: center;
  gap: 4px;
}

.pin-card {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 8px;
}

.pin-card-header {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 6px;
}

.pin-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.pin-sender {
  font-size: 13px;
  font-weight: 700;
  color: #f1f5f9;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pin-date {
  font-size: 11px;
  color: #4b5563;
  flex-shrink: 0;
}

.pin-unpin-btn {
  color: #4b5563;
  flex-shrink: 0;
}
.pin-unpin-btn:hover { color: #f87171; }

.pin-text {
  font-size: 13px;
  color: #cbd5e1;
  line-height: 1.45;
  word-break: break-word;
}

.pins-slide-enter-active,
.pins-slide-leave-active {
  transition: transform 0.22s cubic-bezier(.4,0,.2,1), opacity 0.22s;
}
.pins-slide-enter-from,
.pins-slide-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

/* Badge on pin button */
.header-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  background: #a855f7;
  color: #fff;
  font-size: 9px;
  font-weight: 800;
  min-width: 14px;
  height: 14px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 3px;
  pointer-events: none;
}
.icon-btn { position: relative; }

/* ═══════════════════════════════════════════════════════════
   INVITE MODAL
═══════════════════════════════════════════════════════════ */
.invite-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.72);
  backdrop-filter: blur(6px);
  z-index: 9200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.invite-modal {
  background: #1a1825;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 18px;
  padding: 26px;
  width: 100%;
  max-width: 480px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.65);
}

.invite-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}

.invite-modal-title {
  font-size: 20px;
  font-weight: 800;
  color: #f1f5f9;
  margin: 0 0 4px;
}

.invite-modal-sub {
  font-size: 13px;
  color: #64748b;
  margin: 0;
}

.invite-gen-row {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}

.invite-option-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.invite-opt-label {
  font-size: 10px;
  font-weight: 700;
  color: #64748b;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.invite-select {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 8px;
  color: #f1f5f9;
  font-size: 13px;
  padding: 7px 10px;
  outline: none;
  cursor: pointer;
}

.invite-gen-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #a855f7;
  border: none;
  border-radius: 9px;
  color: #fff;
  font-size: 13.5px;
  font-weight: 700;
  padding: 9px 18px;
  cursor: pointer;
  transition: opacity 0.15s;
  white-space: nowrap;
  margin-left: auto;
}
.invite-gen-btn:hover:not(:disabled) { opacity: 0.88; }
.invite-gen-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.invite-links-label {
  font-size: 10px;
  font-weight: 700;
  color: #64748b;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  margin-bottom: 10px;
}

.invite-links-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.invite-link-row {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 10px;
  padding: 10px 12px;
}

.invite-link-info { flex: 1; min-width: 0; }

.invite-link-code {
  font-size: 12.5px;
  font-family: monospace;
  color: #a855f7;
  font-weight: 600;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.invite-link-meta {
  font-size: 11px;
  color: #4b5563;
  display: block;
  margin-top: 2px;
}

.invite-link-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.invite-copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(168,85,247,0.12);
  border: 1px solid rgba(168,85,247,0.3);
  border-radius: 7px;
  color: #a855f7;
  font-size: 12px;
  font-weight: 700;
  padding: 5px 10px;
  cursor: pointer;
  transition: background 0.15s;
  white-space: nowrap;
}
.invite-copy-btn:hover { background: rgba(168,85,247,0.22); }

.invite-revoke-btn { color: #4b5563; }
.invite-revoke-btn:hover { color: #f87171; }

.invite-links-empty {
  font-size: 13px;
  color: #4b5563;
  text-align: center;
  padding: 16px 0;
}

/* ═══════════════════════════════════════════════════════════
   CHANNEL WELCOME (empty channel state)
═══════════════════════════════════════════════════════════ */
.channel-welcome {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 40px 24px 24px;
  gap: 8px;
}
.channel-welcome-hash {
  font-size: 64px;
  font-weight: 900;
  color: var(--text-muted);
  line-height: 1;
  opacity: 0.4;
}
.channel-welcome-name {
  font-size: 28px;
  font-weight: 800;
  color: var(--text-primary);
  margin: 0;
}
.channel-welcome-sub {
  font-size: 14px;
  color: var(--text-secondary);
  margin: 0;
  line-height: 1.5;
}

/* ═══════════════════════════════════════════════════════════
   CHANNEL CONTEXT MENU  (teleported → :global needed)
═══════════════════════════════════════════════════════════ */
:global(.channel-ctx-menu) {
  position: fixed;
  z-index: 9999;
  min-width: 200px;
  background: #1e1c24;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 10px;
  padding: 4px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.3);
  animation: channel-ctx-pop 0.1s ease;
}

@keyframes channel-ctx-pop {
  from { opacity: 0; transform: scale(0.95); }
  to   { opacity: 1; transform: scale(1); }
}

:global(.channel-ctx-item) {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 12px;
  border-radius: 7px;
  background: none;
  border: none;
  color: #94a3b8;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.1s, color 0.1s;
  text-align: left;
}
:global(.channel-ctx-item:hover) {
  background: rgba(168, 85, 247, 0.12);
  color: #a855f7;
}
:global(.channel-ctx-item svg) {
  flex-shrink: 0;
  opacity: 0.8;
}

/* ═══════════════════════════════════════════════════════════
   CREATE CHANNEL MODAL  (teleported → :global needed)
═══════════════════════════════════════════════════════════ */
:global(.channel-modal-backdrop) {
  position: fixed;
  inset: 0;
  z-index: 9998;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

:global(.create-channel-modal) {
  background: #1a1820;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 16px;
  width: 440px;
  max-width: calc(100vw - 32px);
  box-shadow: 0 24px 64px rgba(0,0,0,0.7);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

:global(.create-channel-header) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 20px 0;
}

:global(.create-channel-title) {
  font-size: 18px;
  font-weight: 700;
  color: #f1f5f9;
  margin: 0;
}

:global(.create-channel-body) {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

:global(.create-channel-label) {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #4b5563;
}

:global(.create-channel-input-wrap) {
  display: flex;
  align-items: center;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 8px;
  padding: 0 12px;
  transition: border-color 0.15s;
}
:global(.create-channel-input-wrap:focus-within) {
  border-color: rgba(168, 85, 247, 0.6);
}

:global(.create-channel-hash) {
  font-size: 18px;
  font-weight: 700;
  color: #4b5563;
  margin-right: 6px;
  flex-shrink: 0;
  line-height: 1;
}

:global(.create-channel-input) {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  color: #f1f5f9;
  font-size: 14px;
  padding: 10px 0;
  font-family: inherit;
}
:global(.create-channel-input::placeholder) {
  color: #4b5563;
}

:global(.create-channel-hint) {
  font-size: 12px;
  color: #4b5563;
  margin: 0;
}

:global(.create-channel-footer) {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 20px;
  border-top: 1px solid rgba(255,255,255,0.07);
  background: rgba(0,0,0,0.15);
}

/* modal-fade transition */
:global(.modal-fade-enter-active),
:global(.modal-fade-leave-active) {
  transition: opacity 0.18s ease;
}
:global(.modal-fade-enter-from),
:global(.modal-fade-leave-to) {
  opacity: 0;
}
:global(.modal-fade-enter-active .create-channel-modal),
:global(.modal-fade-leave-active .create-channel-modal) {
  transition: transform 0.18s ease, opacity 0.18s ease;
}
:global(.modal-fade-enter-from .create-channel-modal),
:global(.modal-fade-leave-to .create-channel-modal) {
  transform: scale(0.95) translateY(-8px);
  opacity: 0;
}

/* Shared button styles inside teleported modals */
:global(.create-channel-modal .icon-btn) {
  background: none;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: color 0.15s, background 0.15s;
}
:global(.create-channel-modal .icon-btn:hover) {
  color: #f1f5f9;
  background: rgba(255,255,255,0.05);
}
:global(.create-channel-modal .accent-btn) {
  background: #a855f7;
  color: #fff;
  border: none;
  border-radius: 10px;
  padding: 10px 20px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s, transform 0.1s;
  box-shadow: 0 2px 12px rgba(168,85,247,0.12);
}
:global(.create-channel-modal .accent-btn:hover:not(:disabled)) {
  background: #9333ea;
  transform: scale(1.02);
}
:global(.create-channel-modal .accent-btn:disabled) {
  opacity: 0.45;
  cursor: not-allowed;
  transform: none;
}
:global(.create-channel-modal .ghost-btn) {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 8px;
  color: #94a3b8;
  font-size: 13px;
  padding: 6px 14px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
:global(.create-channel-modal .ghost-btn:hover) {
  background: rgba(255,255,255,0.08);
  color: #f1f5f9;
}

/* ── Explore Servers Panel ── */
.explore-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.7);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9000;
  padding: 16px;
}
.explore-box {
  background: #1a1825;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 16px;
  width: 100%;
  max-width: 560px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(0,0,0,0.6);
}
.explore-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 24px 24px 16px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
  flex-shrink: 0;
}
.explore-title {
  font-size: 18px;
  font-weight: 700;
  color: #f1f5f9;
  margin: 0 0 4px;
}
.explore-sub {
  font-size: 13px;
  color: #64748b;
  margin: 0;
}
.explore-close {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: color 0.15s, background 0.15s;
}
.explore-close:hover { color: #f1f5f9; background: rgba(255,255,255,0.08); }

.explore-empty {
  padding: 48px 24px;
  text-align: center;
  color: #4b5563;
  font-size: 14px;
}

.explore-grid {
  overflow-y: auto;
  padding: 12px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.explore-grid::-webkit-scrollbar { width: 4px; }
.explore-grid::-webkit-scrollbar-track { background: transparent; }
.explore-grid::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }

.explore-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 12px;
  transition: background 0.15s;
}
.explore-card:hover { background: rgba(255,255,255,0.07); }

.explore-card-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(168,85,247,0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}
.explore-icon-img { width: 100%; height: 100%; object-fit: cover; }
.explore-icon-emoji { font-size: 22px; line-height: 1; }
.explore-icon-initials { font-size: 14px; font-weight: 700; color: #a78bfa; }

.explore-card-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.explore-card-name {
  font-size: 14px;
  font-weight: 600;
  color: #f1f5f9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.explore-card-members {
  font-size: 12px;
  color: #64748b;
}

.explore-join-btn {
  padding: 7px 18px;
  border-radius: 8px;
  border: none;
  background: #a855f7;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, opacity 0.15s;
  flex-shrink: 0;
  min-width: 62px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.explore-join-btn:hover:not(:disabled) { background: #9333ea; }
.explore-join-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.explore-joined-badge {
  padding: 7px 14px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.12);
  background: transparent;
  color: #4ade80;
  font-size: 13px;
  font-weight: 600;
  cursor: default;
  flex-shrink: 0;
}

.explore-spinner {
  width: 13px; height: 13px;
  border: 2px solid rgba(255,255,255,0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: explore-spin 0.7s linear infinite;
  display: inline-block;
}
@keyframes explore-spin { to { transform: rotate(360deg); } }

/* ═══════════════════════════════════════════════════════════
   SIDEBAR FRIENDS BUTTON (replaces old sidebar tabs)
═══════════════════════════════════════════════════════════ */
.sidebar-friends-btn-wrap {
  padding: 6px 8px 2px;
  flex-shrink: 0;
}
.sidebar-friends-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  background: none;
  border: none;
  border-radius: 6px;
  color: var(--text-secondary);
  font-size: 13.5px;
  font-weight: 500;
  padding: 7px 10px;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
  text-align: left;
  position: relative;
}
.sidebar-friends-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
.sidebar-friends-btn.active { background: var(--bg-active); color: var(--text-primary); }
.sidebar-friends-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #f87171;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  border-radius: 10px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  margin-left: auto;
}
.sidebar-dm-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.06em;
  padding: 8px 12px 4px;
  flex-shrink: 0;
}

/* ═══════════════════════════════════════════════════════════
   FRIENDS FULL-PANE (right pane, like Discord)
═══════════════════════════════════════════════════════════ */
.friends-pane {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

/* Header bar with title + sub-tabs (mirrors Discord's top bar) */
.friends-pane-header {
  display: flex;
  align-items: center;
  gap: 0;
  padding: 0 16px;
  height: 48px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
  background: var(--bg-pane);
}
.friends-pane-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
  padding-right: 12px;
  margin-right: 4px;
  border-right: 1px solid var(--border);
}
.friends-pane-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  padding-left: 8px;
  flex: 1;
}
.friends-pane-tab {
  position: relative;
  background: none;
  border: none;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
  padding: 5px 10px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
  white-space: nowrap;
}
.friends-pane-tab:hover { background: var(--bg-hover); color: var(--text-primary); }
.friends-pane-tab.active { background: var(--bg-active); color: var(--text-primary); font-weight: 600; }
.friends-pane-tab.add-friend-tab.active { background: var(--accent-dim); color: var(--accent); }
.friends-pane-tab-divider {
  width: 1px;
  height: 20px;
  background: var(--border);
  margin: 0 6px;
}
.friends-pane-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #f87171;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  border-radius: 10px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  margin-left: 4px;
  vertical-align: middle;
}

/* Scrollable body */
.friends-pane-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0 16px;
}
.friends-pane-section-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.06em;
  padding: 12px 20px 6px;
}

/* Larger empty state for the full pane */
.friends-pane-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 80px 32px 40px;
  color: var(--text-muted);
  text-align: center;
}
.friends-pane-empty p {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
}
.friends-pane-empty span { font-size: 13px; }

/* Friend rows are wider in the full pane */
.friends-pane-body .friend-row {
  margin: 0 8px;
  padding: 10px 14px;
  border-radius: 8px;
  border-top: 1px solid var(--border);
}
.friends-pane-body .friend-row:first-of-type { border-top: none; }
.friends-pane-body .friend-avatar { width: 40px; height: 40px; }
.friends-pane-body .friend-status-dot {
  width: 12px; height: 12px;
  border: 2px solid var(--bg-pane);
}
.friends-pane-body .friend-name { font-size: 14px; }
.friends-pane-body .friend-action-btn { width: 34px; height: 34px; }

/* Add Friend sub-page */
.add-friend-page {
  padding: 32px 24px !important;
}
.add-friend-page-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 6px;
}
.add-friend-page-sub {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0 0 16px;
}
.add-friend-page-input-wrap {
  display: flex;
  gap: 8px;
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 4px 4px 4px 12px;
  transition: border-color 0.15s;
}
.add-friend-page-input-wrap:focus-within { border-color: var(--accent-border); }
.add-friend-page-input {
  flex: 1;
  background: none;
  border: none;
  color: var(--text-primary);
  font-size: 14px;
  padding: 8px 0;
  outline: none;
}
.add-friend-page-input::placeholder { color: var(--text-muted); }
.add-friend-page-btn {
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: opacity 0.15s;
  flex-shrink: 0;
}
.add-friend-page-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.add-friend-page-btn:not(:disabled):hover { opacity: 0.85; }
.add-friend-page-status {
  font-size: 12px;
  margin-top: 10px;
  padding: 6px 10px;
  border-radius: 6px;
  display: inline-block;
}
.add-friend-page-status.success { color: #4ade80; background: rgba(74,222,128,0.1); }
.add-friend-page-status.error   { color: #f87171; background: rgba(248,113,113,0.1); }

/* ═══════════════════════════════════════════════════════════
   FRIENDS PANEL (kept for any legacy usage)
═══════════════════════════════════════════════════════════ */
.friends-panel {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

/* Add Friend input */
.add-friend-wrap {
  padding: 10px 12px 8px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--border);
}
.add-friend-input-row {
  display: flex;
  gap: 6px;
}
.add-friend-input {
  flex: 1;
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-primary);
  font-size: 13px;
  padding: 7px 10px;
  outline: none;
  transition: border-color 0.15s;
}
.add-friend-input::placeholder { color: var(--text-muted); }
.add-friend-input:focus { border-color: var(--accent-border); }
.add-friend-btn {
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 7px 14px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s;
  white-space: nowrap;
}
.add-friend-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.add-friend-btn:not(:disabled):hover { opacity: 0.85; }
.add-friend-status {
  font-size: 12px;
  margin-top: 5px;
  padding: 4px 6px;
  border-radius: 6px;
}
.add-friend-status.success { color: #4ade80; background: rgba(74,222,128,0.1); }
.add-friend-status.error   { color: #f87171; background: rgba(248,113,113,0.1); }

/* Sub-tabs */
.friends-subtabs {
  display: flex;
  gap: 2px;
  padding: 8px 10px 4px;
  flex-shrink: 0;
}
.friends-subtab {
  position: relative;
  background: none;
  border: none;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  padding: 5px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
  white-space: nowrap;
}
.friends-subtab:hover { background: var(--bg-hover); color: var(--text-primary); }
.friends-subtab.active { background: var(--bg-active); color: var(--accent); }
.subtab-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #f87171;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  border-radius: 10px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  margin-left: 4px;
  vertical-align: middle;
}

/* Friends list scroll area */
.friends-list-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0 8px;
}
.friends-section-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.06em;
  padding: 8px 14px 4px;
}

/* Friend row */
.friend-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 12px;
  border-radius: 8px;
  margin: 0 6px;
  cursor: default;
  transition: background 0.12s;
}
.friend-row:hover { background: var(--bg-hover); }
.friend-row:hover .friend-actions { opacity: 1; }

.friend-avatar-wrap {
  position: relative;
  flex-shrink: 0;
}
.friend-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}
.friend-avatar.blocked-avatar { filter: grayscale(1) opacity(0.5); }
.friend-status-dot {
  position: absolute;
  bottom: 0; right: 0;
  width: 10px; height: 10px;
  border-radius: 50%;
  border: 2px solid var(--bg-sidebar);
  background: var(--text-muted);
}
.friend-status-dot.online { background: #22c55e; }

.friend-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.friend-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.friend-username {
  font-size: 11.5px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.blocked-label { color: #f87171; }

.friend-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.12s;
  flex-shrink: 0;
}
.friend-action-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  background: var(--bg-card);
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.12s, color 0.12s;
}
.friend-action-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
.friend-action-btn.accept-btn { color: #4ade80; }
.friend-action-btn.accept-btn:hover { background: rgba(74,222,128,0.15); color: #4ade80; }
.friend-action-btn.decline-btn { color: #f87171; }
.friend-action-btn.decline-btn:hover { background: rgba(248,113,113,0.15); color: #f87171; }
.friend-action-btn.unblock-btn {
  width: auto;
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--bg-card);
}
.friend-action-btn.unblock-btn:hover { background: var(--bg-hover); color: var(--text-primary); }

/* Pending row */
.pending-row .friend-actions { opacity: 1; }

/* Empty state */
.friends-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 32px 16px;
  color: var(--text-muted);
  text-align: center;
}
.friends-empty p { font-size: 13px; margin: 0; }

/* ═══════════════════════════════════════════════════════════
   USER CONTEXT MENU
═══════════════════════════════════════════════════════════ */
/* ═══════════════════════════════════════════════════════════
   USER PROFILE CARD (hover card)
═══════════════════════════════════════════════════════════ */
.user-profile-card {
  position: fixed;
  z-index: 9999;
  width: 260px;
  background: var(--bg-secondary, #1e1e2e);
  border: 1px solid var(--border-color, rgba(255,255,255,0.08));
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.5);
  overflow: hidden;
  animation: ctx-pop 0.12s ease;
}
.upc-banner {
  position: relative;
  height: 64px;
}
.upc-banner-bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, var(--primary-color, #7c3aed) 0%, var(--accent-color, #ec4899) 100%);
  opacity: 0.7;
}
.upc-avatar {
  position: absolute;
  bottom: -22px;
  left: 16px;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 3px solid var(--bg-secondary, #1e1e2e);
  object-fit: cover;
}
.upc-body {
  padding: 28px 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.upc-names {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.upc-display-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary, #f0f0f0);
  line-height: 1.2;
}
.upc-username {
  font-size: 12px;
  color: var(--text-muted, #888);
}
.upc-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  min-height: 20px;
}
.upc-badge-loading {
  font-size: 11px;
  color: var(--text-muted, #888);
  font-style: italic;
}
.upc-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 20px;
  line-height: 1;
}
.upc-badge-verified {
  background: rgba(16, 185, 129, 0.15);
  color: #10b981;
  border: 1px solid rgba(16, 185, 129, 0.3);
}
.upc-badge-karma {
  background: rgba(251, 191, 36, 0.12);
  color: #f59e0b;
  border: 1px solid rgba(251, 191, 36, 0.25);
}
.upc-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--text-muted, #888);
}
.upc-divider {
  height: 1px;
  background: var(--border-color, rgba(255,255,255,0.07));
  margin: 2px 0;
}
.upc-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.upc-action-btn {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 7px 10px;
  border-radius: 7px;
  border: 1px solid var(--border-color, rgba(255,255,255,0.08));
  background: transparent;
  color: var(--text-primary, #f0f0f0);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.12s;
  text-align: left;
}
.upc-action-btn:hover:not(:disabled) { background: rgba(255,255,255,0.06); }
.upc-action-btn.primary {
  background: var(--primary-color, #7c3aed);
  border-color: transparent;
  color: #fff;
}
.upc-action-btn.primary:hover { filter: brightness(1.1); }
.upc-action-btn.danger { color: #f87171; border-color: rgba(248,113,113,0.2); }
.upc-action-btn.cfc-connect {
  color: var(--text-muted, #888);
  border-style: dashed;
  cursor: not-allowed;
  opacity: 0.6;
}
.upc-danger {
  display: flex;
  justify-content: flex-end;
}
.upc-text-btn {
  background: none;
  border: none;
  font-size: 11.5px;
  color: var(--text-muted, #888);
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 4px;
}
.upc-text-btn:hover { color: var(--text-primary, #f0f0f0); }
.upc-text-btn.danger { color: #f87171; }
.upc-text-btn.danger:hover { color: #fca5a5; }

/* ═══════════════════════════════════════════════════════════
   BLOCKED MESSAGE PLACEHOLDER
═══════════════════════════════════════════════════════════ */
.msg-blocked {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-muted);
  font-style: italic;
  padding: 2px 0;
}
.msg-blocked svg { flex-shrink: 0; color: #f87171; opacity: 0.7; }
.msg-blocked-show {
  background: none;
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--text-secondary);
  font-size: 11px;
  padding: 1px 7px;
  cursor: pointer;
  margin-left: 4px;
  transition: background 0.12s, color 0.12s;
}
.msg-blocked-show:hover { background: var(--bg-hover); color: var(--text-primary); }

/* Clickable avatar in chat */
.msg-avatar-clickable {
  cursor: pointer;
  transition: opacity 0.12s, transform 0.12s;
}
.msg-avatar-clickable:hover {
  opacity: 0.85;
  transform: scale(1.06);
}
</style>
