<template>
  <div class="mention-input-container" ref="containerRef">
    <textarea
      ref="textareaRef"
      :value="modelValue"
      :placeholder="placeholder"
      :rows="rows"
      :disabled="disabled"
      class="mention-textarea"
      @input="handleInput"
      @keydown="handleKeydown"
      @blur="handleBlur"
      @focus="handleFocus"
    ></textarea>

    <!-- Mention Autocomplete Dropdown -->
    <div
      v-if="showMentionDropdown && filteredMembers.length > 0"
      class="mention-dropdown"
      :style="dropdownStyle"
      ref="dropdownRef"
    >
      <div
        v-for="(member, index) in filteredMembers"
        :key="member.id"
        class="mention-item"
        :class="{ 'selected': index === selectedIndex }"
        @mousedown.prevent="selectMember(member)"
        @mouseenter="selectedIndex = index"
      >
        <img
          :src="member.photoURL || defaultAvatar"
          :alt="member.displayName"
          class="mention-avatar"
        />
        <div class="mention-info">
          <span class="mention-display-name">{{ member.displayName }}</span>
          <span v-if="member.username" class="mention-username">@{{ member.username }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  modelValue: {
    type: String,
    default: ''
  },
  placeholder: {
    type: String,
    default: 'Write something...'
  },
  rows: {
    type: [Number, String],
    default: 2
  },
  disabled: {
    type: Boolean,
    default: false
  },
  members: {
    type: Array,
    default: () => []
  },
  currentUserId: {
    type: String,
    default: ''
  },
  groupDisplayNames: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits(['update:modelValue', 'mentions-changed', 'keydown', 'submit'])

const defaultAvatar = '/assets/default-avatar.png'

const containerRef = ref(null)
const textareaRef = ref(null)
const dropdownRef = ref(null)

const showMentionDropdown = ref(false)
const mentionQuery = ref('')
const mentionStartIndex = ref(-1)
const selectedIndex = ref(0)
const dropdownStyle = ref({})

// Track mentioned users
const mentionedUsers = ref([])

// Filter members based on mention query (exclude current user)
const filteredMembers = computed(() => {
  if (!mentionQuery.value) return []

  const query = mentionQuery.value.toLowerCase()
  return props.members
    .filter(member => {
      // Exclude current user
      if (member.id === props.currentUserId) return false

      // Match by username or display name
      const username = (member.username || '').toLowerCase()
      const displayName = (member.displayName || '').toLowerCase()

      return username.includes(query) || displayName.includes(query)
    })
    .slice(0, 8) // Limit to 8 results
})

// Extract mentions from text
const extractMentions = (text) => {
  const mentionRegex = /@(\w+)/g
  const mentions = []
  let match

  while ((match = mentionRegex.exec(text)) !== null) {
    const username = match[1]
    // Find the member with this username
    const member = props.members.find(m =>
      m.username?.toLowerCase() === username.toLowerCase()
    )

    if (member && member.id !== props.currentUserId) {
      mentions.push({
        userId: member.id,
        username: member.username,
        displayName: member.displayName,
        startIndex: match.index,
        endIndex: match.index + match[0].length
      })
    }
  }

  return mentions
}

const autoResize = () => {
  const ta = textareaRef.value
  if (!ta) return
  ta.style.height = 'auto'
  ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'
}

const handleInput = (event) => {
  const value = event.target.value
  emit('update:modelValue', value)
  autoResize()

  // Check for @ trigger
  const cursorPos = event.target.selectionStart
  const textBeforeCursor = value.substring(0, cursorPos)

  // Find the last @ symbol
  const lastAtIndex = textBeforeCursor.lastIndexOf('@')

  if (lastAtIndex !== -1) {
    // Check if @ is at start or preceded by whitespace
    const charBefore = lastAtIndex > 0 ? textBeforeCursor[lastAtIndex - 1] : ' '

    if (charBefore === ' ' || charBefore === '\n' || lastAtIndex === 0) {
      const queryAfterAt = textBeforeCursor.substring(lastAtIndex + 1)

      // Only show dropdown if query doesn't contain spaces (still typing username)
      if (!queryAfterAt.includes(' ')) {
        mentionQuery.value = queryAfterAt
        mentionStartIndex.value = lastAtIndex
        showMentionDropdown.value = true
        selectedIndex.value = 0
        updateDropdownPosition()
        return
      }
    }
  }

  // Hide dropdown if no valid @ trigger
  showMentionDropdown.value = false
  mentionQuery.value = ''
  mentionStartIndex.value = -1

  // Update mentioned users list
  const mentions = extractMentions(value)
  if (JSON.stringify(mentions) !== JSON.stringify(mentionedUsers.value)) {
    mentionedUsers.value = mentions
    emit('mentions-changed', mentions)
  }
}

const handleKeydown = (event) => {
  // Forward keydown event for external handling (e.g., Ctrl+Enter to submit)
  emit('keydown', event)

  if (!showMentionDropdown.value || filteredMembers.value.length === 0) {
    // Check for Ctrl+Enter or Shift+Enter to submit
    if ((event.ctrlKey || event.shiftKey) && event.key === 'Enter') {
      event.preventDefault()
      emit('submit')
    }
    return
  }

  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      selectedIndex.value = Math.min(selectedIndex.value + 1, filteredMembers.value.length - 1)
      scrollToSelected()
      break

    case 'ArrowUp':
      event.preventDefault()
      selectedIndex.value = Math.max(selectedIndex.value - 1, 0)
      scrollToSelected()
      break

    case 'Enter':
    case 'Tab':
      if (filteredMembers.value.length > 0) {
        event.preventDefault()
        selectMember(filteredMembers.value[selectedIndex.value])
      }
      break

    case 'Escape':
      event.preventDefault()
      showMentionDropdown.value = false
      break
  }
}

const handleBlur = () => {
  // Delay hiding to allow click on dropdown items
  setTimeout(() => {
    showMentionDropdown.value = false
  }, 200)
}

const handleFocus = () => {
  // Re-check for mention trigger on focus
  if (textareaRef.value) {
    handleInput({ target: textareaRef.value })
  }

  // On mobile, the soft keyboard pushes the viewport up after a short delay.
  // Wait for the keyboard animation to finish, then scroll the input into view.
  if ('ontouchstart' in window) {
    setTimeout(() => {
      textareaRef.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 350)
  }
}

const selectMember = (member) => {
  if (!textareaRef.value || mentionStartIndex.value === -1) return

  const currentValue = props.modelValue
  const beforeMention = currentValue.substring(0, mentionStartIndex.value)
  const afterCursor = currentValue.substring(textareaRef.value.selectionStart)

  // Insert the mention with a space after
  const newValue = `${beforeMention}@${member.username} ${afterCursor}`

  emit('update:modelValue', newValue)

  // Hide dropdown
  showMentionDropdown.value = false
  mentionQuery.value = ''
  mentionStartIndex.value = -1

  // Move cursor after the inserted mention
  nextTick(() => {
    if (textareaRef.value) {
      const newCursorPos = beforeMention.length + member.username.length + 2 // +2 for @ and space
      textareaRef.value.selectionStart = newCursorPos
      textareaRef.value.selectionEnd = newCursorPos
      textareaRef.value.focus()
    }
  })

  // Update mentions
  const mentions = extractMentions(newValue)
  mentionedUsers.value = mentions
  emit('mentions-changed', mentions)
}

const updateDropdownPosition = () => {
  if (!textareaRef.value || !containerRef.value) return

  // Position dropdown below the textarea or at cursor position
  const textareaRect = textareaRef.value.getBoundingClientRect()
  const containerRect = containerRef.value.getBoundingClientRect()

  dropdownStyle.value = {
    top: `${textareaRect.height + 4}px`,
    left: '0',
    maxHeight: '200px',
    width: '100%'
  }
}

const scrollToSelected = () => {
  nextTick(() => {
    if (dropdownRef.value) {
      const selectedEl = dropdownRef.value.querySelector('.mention-item.selected')
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest' })
      }
    }
  })
}

// Expose methods for parent component
defineExpose({
  focus: () => textareaRef.value?.focus(),
  blur: () => textareaRef.value?.blur(),
  getTextarea: () => textareaRef.value,
  getMentions: () => mentionedUsers.value
})

// Watch for external value changes
watch(() => props.modelValue, (newValue) => {
  const mentions = extractMentions(newValue)
  if (JSON.stringify(mentions) !== JSON.stringify(mentionedUsers.value)) {
    mentionedUsers.value = mentions
    emit('mentions-changed', mentions)
  }
  // Reset height when cleared
  if (!newValue) nextTick(autoResize)
})
</script>

<style scoped>
.mention-input-container {
  position: relative;
  width: 100%;
}

.mention-textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  color: #fff;
  font-size: 14px;
  line-height: 1.5;
  resize: none;
  min-height: 80px;
  max-height: 160px;
  overflow-y: auto;
  font-family: inherit;
  box-sizing: border-box;
}

.mention-textarea:focus {
  outline: none;
  border-color: rgba(255, 107, 157, 0.5);
  box-shadow: 0 0 0 2px rgba(255, 107, 157, 0.1);
}

.mention-textarea::placeholder {
  color: rgba(255, 255, 255, 0.4);
}

.mention-textarea:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.mention-dropdown {
  position: absolute;
  z-index: 1000;
  background: #1a1a2e;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  overflow-y: auto;
  overflow-x: hidden;
}

.mention-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.mention-item:hover,
.mention-item.selected {
  background: rgba(255, 107, 157, 0.15);
}

.mention-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.mention-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.mention-display-name {
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mention-username {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.5);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
