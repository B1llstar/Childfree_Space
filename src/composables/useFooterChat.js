// Stub — footer chat widget is a CFC-only feature
export function useFooterChat() {
  return {
    isOpen: { value: false },
    openChat: () => {},
    closeChat: () => {},
  }
}
export function isConversationExpandedInMiniChat() { return false }
