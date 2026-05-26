// spaceUserService.js - Childfree Space user management
import { doc, getDoc, setDoc, writeBatch, serverTimestamp } from 'firebase/firestore'
import { db } from '@/firebase.js'

const spaceUserService = {
  async getSpaceUser(uid) {
    const snap = await getDoc(doc(db, 'spaceUsers', uid))
    return snap.exists() ? snap.data() : null
  },

  async hasSpaceAccount(uid) {
    const snap = await getDoc(doc(db, 'spaceUsers', uid))
    return snap.exists()
  },

  async isUsernameAvailable(username) {
    if (!username || username.length < 3 || username.length > 30) return false
    if (!/^[a-z0-9_]+$/.test(username)) return false
    const snap = await getDoc(doc(db, 'spaceUsernames', username))
    return !snap.exists()
  },

  // Atomic batch: writes spaceUsers/{uid} + spaceUsernames/{handle} together
  async createSpaceUser(uid, { spaceUsername, displayName, avatar, cfcLinked = true }) {
    const batch = writeBatch(db)
    const now = serverTimestamp()

    batch.set(doc(db, 'spaceUsers', uid), {
      spaceUsername,
      displayName,
      avatar: avatar || '',
      cfcLinked,
      cfcUid: cfcLinked ? uid : null,
      onboardingComplete: true,
      createdAt: now,
      updatedAt: now,
    })

    batch.set(doc(db, 'spaceUsernames', spaceUsername), {
      uid,
      createdAt: now,
    })

    await batch.commit()
  },

  // Pull CF badge data from users/{uid} for display in Space
  async getCFCBadges(uid) {
    try {
      const snap = await getDoc(doc(db, 'users', uid))
      if (!snap.exists()) return null
      const data = snap.data()
      return {
        cfVerified: data.cfVerified || false,
        karmaTier: data.karmaTier || null,
        accountCreatedAt: data.createdAt || null,
      }
    } catch {
      return null
    }
  },
}

export default spaceUserService
