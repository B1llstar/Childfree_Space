/**
 * DM Service - Enhanced messaging with typing indicators, timestamps, and group chats
 * Supports both private (1:1) and group conversations
 */

import { ref, computed, watch } from 'vue'
import {
  collection,
  doc,
  query,
  where,
  orderBy,
  limit,
  limitToLast,
  startAfter,
  endBefore,
  onSnapshot,
  addDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
  writeBatch,
  getDoc,
  getDocs,
  arrayUnion,
  arrayRemove,
  deleteField
} from 'firebase/firestore'
import { db } from '@/firebase.js'
import { dismissConversationNotifications, createMessageNotification } from './notificationService.js'
// Capacitor not used in web app
// MP3 notification sounds - custom sounds to override default OS sounds
// Using MP3s everywhere for consistent branding across all platforms
import { playSoftAffirmationMP3, playQuietMomentMP3 } from '../utils/pushNotificationSounds.js'
// Mini chat state helpers - check if conversations are open/expanded in footer widget
import { isConversationExpandedInMiniChat } from '@/composables/useFooterChat.js'
// Review prompt service for triggering "enjoying the app?" prompt
import reviewPromptService from './reviewPromptService.js'
// Display name service for consistent name resolution
import { getDisplayName } from './displayNameService.js'

// Message pagination config
const MESSAGES_PER_PAGE = 50
const MESSAGES_INITIAL_LOAD = 50

class DMService {
  constructor() {
    // Reactive state
    this.conversations = ref([])
    this.activeConversation = ref(null)
    this.conversationMessages = ref({}) // { conversationId: [messages] }
    this.typingUsers = ref({}) // { conversationId: { userId: timestamp } }
    this.isLoading = ref(false)
    this.error = ref(null)

    // Current user
    this.currentUserId = null
    this.currentUsername = null
    this.currentUserPhoto = null

    // Presence tracking (for smart push notification filtering)
    this.appState = ref('foreground') // 'foreground' | 'background'
    this.inActiveCall = ref(false)
    this.isOnDmPage = ref(false) // Track if user is currently viewing the DM page

    // Message pagination state
    this.messagesPagination = ref({}) // { conversationId: { hasMore, loading, oldestDoc } }
    this.loadingMoreMessages = ref({}) // { conversationId: boolean }

    // Unsubscribe functions
    this._conversationsUnsubscribe = null
    this._messagesUnsubscribes = {}
    this._typingUnsubscribes = {}
    this._presenceUpdateInterval = null
    this._visibilityChangeHandler = null // Store handler to remove it later
    this._oldestMessageDocs = {} // Store oldest document for pagination

    // Participant cache for fast conversation loading
    this._participantCache = {} // { oduserId: { username, displayName, photoURL, isOnline, lastActive } }
    this._loadingParticipants = new Set() // Track which participants are being loaded

    // Track message counts for detecting NEW messages (not initial loads)
    this._previousMessageCounts = {} // { conversationId: count }
    this._initialLoadComplete = {} // { conversationId: boolean }

    // Computed properties
    this.totalUnreadCount = computed(() => {
      return this.conversations.value.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
    })

    this.unreadConversationsCount = computed(() => {
      return this.conversations.value.filter(c => (c.unreadCount || 0) > 0).length
    })

    // Watch active conversation changes to update presence
    watch(() => this.activeConversation.value, (newConv, oldConv) => {
      if (newConv?.id !== oldConv?.id) {
        this._updatePresence()
      }
    })

    // Watch app state changes
    this._setupAppStateListeners()

    console.log('💬 DMService initialized')
  }

  /**
   * Setup listeners for app state changes (foreground/background)
   */
  _setupAppStateListeners() {
    if (typeof document !== 'undefined') {
      // Web: Listen to visibility change
      // Store the handler reference so we can remove it later
      this._visibilityChangeHandler = () => {
        this.appState.value = document.hidden ? 'background' : 'foreground'
        this._updatePresence()
      }
      document.addEventListener('visibilitychange', this._visibilityChangeHandler)
    }
    
    // Mobile: Capacitor App state listener
    if (false) {
      this._setupMobileAppStateListener()
    }
  }

  /**
   * Setup mobile app state listener (for native platforms only)
   */
  async _setupMobileAppStateListener() {
    // Capacitor not available in web app — use Page Visibility API instead
    document.addEventListener('visibilitychange', () => {
      this.appState.value = document.hidden ? 'background' : 'foreground'
      this._updatePresence()
    })
  }

  /**
   * Update user presence in Firestore for smart push notification filtering
   */
  async _updatePresence() {
    if (!this.currentUserId) return

    try {
      const presenceRef = doc(db, 'users', this.currentUserId, 'presence', 'dm')
      
      await setDoc(presenceRef, {
        activeConversationId: this.activeConversation.value?.id || null,
        lastActive: serverTimestamp(),
        platform: false ? (Capacitor.getPlatform() === 'android' ? 'android' : 'ios') : 'web',
        appState: this.appState.value,
        inActiveCall: this.inActiveCall.value
      }, { merge: true })
      
      // console.log('📍 Presence updated:', {
      //   conversation: this.activeConversation.value?.id,
      //   appState: this.appState.value
      // })
    } catch (error) {
      console.warn('Could not update presence:', error)
    }
  }

  /**
   * Start periodic presence updates (every 15 seconds while app is active)
   * Reduced from 30s to 15s for more accurate push notification filtering
   */
  _startPresenceUpdates() {
    // Update immediately
    this._updatePresence()

    // Then update every 15 seconds (reduced from 30s for better accuracy)
    this._presenceUpdateInterval = setInterval(() => {
      if (this.appState.value === 'foreground') {
        this._updatePresence()
      }
    }, 15000)
  }

  /**
   * Stop periodic presence updates
   */
  _stopPresenceUpdates() {
    if (this._presenceUpdateInterval) {
      clearInterval(this._presenceUpdateInterval)
      this._presenceUpdateInterval = null
    }
  }

  /**
   * Set call state (used by dmCallService)
   */
  setCallState(inCall) {
    this.inActiveCall.value = inCall
    this._updatePresence()
  }

  /**
   * Force an immediate presence update and wait for it to complete
   * Use this when opening a conversation to ensure presence is written
   * before any new messages can trigger push notifications
   * @returns {Promise<void>}
   */
  async forcePresenceUpdate() {
    return this._updatePresence()
  }

  /**
   * Set DM page state (called by DirectMessagesPage on mount/unmount)
   * This controls whether in-page sounds play vs push notification sounds
   */
  setOnDmPage(isOnPage) {
    this.isOnDmPage.value = isOnPage
    console.log(`📍 DM page state: ${isOnPage ? 'on page' : 'off page'}`)
  }

  /**
   * Initialize DM service for a user
   */
  async initialize(userId, username, photoURL = null) {
    console.log('💬 Initializing DMService for:', { userId, username })

    if (!userId || !username) {
      console.warn('⚠️ Cannot initialize without userId and username')
      return
    }

    this.cleanup()

    this.currentUserId = userId
    this.currentUsername = username.toLowerCase()
    this.currentUserPhoto = photoURL
    this.isLoading.value = true

    // Start presence tracking
    this._startPresenceUpdates()

    try {
      // Listen to all conversations where user is a participant
      const conversationsRef = collection(db, 'dmConversations')
      const q = query(
        conversationsRef,
        where('participantIds', 'array-contains', userId),
        orderBy('lastMessageTime', 'desc')
      )

      this._conversationsUnsubscribe = onSnapshot(q, async (snapshot) => {
        const conversations = []

        // PHASE 1: Quick load - just get conversation data without participant details
        for (const docSnap of snapshot.docs) {
          const data = docSnap.data()

          // Skip conversations hidden by this user
          if (data.hiddenBy && data.hiddenBy[userId]) {
            continue
          }

          // Calculate unread count for current user
          const unreadCount = data.unreadCounts?.[userId] || 0

          // Create conversation with minimal participant info (no async calls yet)
          const participants = data.participantIds.map(id => ({
            id,
            username: this._participantCache[id]?.username || '',
            displayName: this._participantCache[id]?.displayName || '',
            photoURL: this._participantCache[id]?.photoURL || '/assets/default-avatar.png',
            isOnline: this._participantCache[id]?.isOnline || false,
            lastActive: this._participantCache[id]?.lastActive || null
          }))

          const conversation = {
            id: docSnap.id,
            ...data,
            participants,
            unreadCount,
            isGroup: data.participantIds.length > 2
          }

          conversations.push(conversation)
        }

        // Update the conversations array immediately (fast render)
        this.conversations.value = conversations
        this.isLoading.value = false

        // PHASE 2: Background load - fetch participant details asynchronously
        this._loadParticipantsInBackground(conversations, userId)

        // NOTE: Message listeners are now set up on-demand when a conversation is activated
        // via loadMessagesForConversation() - this prevents loading all conversations' messages at once
      })

    } catch (error) {
      console.error('Error initializing DMService:', error)
      this.error.value = error.message
      this.isLoading.value = false
    }
  }

  /**
   * Listen to messages in a conversation (with pagination - loads last N messages)
   */
  _listenToMessages(conversationId) {
    const messagesRef = collection(db, 'dmConversations', conversationId, 'messages')
    // Query last N messages ordered by timestamp descending, then reverse for display
    const q = query(
      messagesRef,
      orderBy('timestamp', 'desc'),
      limit(MESSAGES_INITIAL_LOAD)
    )

    // Initialize pagination state
    this.messagesPagination.value[conversationId] = {
      hasMore: true,
      loading: false
    }

    this._messagesUnsubscribes[conversationId] = onSnapshot(q, (snapshot) => {
      const messages = []
      let oldestDoc = null

      snapshot.forEach((docSnap) => {
        messages.push({
          id: docSnap.id,
          ...docSnap.data()
        })
        // Track the oldest document for pagination
        oldestDoc = docSnap
      })

      // Reverse to get chronological order (oldest first)
      messages.reverse()

      // Store oldest doc for loadMoreMessages
      this._oldestMessageDocs[conversationId] = oldestDoc

      // Check if there might be more messages
      this.messagesPagination.value[conversationId] = {
        ...this.messagesPagination.value[conversationId],
        hasMore: snapshot.size >= MESSAGES_INITIAL_LOAD
      }

      // Get any existing older messages we've already loaded
      const existingMessages = this.conversationMessages.value[conversationId] || []

      // Create a Set of new message IDs for quick lookup
      const newMessageIds = new Set(messages.map(m => m.id))

      // Keep only older messages that are NOT in the new messages (avoid duplicates)
      const existingOlderMessages = existingMessages.filter(msg => {
        // Skip if this message ID is already in the new messages
        if (newMessageIds.has(msg.id)) return false

        // Keep messages that are older than our oldest new message
        if (messages.length === 0) return true
        const oldestNewTimestamp = messages[0]?.timestamp?.toMillis?.() || 0
        const msgTimestamp = msg.timestamp?.toMillis?.() || 0
        return msgTimestamp < oldestNewTimestamp
      })

      // Merge: older loaded messages + new real-time messages
      const mergedMessages = [...existingOlderMessages, ...messages]

      // ─────────────────────────────────────────────────────────────────
      // SOUND & NOTIFICATION LOGIC (using custom MP3 sounds)
      // Play sound when a NEW message arrives from another user
      // Uses custom MP3 files to override default OS notification sounds
      //
      // Sound Logic:
      // - Chat expanded (DM page active OR mini chat expanded): soft affirmation MP3
      // - Chat not expanded (mini chat minimized/closed): quiet moment MP3 + push notification
      // ─────────────────────────────────────────────────────────────────
      const previousCount = this._previousMessageCounts[conversationId] || 0
      const currentCount = mergedMessages.length

      // Get the newest message (last in the array)
      const newestMessage = mergedMessages.length > 0 ? mergedMessages[mergedMessages.length - 1] : null

      // Only check for new messages after initial load is complete
      if (this._initialLoadComplete[conversationId] && currentCount > previousCount) {
        // Only process if:
        // 1. Message is from another user (not our own message)
        // 2. App is in foreground (push notifications handle background)
        // 3. It's a real message (not a system message)
        const shouldProcessSound = newestMessage &&
          newestMessage.senderId !== this.currentUserId &&
          newestMessage.type !== 'system' &&
          this.appState.value === 'foreground'

        if (shouldProcessSound) {
          // Determine if user is actively viewing this conversation
          const activeConvId = this.activeConversation.value?.id
          // Simple check: are they on the /direct-messages page?
          const isOnDmPage = typeof window !== 'undefined' && window.location.pathname === '/direct-messages'
          const isActiveOnDmPage = isOnDmPage && activeConvId === conversationId
          const isExpandedInMiniChat = isConversationExpandedInMiniChat(conversationId)
          const isUserViewingChat = isActiveOnDmPage || isExpandedInMiniChat

          console.log('🔔 [dmService] Sound decision:', {
            conversationId,
            activeConvId,
            isOnDmPage,
            isActiveOnDmPage,
            isExpandedInMiniChat,
            isUserViewingChat
          })

          if (isUserViewingChat) {
            // User is viewing this chat (either on DM page or mini chat expanded)
            // Play soft affirmation MP3 - no push notification needed
            console.log('🔊 [dmService] Playing soft affirmation MP3 (chat is visible)')
            playSoftAffirmationMP3()
          } else {
            // User is NOT viewing this chat
            // Play quiet moment MP3 and send push notification
            console.log(`🔊 [dmService] Playing quiet moment MP3 (chat not visible) - isOnDmPage=${isOnDmPage}, activeConvId=${activeConvId}, conversationId=${conversationId}`)
            playQuietMomentMP3()

            // Get sender info for notification
            const senderName = this._participantCache[newestMessage.senderId]?.displayName ||
                               this._participantCache[newestMessage.senderId]?.username ||
                               newestMessage.senderUsername ||
                               'Someone'
            const messagePreview = newestMessage.text?.substring(0, 100) || 'New message'

            // Check if this is a group conversation
            const conversation = this.conversations.value.find(c => c.id === conversationId)
            const isGroup = conversation?.isGroup || conversation?.participantIds?.length > 2
            const groupName = conversation?.groupName

            // Build title and body based on conversation type
            let notificationTitle, notificationBody
            if (isGroup && groupName) {
              notificationTitle = `👥 ${groupName}`
              notificationBody = `${senderName}: ${messagePreview}`
            } else {
              notificationTitle = `💬 ${senderName}`
              notificationBody = messagePreview
            }

            // ─────────────────────────────────────────────────────────────────
            // ELECTRON NATIVE NOTIFICATION (silent - we play our own sound)
            // Show when user is NOT viewing this specific conversation
            // ─────────────────────────────────────────────────────────────────
            if (
              typeof window !== 'undefined' &&
              window.isElectronApp &&
              window.electronAPI?.showNotification
            ) {
              Promise.all([
                window.electronAPI.isWindowVisible(),
                window.electronAPI.isWindowFocused?.() ?? Promise.resolve(false)
              ]).then(([isVisible, isFocused]) => {
                // Show notification if window is not visible, not focused, or user not viewing this chat
                const shouldShowNotification = !isVisible || !isFocused || !isUserViewingChat

                if (shouldShowNotification) {
                  console.log('📬 Showing Electron DM notification (silent):', notificationTitle, { isVisible, isFocused, isUserViewingChat })
                  // Electron main.js already has silent: true hardcoded
                  window.electronAPI.showNotification(
                    notificationTitle,
                    notificationBody,
                    `/direct-messages?conversation=${conversationId}`
                  )
                }
              }).catch(err => {
                console.warn('⚠️ Could not check Electron window state:', err)
              })
            }

            // ─────────────────────────────────────────────────────────────────
            // BROWSER NOTIFICATION (for non-Electron desktop browsers)
            // ─────────────────────────────────────────────────────────────────
            if (
              typeof window !== 'undefined' &&
              !window.isElectronApp &&
              'Notification' in window &&
              Notification.permission === 'granted'
            ) {
              // Check if document is hidden (user switched tabs/windows)
              if (document.hidden || !document.hasFocus()) {
                console.log('📬 Showing browser notification (silent):', notificationTitle)
                const notification = new Notification(notificationTitle, {
                  body: notificationBody,
                  icon: '/favicon.ico',
                  tag: `dm-${conversationId}`, // Replace previous notification for same conversation
                  silent: true, // Suppress browser notification sound - we already played our MP3
                  requireInteraction: false
                })

                // Click handler to open the conversation
                notification.onclick = () => {
                  window.focus()
                  window.location.href = `/direct-messages?conversation=${conversationId}`
                  notification.close()
                }

                // Auto-close after 5 seconds
                setTimeout(() => notification.close(), 5000)
              }
            }
          }
        }
      }

      // Mark initial load as complete and update count for next comparison
      this._initialLoadComplete[conversationId] = true
      this._previousMessageCounts[conversationId] = currentCount

      // ─────────────────────────────────────────────────────────────────
      // REVIEW PROMPT TRIGGER
      // Track messages for the "5+ messages in 30 min" review prompt trigger
      // ─────────────────────────────────────────────────────────────────
      if (this._initialLoadComplete[conversationId] && newestMessage) {
        reviewPromptService.onMessageReceived(
          conversationId,
          newestMessage,
          this.currentUserId
        )
      }
      // ─────────────────────────────────────────────────────────────────

      // Update messages
      this.conversationMessages.value = {
        ...this.conversationMessages.value,
        [conversationId]: mergedMessages
      }

      // Update unread count
      this._updateUnreadCount(conversationId, mergedMessages)
    })
  }

  /**
   * Load more (older) messages for a conversation
   */
  async loadMoreMessages(conversationId) {
    const pagination = this.messagesPagination.value[conversationId]
    if (!pagination?.hasMore || pagination?.loading) {
      return { loaded: 0, hasMore: pagination?.hasMore || false }
    }

    const oldestDoc = this._oldestMessageDocs[conversationId]
    if (!oldestDoc) {
      return { loaded: 0, hasMore: false }
    }

    // Set loading state
    this.messagesPagination.value[conversationId] = {
      ...pagination,
      loading: true
    }
    this.loadingMoreMessages.value[conversationId] = true

    try {
      const messagesRef = collection(db, 'dmConversations', conversationId, 'messages')
      const q = query(
        messagesRef,
        orderBy('timestamp', 'desc'),
        startAfter(oldestDoc),
        limit(MESSAGES_PER_PAGE)
      )

      const snapshot = await getDocs(q)
      const olderMessages = []
      let newOldestDoc = null

      snapshot.forEach((docSnap) => {
        olderMessages.push({
          id: docSnap.id,
          ...docSnap.data()
        })
        newOldestDoc = docSnap
      })

      // Reverse to chronological order
      olderMessages.reverse()

      if (olderMessages.length > 0) {
        // Update oldest doc for next pagination
        this._oldestMessageDocs[conversationId] = newOldestDoc

        // Prepend older messages to existing
        const existingMessages = this.conversationMessages.value[conversationId] || []
        this.conversationMessages.value = {
          ...this.conversationMessages.value,
          [conversationId]: [...olderMessages, ...existingMessages]
        }
      }

      // Update pagination state
      const hasMore = snapshot.size >= MESSAGES_PER_PAGE
      this.messagesPagination.value[conversationId] = {
        hasMore,
        loading: false
      }

      return { loaded: olderMessages.length, hasMore }
    } catch (error) {
      console.error('Error loading more messages:', error)
      this.messagesPagination.value[conversationId] = {
        ...pagination,
        loading: false
      }
      return { loaded: 0, hasMore: true }
    } finally {
      this.loadingMoreMessages.value[conversationId] = false
    }
  }

  /**
   * Check if conversation has more messages to load
   */
  hasMoreMessages(conversationId) {
    return this.messagesPagination.value[conversationId]?.hasMore || false
  }

  /**
   * Check if currently loading more messages
   */
  isLoadingMoreMessages(conversationId) {
    return this.loadingMoreMessages.value[conversationId] || false
  }

  /**
   * Listen to typing indicators
   */
  _listenToTypingIndicators(conversationId) {
    const typingRef = doc(db, 'dmConversations', conversationId, 'typing', 'current')

    this._typingUnsubscribes[conversationId] = onSnapshot(typingRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data()
        
        // Filter out stale typing indicators (older than 5 seconds)
        const now = Date.now()
        const activeTypers = {}
        
        Object.entries(data).forEach(([userId, timestamp]) => {
          const typingTime = timestamp?.toMillis?.() || timestamp
          if (now - typingTime < 5000) {
            activeTypers[userId] = timestamp
          }
        })

        this.typingUsers.value[conversationId] = activeTypers
      } else {
        this.typingUsers.value[conversationId] = {}
      }
    })
  }

  /**
   * Load messages for a specific conversation (on-demand)
   * Call this when a conversation is opened/activated
   */
  loadMessagesForConversation(conversationId) {
    if (!conversationId) return

    // Set up message listener if not already listening
    if (!this._messagesUnsubscribes[conversationId]) {
      console.log(`📨 Loading messages for conversation: ${conversationId}`)
      this._listenToMessages(conversationId)
    }

    // Set up typing indicator listener if not already listening
    if (!this._typingUnsubscribes[conversationId]) {
      this._listenToTypingIndicators(conversationId)
    }
  }

  /**
   * Update unread count for current user
   */
  _updateUnreadCount(conversationId, messages) {
    const conversation = this.conversations.value.find(c => c.id === conversationId)
    if (!conversation) return

    const unreadMessages = messages.filter(msg => 
      msg.senderId !== this.currentUserId &&
      !msg.readBy?.[this.currentUserId]
    )

    conversation.unreadCount = unreadMessages.length
  }

  /**
   * Get participant info
   */
  async _getParticipantsInfo(participantIds) {
    const participants = []
    
    for (const userId of participantIds) {
      try {
        const userDoc = await getDoc(doc(db, 'users', userId))
        if (userDoc.exists()) {
          const userData = userDoc.data()
          
          // Get profile photo
          let photoURL = '/assets/default-avatar.png'
          const reason = userData.reasonForBeingHere
          
          try {
            if (reason === 'romance' || reason === 'both') {
              const romanceSnap = await getDoc(doc(db, 'users', userId, 'romance', 'preferences'))
              if (romanceSnap.exists() && romanceSnap.data().profilePicture) {
                photoURL = romanceSnap.data().profilePicture
              }
            } else if (reason === 'friendship') {
              const friendshipSnap = await getDoc(doc(db, 'users', userId, 'friendship', 'preferences'))
              if (friendshipSnap.exists() && friendshipSnap.data().profilePicture) {
                photoURL = friendshipSnap.data().profilePicture
              }
            }
          } catch (e) {
            console.warn('Error fetching photo:', e)
          }

          participants.push({
            id: userId,
            username: userData.username,
            // Use displayNameService for consistent name resolution
            displayName: getDisplayName(userData, userData.reasonForBeingHere || 'romance'),
            photoURL,
            isOnline: userData.isOnline || false,
            lastActive: userData.lastActive
          })
        }
      } catch (error) {
        console.error('Error fetching participant info:', error)
      }
    }

    return participants
  }

  /**
   * Load participant details in the background (non-blocking)
   * Updates the conversations array when participant info is fetched
   */
  async _loadParticipantsInBackground(conversations, currentUserId) {
    // Collect all unique participant IDs that we don't have cached
    const uncachedParticipants = new Set()
    for (const conv of conversations) {
      for (const pid of conv.participantIds || []) {
        if (!this._participantCache[pid] && !this._loadingParticipants.has(pid)) {
          uncachedParticipants.add(pid)
        }
      }
    }

    if (uncachedParticipants.size === 0) return

    // Mark as loading
    uncachedParticipants.forEach(pid => this._loadingParticipants.add(pid))

    // Fetch in parallel (batch of 10 at a time to avoid overwhelming Firestore)
    const participantIds = Array.from(uncachedParticipants)
    const batchSize = 10

    for (let i = 0; i < participantIds.length; i += batchSize) {
      const batch = participantIds.slice(i, i + batchSize)

      await Promise.all(batch.map(async (userId) => {
        try {
          const userDoc = await getDoc(doc(db, 'users', userId))
          if (userDoc.exists()) {
            const userData = userDoc.data()

            // Get profile photo
            let photoURL = '/assets/default-avatar.png'
            const reason = userData.reasonForBeingHere

            try {
              if (reason === 'romance' || reason === 'both') {
                const romanceSnap = await getDoc(doc(db, 'users', userId, 'romance', 'preferences'))
                if (romanceSnap.exists() && romanceSnap.data().profilePicture) {
                  photoURL = romanceSnap.data().profilePicture
                }
              } else if (reason === 'friendship') {
                const friendshipSnap = await getDoc(doc(db, 'users', userId, 'friendship', 'preferences'))
                if (friendshipSnap.exists() && friendshipSnap.data().profilePicture) {
                  photoURL = friendshipSnap.data().profilePicture
                }
              }
            } catch (e) {
              console.warn('Error fetching photo:', e)
            }

            // Store in cache - use displayNameService for consistent name resolution
            this._participantCache[userId] = {
              username: userData.username,
              displayName: getDisplayName(userData, userData.reasonForBeingHere || 'romance'),
              photoURL,
              isOnline: userData.isOnline || false,
              lastActive: userData.lastActive
            }
          }
        } catch (error) {
          console.error('Error fetching participant info:', error)
        } finally {
          this._loadingParticipants.delete(userId)
        }
      }))

      // After each batch, update conversations with new participant info
      this._refreshConversationParticipants()
    }
  }

  /**
   * Refresh conversation participants from cache
   */
  _refreshConversationParticipants() {
    const updatedConversations = this.conversations.value.map(conv => {
      const updatedParticipants = (conv.participantIds || []).map(id => ({
        id,
        username: this._participantCache[id]?.username || '',
        displayName: this._participantCache[id]?.displayName || '',
        photoURL: this._participantCache[id]?.photoURL || '/assets/default-avatar.png',
        isOnline: this._participantCache[id]?.isOnline || false,
        lastActive: this._participantCache[id]?.lastActive || null
      }))

      return {
        ...conv,
        participants: updatedParticipants
      }
    })

    this.conversations.value = updatedConversations

    // Also update activeConversation if it exists, so it reflects the updated participant data
    if (this.activeConversation.value) {
      const activeId = this.activeConversation.value.id
      const updatedActive = updatedConversations.find(c => c.id === activeId)
      if (updatedActive) {
        this.activeConversation.value = updatedActive
      }
    }
  }

  /**
   * Create a new conversation (private or group)
   */
  async createConversation(participantIds, isGroup = false, groupName = null, groupPhoto = null) {
    try {
      // Always include current user
      const allParticipants = [...new Set([this.currentUserId, ...participantIds])]

      if (!isGroup && allParticipants.length !== 2) {
        throw new Error('Private conversations must have exactly 2 participants')
      }

      if (isGroup && allParticipants.length < 2) {
        throw new Error('Group conversations must have at least 2 participants')
      }

      // Check if private conversation already exists
      if (!isGroup) {
        const existing = await this._findExistingConversation(allParticipants)
        if (existing) {
          return existing.id
        }
      }

      // Create unread counts object (0 for all participants)
      const unreadCounts = {}
      allParticipants.forEach(id => {
        unreadCounts[id] = 0
      })

      // Create conversation
      const conversationData = {
        participantIds: allParticipants,
        isGroup,
        groupName: isGroup ? groupName : null,
        groupPhoto: isGroup ? groupPhoto : null,
        createdBy: this.currentUserId,
        createdAt: serverTimestamp(),
        lastMessage: null,
        lastMessageTime: serverTimestamp(),
        lastMessageSenderId: null,
        unreadCounts
      }

      const conversationRef = await addDoc(collection(db, 'dmConversations'), conversationData)
      console.log('✅ Conversation created:', conversationRef.id)

      return conversationRef.id
    } catch (error) {
      console.error('Error creating conversation:', error)
      throw error
    }
  }

  /**
   * Find existing private conversation
   */
  async _findExistingConversation(participantIds) {
    try {
      const conversationsRef = collection(db, 'dmConversations')
      const q = query(
        conversationsRef,
        where('participantIds', '==', participantIds),
        where('isGroup', '==', false)
      )

      const snapshot = await getDocs(q)
      if (!snapshot.empty) {
        return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() }
      }

      // Try reverse order
      const reverseParticipants = [...participantIds].reverse()
      const q2 = query(
        conversationsRef,
        where('participantIds', '==', reverseParticipants),
        where('isGroup', '==', false)
      )

      const snapshot2 = await getDocs(q2)
      if (!snapshot2.empty) {
        return { id: snapshot2.docs[0].id, ...snapshot2.docs[0].data() }
      }

      return null
    } catch (error) {
      console.error('Error finding conversation:', error)
      return null
    }
  }

  /**
   * Send a message
   */
  async sendMessage(conversationId, text, attachments = [], replyTo = null) {
    try {
      if (!text.trim() && attachments.length === 0) {
        throw new Error('Message cannot be empty')
      }

      const conversationRef = doc(db, 'dmConversations', conversationId)
      const conversationSnap = await getDoc(conversationRef)

      if (!conversationSnap.exists()) {
        throw new Error('Conversation not found')
      }

      const conversationData = conversationSnap.data()
      const participantIds = conversationData.participantIds || []

      // Create readBy object
      const readBy = {}
      participantIds.forEach(id => {
        readBy[id] = id === this.currentUserId
      })

      // Add message to subcollection
      const messageData = {
        senderId: this.currentUserId,
        senderUsername: this.currentUsername,
        senderPhoto: this.currentUserPhoto || '/assets/default-avatar.png',
        text: text.trim(),
        attachments,
        timestamp: serverTimestamp(),
        readBy,
        edited: false,
        deleted: false,
        ...(replyTo ? { replyTo } : {})
      }

      console.log(`\n📤 SENDING MESSAGE to conversation ${conversationId}`)
      console.log(`   Text: ${text.trim().substring(0, 50)}...`)
      console.log(`   Sender: ${this.currentUserId}`)
      
      const messagesRef = collection(db, 'dmConversations', conversationId, 'messages')
      const docRef = await addDoc(messagesRef, messageData)
      
      console.log(`✅ Message document created with ID: ${docRef.id}`)
      console.log(`   Now waiting for snapshot listener to pick it up...\n`)

      // Update conversation's last message and unread counts
      const unreadCounts = { ...conversationData.unreadCounts }
      participantIds.forEach(id => {
        if (id !== this.currentUserId) {
          unreadCounts[id] = (unreadCounts[id] || 0) + 1
        }
      })

      // Build update object - unhide conversation for all participants when new message arrives
      const updateData = {
        lastMessage: text.trim().substring(0, 100),
        lastMessageTime: serverTimestamp(),
        lastMessageSenderId: this.currentUserId,
        unreadCounts
      }

      // Clear hiddenBy for all participants so they see the new message
      if (conversationData.hiddenBy) {
        participantIds.forEach(id => {
          if (conversationData.hiddenBy[id]) {
            updateData[`hiddenBy.${id}`] = deleteField()
          }
        })
      }

      await updateDoc(conversationRef, updateData)

      // Clear typing indicator
      await this.setTyping(conversationId, false)

      // Notifications are now handled by Cloud Function (onDmMessageCreated)
      // when the message document is created

      console.log('✅ Message sent')
    } catch (error) {
      console.error('Error sending message:', error)
      throw error
    }
  }

  /**
   * Mark messages as read
   */
  async markAsRead(conversationId) {
    try {
      const batch = writeBatch(db)

      // Get all unread messages
      const messagesRef = collection(db, 'dmConversations', conversationId, 'messages')
      const q = query(messagesRef, where(`readBy.${this.currentUserId}`, '==', false))
      const snapshot = await getDocs(q)

      snapshot.forEach((docSnap) => {
        const messageRef = doc(db, 'dmConversations', conversationId, 'messages', docSnap.id)
        batch.update(messageRef, {
          [`readBy.${this.currentUserId}`]: true
        })
      })

      // Reset unread count for current user
      const conversationRef = doc(db, 'dmConversations', conversationId)
      batch.update(conversationRef, {
        [`unreadCounts.${this.currentUserId}`]: 0
      })

      await batch.commit()
      
      // Dismiss notifications for this conversation
      await dismissConversationNotifications(this.currentUserId, conversationId)
      
      console.log('✅ Messages marked as read and notifications dismissed')
    } catch (error) {
      console.error('Error marking messages as read:', error)
    }
  }

  /**
   * Set typing indicator
   */
  async setTyping(conversationId, isTyping) {
    try {
      const typingRef = doc(db, 'dmConversations', conversationId, 'typing', 'current')

      if (isTyping) {
        await setDoc(typingRef, {
          [this.currentUserId]: serverTimestamp()
        }, { merge: true })
      } else {
        await updateDoc(typingRef, {
          [this.currentUserId]: deleteField()
        }).catch(() => {
          // Document doesn't exist, ignore
        })
      }
    } catch (error) {
      console.error('Error setting typing indicator:', error)
    }
  }

  /**
   * Get typing users for a conversation
   */
  getTypingUsers(conversationId) {
    const typers = this.typingUsers.value[conversationId] || {}
    const conversation = this.conversations.value.find(c => c.id === conversationId)
    if (!conversation) return []

    return Object.keys(typers)
      .map(userId => conversation.participants.find(p => p.id === userId))
      .filter(Boolean)
  }

  /**
   * Add participants to group conversation
   */
  async addParticipants(conversationId, newParticipantIds, adderUserId = null) {
    try {
      const conversationRef = doc(db, 'dmConversations', conversationId)
      const conversationSnap = await getDoc(conversationRef)

      if (!conversationSnap.exists()) {
        throw new Error('Conversation not found')
      }

      const data = conversationSnap.data()

      if (!data.isGroup) {
        throw new Error('Can only add participants to group conversations')
      }

      // Update conversation with new participants
      const updateData = {
        participantIds: arrayUnion(...newParticipantIds)
      }
      
      // Add unread count for each new participant
      newParticipantIds.forEach(id => {
        updateData[`unreadCounts.${id}`] = 0
      })

      await updateDoc(conversationRef, updateData)

      // Create system message for each added participant
      // This helps the cloud function identify who added them
      if (adderUserId && newParticipantIds.length > 0) {
        const messagesRef = collection(db, 'dmConversations', conversationId, 'messages')
        
        for (const participantId of newParticipantIds) {
          // Get participant's name
          let participantName = 'Someone'
          try {
            const participantDoc = await getDoc(doc(db, 'users', participantId))
            if (participantDoc.exists()) {
              const participantData = participantDoc.data()
              participantName = participantData.displayName || participantData.username || 'Someone'
            }
          } catch (err) {
            console.error('Error fetching participant name:', err)
          }

          await addDoc(messagesRef, {
            type: 'system',
            text: `added ${participantName} to the group`,
            senderId: adderUserId,
            timestamp: serverTimestamp(),
            createdAt: serverTimestamp()
          })
        }
      }

      console.log('✅ Participants added')
    } catch (error) {
      console.error('Error adding participants:', error)
      throw error
    }
  }

  /**
   * Remove participant from group
   */
  async removeParticipant(conversationId, participantId, removerUserId = null) {
    try {
      const conversationRef = doc(db, 'dmConversations', conversationId)
      
      // Get participant's name for system message
      let participantName = 'Someone'
      if (removerUserId) {
        try {
          const participantDoc = await getDoc(doc(db, 'users', participantId))
          if (participantDoc.exists()) {
            const participantData = participantDoc.data()
            participantName = participantData.displayName || participantData.username || 'Someone'
          }
        } catch (err) {
          console.error('Error fetching participant name:', err)
        }
      }

      await updateDoc(conversationRef, {
        participantIds: arrayRemove(participantId),
        [`unreadCounts.${participantId}`]: deleteField()
      })

      // Create system message
      if (removerUserId) {
        const messagesRef = collection(db, 'dmConversations', conversationId, 'messages')
        await addDoc(messagesRef, {
          type: 'system',
          text: `removed ${participantName} from the group`,
          senderId: removerUserId,
          timestamp: serverTimestamp(),
          createdAt: serverTimestamp()
        })
      }

      console.log('✅ Participant removed')
    } catch (error) {
      console.error('Error removing participant:', error)
      throw error
    }
  }

  /**
   * Update group info
   */
  async updateGroupInfo(conversationId, updates) {
    try {
      const conversationRef = doc(db, 'dmConversations', conversationId)
      const conversationSnap = await getDoc(conversationRef)

      if (!conversationSnap.exists()) {
        throw new Error('Conversation not found')
      }

      const data = conversationSnap.data()

      if (!data.isGroup) {
        throw new Error('Can only update group conversations')
      }

      const allowedUpdates = {}
      if (updates.groupName) allowedUpdates.groupName = updates.groupName
      if (updates.groupPhoto) allowedUpdates.groupPhoto = updates.groupPhoto

      await updateDoc(conversationRef, allowedUpdates)
      console.log('✅ Group info updated')
    } catch (error) {
      console.error('Error updating group info:', error)
      throw error
    }
  }

  /**
   * Delete a message
   */
  async deleteMessage(conversationId, messageId) {
    try {
      const messageRef = doc(db, 'dmConversations', conversationId, 'messages', messageId)
      
      await updateDoc(messageRef, {
        deleted: true,
        text: '[Message deleted]'
      })

      console.log('✅ Message deleted')
    } catch (error) {
      console.error('Error deleting message:', error)
      throw error
    }
  }

  /**
   * Edit a message
   */
  async editMessage(conversationId, messageId, newText) {
    try {
      const messageRef = doc(db, 'dmConversations', conversationId, 'messages', messageId)
      
      await updateDoc(messageRef, {
        text: newText,
        edited: true,
        editedAt: serverTimestamp()
      })

      console.log('✅ Message edited')
    } catch (error) {
      console.error('Error editing message:', error)
      throw error
    }
  }

  /**
   * Archive/hide a conversation for the current user
   * The conversation is hidden from the user's list but not deleted
   * Other participants can still see it
   * @param {string} conversationId - Conversation ID
   * @returns {Promise<void>}
   */
  async archiveConversation(conversationId) {
    try {
      if (!this.currentUserId) {
        throw new Error('No user logged in')
      }

      const conversationRef = doc(db, 'dmConversations', conversationId)

      // Add current user to hiddenBy array - this hides the conversation from their list
      await updateDoc(conversationRef, {
        [`hiddenBy.${this.currentUserId}`]: serverTimestamp()
      })

      // Clear the active conversation if it's the one being archived
      if (this.activeConversation.value?.id === conversationId) {
        this.activeConversation.value = null
      }

      // Remove from local conversations list immediately for instant UI feedback
      this.conversations.value = this.conversations.value.filter(c => c.id !== conversationId)

      console.log('✅ Conversation archived')
    } catch (error) {
      console.error('Error archiving conversation:', error)
      throw error
    }
  }

  /**
   * Unarchive/restore a conversation for the current user
   * @param {string} conversationId - Conversation ID
   * @returns {Promise<void>}
   */
  async unarchiveConversation(conversationId) {
    try {
      if (!this.currentUserId) {
        throw new Error('No user logged in')
      }

      const conversationRef = doc(db, 'dmConversations', conversationId)

      // Remove current user from hiddenBy map
      await updateDoc(conversationRef, {
        [`hiddenBy.${this.currentUserId}`]: deleteField()
      })

      console.log('✅ Conversation unarchived')
    } catch (error) {
      console.error('Error unarchiving conversation:', error)
      throw error
    }
  }

  /**
   * Add or toggle a reaction on a message
   * @param {string} conversationId - Conversation ID
   * @param {string} messageId - Message ID
   * @param {string} emoji - The emoji reaction
   * @returns {Promise<void>}
   */
  async toggleReaction(conversationId, messageId, emoji) {
    try {
      if (!this.currentUserId) {
        throw new Error('No user logged in')
      }

      const messageRef = doc(db, 'dmConversations', conversationId, 'messages', messageId)
      const messageDoc = await getDoc(messageRef)

      if (!messageDoc.exists()) {
        throw new Error('Message not found')
      }

      const messageData = messageDoc.data()
      const reactions = messageData.reactions || {}

      // Check if user already has this reaction
      const emojiReactions = reactions[emoji] || []
      const userIndex = emojiReactions.indexOf(this.currentUserId)

      if (userIndex > -1) {
        // Remove reaction
        emojiReactions.splice(userIndex, 1)
        if (emojiReactions.length === 0) {
          delete reactions[emoji]
        } else {
          reactions[emoji] = emojiReactions
        }
      } else {
        // Add reaction
        reactions[emoji] = [...emojiReactions, this.currentUserId]
      }

      await updateDoc(messageRef, { reactions })
      console.log('✅ Reaction toggled')
    } catch (error) {
      console.error('Error toggling reaction:', error)
      throw error
    }
  }

  /**
   * Cleanup
   */
  cleanup() {
    // Stop presence updates
    this._stopPresenceUpdates()

    // Clear presence on cleanup
    if (this.currentUserId) {
      const presenceRef = doc(db, 'users', this.currentUserId, 'presence', 'dm')
      setDoc(presenceRef, {
        activeConversationId: null,
        lastActive: serverTimestamp(),
        appState: 'background',
        inActiveCall: false
      }, { merge: true }).catch(err => {
        console.warn('Could not clear presence on cleanup:', err)
      })
    }

    if (this._conversationsUnsubscribe) {
      this._conversationsUnsubscribe()
      this._conversationsUnsubscribe = null
    }

    Object.values(this._messagesUnsubscribes).forEach(unsub => unsub())
    this._messagesUnsubscribes = {}

    Object.values(this._typingUnsubscribes).forEach(unsub => unsub())
    this._typingUnsubscribes = {}

    // Remove visibility change listener to prevent memory leak
    if (this._visibilityChangeHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this._visibilityChangeHandler)
      this._visibilityChangeHandler = null
    }

    this.conversations.value = []
    this.activeConversation.value = null
    this.conversationMessages.value = {}
    this.typingUsers.value = {}
    this.messagesPagination.value = {}
    this.loadingMoreMessages.value = {}
    this._oldestMessageDocs = {}
    this.appState.value = 'foreground'
    this.inActiveCall.value = false
    this.isOnDmPage.value = false

    // Clear participant cache
    this._participantCache = {}
    this._loadingParticipants.clear()

    // Clear message tracking state
    this._previousMessageCounts = {}
    this._initialLoadComplete = {}
  }
}

// Singleton instance
const dmService = new DMService()
export default dmService
