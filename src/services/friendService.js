/**
 * Friend Service
 * Manages friend requests, friend lists, and friend-related operations
 */

import { db } from '../firebase.js'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  increment,
  arrayUnion,
  arrayRemove,
  writeBatch
} from 'firebase/firestore'
import { createFriendRequestNotification, createFriendAcceptedNotification } from './notificationService.js'

/**
 * Send a friend request
 * @param {string} fromUserId - User sending the request
 * @param {string} toUserId - User receiving the request
 * @returns {Promise<Object>} Result with success status
 */
export const sendFriendRequest = async (fromUserId, toUserId) => {
  try {
    // Prevent self-friending
    if (fromUserId === toUserId) {
      throw new Error('Cannot send friend request to yourself')
    }

    // Check if already friends (single friendship document)
    const userIds = [fromUserId, toUserId].sort()
    const friendshipId = `${userIds[0]}_${userIds[1]}`
    const friendshipRef = doc(db, 'friendships', friendshipId)
    const friendshipSnap = await getDoc(friendshipRef)

    if (friendshipSnap.exists()) {
      throw new Error('Already friends or request pending')
    }

    // Get sender and recipient info
    const [senderDoc, recipientDoc] = await Promise.all([
      getDoc(doc(db, 'users', fromUserId)),
      getDoc(doc(db, 'users', toUserId))
    ])
    
    if (!senderDoc.exists()) {
      throw new Error('Sender not found')
    }
    if (!recipientDoc.exists()) {
      throw new Error('Recipient not found')
    }
    
    const senderData = senderDoc.data()
    const recipientData = recipientDoc.data()

    // Create friend request document with all required fields
    const requestRef = doc(db, 'friendRequests', `${fromUserId}_${toUserId}`)
    await setDoc(requestRef, {
      fromUserId,
      toUserId,
      fromUsername: senderData.username,
      toUsername: recipientData.username,
      fromDisplayName: senderData.displayName || senderData.username,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    })
    
    console.log(`✅ Friend request document created: ${fromUserId}_${toUserId}`)
    
    // Create notification for recipient
    try {
      await createFriendRequestNotification(toUserId, senderData.username, fromUserId)
    } catch (notifError) {
      console.warn('Failed to create friend request notification:', notifError)
    }

    console.log(`Friend request sent from ${fromUserId} to ${toUserId}`)
    return { success: true }
  } catch (error) {
    console.error('Error sending friend request:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Accept a friend request (using Cloud Function)
 * @param {string} requestId - Friend request ID (format: fromUserId_toUserId)
 * @param {string} currentUserId - Current user's ID
 * @returns {Promise<Object>} Result with success status
 */
export const acceptFriendRequest = async (requestId, currentUserId) => {
  console.log(`[FriendService] Calling Cloud Function to accept friend request - RequestID: ${requestId}`)
  
  try {
    const { getFunctions, httpsCallable } = await import('firebase/functions')
    const functions = getFunctions()
    const acceptFriendRequestFn = httpsCallable(functions, 'acceptFriendRequest')
    
    const result = await acceptFriendRequestFn({ requestId })
    
    console.log('[FriendService] ✅ Friend request accepted successfully via Cloud Function:', result.data)
    return { success: true, friendshipId: result.data.friendshipId }
    
  } catch (error) {
    console.error('[FriendService] ❌ Error calling acceptFriendRequest Cloud Function:', error)
    console.error('[FriendService] Error details:', {
      code: error.code,
      message: error.message
    })
    return { success: false, error: error.message }
  }
}

/**
 * Decline a friend request
 * @param {string} requestId - Friend request ID
 * @param {string} currentUserId - Current user's ID
 * @returns {Promise<Object>} Result with success status
 */
export const declineFriendRequest = async (requestId, currentUserId) => {
  try {
    const requestRef = doc(db, 'friendRequests', requestId)
    const requestSnap = await getDoc(requestRef)

    if (!requestSnap.exists()) {
      throw new Error('Friend request not found')
    }

    const requestData = requestSnap.data()

    // Verify the current user is the recipient
    if (requestData.toUserId !== currentUserId) {
      throw new Error('Unauthorized to decline this request')
    }

    await deleteDoc(requestRef)

    console.log(`Friend request declined: ${requestId}`)
    return { success: true }
  } catch (error) {
    console.error('Error declining friend request:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Cancel a sent friend request
 * @param {string} requestId - Friend request ID
 * @param {string} currentUserId - Current user's ID
 * @returns {Promise<Object>} Result with success status
 */
export const cancelFriendRequest = async (requestId, currentUserId) => {
  try {
    const requestRef = doc(db, 'friendRequests', requestId)
    const requestSnap = await getDoc(requestRef)

    if (!requestSnap.exists()) {
      throw new Error('Friend request not found')
    }

    const requestData = requestSnap.data()

    // Verify the current user is the sender
    if (requestData.fromUserId !== currentUserId) {
      throw new Error('Unauthorized to cancel this request')
    }

    await deleteDoc(requestRef)

    console.log(`Friend request cancelled: ${requestId}`)
    return { success: true }
  } catch (error) {
    console.error('Error cancelling friend request:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Remove a friend
 * @param {string} userId - Current user's ID
 * @param {string} friendId - Friend's ID
 * @returns {Promise<Object>} Result with success status
 */
export const removeFriend = async (userId, friendId) => {
  try {
    // Delete single friendship document
    const userIds = [userId, friendId].sort()
    const friendshipId = `${userIds[0]}_${userIds[1]}`

    await deleteDoc(doc(db, 'friendships', friendshipId))

    // Update friend counts
    const batch = writeBatch(db)
    batch.update(doc(db, 'users', userId), {
      friendCount: increment(-1)
    })
    batch.update(doc(db, 'users', friendId), {
      friendCount: increment(-1)
    })
    await batch.commit()

    console.log(`Friendship removed between ${userId} and ${friendId}`)
    return { success: true }
  } catch (error) {
    console.error('Error removing friend:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Get incoming friend requests for a user
 * @param {string} userId - User's ID
 * @returns {Promise<Array>} Array of incoming friend requests with user data
 */
export const getIncomingFriendRequests = async (userId) => {
  try {
    const requestsRef = collection(db, 'friendRequests')
    const q = query(
      requestsRef,
      where('toUserId', '==', userId),
      where('status', '==', 'pending'),
      orderBy('createdAt', 'desc')
    )

    const snapshot = await getDocs(q)
    const requests = []

    for (const docSnap of snapshot.docs) {
      const requestData = { id: docSnap.id, ...docSnap.data() }
      
      // Get sender's profile info
      const senderDoc = await getDoc(doc(db, 'users', requestData.fromUserId))
      if (senderDoc.exists()) {
        const senderData = senderDoc.data()
        
        // Get profile picture based on reasonForBeingHere
        let photoURL = '/assets/default-avatar.png'
        try {
          const reason = senderData.reasonForBeingHere
          if (reason === 'romance' || reason === 'both') {
            const romancePrefsSnap = await getDoc(doc(db, 'users', requestData.fromUserId, 'romance', 'preferences'))
            if (romancePrefsSnap.exists() && romancePrefsSnap.data().profilePicture) {
              photoURL = romancePrefsSnap.data().profilePicture
            }
          } else if (reason === 'friendship') {
            const friendshipPrefsSnap = await getDoc(doc(db, 'users', requestData.fromUserId, 'friendship', 'preferences'))
            if (friendshipPrefsSnap.exists() && friendshipPrefsSnap.data().profilePicture) {
              photoURL = friendshipPrefsSnap.data().profilePicture
            }
          }
        } catch (photoError) {
          console.warn('Error fetching profile photo:', photoError)
        }

        requestData.senderInfo = {
          username: senderData.username,
          displayName: senderData.displayName || senderData.username,
          photoURL,
          bio: senderData.bio || ''
        }
      }

      requests.push(requestData)
    }

    return requests
  } catch (error) {
    console.error('Error getting incoming friend requests:', error)
    return []
  }
}

/**
 * Get outgoing friend requests for a user
 * @param {string} userId - User's ID
 * @returns {Promise<Array>} Array of outgoing friend requests with user data
 */
export const getOutgoingFriendRequests = async (userId) => {
  try {
    const requestsRef = collection(db, 'friendRequests')
    const q = query(
      requestsRef,
      where('fromUserId', '==', userId),
      where('status', '==', 'pending'),
      orderBy('createdAt', 'desc')
    )

    const snapshot = await getDocs(q)
    const requests = []

    for (const docSnap of snapshot.docs) {
      const requestData = { id: docSnap.id, ...docSnap.data() }
      
      // Get recipient's profile info
      const recipientDoc = await getDoc(doc(db, 'users', requestData.toUserId))
      if (recipientDoc.exists()) {
        const recipientData = recipientDoc.data()
        
        // Get profile picture
        let photoURL = '/assets/default-avatar.png'
        try {
          const reason = recipientData.reasonForBeingHere
          if (reason === 'romance' || reason === 'both') {
            const romancePrefsSnap = await getDoc(doc(db, 'users', requestData.toUserId, 'romance', 'preferences'))
            if (romancePrefsSnap.exists() && romancePrefsSnap.data().profilePicture) {
              photoURL = romancePrefsSnap.data().profilePicture
            }
          } else if (reason === 'friendship') {
            const friendshipPrefsSnap = await getDoc(doc(db, 'users', requestData.toUserId, 'friendship', 'preferences'))
            if (friendshipPrefsSnap.exists() && friendshipPrefsSnap.data().profilePicture) {
              photoURL = friendshipPrefsSnap.data().profilePicture
            }
          }
        } catch (photoError) {
          console.warn('Error fetching profile photo:', photoError)
        }

        requestData.recipientInfo = {
          username: recipientData.username,
          displayName: recipientData.displayName || recipientData.username,
          photoURL,
          bio: recipientData.bio || ''
        }
      }

      requests.push(requestData)
    }

    return requests
  } catch (error) {
    console.error('Error getting outgoing friend requests:', error)
    return []
  }
}

/**
 * Get all friends for a user
 * @param {string} userId - User's ID
 * @returns {Promise<Array>} Array of friends with their data
 */
export const getFriends = async (userId) => {
  try {
    // Query friendships collection where user is in the users array
    const friendshipsRef = collection(db, 'friendships')
    const q = query(friendshipsRef, where('users', 'array-contains', userId))
    const snapshot = await getDocs(q)
    
    const friends = []
    
    for (const docSnap of snapshot.docs) {
      const friendshipData = docSnap.data()
      
      // Get the other user's ID (the one that's not the current user)
      const friendId = friendshipData.users.find(uid => uid !== userId)
      
      if (!friendId) continue
      
      // Get friend's user document
      const friendDoc = await getDoc(doc(db, 'users', friendId))
      if (!friendDoc.exists()) continue
      
      const friendData = friendDoc.data()
      
      // Get profile picture based on reasonForBeingHere
      let photoURL = '/assets/default-avatar.png'
      try {
        const reason = friendData.reasonForBeingHere
        if (reason === 'romance' || reason === 'both') {
          const romancePrefsSnap = await getDoc(doc(db, 'users', friendId, 'romance', 'preferences'))
          if (romancePrefsSnap.exists() && romancePrefsSnap.data().profilePicture) {
            photoURL = romancePrefsSnap.data().profilePicture
          }
        } else if (reason === 'friendship') {
          const friendshipPrefsSnap = await getDoc(doc(db, 'users', friendId, 'friendship', 'preferences'))
          if (friendshipPrefsSnap.exists() && friendshipPrefsSnap.data().profilePicture) {
            photoURL = friendshipPrefsSnap.data().profilePicture
          }
        }
      } catch (photoError) {
        console.warn('Error fetching profile photo:', photoError)
      }
      
      friends.push({
        id: friendId,
        username: friendData.username,
        displayName: friendData.displayName || friendData.username,
        photoURL,
        bio: friendData.bio || '',
        friendsSince: friendshipData.createdAt,
        lastActive: friendData.lastActive || null
      })
    }

    return friends
  } catch (error) {
    console.error('Error getting friends:', error)
    return []
  }
}

/**
 * Check if two users are friends
 * @param {string} userId1 - First user's ID
 * @param {string} userId2 - Second user's ID
 * @returns {Promise<boolean>} True if friends
 */
export const areFriends = async (userId1, userId2) => {
  try {
    const userIds = [userId1, userId2].sort()
    const friendshipId = `${userIds[0]}_${userIds[1]}`
    const friendshipRef = doc(db, 'friendships', friendshipId)
    const friendshipSnap = await getDoc(friendshipRef)
    return friendshipSnap.exists()
  } catch (error) {
    console.error('Error checking friendship:', error)
    return false
  }
}

/**
 * Get friend request status between two users
 * @param {string} userId1 - First user's ID
 * @param {string} userId2 - Second user's ID
 * @returns {Promise<Object|null>} Friend request if exists, null otherwise
 */
export const getFriendRequestStatus = async (userId1, userId2) => {
  try {
    const requestRef1 = doc(db, 'friendRequests', `${userId1}_${userId2}`)
    const requestRef2 = doc(db, 'friendRequests', `${userId2}_${userId1}`)
    
    const [snap1, snap2] = await Promise.all([
      getDoc(requestRef1),
      getDoc(requestRef2)
    ])

    if (snap1.exists()) {
      return { id: snap1.id, ...snap1.data(), direction: 'sent' }
    }
    if (snap2.exists()) {
      return { id: snap2.id, ...snap2.data(), direction: 'received' }
    }

    return null
  } catch (error) {
    console.error('Error getting friend request status:', error)
    return null
  }
}

export default {
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
  cancelFriendRequest,
  removeFriend,
  getIncomingFriendRequests,
  getOutgoingFriendRequests,
  getFriends,
  areFriends,
  getFriendRequestStatus
}
