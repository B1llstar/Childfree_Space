/**
 * agoraVoiceService.js
 * Agora RTC voice channel integration for Childfree Space servers.
 *
 * Token flow: calls the `generateAgoraToken` Cloud Function (which uses the
 * App Certificate server-side) so the secret key never touches the client.
 *
 * Firestore presence schema:
 * servers/{serverId}/voicePresence/{uid}
 *   uid: string
 *   displayName: string
 *   avatar: string
 *   channelId: string   (which voice channel they're in)
 *   muted: boolean
 *   joinedAt: Timestamp
 */

import AgoraRTC from 'agora-rtc-sdk-ng'
import { db, functions } from '@/firebase.js'
import { httpsCallable } from 'firebase/functions'
import {
  collection, doc, setDoc, deleteDoc, onSnapshot,
  query, where, serverTimestamp,
} from 'firebase/firestore'

const APP_ID = 'e69cab5372454fbc847d1c68848510ba'

// 0=DEBUG, 1=INFO, 2=WARN, 3=ERROR, 4=NONE — use 1 to see auth diagnostics
AgoraRTC.setLogLevel(1)

let _client         = null
let _localTrack     = null
let _serverId       = null
let _channelId      = null
let _uid            = null
let _unsubPresence  = null

// Reactive state — callers should pass in Vue refs or use the subscribe API
const _callbacks = {
  onParticipantsChange: null,
  onMuteChange:         null,
  onSpeakingChange:     null,
}

// ─── Token fetch ───────────────────────────────────────────────────────────────

async function _fetchToken(channelName) {
  const generate = httpsCallable(functions, 'generateAgoraToken')
  const result   = await generate({ channelName })
  return result.data.token
}

// ─── Join ──────────────────────────────────────────────────────────────────────

/**
 * Join an Agora voice channel.
 * @param {object} opts
 *   serverId, channelId, uid, displayName, avatar
 *   onParticipantsChange(participants[]) — called whenever roster changes
 *   onMuteChange(uid, muted)            — called when any participant mutes/unmutes
 */
export async function joinVoiceChannel({ serverId, channelId, uid, displayName, avatar, onParticipantsChange, onMuteChange, onSpeakingChange }) {
  if (_client) await leaveVoiceChannel()

  _serverId  = serverId
  _channelId = channelId
  _uid       = uid
  _callbacks.onParticipantsChange = onParticipantsChange
  _callbacks.onMuteChange         = onMuteChange
  _callbacks.onSpeakingChange     = onSpeakingChange

  const agoraChannelName = `${serverId}-${channelId}`.replace(/[^a-zA-Z0-9_-]/g, '-')
  console.log('[Agora] joining channel:', agoraChannelName, '| appId:', APP_ID)

  const token = await _fetchToken(agoraChannelName)
  console.log('[Agora] token received (first 40 chars):', token?.slice(0, 40), '| length:', token?.length)

  _client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' })

  _client.on('user-published', async (user, mediaType) => {
    if (mediaType === 'audio') {
      await _client.subscribe(user, 'audio')
      user.audioTrack?.play()
    }
    _notifyParticipants()
  })

  _client.on('user-unpublished', () => _notifyParticipants())
  _client.on('user-joined',      () => _notifyParticipants())
  _client.on('user-left',        () => _notifyParticipants())

  // Speaking detection: fire every 2s with volumes for all users incl. local
  _client.on('volume-indicator', (volumes) => {
    const SPEAKING_THRESHOLD = 5 // Agora uses 0–100 scale
    const speaking = new Set()
    for (const { uid: vUid, level } of volumes) {
      if (level > SPEAKING_THRESHOLD) speaking.add(String(vUid))
    }
    _callbacks.onSpeakingChange?.(speaking)
  })

  // getUserMedia requires a secure context (https or localhost).
  // On http:// LAN URLs the browser blocks mic access entirely.
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      'Microphone access is not supported in this context. ' +
      'Voice chat requires HTTPS or localhost. ' +
      `Current origin: ${location.origin}`
    )
  }

  console.log('[Agora] calling client.join — appId:', APP_ID, 'channel:', agoraChannelName, 'uid: null')
  await _client.join(APP_ID, agoraChannelName, token, null)

  // Fire volume-indicator every 2 seconds so we can show speaking borders
  _client.enableAudioVolumeIndicator()

  // Create and publish microphone track
  _localTrack = await AgoraRTC.createMicrophoneAudioTrack()
  await _client.publish(_localTrack)

  // Write Firestore presence
  await _writePresence(serverId, channelId, uid, displayName, avatar, false)

  // Subscribe to presence for this server
  _startPresenceListener(serverId, channelId)
}

// ─── Leave ─────────────────────────────────────────────────────────────────────

export async function leaveVoiceChannel() {
  _unsubPresence?.()
  _unsubPresence = null

  if (_localTrack) {
    _localTrack.stop()
    _localTrack.close()
    _localTrack = null
  }

  if (_client) {
    await _client.leave()
    _client = null
  }

  if (_serverId && _uid) {
    await _removePresence(_serverId, _uid)
  }

  _serverId  = null
  _channelId = null
  _uid       = null
  _callbacks.onSpeakingChange?.(new Set())
}

// ─── Mute / Unmute ─────────────────────────────────────────────────────────────

export async function setMuted(muted) {
  if (!_localTrack) return
  await _localTrack.setEnabled(!muted)
  if (_serverId && _uid) {
    await _writePresence(_serverId, _channelId, _uid, null, null, muted, true)
  }
}

export function isMuted() {
  return _localTrack ? !_localTrack.enabled : true
}

// ─── Query helpers ─────────────────────────────────────────────────────────────

export function isInVoiceChannel() { return !!_client }
export function activeChannelId()  { return _channelId }
export function activeServerId()   { return _serverId }

// ─── Presence: subscribe to who's in any voice channel in this server ──────────

export function subscribeVoicePresence(serverId, callback) {
  const q = query(collection(db, 'servers', serverId, 'voicePresence'))
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  }, () => callback([]))
}

// ─── Internal ──────────────────────────────────────────────────────────────────

function _startPresenceListener(serverId, channelId) {
  _unsubPresence?.()
  const q = query(
    collection(db, 'servers', serverId, 'voicePresence'),
    where('channelId', '==', channelId)
  )
  _unsubPresence = onSnapshot(q, (snap) => {
    const participants = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    _callbacks.onParticipantsChange?.(participants)
  }, () => {})
}

function _notifyParticipants() {
  if (!_serverId || !_channelId) return
  // Re-read from Firestore is handled by the snapshot listener
}

async function _writePresence(serverId, channelId, uid, displayName, avatar, muted, updateOnly = false) {
  const ref = doc(db, 'servers', serverId, 'voicePresence', uid)
  if (updateOnly) {
    const { updateDoc } = await import('firebase/firestore')
    await updateDoc(ref, { muted })
  } else {
    await setDoc(ref, {
      uid,
      displayName: displayName ?? '',
      avatar:      avatar ?? `https://api.dicebear.com/8.x/thumbs/svg?seed=${uid}`,
      channelId,
      muted,
      joinedAt: serverTimestamp(),
    })
  }
}

async function _removePresence(serverId, uid) {
  try {
    await deleteDoc(doc(db, 'servers', serverId, 'voicePresence', uid))
  } catch {}
}

export default {
  joinVoiceChannel,
  leaveVoiceChannel,
  setMuted,
  isMuted,
  isInVoiceChannel,
  activeChannelId,
  activeServerId,
  subscribeVoicePresence,
}
