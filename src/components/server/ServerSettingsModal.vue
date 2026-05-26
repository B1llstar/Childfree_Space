<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="modelValue" class="settings-backdrop" @click.self="$emit('update:modelValue', false)">
        <div class="settings-modal">

          <!-- Sidebar tabs -->
          <nav class="settings-nav">
            <div class="settings-server-name">{{ server?.name }}</div>
            <button
              v-for="tab in tabs"
              :key="tab.id"
              class="settings-tab"
              :class="{ active: activeTab === tab.id }"
              @click="activeTab = tab.id"
            >
              <span class="tab-icon">{{ tab.icon }}</span>
              {{ tab.label }}
            </button>
            <div class="settings-nav-spacer"></div>
            <button class="settings-close-btn" @click="$emit('update:modelValue', false)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              Close
            </button>
          </nav>

          <!-- Tab content -->
          <div class="settings-content">

            <!-- ── Overview ── -->
            <div v-if="activeTab === 'overview'" class="settings-pane">
              <h2 class="pane-title">Server Overview</h2>
              <div class="stat-grid">
                <div class="stat-card">
                  <div class="stat-value">{{ memberCount }}</div>
                  <div class="stat-label">Members</div>
                </div>
                <div class="stat-card">
                  <div class="stat-value">{{ channelCount }}</div>
                  <div class="stat-label">Channels</div>
                </div>
                <div class="stat-card">
                  <div class="stat-value">{{ banCount }}</div>
                  <div class="stat-label">Bans</div>
                </div>
                <div class="stat-card">
                  <div class="stat-value">{{ slowMode === 0 ? 'Off' : slowMode + 's' }}</div>
                  <div class="stat-label">Slow Mode</div>
                </div>
              </div>

              <div class="section-label">Server Visibility</div>
              <p class="section-desc">Public servers appear in the Explore list so anyone can join.</p>
              <div class="visibility-toggle">
                <button
                  class="vis-btn"
                  :class="{ active: serverVisibility === 'private' }"
                  :disabled="visibilityLoading"
                  @click="applyVisibility('private')"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  Private
                </button>
                <button
                  class="vis-btn"
                  :class="{ active: serverVisibility === 'public' }"
                  :disabled="visibilityLoading"
                  @click="applyVisibility('public')"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                  Public
                </button>
              </div>
              <p v-if="visibilitySaved" class="vis-saved">Visibility updated.</p>

              <div class="section-label">Slow Mode</div>
              <p class="section-desc">Limit how often users can send messages in this server.</p>
              <div class="slowmode-options">
                <button
                  v-for="opt in slowModeOptions"
                  :key="opt.value"
                  class="sm-btn"
                  :class="{ active: slowMode === opt.value }"
                  :disabled="slowModeLoading"
                  @click="applySlowMode(opt.value)"
                >{{ opt.label }}</button>
              </div>
            </div>

            <!-- ── Roles ── -->
            <div v-if="activeTab === 'roles'" class="settings-pane roles-pane">
              <h2 class="pane-title">Roles</h2>
              <p class="section-desc">Use roles to group members and grant permissions. The highest role in the list wins.</p>

              <div class="roles-layout">

                <!-- Left: role list -->
                <div class="roles-list-col">
                  <div class="roles-list">
                    <!-- @everyone pseudo-role -->
                    <div
                      class="role-row"
                      :class="{ active: selectedRoleId === '__everyone__' }"
                      @click="selectedRoleId = '__everyone__'"
                    >
                      <span class="role-dot" style="background:#64748b"></span>
                      <span class="role-name">@everyone</span>
                      <span class="role-member-count">{{ memberCount }}</span>
                    </div>

                    <div
                      v-for="role in roles"
                      :key="role.id"
                      class="role-row"
                      :class="{ active: selectedRoleId === role.id }"
                      @click="selectedRoleId = role.id"
                    >
                      <span class="role-dot" :style="{ background: role.color || '#64748b' }"></span>
                      <span class="role-name" :style="{ color: role.color || '#f1f5f9' }">{{ role.name }}</span>
                      <span class="role-member-count">{{ memberCountForRole(role.id) }}</span>
                    </div>
                  </div>

                  <button class="create-role-btn" @click="openCreateRole">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    Create Role
                  </button>
                </div>

                <!-- Right: role editor -->
                <div class="roles-editor-col">

                  <!-- @everyone editor -->
                  <div v-if="selectedRoleId === '__everyone__'" class="role-editor">
                    <div class="role-editor-header">
                      <span class="role-editor-name">@everyone</span>
                      <p class="role-editor-desc">Default permissions for all members. These apply unless overridden by a more specific role.</p>
                    </div>
                    <div class="perm-section-label">PERMISSIONS</div>
                    <div class="perm-list">
                      <div v-for="(meta, key) in PERMISSION_LABELS" :key="key" class="perm-row">
                        <div class="perm-info">
                          <div class="perm-name">{{ meta.label }}</div>
                          <div class="perm-desc">{{ meta.desc }}</div>
                        </div>
                        <button
                          class="perm-toggle"
                          :class="{ on: everyonePerms[key] }"
                          @click="toggleEveryonePerm(key)"
                        >
                          <span class="perm-toggle-knob"></span>
                        </button>
                      </div>
                    </div>
                    <div class="role-editor-actions">
                      <button class="save-role-btn" :disabled="savingPerms" @click="saveEveryonePerms">
                        <span v-if="savingPerms" class="spinner"></span>
                        {{ savingPerms ? 'Saving…' : 'Save Changes' }}
                      </button>
                      <span v-if="permsSaved" class="perms-saved-msg">Saved!</span>
                    </div>
                  </div>

                  <!-- Named role editor -->
                  <div v-else-if="editingRole" class="role-editor">
                    <div class="role-editor-header">
                      <div class="role-name-color-row">
                        <input
                          v-model="editRoleName"
                          class="role-name-input"
                          placeholder="Role name"
                          maxlength="64"
                        />
                        <div class="color-hex-wrap">
                          <div class="color-swatch-preview" :style="{ background: editRoleColor }"></div>
                          <input
                            v-model="editRoleColor"
                            class="color-hex-input"
                            placeholder="#a855f7"
                            maxlength="7"
                            spellcheck="false"
                          />
                        </div>
                      </div>

                      <!-- Color presets -->
                      <div class="color-presets">
                        <button
                          v-for="preset in COLOR_PRESETS"
                          :key="preset"
                          class="color-preset-dot"
                          :style="{ background: preset }"
                          :class="{ active: editRoleColor === preset }"
                          @click="editRoleColor = preset"
                        ></button>
                      </div>

                      <!-- Hoist + Mentionable toggles -->
                      <div class="role-flags">
                        <label class="role-flag-row">
                          <span class="role-flag-label">Display separately in member list</span>
                          <button class="perm-toggle" :class="{ on: editRoleHoist }" @click="editRoleHoist = !editRoleHoist">
                            <span class="perm-toggle-knob"></span>
                          </button>
                        </label>
                        <label class="role-flag-row">
                          <span class="role-flag-label">Allow anyone to @mention this role</span>
                          <button class="perm-toggle" :class="{ on: editRoleMentionable }" @click="editRoleMentionable = !editRoleMentionable">
                            <span class="perm-toggle-knob"></span>
                          </button>
                        </label>
                      </div>
                    </div>

                    <div class="perm-section-label">PERMISSIONS</div>
                    <div class="perm-list">
                      <div v-for="(meta, key) in PERMISSION_LABELS" :key="key" class="perm-row">
                        <div class="perm-info">
                          <div class="perm-name">{{ meta.label }}</div>
                          <div class="perm-desc">{{ meta.desc }}</div>
                        </div>
                        <button
                          class="perm-toggle"
                          :class="{ on: editRolePerms[key] }"
                          @click="editRolePerms[key] = !editRolePerms[key]"
                        >
                          <span class="perm-toggle-knob"></span>
                        </button>
                      </div>
                    </div>

                    <div class="role-editor-actions">
                      <button class="save-role-btn" :disabled="savingRole" @click="saveRole">
                        <span v-if="savingRole" class="spinner"></span>
                        {{ savingRole ? 'Saving…' : 'Save Changes' }}
                      </button>
                      <span v-if="roleSaved" class="perms-saved-msg">Saved!</span>
                      <button class="delete-role-btn" :disabled="savingRole" @click="confirmDeleteRole">Delete Role</button>
                    </div>
                  </div>

                  <div v-else class="role-editor-empty">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color:#4b5563;margin-bottom:10px"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
                    <p>Select a role to edit it, or create a new one.</p>
                  </div>

                </div>
              </div>

              <!-- Create role modal -->
              <Teleport to="body">
                <Transition name="modal-fade">
                  <div v-if="showCreateRoleModal" class="mini-modal-backdrop" @click.self="showCreateRoleModal = false">
                    <div class="mini-modal">
                      <h3 class="mini-modal-title">Create Role</h3>
                      <label class="mini-modal-label">ROLE NAME</label>
                      <input v-model="newRoleName" class="mini-modal-input" placeholder="New Role" maxlength="64" @keydown.enter.prevent="submitCreateRole" @keydown.escape="showCreateRoleModal = false" />
                      <label class="mini-modal-label">COLOR</label>
                      <div class="new-role-color-row">
                        <div class="color-hex-wrap">
                          <div class="color-swatch-preview" :style="{ background: newRoleColor }"></div>
                          <input
                            v-model="newRoleColor"
                            class="color-hex-input"
                            placeholder="#a855f7"
                            maxlength="7"
                            spellcheck="false"
                          />
                        </div>
                        <div class="new-role-color-presets">
                          <button
                            v-for="p in COLOR_PRESETS"
                            :key="p"
                            class="color-preset-dot"
                            :style="{ background: p }"
                            :class="{ active: newRoleColor === p }"
                            @click="newRoleColor = p"
                          ></button>
                        </div>
                      </div>
                      <div class="mini-modal-footer">
                        <button class="ghost-btn" @click="showCreateRoleModal = false">Cancel</button>
                        <button class="accent-btn" :disabled="!newRoleName.trim() || creatingRole" @click="submitCreateRole">
                          <span v-if="creatingRole" class="spinner"></span>
                          {{ creatingRole ? 'Creating…' : 'Create' }}
                        </button>
                      </div>
                    </div>
                  </div>
                </Transition>
              </Teleport>
            </div>

            <!-- ── Moderation / Bans ── -->
            <div v-if="activeTab === 'moderation'" class="settings-pane">
              <h2 class="pane-title">Bans</h2>
              <p class="section-desc">{{ bans.length === 0 ? 'No active bans.' : `${bans.length} banned user${bans.length !== 1 ? 's' : ''}.` }}</p>

              <div v-if="bans.length > 0" class="ban-list">
                <div v-for="ban in bans" :key="ban.id" class="ban-row">
                  <div class="ban-info">
                    <span class="ban-name">{{ ban.displayName }}</span>
                    <span class="ban-reason">{{ ban.reason || 'No reason given' }}</span>
                  </div>
                  <button class="unban-btn" @click="handleUnban(ban)">Unban</button>
                </div>
              </div>
            </div>

            <!-- ── Admin Tools ── -->
            <div v-if="activeTab === 'admin'" class="settings-pane">
              <h2 class="pane-title">Admin Tools</h2>
              <p class="section-desc">Testing and seeding tools. Use with caution.</p>

              <div class="tool-card">
                <div class="tool-header">
                  <span class="tool-icon">🤖</span>
                  <div>
                    <div class="tool-name">Seed Bot Profiles</div>
                    <div class="tool-desc">Add 8 hardcoded test members to this server.</div>
                  </div>
                </div>
                <button class="tool-btn accent" :disabled="seedLoading" @click="handleSeedProfiles">
                  <span v-if="seedLoading" class="spinner"></span>
                  {{ seedLoading ? 'Seeding...' : 'Seed Profiles' }}
                </button>
                <div v-if="seedDone" class="tool-success">✓ {{ BOT_COUNT }} bot profiles added.</div>
              </div>

              <div class="tool-card">
                <div class="tool-header">
                  <span class="tool-icon">💬</span>
                  <div>
                    <div class="tool-name">Simulate Chatter</div>
                    <div class="tool-desc">Post random bot messages in the active channel.</div>
                  </div>
                </div>
                <div class="tool-row">
                  <select v-model="chatterCount" class="tool-select">
                    <option :value="5">5 messages</option>
                    <option :value="10">10 messages</option>
                    <option :value="20">20 messages</option>
                    <option :value="50">50 messages</option>
                  </select>
                  <button class="tool-btn accent" :disabled="chatterLoading || !activeChannelId" @click="handleSimulateChatter">
                    <span v-if="chatterLoading" class="spinner"></span>
                    {{ chatterLoading ? 'Posting...' : 'Simulate' }}
                  </button>
                </div>
                <div v-if="!activeChannelId" class="tool-warn">Select a channel first.</div>
                <div v-if="chatterDone" class="tool-success">✓ {{ chatterCount }} messages posted.</div>
              </div>

              <div class="tool-card danger-card">
                <div class="tool-header">
                  <span class="tool-icon">💥</span>
                  <div>
                    <div class="tool-name">Nuke Messages</div>
                    <div class="tool-desc">Permanently delete messages. Cannot be undone.</div>
                  </div>
                </div>
                <div class="nuke-options">
                  <button class="tool-btn danger" :disabled="nukeLoading || !activeChannelId" @click="handleNuke('channel')">
                    <span v-if="nukeLoading === 'channel'" class="spinner dark"></span>
                    {{ nukeLoading === 'channel' ? 'Nuking...' : 'Nuke This Channel' }}
                  </button>
                  <button class="tool-btn danger-outline" :disabled="!!nukeLoading" @click="handleNuke('all')">
                    <span v-if="nukeLoading === 'all'" class="spinner"></span>
                    {{ nukeLoading === 'all' ? 'Nuking...' : 'Nuke All Channels' }}
                  </button>
                </div>
                <div v-if="!activeChannelId && !nukeLoading" class="tool-warn">Select a channel to nuke just that channel.</div>
                <div v-if="nukeDone" class="tool-success">✓ Messages deleted.</div>
              </div>
            </div>

            <!-- ── Audit Log ── -->
            <div v-if="activeTab === 'audit'" class="settings-pane audit-pane">
              <h2 class="pane-title">Audit Log</h2>
              <p class="section-desc">Recent server events. Last 100 entries.</p>

              <div v-if="auditLog.length === 0" class="empty-state">No events yet.</div>

              <div v-else class="audit-list">
                <div v-for="entry in auditLog" :key="entry.id" class="audit-row">
                  <span class="audit-badge" :class="actionClass(entry.action)">{{ actionLabel(entry.action) }}</span>
                  <div class="audit-detail">{{ entry.detail }}</div>
                  <div class="audit-time">{{ formatTime(entry.timestamp) }}</div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, reactive, onUnmounted } from 'vue'
import * as serverService from '@/services/serverService.js'

const props = defineProps({
  modelValue:      Boolean,
  server:          Object,   // { id, name, slowMode, ... }
  activeChannelId: String,
  memberCount:     Number,
  channelCount:    Number,
  actor:           Object,   // { uid, displayName }
  members:         Array,    // full member list for role counts
})

const emit = defineEmits(['update:modelValue', 'slow-mode-changed'])

const BOT_COUNT = 8

const tabs = [
  { id: 'overview',   label: 'Overview',    icon: '⚙️' },
  { id: 'roles',      label: 'Roles',       icon: '🎭' },
  { id: 'moderation', label: 'Moderation',  icon: '🛡️' },
  { id: 'admin',      label: 'Admin Tools', icon: '🔧' },
  { id: 'audit',      label: 'Audit Log',   icon: '📋' },
]
const activeTab = ref('overview')

const PERMISSION_LABELS = serverService.PERMISSION_LABELS

const COLOR_PRESETS = [
  '#f87171', '#fb923c', '#fbbf24', '#a3e635',
  '#34d399', '#22d3ee', '#60a5fa', '#a78bfa',
  '#f472b6', '#e879f9', '#94a3b8', '#ffffff',
]

// ── Visibility ─────────────────────────────────────────────────────────────
const serverVisibility  = ref(props.server?.visibility ?? 'private')
const visibilityLoading = ref(false)
const visibilitySaved   = ref(false)

watch(() => props.server?.visibility, (v) => { serverVisibility.value = v ?? 'private' })

async function applyVisibility(vis) {
  if (!props.server?.id || serverVisibility.value === vis) return
  visibilityLoading.value = true; visibilitySaved.value = false
  try {
    await serverService.setServerVisibility(props.server.id, vis)
    serverVisibility.value = vis
    visibilitySaved.value  = true
    setTimeout(() => { visibilitySaved.value = false }, 2000)
  } catch (e) { console.error('[ServerSettings] setVisibility error:', e) }
  finally { visibilityLoading.value = false }
}

// ── Slow mode ──────────────────────────────────────────────────────────────
const slowMode        = ref(props.server?.slowMode ?? 0)
const slowModeLoading = ref(false)

const slowModeOptions = [
  { label: 'Off',   value: 0   },
  { label: '5s',    value: 5   },
  { label: '15s',   value: 15  },
  { label: '30s',   value: 30  },
  { label: '60s',   value: 60  },
  { label: '5 min', value: 300 },
]

watch(() => props.server?.slowMode, (v) => { slowMode.value = v ?? 0 })

async function applySlowMode(seconds) {
  if (!props.server?.id || !props.actor) return
  slowModeLoading.value = true
  try {
    await serverService.setSlowMode(props.server.id, seconds, props.actor)
    slowMode.value = seconds
    emit('slow-mode-changed', seconds)
  } catch (e) {
    console.error('[ServerSettings] setSlowMode error:', e)
  } finally {
    slowModeLoading.value = false
  }
}

// ── Bans ───────────────────────────────────────────────────────────────────
const bans    = ref([])
const banCount = computed(() => bans.value.length)
let _unsubBans = null

async function handleUnban(ban) {
  if (!props.server?.id || !props.actor) return
  await serverService.unbanMember(props.server.id, ban.uid, props.actor)
}

// ── Audit log ──────────────────────────────────────────────────────────────
const auditLog = ref([])
let _unsubAudit = null

function formatTime(ts) {
  if (!ts) return ''
  const d = ts?.toDate?.() ?? new Date(ts)
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const ACTION_META = {
  BAN:              { label: 'BAN',     cls: 'badge-danger'  },
  UNBAN:            { label: 'UNBAN',   cls: 'badge-success' },
  KICK:             { label: 'KICK',    cls: 'badge-warning' },
  SLOW_MODE:        { label: 'SLOW',    cls: 'badge-info'    },
  NUKE_MESSAGES:    { label: 'NUKE',    cls: 'badge-danger'  },
  SEED_PROFILES:    { label: 'SEED',    cls: 'badge-info'    },
  SIMULATE_CHATTER: { label: 'SIM',     cls: 'badge-info'    },
  CHANNEL_CREATE:   { label: 'CHANNEL', cls: 'badge-neutral' },
  MESSAGE_DELETE:   { label: 'DELETE',  cls: 'badge-warning' },
  ROLE_CREATE:      { label: 'ROLE',    cls: 'badge-info'    },
  ROLE_UPDATE:      { label: 'ROLE',    cls: 'badge-info'    },
  ROLE_DELETE:      { label: 'ROLE',    cls: 'badge-warning' },
  ROLE_ASSIGN:      { label: 'ASSIGN',  cls: 'badge-success' },
  ROLE_REMOVE:      { label: 'REMOVE',  cls: 'badge-neutral' },
}

function actionLabel(action) { return ACTION_META[action]?.label ?? action }
function actionClass(action) { return ACTION_META[action]?.cls ?? 'badge-neutral' }

// ── Admin tools ────────────────────────────────────────────────────────────
const seedLoading    = ref(false)
const seedDone       = ref(false)
const chatterCount   = ref(10)
const chatterLoading = ref(false)
const chatterDone    = ref(false)
const nukeLoading    = ref('')
const nukeDone       = ref(false)

async function handleSeedProfiles() {
  if (!props.server?.id || !props.actor) return
  seedLoading.value = true; seedDone.value = false
  try {
    await serverService.seedBotProfiles(props.server.id, props.actor)
    seedDone.value = true
  } catch (e) { console.error('[ServerSettings] seedBotProfiles error:', e) }
  finally { seedLoading.value = false }
}

async function handleSimulateChatter() {
  if (!props.server?.id || !props.activeChannelId || !props.actor) return
  chatterLoading.value = true; chatterDone.value = false
  try {
    await serverService.simulateChatter(props.server.id, props.activeChannelId, chatterCount.value, props.actor)
    chatterDone.value = true
  } catch (e) { console.error('[ServerSettings] simulateChatter error:', e) }
  finally { chatterLoading.value = false }
}

async function handleNuke(scope) {
  if (!props.server?.id || !props.actor) return
  const channelId = scope === 'channel' ? props.activeChannelId : null
  nukeLoading.value = scope; nukeDone.value = false
  try {
    await serverService.nukeMessages(props.server.id, channelId, props.actor)
    nukeDone.value = true
  } catch (e) { console.error('[ServerSettings] nukeMessages error:', e) }
  finally { nukeLoading.value = '' }
}

// ── Roles ──────────────────────────────────────────────────────────────────
const roles           = ref([])
const selectedRoleId  = ref(null)
let _unsubRoles       = null

const editingRole = computed(() => roles.value.find(r => r.id === selectedRoleId.value) ?? null)

// @everyone permissions (stored on the server doc itself)
const everyonePerms = reactive({ ...serverService.defaultPermissions(false) })
const savingPerms   = ref(false)
const permsSaved    = ref(false)

watch(() => props.server?.everyonePermissions, (v) => {
  if (v) Object.assign(everyonePerms, v)
}, { immediate: true })

async function toggleEveryonePerm(key) {
  everyonePerms[key] = !everyonePerms[key]
}

async function saveEveryonePerms() {
  if (!props.server?.id || !props.actor) return
  savingPerms.value = true; permsSaved.value = false
  try {
    const { updateDoc, doc } = await import('firebase/firestore')
    const { db } = await import('../../firebase.js')
    await updateDoc(doc(db, 'servers', props.server.id), { everyonePermissions: { ...everyonePerms } })
    permsSaved.value = true
    setTimeout(() => { permsSaved.value = false }, 2000)
  } catch (e) { console.error('[ServerSettings] saveEveryonePerms error:', e) }
  finally { savingPerms.value = false }
}

// Named role edit state
const editRoleName        = ref('')
const editRoleColor       = ref('#a855f7')
const editRoleHoist       = ref(false)
const editRoleMentionable = ref(false)
const editRolePerms       = reactive({ ...serverService.defaultPermissions(false) })
const savingRole          = ref(false)
const roleSaved           = ref(false)

watch(editingRole, (role) => {
  if (!role) return
  editRoleName.value        = role.name
  editRoleColor.value       = role.color || '#a855f7'
  editRoleHoist.value       = role.hoist ?? false
  editRoleMentionable.value = role.mentionable ?? false
  Object.assign(editRolePerms, serverService.defaultPermissions(false), role.permissions ?? {})
})

async function saveRole() {
  if (!editingRole.value || !props.server?.id || !props.actor) return
  savingRole.value = true; roleSaved.value = false
  try {
    await serverService.updateRole(props.server.id, editingRole.value.id, {
      name:        editRoleName.value.trim(),
      color:       editRoleColor.value,
      hoist:       editRoleHoist.value,
      mentionable: editRoleMentionable.value,
      permissions: { ...editRolePerms },
    }, props.actor)
    roleSaved.value = true
    setTimeout(() => { roleSaved.value = false }, 2000)
  } catch (e) { console.error('[ServerSettings] saveRole error:', e) }
  finally { savingRole.value = false }
}

async function confirmDeleteRole() {
  if (!editingRole.value || !props.server?.id || !props.actor) return
  if (!confirm(`Delete the role "${editingRole.value.name}"? This cannot be undone.`)) return
  try {
    await serverService.deleteRole(props.server.id, editingRole.value.id, props.actor)
    selectedRoleId.value = null
  } catch (e) { console.error('[ServerSettings] deleteRole error:', e) }
}

function memberCountForRole(roleId) {
  return (props.members ?? []).filter(m => (m.roleIds ?? []).includes(roleId)).length
}

// Create role modal
const showCreateRoleModal = ref(false)
const newRoleName         = ref('')
const newRoleColor        = ref('#a855f7')
const creatingRole        = ref(false)

function openCreateRole() {
  newRoleName.value  = ''
  newRoleColor.value = '#a855f7'
  showCreateRoleModal.value = true
}

async function submitCreateRole() {
  if (!newRoleName.value.trim() || !props.server?.id || !props.actor || creatingRole.value) return
  creatingRole.value = true
  try {
    const id = await serverService.createRole(props.server.id, newRoleName.value, newRoleColor.value, props.actor)
    showCreateRoleModal.value = false
    selectedRoleId.value = id
  } catch (e) { console.error('[ServerSettings] createRole error:', e) }
  finally { creatingRole.value = false }
}

// ── Lifecycle ──────────────────────────────────────────────────────────────
watch(() => props.modelValue, (open) => {
  if (open && props.server?.id) {
    activeTab.value = 'overview'
    selectedRoleId.value = null
    seedDone.value = false; chatterDone.value = false; nukeDone.value = false

    _unsubBans  = serverService.subscribeBans(props.server.id, (b) => { bans.value = b })
    _unsubAudit = serverService.subscribeAuditLog(props.server.id, (log) => { auditLog.value = log })
    _unsubRoles = serverService.subscribeServerRoles(props.server.id, (r) => { roles.value = r })
  } else {
    _unsubBans?.();  _unsubBans  = null
    _unsubAudit?.(); _unsubAudit = null
    _unsubRoles?.(); _unsubRoles = null
    bans.value = []; auditLog.value = []; roles.value = []
  }
})

onUnmounted(() => {
  _unsubBans?.()
  _unsubAudit?.()
  _unsubRoles?.()
})
</script>

<style scoped>
.settings-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.75);
  backdrop-filter: blur(6px);
  z-index: 8000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.settings-modal {
  background: #13121a;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 18px;
  width: 100%;
  max-width: 860px;
  height: min(660px, 92vh);
  display: flex;
  overflow: hidden;
  box-shadow: 0 32px 80px rgba(0,0,0,0.7);
}

/* ── Nav sidebar ── */
.settings-nav {
  width: 200px;
  flex-shrink: 0;
  background: rgba(255,255,255,0.025);
  border-right: 1px solid rgba(255,255,255,0.07);
  display: flex;
  flex-direction: column;
  padding: 20px 8px 12px;
  gap: 2px;
}

.settings-server-name {
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 0 8px 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.settings-tab {
  display: flex;
  align-items: center;
  gap: 9px;
  background: none;
  border: none;
  border-radius: 8px;
  color: #94a3b8;
  font-size: 13.5px;
  font-weight: 500;
  padding: 9px 10px;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
  text-align: left;
  width: 100%;
}
.settings-tab:hover { background: rgba(255,255,255,0.05); color: #f1f5f9; }
.settings-tab.active { background: rgba(168,85,247,0.14); color: #a855f7; font-weight: 700; }
.tab-icon { font-size: 14px; }

.settings-nav-spacer { flex: 1; }

.settings-close-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  background: none;
  border: none;
  border-radius: 8px;
  color: #64748b;
  font-size: 13px;
  padding: 8px 10px;
  cursor: pointer;
  transition: color 0.12s, background 0.12s;
}
.settings-close-btn:hover { color: #f87171; background: rgba(248,113,113,0.08); }

/* ── Content pane ── */
.settings-content {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(168,85,247,0.3) transparent;
}
.settings-content::-webkit-scrollbar { width: 4px; }
.settings-content::-webkit-scrollbar-thumb { background: rgba(168,85,247,0.3); border-radius: 4px; }

.settings-pane {
  padding: 28px 32px;
}

.pane-title {
  font-size: 20px;
  font-weight: 800;
  color: #f1f5f9;
  margin: 0 0 6px;
}

.section-desc {
  font-size: 13.5px;
  color: #64748b;
  margin: 0 0 20px;
}

.section-label {
  font-size: 12px;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  margin: 24px 0 8px;
}

/* Stats */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 24px;
}

.stat-card {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 12px;
  padding: 14px 16px;
  text-align: center;
}

.stat-value {
  font-size: 22px;
  font-weight: 800;
  color: #a855f7;
}

.stat-label {
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* Slow mode */
.slowmode-options {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.sm-btn {
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 8px;
  color: #94a3b8;
  font-size: 13px;
  padding: 7px 14px;
  cursor: pointer;
  transition: all 0.15s;
}
.sm-btn:hover { background: rgba(255,255,255,0.09); color: #f1f5f9; }
.sm-btn.active {
  background: rgba(168,85,247,0.15);
  border-color: rgba(168,85,247,0.45);
  color: #a855f7;
  font-weight: 700;
}
.sm-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* Ban list */
.ban-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
}

.ban-row {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 10px;
  padding: 12px 14px;
}

.ban-info { flex: 1; min-width: 0; }
.ban-name { font-size: 14px; font-weight: 600; color: #f1f5f9; display: block; }
.ban-reason { font-size: 12px; color: #64748b; display: block; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.unban-btn {
  background: rgba(34,197,94,0.12);
  border: 1px solid rgba(34,197,94,0.3);
  border-radius: 8px;
  color: #22c55e;
  font-size: 13px;
  font-weight: 600;
  padding: 6px 14px;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s;
}
.unban-btn:hover { background: rgba(34,197,94,0.2); }

/* Admin tools */
.tool-card {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 12px;
  padding: 16px 18px;
  margin-bottom: 14px;
}

.danger-card {
  border-color: rgba(248,113,113,0.2);
  background: rgba(248,113,113,0.04);
}

.tool-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}

.tool-icon { font-size: 22px; flex-shrink: 0; }
.tool-name { font-size: 14px; font-weight: 700; color: #f1f5f9; }
.tool-desc { font-size: 12.5px; color: #64748b; margin-top: 2px; }

.tool-row { display: flex; gap: 10px; align-items: center; }

.tool-select {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 8px;
  color: #f1f5f9;
  font-size: 13px;
  padding: 7px 10px;
  outline: none;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border: none;
  border-radius: 9px;
  font-size: 13.5px;
  font-weight: 700;
  padding: 8px 18px;
  cursor: pointer;
  transition: opacity 0.15s;
}
.tool-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.tool-btn.accent { background: #a855f7; color: #fff; }
.tool-btn.accent:hover:not(:disabled) { opacity: 0.88; }
.tool-btn.danger { background: #f87171; color: #fff; }
.tool-btn.danger:hover:not(:disabled) { opacity: 0.88; }
.tool-btn.danger-outline {
  background: transparent;
  border: 1px solid rgba(248,113,113,0.4);
  color: #f87171;
}
.tool-btn.danger-outline:hover:not(:disabled) { background: rgba(248,113,113,0.1); }

.nuke-options { display: flex; gap: 10px; flex-wrap: wrap; }

.tool-success {
  margin-top: 10px;
  font-size: 12px;
  color: #22c55e;
}

.tool-warn {
  margin-top: 8px;
  font-size: 12px;
  color: #64748b;
}

/* Audit log */
.audit-pane { padding-bottom: 16px; }

.empty-state {
  font-size: 13.5px;
  color: #4b5563;
  text-align: center;
  margin-top: 40px;
}

.audit-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 16px;
}

.audit-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.06);
  border-radius: 9px;
}

.audit-badge {
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.06em;
  padding: 3px 8px;
  border-radius: 6px;
  margin-top: 1px;
}

.badge-danger  { background: rgba(248,113,113,0.15); color: #f87171; }
.badge-warning { background: rgba(251,191,36,0.13);  color: #fbbf24; }
.badge-success { background: rgba(34,197,94,0.13);   color: #22c55e; }
.badge-info    { background: rgba(168,85,247,0.15);  color: #a855f7; }
.badge-neutral { background: rgba(255,255,255,0.07); color: #94a3b8; }

.audit-detail {
  flex: 1;
  font-size: 13px;
  color: #cbd5e1;
  line-height: 1.4;
}

.audit-time {
  font-size: 11px;
  color: #4b5563;
  flex-shrink: 0;
  margin-top: 2px;
  white-space: nowrap;
}

/* Spinner */
.spinner {
  width: 13px; height: 13px;
  border: 2px solid rgba(255,255,255,0.25);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  display: inline-block;
}
.spinner.dark {
  border-color: rgba(0,0,0,0.15);
  border-top-color: #fff;
}
@keyframes spin { to { transform: rotate(360deg); } }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.2s; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }

/* ── Visibility toggle ── */
.visibility-toggle {
  display: flex;
  gap: 8px;
  margin-bottom: 6px;
}
.vis-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.1);
  background: transparent;
  color: #64748b;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.vis-btn:hover:not(:disabled) {
  background: rgba(255,255,255,0.06);
  color: #cbd5e1;
}
.vis-btn.active {
  border-color: #a855f7;
  background: rgba(168,85,247,0.15);
  color: #e2e8f0;
}
.vis-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.vis-saved {
  font-size: 12px;
  color: #4ade80;
  margin: 0 0 12px;
}

/* ═══════════════════════════════════════════
   ROLES TAB
═══════════════════════════════════════════ */
.roles-pane {
  padding: 24px 28px;
  display: flex;
  flex-direction: column;
  height: 100%;
  box-sizing: border-box;
}

.roles-layout {
  display: flex;
  gap: 16px;
  flex: 1;
  min-height: 0;
  margin-top: 8px;
}

/* ── Role list column ── */
.roles-list-col {
  width: 180px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.roles-list {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(168,85,247,0.2) transparent;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.role-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.12s;
}
.role-row:hover { background: rgba(255,255,255,0.05); }
.role-row.active { background: rgba(168,85,247,0.13); }

.role-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.role-name {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.role-member-count {
  font-size: 11px;
  color: #4b5563;
  flex-shrink: 0;
}

.create-role-btn {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  background: rgba(168,85,247,0.1);
  border: 1px dashed rgba(168,85,247,0.3);
  border-radius: 8px;
  color: #a855f7;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 10px;
  cursor: pointer;
  transition: background 0.15s;
}
.create-role-btn:hover { background: rgba(168,85,247,0.18); }

/* ── Role editor column ── */
.roles-editor-col {
  flex: 1;
  min-width: 0;
  background: rgba(255,255,255,0.025);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 14px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(168,85,247,0.2) transparent;
}

.role-editor {
  padding: 20px 22px;
}

.role-editor-header {
  margin-bottom: 18px;
}

.role-editor-name {
  font-size: 17px;
  font-weight: 800;
  color: #f1f5f9;
  display: block;
  margin-bottom: 6px;
}

.role-editor-desc {
  font-size: 12.5px;
  color: #64748b;
  margin: 0;
  line-height: 1.5;
}

.role-name-color-row {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
}

.role-name-input {
  flex: 1;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 8px;
  color: #f1f5f9;
  font-size: 14px;
  font-weight: 600;
  padding: 9px 12px;
  outline: none;
  transition: border-color 0.15s;
}
.role-name-input:focus { border-color: rgba(168,85,247,0.5); }

.color-hex-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 8px;
  padding: 5px 10px 5px 8px;
  flex-shrink: 0;
  transition: border-color 0.15s;
}
.color-hex-wrap:focus-within { border-color: rgba(168,85,247,0.5); }

.color-swatch-preview {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid rgba(255,255,255,0.2);
  flex-shrink: 0;
}

.color-hex-input {
  width: 72px;
  background: none;
  border: none;
  outline: none;
  color: #f1f5f9;
  font-size: 13px;
  font-family: monospace;
  font-weight: 600;
  letter-spacing: 0.03em;
}

.color-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;
}

.color-preset-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  transition: transform 0.12s, border-color 0.12s;
  padding: 0;
}
.color-preset-dot:hover { transform: scale(1.15); }
.color-preset-dot.active { border-color: #fff; transform: scale(1.2); }

.role-flags {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px;
}

.role-flag-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.role-flag-label {
  font-size: 13px;
  color: #cbd5e1;
}

.new-role-color-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.new-role-color-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

/* Permission section */
.perm-section-label {
  font-size: 11px;
  font-weight: 700;
  color: #4b5563;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 8px;
}

.perm-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  border: 1px solid rgba(255,255,255,0.06);
  border-radius: 10px;
  overflow: hidden;
}

.perm-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border-bottom: 1px solid rgba(255,255,255,0.05);
  transition: background 0.12s;
}
.perm-row:last-child { border-bottom: none; }
.perm-row:hover { background: rgba(255,255,255,0.025); }

.perm-info { flex: 1; min-width: 0; }
.perm-name { font-size: 13.5px; font-weight: 600; color: #e2e8f0; }
.perm-desc { font-size: 11.5px; color: #4b5563; margin-top: 2px; line-height: 1.4; }

/* Toggle switch */
.perm-toggle {
  position: relative;
  width: 40px;
  height: 22px;
  border-radius: 11px;
  background: rgba(255,255,255,0.1);
  border: none;
  cursor: pointer;
  transition: background 0.2s;
  flex-shrink: 0;
  padding: 0;
}
.perm-toggle.on { background: #a855f7; }

.perm-toggle-knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.2s;
  display: block;
}
.perm-toggle.on .perm-toggle-knob { transform: translateX(18px); }

/* Role editor actions */
.role-editor-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid rgba(255,255,255,0.07);
}

.save-role-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: #a855f7;
  border: none;
  border-radius: 9px;
  color: #fff;
  font-size: 13.5px;
  font-weight: 700;
  padding: 9px 20px;
  cursor: pointer;
  transition: opacity 0.15s;
}
.save-role-btn:hover:not(:disabled) { opacity: 0.88; }
.save-role-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.delete-role-btn {
  margin-left: auto;
  background: none;
  border: 1px solid rgba(248,113,113,0.35);
  border-radius: 9px;
  color: #f87171;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 16px;
  cursor: pointer;
  transition: background 0.15s;
}
.delete-role-btn:hover:not(:disabled) { background: rgba(248,113,113,0.1); }
.delete-role-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.perms-saved-msg {
  font-size: 12px;
  color: #4ade80;
}

.role-editor-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 200px;
  color: #4b5563;
  font-size: 13.5px;
  text-align: center;
  gap: 4px;
}

/* ── Mini modal ── */
.mini-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.6);
  backdrop-filter: blur(4px);
  z-index: 9500;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.mini-modal {
  background: #1a1825;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 16px;
  padding: 24px 26px;
  width: 340px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.6);
}

.mini-modal-title {
  font-size: 18px;
  font-weight: 800;
  color: #f1f5f9;
  margin: 0 0 18px;
}

.mini-modal-label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  margin-bottom: 6px;
  margin-top: 14px;
}

.mini-modal-input {
  width: 100%;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 9px;
  color: #f1f5f9;
  font-size: 14px;
  font-weight: 600;
  padding: 10px 12px;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s;
}
.mini-modal-input:focus { border-color: rgba(168,85,247,0.5); }

.mini-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

.ghost-btn {
  background: none;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 9px;
  color: #94a3b8;
  font-size: 13.5px;
  font-weight: 600;
  padding: 8px 16px;
  cursor: pointer;
  transition: background 0.15s;
}
.ghost-btn:hover { background: rgba(255,255,255,0.06); }

.accent-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #a855f7;
  border: none;
  border-radius: 9px;
  color: #fff;
  font-size: 13.5px;
  font-weight: 700;
  padding: 8px 18px;
  cursor: pointer;
  transition: opacity 0.15s;
}
.accent-btn:hover:not(:disabled) { opacity: 0.88; }
.accent-btn:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
