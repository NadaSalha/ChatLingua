// The sidebar lists partner profiles: people the user already has a chat with
// (from GET /chat/:profile_id or the `newChat` socket event) and language
// matches from discovery. Entries are keyed by profile id. Conversation
// entries also carry `lastMessage` and an in-session `unread` count.

export const partnerFromChat = (chat) => ({
  id: chat.other_profile_id,
  user_id: chat.other_user_id,
  username: chat.other_username,
  image: chat.other_image,
  native_language_id: chat.other_native_language_id,
  learning_language_id: chat.other_learning_language_id,
  chatId: chat.chat_id,
  lastMessage: chat.last_message_id
    ? {
        id: chat.last_message_id,
        content: chat.last_message_content,
        senderId: chat.last_message_sender_id,
        createdAt: chat.last_message_at,
      }
    : null,
});

// Concatenates the lists in order, keeping the first entry for each profile
// id and dropping the signed-in user's own profile. When a later duplicate is
// dropped, its unread count survives, and so does its last message unless the
// kept entry has one from the server (`lastMessage: null` from the server is
// authoritative; entries from discovery or `newChat` have no such field).
export const mergePartners = (first, second, selfId) => {
  const byId = new Map();
  for (const partner of [...first, ...second]) {
    const key = String(partner.id);
    if (key === String(selfId)) continue;
    const kept = byId.get(key);
    if (!kept) {
      byId.set(key, partner);
    } else {
      byId.set(key, {
        ...partner,
        ...kept,
        lastMessage:
          'lastMessage' in kept ? kept.lastMessage : partner.lastMessage ?? null,
        unread: Math.max(kept.unread || 0, partner.unread || 0),
      });
    }
  }
  return [...byId.values()];
};

// Applies a message (socket `receiveMessage` payload or the POST result) to
// the list: updates that partner's last message, moves them to the top and,
// for messages from them in a chat that isn't open, bumps the unread count.
// Returns null when the partner isn't in the list yet (caller should resync).
export const applyMessage = (list, msg, selfId, isChatOpen) => {
  const messageId = msg.messageId ?? msg.id;
  const fromMe = String(msg.sender_id) === String(selfId);
  const partnerId = fromMe ? msg.receiver_id : msg.sender_id;
  const existing = list.find((p) => String(p.id) === String(partnerId));
  if (!existing) return null;
  if (String(existing.lastMessage?.id) === String(messageId)) return list;

  const updated = {
    ...existing,
    chatId: msg.chat_id ?? existing.chatId,
    lastMessage: {
      id: messageId,
      content: msg.content,
      senderId: msg.sender_id,
      createdAt: msg.created_at,
    },
    unread: !fromMe && !isChatOpen ? (existing.unread || 0) + 1 : existing.unread || 0,
  };
  return [updated, ...list.filter((p) => p !== existing)];
};

export const clearUnread = (list, partnerId) =>
  list.map((p) =>
    String(p.id) === String(partnerId) && p.unread ? { ...p, unread: 0 } : p,
  );

// After "delete chat" (for me): drop the partner, or keep them as a plain
// discovery suggestion if they are also a language match -- the same list
// the server returns after a reload, since deleted chats are hidden there.
export const removeConversation = (list, partnerId) =>
  list.flatMap((p) => {
    if (String(p.id) !== String(partnerId)) return [p];
    if (!p.discovered) return [];
    return [{ ...p, chatId: undefined, lastMessage: null, unread: 0 }];
  });
