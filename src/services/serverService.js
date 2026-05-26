/**
 * serverService.js
 * Firestore CRUD for Discord-style servers, channels, members, and moderation.
 *
 * Firestore schema:
 *
 * servers/{serverId}
 *   name: string
 *   iconUrl: string | null
 *   iconEmoji: string | null   (fallback when no image)
 *   ownerId: string
 *   memberIds: string[]        (denormalized for cheap membership checks)
 *   slowMode: number           (seconds between posts per user; 0 = off)
 *   createdAt: Timestamp
 *
 * servers/{serverId}/channels/{channelId}
 *   name: string               (e.g. "home")
 *   type: 'text' | 'voice'
 *   position: number           (sort order)
 *   createdAt: Timestamp
 *
 * servers/{serverId}/members/{userId}
 *   uid: string
 *   displayName: string
 *   username: string
 *   avatar: string
 *   role: 'owner' | 'member'
 *   joinedAt: Timestamp
 *
 * servers/{serverId}/bans/{userId}
 *   uid: string
 *   displayName: string
 *   ip: string | null          (IP at time of ban, for IP-based enforcement)
 *   reason: string
 *   purgeHours: number         (0 = no purge, 1/24/168 = last 1h/24h/7d)
 *   bannedBy: string           (uid of admin)
 *   bannedAt: Timestamp
 *
 * servers/{serverId}/kicks/{userId}
 *   uid: string
 *   displayName: string
 *   reason: string
 *   cooldownUntil: Timestamp   (user cannot rejoin until this time)
 *   kickedBy: string
 *   kickedAt: Timestamp
 *
 * servers/{serverId}/auditLog/{entryId}
 *   action: string             (e.g. 'BAN', 'KICK', 'MESSAGE_DELETE', 'CHANNEL_CREATE', ...)
 *   actorId: string
 *   actorName: string
 *   targetId: string | null
 *   targetName: string | null
 *   detail: string             (human-readable summary)
 *   metadata: object           (action-specific extras)
 *   timestamp: Timestamp
 */

import { db } from '@/firebase.js'
import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore'

// ─── Servers ──────────────────────────────────────────────────────────────────

/**
 * Create a new server.
 * Also creates the default #home text channel and adds the creator as owner.
 *
 * @param {string} ownerId
 * @param {object} ownerProfile  { displayName, username, avatar }
 * @param {string} serverName
 * @param {string|null} iconEmoji
 * @returns {Promise<string>} serverId
 */
export async function createServer(ownerId, ownerProfile, serverName, iconEmoji = null) {
  // 1. Create server document
  const serverRef = await addDoc(collection(db, 'servers'), {
    name: serverName.trim(),
    iconUrl: null,
    iconEmoji: iconEmoji || null,
    ownerId,
    memberIds: [ownerId],
    visibility: 'private',
    createdAt: serverTimestamp(),
  })

  const serverId = serverRef.id

  // 2. Create default #home channel
  await addDoc(collection(db, 'servers', serverId, 'channels'), {
    name: 'home',
    type: 'text',
    position: 0,
    createdAt: serverTimestamp(),
  })

  // 3. Add owner as member
  await setDoc(doc(db, 'servers', serverId, 'members', ownerId), {
    uid: ownerId,
    displayName: ownerProfile.displayName || 'Unknown',
    username: ownerProfile.username || '',
    avatar: ownerProfile.avatar || `https://api.dicebear.com/8.x/thumbs/svg?seed=${ownerId}`,
    role: 'owner',
    joinedAt: serverTimestamp(),
  })

  return serverId
}

/**
 * Subscribe to all servers the current user is a member of.
 * @param {string} uid
 * @param {function} callback  (servers: Server[]) => void
 * @returns {function} unsubscribe
 */
export function subscribeUserServers(uid, callback) {
  const q = query(
    collection(db, 'servers'),
    where('memberIds', 'array-contains', uid),
    orderBy('createdAt', 'asc')
  )
  return onSnapshot(q, (snap) => {
    const servers = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    callback(servers)
  }, (err) => {
    console.warn('[serverService] subscribeUserServers error:', err)
    callback([])
  })
}

/**
 * Get a single server document (one-time read).
 * @param {string} serverId
 * @returns {Promise<object|null>}
 */
export async function getServer(serverId) {
  const snap = await getDoc(doc(db, 'servers', serverId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

// ─── Categories ───────────────────────────────────────────────────────────────

/**
 * Subscribe to all categories in a server, ordered by position.
 * Schema: servers/{serverId}/categories/{categoryId}
 *   name: string
 *   position: number
 *   collapsed: boolean
 *   createdAt: Timestamp
 */
export function subscribeServerCategories(serverId, callback) {
  const q = query(
    collection(db, 'servers', serverId, 'categories'),
    orderBy('position', 'asc')
  )
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  }, (err) => {
    console.warn('[serverService] subscribeServerCategories error:', err)
    callback([])
  })
}

export async function createCategory(serverId, categoryName) {
  const snap = await getDocs(collection(db, 'servers', serverId, 'categories'))
  const maxPos = snap.docs.reduce((max, d) => Math.max(max, d.data().position ?? 0), -1)
  const ref = await addDoc(collection(db, 'servers', serverId, 'categories'), {
    name: categoryName.trim().toUpperCase(),
    position: maxPos + 1,
    collapsed: false,
    createdAt: serverTimestamp(),
  })
  return ref.id
}

export async function renameCategory(serverId, categoryId, newName) {
  await updateDoc(doc(db, 'servers', serverId, 'categories', categoryId), {
    name: newName.trim().toUpperCase(),
  })
}

export async function deleteCategory(serverId, categoryId) {
  // Uncategorize channels that belong to this category
  const snap = await getDocs(
    query(collection(db, 'servers', serverId, 'channels'), where('categoryId', '==', categoryId))
  )
  const batch = writeBatch(db)
  snap.docs.forEach(d => batch.update(d.ref, { categoryId: null }))
  batch.delete(doc(db, 'servers', serverId, 'categories', categoryId))
  await batch.commit()
}

export async function toggleCategoryCollapsed(serverId, categoryId, collapsed) {
  await updateDoc(doc(db, 'servers', serverId, 'categories', categoryId), { collapsed })
}

/** Persist new category order after drag-and-drop. positions[] is an array of categoryIds in new order. */
export async function reorderCategories(serverId, categoryIds) {
  const batch = writeBatch(db)
  categoryIds.forEach((id, i) => {
    batch.update(doc(db, 'servers', serverId, 'categories', id), { position: i })
  })
  await batch.commit()
}

// ─── Channels ─────────────────────────────────────────────────────────────────

/**
 * Subscribe to all channels in a server, ordered by position.
 * Channel schema additions: categoryId (string|null)
 */
export function subscribeServerChannels(serverId, callback) {
  const q = query(
    collection(db, 'servers', serverId, 'channels'),
    orderBy('position', 'asc')
  )
  return onSnapshot(q, (snap) => {
    const channels = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    callback(channels)
  }, (err) => {
    console.warn('[serverService] subscribeServerChannels error:', err)
    callback([])
  })
}

/**
 * Create a new channel in a server.
 * @param {string} serverId
 * @param {string} channelName
 * @param {'text'|'voice'} type
 * @param {string|null} categoryId
 */
export async function createChannel(serverId, channelName, type = 'text', categoryId = null) {
  const snap = await getDocs(collection(db, 'servers', serverId, 'channels'))
  const maxPos = snap.docs.reduce((max, d) => Math.max(max, d.data().position ?? 0), -1)

  const ref = await addDoc(collection(db, 'servers', serverId, 'channels'), {
    name: channelName.trim().toLowerCase().replace(/\s+/g, '-'),
    type,
    categoryId: categoryId ?? null,
    position: maxPos + 1,
    createdAt: serverTimestamp(),
  })
  return ref.id
}

export async function renameChannel(serverId, channelId, newName) {
  await updateDoc(doc(db, 'servers', serverId, 'channels', channelId), {
    name: newName.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
  })
}

export async function deleteChannel(serverId, channelId) {
  await deleteDoc(doc(db, 'servers', serverId, 'channels', channelId))
}

export async function moveChannelToCategory(serverId, channelId, categoryId) {
  await updateDoc(doc(db, 'servers', serverId, 'channels', channelId), {
    categoryId: categoryId ?? null,
  })
}

/** Persist new channel order after drag-and-drop. channelIds is array of ids in new order. */
export async function reorderChannels(serverId, channelIds) {
  const batch = writeBatch(db)
  channelIds.forEach((id, i) => {
    batch.update(doc(db, 'servers', serverId, 'channels', id), { position: i })
  })
  await batch.commit()
}

// ─── Members ──────────────────────────────────────────────────────────────────

/**
 * Subscribe to all members of a server.
 * @param {string} serverId
 * @param {function} callback  (members: Member[]) => void
 * @returns {function} unsubscribe
 */
export function subscribeServerMembers(serverId, callback) {
  const q = query(
    collection(db, 'servers', serverId, 'members'),
    orderBy('joinedAt', 'asc')
  )
  return onSnapshot(q, (snap) => {
    const members = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    callback(members)
  }, (err) => {
    console.warn('[serverService] subscribeServerMembers error:', err)
    callback([])
  })
}

/**
 * Join a server (add current user as member).
 * @param {string} serverId
 * @param {string} uid
 * @param {object} profile  { displayName, username, avatar }
 */
export async function joinServer(serverId, uid, profile) {
  // Add to members subcollection
  await setDoc(doc(db, 'servers', serverId, 'members', uid), {
    uid,
    displayName: profile.displayName || 'Unknown',
    username: profile.username || '',
    avatar: profile.avatar || `https://api.dicebear.com/8.x/thumbs/svg?seed=${uid}`,
    role: 'member',
    joinedAt: serverTimestamp(),
  })
  // Add to memberIds array on server doc
  await updateDoc(doc(db, 'servers', serverId), {
    memberIds: arrayUnion(uid),
  })
}

/**
 * Leave a server.
 * @param {string} serverId
 * @param {string} uid
 */
export async function leaveServer(serverId, uid) {
  await deleteDoc(doc(db, 'servers', serverId, 'members', uid))
  await updateDoc(doc(db, 'servers', serverId), {
    memberIds: arrayRemove(uid),
  })
}

/**
 * Update a member's cached profile (called when user updates their profile).
 * @param {string} serverId
 * @param {string} uid
 * @param {object} profile  { displayName, username, avatar }
 */
export async function updateMemberProfile(serverId, uid, profile) {
  const memberRef = doc(db, 'servers', serverId, 'members', uid)
  const snap = await getDoc(memberRef)
  if (snap.exists()) {
    await updateDoc(memberRef, {
      displayName: profile.displayName || snap.data().displayName,
      username: profile.username || snap.data().username,
      avatar: profile.avatar || snap.data().avatar,
    })
  }
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

/**
 * Write an entry to the server audit log.
 * @param {string} serverId
 * @param {object} entry  { action, actorId, actorName, targetId?, targetName?, detail, metadata? }
 */
export async function writeAuditLog(serverId, entry) {
  await addDoc(collection(db, 'servers', serverId, 'auditLog'), {
    action:      entry.action,
    actorId:     entry.actorId,
    actorName:   entry.actorName,
    targetId:    entry.targetId   ?? null,
    targetName:  entry.targetName ?? null,
    detail:      entry.detail,
    metadata:    entry.metadata   ?? {},
    timestamp:   serverTimestamp(),
  })
}

/**
 * Subscribe to the audit log (most recent 100 entries).
 * @param {string} serverId
 * @param {function} callback  (entries: AuditEntry[]) => void
 * @returns {function} unsubscribe
 */
export function subscribeAuditLog(serverId, callback) {
  const q = query(
    collection(db, 'servers', serverId, 'auditLog'),
    orderBy('timestamp', 'desc'),
    limit(100)
  )
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  }, (err) => {
    console.warn('[serverService] subscribeAuditLog error:', err)
    callback([])
  })
}

// ─── Moderation: Ban ──────────────────────────────────────────────────────────

/**
 * Ban a user from the server.
 * Removes them from members, optionally purges their recent messages,
 * writes to the bans subcollection, and logs the event.
 *
 * @param {string} serverId
 * @param {object} target       { uid, displayName, ip? }
 * @param {object} actor        { uid, displayName }
 * @param {string} reason
 * @param {number} purgeHours   0 = no purge | 1 | 24 | 168 (7d)
 */
export async function banMember(serverId, target, actor, reason, purgeHours = 0) {
  const batch = writeBatch(db)

  // Write ban record
  batch.set(doc(db, 'servers', serverId, 'bans', target.uid), {
    uid:         target.uid,
    displayName: target.displayName,
    ip:          target.ip ?? null,
    reason:      reason.trim(),
    purgeHours,
    bannedBy:    actor.uid,
    bannedAt:    serverTimestamp(),
  })

  // Remove from members subcollection
  batch.delete(doc(db, 'servers', serverId, 'members', target.uid))

  // Remove from memberIds array on server doc
  batch.update(doc(db, 'servers', serverId), {
    memberIds: arrayRemove(target.uid),
  })

  await batch.commit()

  // Purge messages across all channels if requested
  if (purgeHours > 0) {
    const cutoff = new Date(Date.now() - purgeHours * 60 * 60 * 1000)
    const channelSnap = await getDocs(collection(db, 'servers', serverId, 'channels'))
    for (const ch of channelSnap.docs) {
      const msgSnap = await getDocs(
        query(
          collection(db, 'servers', serverId, 'channels', ch.id, 'messages'),
          where('senderId', '==', target.uid),
          where('timestamp', '>=', Timestamp.fromDate(cutoff))
        )
      )
      const purgeBatch = writeBatch(db)
      msgSnap.docs.forEach(m => purgeBatch.delete(m.ref))
      if (msgSnap.docs.length) await purgeBatch.commit()
    }
  }

  await writeAuditLog(serverId, {
    action:     'BAN',
    actorId:    actor.uid,
    actorName:  actor.displayName,
    targetId:   target.uid,
    targetName: target.displayName,
    detail:     `${actor.displayName} banned ${target.displayName}${reason ? ` — "${reason}"` : ''}${purgeHours ? ` (purged last ${purgeHours}h of messages)` : ''}`,
    metadata:   { reason, purgeHours, ip: target.ip ?? null },
  })
}

/**
 * Unban a user.
 */
export async function unbanMember(serverId, targetUid, actor) {
  const banSnap = await getDoc(doc(db, 'servers', serverId, 'bans', targetUid))
  const displayName = banSnap.exists() ? banSnap.data().displayName : targetUid
  await deleteDoc(doc(db, 'servers', serverId, 'bans', targetUid))
  await writeAuditLog(serverId, {
    action:     'UNBAN',
    actorId:    actor.uid,
    actorName:  actor.displayName,
    targetId:   targetUid,
    targetName: displayName,
    detail:     `${actor.displayName} unbanned ${displayName}`,
    metadata:   {},
  })
}

/**
 * Subscribe to the ban list.
 */
export function subscribeBans(serverId, callback) {
  return onSnapshot(
    query(collection(db, 'servers', serverId, 'bans'), orderBy('bannedAt', 'desc')),
    (snap) => callback(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
    (err) => { console.warn('[serverService] subscribeBans error:', err); callback([]) }
  )
}

/**
 * Check if a uid is banned from a server.
 * @returns {Promise<boolean>}
 */
export async function isUserBanned(serverId, uid) {
  const snap = await getDoc(doc(db, 'servers', serverId, 'bans', uid))
  return snap.exists()
}

// ─── Moderation: Kick ─────────────────────────────────────────────────────────

/**
 * Kick a user with a rejoining cooldown.
 * @param {string} serverId
 * @param {object} target       { uid, displayName }
 * @param {object} actor        { uid, displayName }
 * @param {string} reason
 * @param {number} cooldownHours  1 | 24 | 168
 */
export async function kickMember(serverId, target, actor, reason, cooldownHours = 1) {
  const cooldownUntil = Timestamp.fromDate(
    new Date(Date.now() + cooldownHours * 60 * 60 * 1000)
  )

  const batch = writeBatch(db)

  batch.set(doc(db, 'servers', serverId, 'kicks', target.uid), {
    uid:           target.uid,
    displayName:   target.displayName,
    reason:        reason.trim(),
    cooldownUntil,
    kickedBy:      actor.uid,
    kickedAt:      serverTimestamp(),
  })

  batch.delete(doc(db, 'servers', serverId, 'members', target.uid))
  batch.update(doc(db, 'servers', serverId), { memberIds: arrayRemove(target.uid) })

  await batch.commit()

  await writeAuditLog(serverId, {
    action:     'KICK',
    actorId:    actor.uid,
    actorName:  actor.displayName,
    targetId:   target.uid,
    targetName: target.displayName,
    detail:     `${actor.displayName} kicked ${target.displayName} (cooldown: ${cooldownHours}h)${reason ? ` — "${reason}"` : ''}`,
    metadata:   { reason, cooldownHours },
  })
}

/**
 * Check if a kicked user is still in their cooldown period.
 * @returns {Promise<{ blocked: boolean, until: Date|null }>}
 */
export async function checkKickCooldown(serverId, uid) {
  const snap = await getDoc(doc(db, 'servers', serverId, 'kicks', uid))
  if (!snap.exists()) return { blocked: false, until: null }
  const until = snap.data().cooldownUntil?.toDate?.() ?? null
  if (!until || until < new Date()) return { blocked: false, until: null }
  return { blocked: true, until }
}

// ─── Visibility ───────────────────────────────────────────────────────────────

/**
 * Set a server's visibility to public or private.
 * Public servers appear in the Explore list.
 * @param {string} serverId
 * @param {'public'|'private'} visibility
 */
export async function setServerVisibility(serverId, visibility) {
  await updateDoc(doc(db, 'servers', serverId), { visibility })
}

/**
 * Subscribe to all public servers (for the Explore panel).
 * @param {function} callback  (servers: Server[]) => void
 * @returns {function} unsubscribe
 */
export function subscribePublicServers(callback) {
  const q = query(
    collection(db, 'servers'),
    where('visibility', '==', 'public'),
    orderBy('createdAt', 'asc')
  )
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  }, (err) => {
    console.warn('[serverService] subscribePublicServers error:', err)
    callback([])
  })
}

// ─── Moderation: Slow Mode ────────────────────────────────────────────────────

/**
 * Set slow mode for the server (seconds between posts per user).
 * 0 = disabled.
 */
export async function setSlowMode(serverId, seconds, actor) {
  await updateDoc(doc(db, 'servers', serverId), { slowMode: seconds })
  await writeAuditLog(serverId, {
    action:    'SLOW_MODE',
    actorId:   actor.uid,
    actorName: actor.displayName,
    detail:    seconds === 0
      ? `${actor.displayName} disabled slow mode`
      : `${actor.displayName} set slow mode to ${seconds}s`,
    metadata:  { seconds },
  })
}

// ─── Moderation: Nuke Messages ────────────────────────────────────────────────

/**
 * Delete all messages in a channel (or optionally all channels).
 * @param {string} serverId
 * @param {string|null} channelId  null = nuke every channel
 * @param {object} actor
 */
export async function nukeMessages(serverId, channelId, actor) {
  const channelIds = []
  if (channelId) {
    channelIds.push(channelId)
  } else {
    const snap = await getDocs(collection(db, 'servers', serverId, 'channels'))
    snap.docs.forEach(d => channelIds.push(d.id))
  }

  let totalDeleted = 0
  for (const cid of channelIds) {
    const msgSnap = await getDocs(
      collection(db, 'servers', serverId, 'channels', cid, 'messages')
    )
    const chunks = []
    for (let i = 0; i < msgSnap.docs.length; i += 500) {
      chunks.push(msgSnap.docs.slice(i, i + 500))
    }
    for (const chunk of chunks) {
      const b = writeBatch(db)
      chunk.forEach(m => b.delete(m.ref))
      await b.commit()
    }
    totalDeleted += msgSnap.docs.length
  }

  await writeAuditLog(serverId, {
    action:    'NUKE_MESSAGES',
    actorId:   actor.uid,
    actorName: actor.displayName,
    detail:    channelId
      ? `${actor.displayName} nuked all messages in a channel (${totalDeleted} deleted)`
      : `${actor.displayName} nuked ALL messages in the server (${totalDeleted} deleted)`,
    metadata:  { channelId, totalDeleted },
  })
}

// ─── Admin: Seed Bot Profiles ─────────────────────────────────────────────────

const BOT_PROFILES = [
  { uid: 'bot-alex',   displayName: 'Alex',   username: 'alex_cf',    avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=alex' },
  { uid: 'bot-river',  displayName: 'River',  username: 'river_cf',   avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=river' },
  { uid: 'bot-sage',   displayName: 'Sage',   username: 'sage_cf',    avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=sage' },
  { uid: 'bot-quinn',  displayName: 'Quinn',  username: 'quinn_cf',   avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=quinn' },
  { uid: 'bot-morgan', displayName: 'Morgan', username: 'morgan_cf',  avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=morgan' },
  { uid: 'bot-casey',  displayName: 'Casey',  username: 'casey_cf',   avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=casey' },
  { uid: 'bot-drew',   displayName: 'Drew',   username: 'drew_cf',    avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=drew' },
  { uid: 'bot-jamie',  displayName: 'Jamie',  username: 'jamie_cf',   avatar: 'https://api.dicebear.com/8.x/thumbs/svg?seed=jamie' },
]

/**
 * Seed hardcoded bot profiles as members of a server.
 * Safe to call multiple times — uses setDoc so it won't duplicate.
 */
export async function seedBotProfiles(serverId, actor) {
  const batch = writeBatch(db)
  const newUids = []

  for (const bot of BOT_PROFILES) {
    batch.set(doc(db, 'servers', serverId, 'members', bot.uid), {
      ...bot,
      role:     'member',
      isBot:    true,
      joinedAt: serverTimestamp(),
    })
    newUids.push(bot.uid)
  }

  batch.update(doc(db, 'servers', serverId), {
    memberIds: arrayUnion(...newUids),
  })

  await batch.commit()

  await writeAuditLog(serverId, {
    action:    'SEED_PROFILES',
    actorId:   actor.uid,
    actorName: actor.displayName,
    detail:    `${actor.displayName} seeded ${BOT_PROFILES.length} bot profiles for testing`,
    metadata:  { count: BOT_PROFILES.length },
  })
}

// ─── Admin: Simulate Chatter ──────────────────────────────────────────────────

const CHATTER_MESSAGES = [
  "honestly the best decision I ever made was going childfree 🙌",
  "anyone else feel like you have to justify your life choices at every family dinner lol",
  "the freedom to travel whenever is just *chef's kiss*",
  "my dog is literally my whole world and that's enough",
  "got so much done this weekend with no interruptions, incredible",
  "why do people assume we hate kids? we just chose differently",
  "just booked a spontaneous trip to Portugal, couldn't do that with kids",
  "the 'who will take care of you when you're old' argument is so tired",
  "my money, my time, my choice. simple as that.",
  "found this community and finally felt understood 💜",
  "climate anxiety is 100% part of my decision and I won't apologize for it",
  "anyone else get weirdly judged by strangers for this? it's wild",
  "the peace and quiet in my home is genuinely my favorite thing",
  "childfree by choice, thriving by default 😌",
  "I just want to talk about something other than kids at family gatherings, is that too much to ask",
  "my partner and I are so aligned on this and it just makes everything easier",
  "people really do get more respectful when you're older and CF lol time fixes everything",
  "just adopted a second cat, life is complete",
]

/**
 * Post random chatter messages from bot profiles into a channel.
 * @param {string} serverId
 * @param {string} channelId
 * @param {number} count   Number of messages to post (default 10)
 * @param {object} actor
 */
export async function simulateChatter(serverId, channelId, count = 10, actor) {
  const bots = [...BOT_PROFILES]
  const msgsRef = collection(db, 'servers', serverId, 'channels', channelId, 'messages')

  for (let i = 0; i < count; i++) {
    const bot = bots[Math.floor(Math.random() * bots.length)]
    const text = CHATTER_MESSAGES[Math.floor(Math.random() * CHATTER_MESSAGES.length)]
    await addDoc(msgsRef, {
      senderId:   bot.uid,
      senderName: bot.displayName,
      text,
      timestamp:  serverTimestamp(),
      isBot:      true,
    })
    // Small delay so timestamps are distinct
    await new Promise(r => setTimeout(r, 120))
  }

  await writeAuditLog(serverId, {
    action:    'SIMULATE_CHATTER',
    actorId:   actor.uid,
    actorName: actor.displayName,
    detail:    `${actor.displayName} simulated ${count} bot messages in a channel`,
    metadata:  { channelId, count },
  })
}

// ─── Roles ────────────────────────────────────────────────────────────────────
//
// Firestore schema:
//
// servers/{serverId}/roles/{roleId}
//   name:        string
//   color:       string          (hex, e.g. "#a855f7")
//   position:    number          (higher = higher in hierarchy; @everyone = 0)
//   hoist:       boolean         (show members with this role separately in member list)
//   mentionable: boolean
//   permissions: object          (see ROLE_PERMISSIONS below)
//   createdAt:   Timestamp
//
// servers/{serverId}/members/{userId}.roleIds: string[]   (array of role IDs)

export const ROLE_PERMISSIONS = {
  // General
  VIEW_CHANNELS:         'viewChannels',
  MANAGE_CHANNELS:       'manageChannels',
  MANAGE_ROLES:          'manageRoles',
  MANAGE_SERVER:         'manageServer',
  // Member management
  KICK_MEMBERS:          'kickMembers',
  BAN_MEMBERS:           'banMembers',
  // Messages
  SEND_MESSAGES:         'sendMessages',
  MANAGE_MESSAGES:       'manageMessages',
  EMBED_LINKS:           'embedLinks',
  ATTACH_FILES:          'attachFiles',
  READ_MESSAGE_HISTORY:  'readMessageHistory',
  MENTION_EVERYONE:      'mentionEveryone',
  // Voice
  CONNECT:               'connect',
  SPEAK:                 'speak',
  MUTE_MEMBERS:          'muteMembers',
  DEAFEN_MEMBERS:        'deafenMembers',
  MOVE_MEMBERS:          'moveMembers',
}

export function defaultPermissions(isAdmin = false) {
  return {
    viewChannels:        true,
    manageChannels:      isAdmin,
    manageRoles:         isAdmin,
    manageServer:        isAdmin,
    kickMembers:         isAdmin,
    banMembers:          isAdmin,
    sendMessages:        true,
    manageMessages:      isAdmin,
    embedLinks:          true,
    attachFiles:         true,
    readMessageHistory:  true,
    mentionEveryone:     isAdmin,
    connect:             true,
    speak:               true,
    muteMembers:         isAdmin,
    deafenMembers:       isAdmin,
    moveMembers:         isAdmin,
  }
}

export const PERMISSION_LABELS = {
  viewChannels:        { label: 'View Channels',         desc: 'Allows members to view channels.' },
  manageChannels:      { label: 'Manage Channels',       desc: 'Allows members to create, edit, and delete channels.' },
  manageRoles:         { label: 'Manage Roles',          desc: 'Allows members to create, edit, and assign roles.' },
  manageServer:        { label: 'Manage Server',         desc: 'Allows members to change the server name and other settings.' },
  kickMembers:         { label: 'Kick Members',          desc: 'Allows members to kick other members from the server.' },
  banMembers:          { label: 'Ban Members',           desc: 'Allows members to permanently ban other members.' },
  sendMessages:        { label: 'Send Messages',         desc: 'Allows members to send messages in text channels.' },
  manageMessages:      { label: 'Manage Messages',       desc: 'Allows members to delete messages from any member.' },
  embedLinks:          { label: 'Embed Links',           desc: 'Allows links to show embedded content.' },
  attachFiles:         { label: 'Attach Files',          desc: 'Allows members to upload files and media.' },
  readMessageHistory:  { label: 'Read Message History',  desc: 'Allows members to read previous messages in channels.' },
  mentionEveryone:     { label: 'Mention @everyone',     desc: 'Allows members to use @everyone and @here mentions.' },
  connect:             { label: 'Connect',               desc: 'Allows members to connect to voice channels.' },
  speak:               { label: 'Speak',                 desc: 'Allows members to speak in voice channels.' },
  muteMembers:         { label: 'Mute Members',          desc: 'Allows members to mute others in voice channels.' },
  deafenMembers:       { label: 'Deafen Members',        desc: 'Allows members to deafen others in voice channels.' },
  moveMembers:         { label: 'Move Members',          desc: 'Allows members to move others between voice channels.' },
}

export function subscribeServerRoles(serverId, callback) {
  return onSnapshot(collection(db, 'servers', serverId, 'roles'), (snap) => {
    const roles = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    roles.sort((a, b) => (b.position ?? 0) - (a.position ?? 0))
    callback(roles)
  }, (err) => {
    console.warn('[serverService] subscribeServerRoles error:', err)
    callback([])
  })
}

export async function createRole(serverId, name, color, actor) {
  const snap = await getDocs(collection(db, 'servers', serverId, 'roles'))
  const maxPos = snap.docs.reduce((max, d) => Math.max(max, d.data().position ?? 0), 0)
  const ref = await addDoc(collection(db, 'servers', serverId, 'roles'), {
    name: name.trim(),
    color,
    position: maxPos + 1,
    hoist: false,
    mentionable: false,
    permissions: defaultPermissions(false),
    createdAt: serverTimestamp(),
  })
  await writeAuditLog(serverId, {
    action:    'ROLE_CREATE',
    actorId:   actor.uid,
    actorName: actor.displayName,
    detail:    `${actor.displayName} created role "${name.trim()}"`,
    metadata:  { roleId: ref.id, color },
  })
  return ref.id
}

export async function updateRole(serverId, roleId, updates, actor) {
  await updateDoc(doc(db, 'servers', serverId, 'roles', roleId), updates)
  await writeAuditLog(serverId, {
    action:    'ROLE_UPDATE',
    actorId:   actor.uid,
    actorName: actor.displayName,
    detail:    `${actor.displayName} updated role`,
    metadata:  { roleId, updates },
  })
}

export async function deleteRole(serverId, roleId, actor) {
  const roleSnap = await getDoc(doc(db, 'servers', serverId, 'roles', roleId))
  const roleName = roleSnap.exists() ? roleSnap.data().name : roleId

  // Remove role from all members who have it
  const membersSnap = await getDocs(collection(db, 'servers', serverId, 'members'))
  const batch = writeBatch(db)
  membersSnap.docs.forEach(m => {
    const roleIds = m.data().roleIds ?? []
    if (roleIds.includes(roleId)) {
      batch.update(m.ref, { roleIds: arrayRemove(roleId) })
    }
  })
  batch.delete(doc(db, 'servers', serverId, 'roles', roleId))
  await batch.commit()

  await writeAuditLog(serverId, {
    action:    'ROLE_DELETE',
    actorId:   actor.uid,
    actorName: actor.displayName,
    detail:    `${actor.displayName} deleted role "${roleName}"`,
    metadata:  { roleId },
  })
}

export async function reorderRoles(serverId, roleIds) {
  const batch = writeBatch(db)
  roleIds.forEach((id, i) => {
    batch.update(doc(db, 'servers', serverId, 'roles', id), { position: roleIds.length - i })
  })
  await batch.commit()
}

export async function assignRoleToMember(serverId, memberId, roleId, actor) {
  await updateDoc(doc(db, 'servers', serverId, 'members', memberId), {
    roleIds: arrayUnion(roleId),
  })
  await writeAuditLog(serverId, {
    action:    'ROLE_ASSIGN',
    actorId:   actor.uid,
    actorName: actor.displayName,
    targetId:  memberId,
    detail:    `${actor.displayName} assigned role to member`,
    metadata:  { memberId, roleId },
  })
}

export async function removeRoleFromMember(serverId, memberId, roleId, actor) {
  await updateDoc(doc(db, 'servers', serverId, 'members', memberId), {
    roleIds: arrayRemove(roleId),
  })
  await writeAuditLog(serverId, {
    action:    'ROLE_REMOVE',
    actorId:   actor.uid,
    actorName: actor.displayName,
    targetId:  memberId,
    detail:    `${actor.displayName} removed role from member`,
    metadata:  { memberId, roleId },
  })
}

// ─── Channel Permission Overwrites ───────────────────────────────────────────
//
// servers/{serverId}/channels/{channelId}.permissionOverwrites: object
//   keyed by roleId or userId:
//   { type: 'role'|'member', allow: string[], deny: string[] }

export async function setChannelPermissionOverwrite(serverId, channelId, targetId, type, allow, deny) {
  const overwrites = {}
  overwrites[`permissionOverwrites.${targetId}`] = { type, allow, deny }
  await updateDoc(doc(db, 'servers', serverId, 'channels', channelId), overwrites)
}

export async function deleteChannelPermissionOverwrite(serverId, channelId, targetId) {
  const { deleteField } = await import('firebase/firestore')
  const overwrites = {}
  overwrites[`permissionOverwrites.${targetId}`] = deleteField()
  await updateDoc(doc(db, 'servers', serverId, 'channels', channelId), overwrites)
}

// ── Invite Links ──────────────────────────────────────────────────────────────
// Schema: servers/{serverId}/inviteLinks/{code}
//   code: string          (same as doc ID — 8 random chars)
//   createdBy: string     (uid)
//   createdByName: string
//   channelId: string | null
//   maxUses: number       (0 = unlimited)
//   uses: number
//   expiresAt: Timestamp | null
//   createdAt: Timestamp

function randomCode(len = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  let s = ''
  for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)]
  return s
}

export async function createInviteLink(serverId, { createdBy, createdByName, channelId = null, maxUses = 0, expiresInHours = 0 }) {
  const code = randomCode(8)
  const data = {
    code,
    createdBy,
    createdByName,
    channelId,
    maxUses,
    uses: 0,
    expiresAt: expiresInHours > 0
      ? Timestamp.fromDate(new Date(Date.now() + expiresInHours * 3600 * 1000))
      : null,
    createdAt: serverTimestamp(),
  }
  await setDoc(doc(db, 'servers', serverId, 'inviteLinks', code), data)
  return code
}

export async function subscribeInviteLinks(serverId, callback) {
  const q = query(collection(db, 'servers', serverId, 'inviteLinks'), orderBy('createdAt', 'desc'))
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  }, () => callback([]))
}

export async function deleteInviteLink(serverId, code) {
  await deleteDoc(doc(db, 'servers', serverId, 'inviteLinks', code))
}

// resolveInviteCode: look up a code across all servers (used on join page)
export async function resolveInviteCode(code) {
  // We need a collection group query — inviteLinks is a subcollection
  const q = query(
    collection(db, 'inviteLinks'),
    where('code', '==', code),
    limit(1)
  )
  // Fall back to per-server lookup if collection group isn't indexed
  // The canonical path approach: store code + serverId at top level
  const topSnap = await getDoc(doc(db, 'inviteCodes', code))
  if (topSnap.exists()) return topSnap.data() // { serverId, code, ... }
  return null
}

export async function createTopLevelInviteCode(serverId, code, createdBy, createdByName) {
  await setDoc(doc(db, 'inviteCodes', code), {
    serverId, code, createdBy, createdByName, createdAt: serverTimestamp(),
  })
}

export async function deleteTopLevelInviteCode(code) {
  await deleteDoc(doc(db, 'inviteCodes', code))
}

// ── Pinned Messages ───────────────────────────────────────────────────────────
// Schema: servers/{serverId}/channels/{channelId}/pins/{messageId}
//   messageId: string
//   text: string
//   senderId: string
//   senderName: string
//   senderAvatar: string
//   pinnedBy: string
//   pinnedByName: string
//   pinnedAt: Timestamp
//   attachments: array

export async function pinMessage(serverId, channelId, message, actor) {
  await setDoc(doc(db, 'servers', serverId, 'channels', channelId, 'pins', message.id), {
    messageId: message.id,
    text: message.text || '',
    senderId: message.senderId,
    senderName: message.senderName,
    senderAvatar: message.senderAvatar || null,
    attachments: message.attachments || [],
    pinnedBy: actor.uid,
    pinnedByName: actor.displayName,
    pinnedAt: serverTimestamp(),
  })
  await writeAuditLog(serverId, {
    action: 'MESSAGE_PIN',
    actorId: actor.uid,
    actorName: actor.displayName,
    detail: `${actor.displayName} pinned a message in #${channelId}`,
    metadata: { channelId, messageId: message.id },
  })
}

export async function unpinMessage(serverId, channelId, messageId, actor) {
  await deleteDoc(doc(db, 'servers', serverId, 'channels', channelId, 'pins', messageId))
  await writeAuditLog(serverId, {
    action: 'MESSAGE_UNPIN',
    actorId: actor.uid,
    actorName: actor.displayName,
    detail: `${actor.displayName} unpinned a message in #${channelId}`,
    metadata: { channelId, messageId },
  })
}

export function subscribePinnedMessages(serverId, channelId, callback) {
  const q = query(
    collection(db, 'servers', serverId, 'channels', channelId, 'pins'),
    orderBy('pinnedAt', 'desc')
  )
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  }, () => callback([]))
}

export default {
  createServer,
  subscribeUserServers,
  getServer,
  // Visibility
  setServerVisibility,
  subscribePublicServers,
  // Categories
  subscribeServerCategories,
  createCategory,
  renameCategory,
  deleteCategory,
  toggleCategoryCollapsed,
  reorderCategories,
  // Channels
  subscribeServerChannels,
  createChannel,
  renameChannel,
  deleteChannel,
  moveChannelToCategory,
  reorderChannels,
  subscribeServerMembers,
  joinServer,
  leaveServer,
  updateMemberProfile,
  // Audit log
  writeAuditLog,
  subscribeAuditLog,
  // Moderation
  banMember,
  unbanMember,
  subscribeBans,
  isUserBanned,
  kickMember,
  checkKickCooldown,
  setSlowMode,
  nukeMessages,
  // Admin tools
  seedBotProfiles,
  simulateChatter,
  // Roles
  ROLE_PERMISSIONS,
  PERMISSION_LABELS,
  defaultPermissions,
  subscribeServerRoles,
  createRole,
  updateRole,
  deleteRole,
  reorderRoles,
  assignRoleToMember,
  removeRoleFromMember,
  setChannelPermissionOverwrite,
  deleteChannelPermissionOverwrite,
  // Invite links
  createInviteLink,
  createTopLevelInviteCode,
  deleteTopLevelInviteCode,
  subscribeInviteLinks,
  deleteInviteLink,
  resolveInviteCode,
  // Pinned messages
  pinMessage,
  unpinMessage,
  subscribePinnedMessages,
}
