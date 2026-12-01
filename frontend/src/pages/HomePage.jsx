import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import Sidebar from '../components/layout/Sidebar';
import ChatWindow from '../components/chat/ChatWindow';
import SettingsModal from './SettingsModal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../hooks/useSocket';
import { useChat } from '../hooks/useChat';
import { api } from '../lib/api';
import { LANGS } from '../lib/constants';
import {
  applyMessage,
  clearUnread,
  mergePartners,
  partnerFromChat,
  removeConversation,
} from '../lib/partners';

export default function HomePage() {
  const { user, logout, checkAuth } = useAuth();
  const { socket, emit, on, off } = useSocket(Boolean(user));
  const {
    messages,
    setMessages,
    loading: messagesLoading,
    typingUser,
    setTypingUser,
    loadMessages,
    sendMessage,
    addMessage,
    removeMessage,
    handleTyping,
  } = useChat(socket);

  const [profiles, setProfiles] = useState([]);
  const [profilesLoading, setProfilesLoading] = useState(true);
  const [activeChat, setActiveChat] = useState(null);
  const [chatOpening, setChatOpening] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const currentChatIdRef = useRef(null);
  const pendingProfileIdRef = useRef(null);
  // Latest list for socket handlers, which run outside React's render cycle.
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;

  const fetchConversationPartners = useCallback(async () => {
    try {
      const data = await api.getConversations(user.id);
      return (data?.data?.chats || []).map(partnerFromChat);
    } catch (err) {
      console.error('Failed to load conversations:', err);
      return [];
    }
  }, [user?.id]);

  // Catch up on chats from the server (missed events, deleted last message).
  const resyncConversations = useCallback(
    () =>
      fetchConversationPartners().then((partners) =>
        setProfiles((prev) => mergePartners(partners, prev, user?.id)),
      ),
    [fetchConversationPartners, user?.id],
  );

  // Load the sidebar: people with an existing chat first (whatever their
  // languages), then discovery matches. user.id from GET /profile is the
  // profile id, which mergePartners uses to drop the user's own entry.
  useEffect(() => {
    if (!user?.learn_id) return;
    (async () => {
      const [conversations, discovered] = await Promise.all([
        fetchConversationPartners(),
        api.getProfiles(user.learn_id).then(
          (data) =>
            (data?.data?.profiles || []).map((p) => ({ ...p, discovered: true })),
          (err) => {
            // The API 404s when nobody matches; don't keep the previous language's list.
            console.error('Failed to load profiles:', err);
            return [];
          },
        ),
      ]);
      setProfiles(mergePartners(conversations, discovered, user.id));
      setProfilesLoading(false);
    })();
  }, [user, fetchConversationPartners]);

  // Socket listeners. The socket stays in the rooms of previously opened chats,
  // so only apply events that belong to the chat currently on screen.
  useEffect(() => {
    const isCurrentChat = (chatId) =>
      currentChatIdRef.current != null &&
      String(chatId) === String(currentChatIdRef.current);

    // Messages arrive for every chat (via the profile room), so the list can
    // show the latest message and unread count even when the chat isn't open.
    const unsubReceive = on('receiveMessage', (msg) => {
      const open = isCurrentChat(msg.chat_id);
      if (open) addMessage(msg);

      const fromMe = String(msg.sender_id) === String(user?.id);
      const partnerId = fromMe ? msg.receiver_id : msg.sender_id;
      const listed = profilesRef.current.some(
        (p) => String(p.id) === String(partnerId),
      );
      if (listed) {
        setProfiles((prev) => applyMessage(prev, msg, user?.id, open) ?? prev);
        return;
      }
      // Partner not listed yet (their newChat event was missed): fetch the
      // chat list, then apply the message so it still counts as unread.
      fetchConversationPartners().then((partners) =>
        setProfiles((prev) => {
          const merged = mergePartners(partners, prev, user?.id).map((p) =>
            String(p.id) === String(partnerId) ? { ...p, lastMessage: null } : p,
          );
          return applyMessage(merged, msg, user?.id, open) ?? merged;
        }),
      );
    });
    const unsubRemove = on('removedMessage', ({ messageId }) => {
      removeMessage(messageId);
      const wasLastMessage = profilesRef.current.some(
        (p) => String(p.lastMessage?.id) === String(messageId),
      );
      if (wasLastMessage) resyncConversations();
    });
    const unsubType = on('userTyping', ({ username, chatId }) => {
      if (isCurrentChat(chatId)) handleTyping(username);
    });
    const unsubJoined = on('UserJoined', ({ username }) => {
      // Could show a notification
    });
    // Someone started a chat with us: show them at the top right away.
    const unsubNewChat = on('newChat', ({ profile } = {}) => {
      if (profile) {
        setProfiles((prev) => mergePartners([profile], prev, user?.id));
      }
    });
    // Room membership is lost on reconnect; rejoin the open chat.
    const unsubConnect = on('connect', () => {
      if (currentChatIdRef.current != null) {
        emit('UserJoin', user?.username, currentChatIdRef.current);
      }
      // newChat/receiveMessage events sent while this socket was disconnected
      // (or before it joined its profile room) are lost; catch up.
      resyncConversations();
    });
    // A reconnect rejected for auth means the cookie expired; revalidating
    // over HTTP gets the 401 that ends the session (see AuthContext).
    const unsubConnectError = on('connect_error', (error) => {
      if (error?.message === 'Unauthorized') api.getProfile().catch(() => {});
    });

    return () => {
      unsubReceive?.();
      unsubRemove?.();
      unsubType?.();
      unsubJoined?.();
      unsubNewChat?.();
      unsubConnect?.();
      unsubConnectError?.();
    };
  }, [on, emit, user, addMessage, removeMessage, handleTyping, fetchConversationPartners, resyncConversations]);

  const selectProfile = useCallback(
    async (profile) => {
      if (!profile || String(profile.id) === String(user?.id)) {
        return;
      }

      currentChatIdRef.current = null;
      pendingProfileIdRef.current = profile.id;
      setProfiles((prev) => clearUnread(prev, profile.id));
      setMessages([]);
      setTypingUser('');
      setChatOpening(true);
      setActiveChat({
        id: null,
        name: profile.username,
        image: profile.image,
        lang: `Native ${LANGS[profile.native_language_id] || 'Unknown'}`,
        myId: user?.id,
        username: profile.username,
        receiverId: profile.id,
      });

      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
      }

      try {
        const data = await api.createChat({
          name: 'Chat',
          username: profile.username,
        });
        const chatId = data.data?.chat?.id ?? data.data?.[0]?.chat_id;
        if (!chatId) throw new Error('Chat response did not include an id');
        // Another partner was selected while this chat was being created.
        if (pendingProfileIdRef.current !== profile.id) return;

        currentChatIdRef.current = chatId;

        emit('UserJoin', user?.username, chatId);

        setActiveChat((current) =>
          current?.receiverId === profile.id
            ? { ...current, id: chatId }
            : current,
        );
        await loadMessages(chatId);
      } catch (err) {
        console.error('Failed to select profile:', err);
        if (pendingProfileIdRef.current === profile.id) {
          setActiveChat(null);
          setMessages([]);
        }
      } finally {
        if (pendingProfileIdRef.current === profile.id) setChatOpening(false);
      }
    },
    [user, emit, loadMessages, setMessages, setTypingUser],
  );

  const handleSendMessage = useCallback(
    async (content) => {
      if (!activeChat) return;
      const sent = await sendMessage(activeChat.id, content, activeChat.receiverId);
      // Show it as the last message right away; the socket echo is deduped.
      if (sent) {
        setProfiles((prev) => applyMessage(prev, sent, user?.id, true) ?? prev);
      }
    },
    [activeChat, user, sendMessage],
  );

  const handleTypingEmit = useCallback(() => {
    if (activeChat) {
      emit('typing', user?.username, activeChat.id);
    }
  }, [activeChat, user, emit]);

  // scope 'everyone' deletes the user's own message for both participants
  // (the server only allows it for the sender); 'me' hides any message for
  // this user only. Errors propagate so the confirm dialog can show them.
  const deleteMessage = useCallback(
    async (messageId, scope) => {
      if (scope === 'everyone') {
        await api.deleteMessage(messageId);
      } else {
        await api.removeMessageFor(messageId);
      }
      removeMessage(messageId);
      const wasLastMessage = profilesRef.current.some(
        (p) => String(p.lastMessage?.id) === String(messageId),
      );
      if (wasLastMessage) resyncConversations();
    },
    [removeMessage, resyncConversations],
  );

  const handleDeleteChat = useCallback(async () => {
    if (!activeChat) return;
    // Deletes the chat for this user only: it leaves their list and its
    // history stays hidden for them; the partner keeps the conversation.
    const closeDeletedChat = () => {
      currentChatIdRef.current = null;
      setMessages([]);
      setActiveChat(null);
      setProfiles((prev) => removeConversation(prev, activeChat.receiverId));
    };
    try {
      await api.deleteChat(activeChat.id);
      emit('deleteChat', { chat_id: activeChat.id });
    } catch (err) {
      // Same per-profile delete through the older endpoint; if this fails too
      // the error reaches the confirm dialog.
      await api.deleteChatForProfile(activeChat.id);
    }
    closeDeletedChat();
  }, [activeChat, user, emit]);

  // What the confirm dialog is asking about: null, { type: 'chat' } or
  // { type: 'message', id, isOwn }.
  const [pendingDelete, setPendingDelete] = useState(null);
  const partnerName = activeChat?.name || 'They';
  const confirmDialog =
    pendingDelete?.type === 'chat'
      ? {
          title: 'Delete chat?',
          message: `The chat with ${partnerName} will be removed from your list and its messages hidden for you. ${partnerName} will still have the conversation.`,
          actions: [{ label: 'Delete chat', variant: 'danger', onConfirm: handleDeleteChat }],
        }
      : pendingDelete?.type === 'message' && pendingDelete.isOwn
        ? {
            title: 'Delete message?',
            message: 'Delete for everyone removes it for both of you. Delete for me hides it only for you.',
            actions: [
              { label: 'Delete for everyone', variant: 'danger', onConfirm: () => deleteMessage(pendingDelete.id, 'everyone') },
              { label: 'Delete for me', variant: 'secondary', onConfirm: () => deleteMessage(pendingDelete.id, 'me') },
            ],
          }
        : pendingDelete?.type === 'message'
          ? {
              title: 'Delete message?',
              message: `This hides the message for you only. ${partnerName} will still see it.`,
              actions: [{ label: 'Delete for me', variant: 'danger', onConfirm: () => deleteMessage(pendingDelete.id, 'me') }],
            }
          : null;

  const handleUpdateProfile = useCallback(() => checkAuth(), [checkAuth]);

  const responsiveSidebar = sidebarOpen;

  return (
    <div className="h-screen flex overflow-hidden relative bg-paper">
      <Sidebar
        user={user}
        profiles={profiles}
        loading={profilesLoading}
        activeProfile={activeChat ? { id: activeChat.receiverId } : null}
        onSelectProfile={selectProfile}
        onOpenSettings={() => setSettingsOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isOpen={responsiveSidebar}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <motion.div
        className="flex-1 flex flex-col relative z-10"
        layout
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      >
        <ChatWindow
          activeChat={activeChat}
          messages={messages}
          loading={messagesLoading || chatOpening}
          typingUser={typingUser}
          onSend={handleSendMessage}
          onTyping={handleTypingEmit}
          onDeleteMessage={(id, isOwn) => setPendingDelete({ type: 'message', id, isOwn })}
          onDeleteChat={() => setPendingDelete({ type: 'chat' })}
        />
      </motion.div>

      <ConfirmDialog
        isOpen={Boolean(confirmDialog)}
        title={confirmDialog?.title}
        message={confirmDialog?.message}
        actions={confirmDialog?.actions}
        onClose={() => setPendingDelete(null)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={user}
        onUpdate={handleUpdateProfile}
        onLogout={logout}
      />
    </div>
  );
}
