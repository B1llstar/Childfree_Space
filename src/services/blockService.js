// blockService.js - Centralized service for user blocking functionality
import { db } from '@/firebase.js'
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
  onSnapshot,
  deleteDoc,
  writeBatch
} from 'firebase/firestore'
import { alertService } from './alertService.js'

class BlockService {
  constructor() {
    this.listeners = []
  }

  // Generate unique ID for documents
  generateId() {
    return doc(collection(db, 'temp')).id
  }

  /**
   * Block a user
   * Creates a block document and removes any existing likes/matches between the users
   * 
   * @param {string} blockerUid - UID of the user doing the blocking
   * @param {string} blockedUid - UID of the user being blocked
   * @param {string} blockerUsername - Username of blocker (optional)
   * @param {string} blockedUsername - Username of blocked user (optional)
   * @returns {Promise<Object>} Result object with success
   */
  async blockUser(blockerUid, blockedUid, blockerUsername = 'Unknown', blockedUsername = 'Unknown') {
    try {
      // Validate - can't block yourself
      if (blockerUid === blockedUid) {
        return { success: false, error: 'Cannot block yourself' }
      }

      // Check if already blocked
      const existingBlock = await this.getBlock(blockerUid, blockedUid)
      if (existingBlock) {
        return { success: false, error: 'User already blocked' }
      }

      // Create block document
      const blockId = this.generateId()
      const blockDocRef = doc(db, 'blocks', blockId)
      await setDoc(blockDocRef, {
        blockerUid,
        blockedUid,
        blockerUsername,
        blockedUsername,
        createdAt: Timestamp.now()
      })

      // Clean up existing interactions using batch writes
      await this.cleanupInteractions(blockerUid, blockedUid)

      return { success: true, blockId }
    } catch (error) {
      console.error('Error blocking user:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Unblock a user
   * Removes the block document
   * 
   * @param {string} blockerUid - UID of the user who blocked
   * @param {string} blockedUid - UID of the user who was blocked
   * @returns {Promise<Object>} Result object with success
   */
  async unblockUser(blockerUid, blockedUid) {
    try {
      const block = await this.getBlock(blockerUid, blockedUid)
      
      if (!block) {
        return { success: false, error: 'Block not found' }
      }

      const blockRef = doc(db, 'blocks', block.id)
      await deleteDoc(blockRef)

      return { success: true }
    } catch (error) {
      console.error('Error unblocking user:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Get a specific block between two users
   * @param {string} blockerUid - UID of the blocker
   * @param {string} blockedUid - UID of the blocked user
   * @returns {Promise<Object|null>} Block document or null if not found
   */
  async getBlock(blockerUid, blockedUid) {
    try {
      const blocksRef = collection(db, 'blocks')
      const q = query(
        blocksRef,
        where('blockerUid', '==', blockerUid),
        where('blockedUid', '==', blockedUid)
      )
      
      const snapshot = await getDocs(q)
      
      if (snapshot.empty) {
        return null
      }
      
      const blockDoc = snapshot.docs[0]
      return {
        id: blockDoc.id,
        ...blockDoc.data()
      }
    } catch (error) {
      console.error('Error getting block:', error)
      return null
    }
  }

  /**
   * Check if user A has blocked user B OR user B has blocked user A
   * @param {string} userAUid - First user ID
   * @param {string} userBUid - Second user ID
   * @returns {Promise<Object>} Object with hasBlocked, isBlocked, and blocker info
   */
  async checkBlockStatus(userAUid, userBUid) {
    try {
      const [blockByA, blockByB] = await Promise.all([
        this.getBlock(userAUid, userBUid),
        this.getBlock(userBUid, userAUid)
      ])

      return {
        hasBlocked: blockByA !== null,  // userA blocked userB
        isBlocked: blockByB !== null,   // userB blocked userA
        isEitherBlocked: blockByA !== null || blockByB !== null,
        blockerUid: blockByA ? userAUid : (blockByB ? userBUid : null)
      }
    } catch (error) {
      console.error('Error checking block status:', error)
      return {
        hasBlocked: false,
        isBlocked: false,
        isEitherBlocked: false,
        blockerUid: null
      }
    }
  }

  /**
   * Get all users blocked by a specific user
   * @param {string} blockerUid - UID of the user who blocked
   * @returns {Promise<Array>} Array of blocked user UIDs
   */
  async getBlockedByUser(blockerUid) {
    try {
      const blocksRef = collection(db, 'blocks')
      const q = query(
        blocksRef,
        where('blockerUid', '==', blockerUid),
        orderBy('createdAt', 'desc')
      )
      
      const snapshot = await getDocs(q)
      const blocks = []
      
      snapshot.forEach(doc => {
        blocks.push({
          id: doc.id,
          ...doc.data()
        })
      })
      
      return blocks
    } catch (error) {
      console.error('Error getting blocked users:', error)
      return []
    }
  }

  /**
   * Get all users who have blocked a specific user
   * @param {string} blockedUid - UID of the blocked user
   * @returns {Promise<Array>} Array of blocker UIDs
   */
  async getBlockersOfUser(blockedUid) {
    try {
      const blocksRef = collection(db, 'blocks')
      const q = query(
        blocksRef,
        where('blockedUid', '==', blockedUid),
        orderBy('createdAt', 'desc')
      )
      
      const snapshot = await getDocs(q)
      const blockers = []
      
      snapshot.forEach(doc => {
        blockers.push({
          id: doc.id,
          ...doc.data()
        })
      })
      
      return blockers
    } catch (error) {
      console.error('Error getting blockers:', error)
      return []
    }
  }

  /**
   * Get all block relationships for a user (both blocked by and blocking)
   * Returns UIDs that should be filtered from all queries
   * @param {string} uid - User ID
   * @returns {Promise<Set>} Set of user IDs to filter out
   */
  async getAllBlockedUsers(uid) {
    try {
      const [blockedByUser, blockersOfUser] = await Promise.all([
        this.getBlockedByUser(uid),
        this.getBlockersOfUser(uid)
      ])

      const blockedUids = new Set()
      
      // Add users blocked by this user
      blockedByUser.forEach(block => {
        blockedUids.add(block.blockedUid)
      })
      
      // Add users who blocked this user
      blockersOfUser.forEach(block => {
        blockedUids.add(block.blockerUid)
      })

      return blockedUids
    } catch (error) {
      console.error('Error getting all blocked users:', error)
      return new Set()
    }
  }

  /**
   * Clean up all interactions (likes, matches, conversations) between two users
   * Called when a block is created
   * @param {string} userAUid - First user ID
   * @param {string} userBUid - Second user ID
   * @returns {Promise<void>}
   */
  async cleanupInteractions(userAUid, userBUid) {
    try {
      const batch = writeBatch(db)

      // Delete likes in both directions
      const likesRef = collection(db, 'likes')
      
      const likesQueries = [
        query(likesRef, where('likeSourceId', '==', userAUid), where('likeRecipientId', '==', userBUid)),
        query(likesRef, where('likeSourceId', '==', userBUid), where('likeRecipientId', '==', userAUid))
      ]

      const [likesSnapshot1, likesSnapshot2] = await Promise.all([
        getDocs(likesQueries[0]),
        getDocs(likesQueries[1])
      ])

      likesSnapshot1.forEach(doc => {
        batch.delete(doc.ref)
      })

      likesSnapshot2.forEach(doc => {
        batch.delete(doc.ref)
      })

      // Delete matches involving both users
      const matchesRef = collection(db, 'matches')
      
      const matchesQueries = [
        query(matchesRef, where('uidLikeSource', '==', userAUid), where('uidLikeAccepted', '==', userBUid)),
        query(matchesRef, where('uidLikeSource', '==', userBUid), where('uidLikeAccepted', '==', userAUid)),
        query(matchesRef, where('uidLikeAccepted', '==', userAUid), where('uidLikeSource', '==', userBUid)),
        query(matchesRef, where('uidLikeAccepted', '==', userBUid), where('uidLikeSource', '==', userAUid))
      ]

      const matchesSnapshots = await Promise.all(matchesQueries.map(q => getDocs(q)))

      matchesSnapshots.forEach(snapshot => {
        snapshot.forEach(doc => {
          batch.delete(doc.ref)
        })
      })

      // Delete conversations between the two users
      const conversationsRef = collection(db, 'conversations')
      const conversationsQuery = query(
        conversationsRef,
        where('participants', 'array-contains', userAUid)
      )

      const conversationsSnapshot = await getDocs(conversationsQuery)
      
      conversationsSnapshot.forEach(doc => {
        const data = doc.data()
        if (data.participants && data.participants.includes(userBUid)) {
          batch.delete(doc.ref)
        }
      })

      await batch.commit()
    } catch (error) {
      console.error('Error cleaning up interactions:', error)
      throw error
    }
  }

  /**
   * Filter an array of users to remove blocked users
   * @param {Array} users - Array of user objects with 'id' or 'uid' property
   * @param {string} currentUserUid - Current user's UID
   * @returns {Promise<Array>} Filtered array of users
   */
  async filterBlockedUsers(users, currentUserUid) {
    try {
      if (!users || users.length === 0) return []

      const blockedUids = await this.getAllBlockedUsers(currentUserUid)
      
      return users.filter(user => {
        const userId = user.id || user.uid || user.userId
        return !blockedUids.has(userId)
      })
    } catch (error) {
      console.error('Error filtering blocked users:', error)
      return users // Return unfiltered on error
    }
  }

  /**
   * Subscribe to real-time updates for blocks by a user
   * @param {string} blockerUid - UID of the blocker
   * @param {Function} callback - Callback function that receives the blocks array
   * @returns {Function} Unsubscribe function
   */
  subscribeToBlockedUsers(blockerUid, callback) {
    try {
      const blocksRef = collection(db, 'blocks')
      const q = query(
        blocksRef,
        where('blockerUid', '==', blockerUid),
        orderBy('createdAt', 'desc')
      )
      
      const unsubscribe = onSnapshot(q, 
        (snapshot) => {
          const blocks = []
          snapshot.forEach(doc => {
            blocks.push({
              id: doc.id,
              ...doc.data()
            })
          })
          callback(blocks, null)
        },
        (error) => {
          console.error('Error in blocks snapshot listener:', error)
          callback([], error)
        }
      )
      
      this.listeners.push(unsubscribe)
      return unsubscribe
    } catch (error) {
      console.error('Error subscribing to blocks:', error)
      callback([], error)
      return () => {}
    }
  }

  /**
   * Clean up all listeners
   */
  cleanup() {
    this.listeners.forEach(unsubscribe => {
      if (typeof unsubscribe === 'function') {
        unsubscribe()
      }
    })
    this.listeners = []
  }
}

// Export singleton instance
export const blockService = new BlockService()
export default blockService
