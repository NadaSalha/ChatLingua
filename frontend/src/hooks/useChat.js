import { useState, useCallback, useRef, useEffect } from 'react';
import { api } from '../lib/api';

export function useChat(socket) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [typingUser, setTypingUser] = useState('');
  const typingTimeout = useRef(null);
  const latestLoad = useRef(0);

  const loadMessages = useCallback(async (chatId) => {
    // Only the most recent load may update state, so a slow response for a
    // previously opened chat can't overwrite the current chat's messages.
    const loadId = ++latestLoad.current;
    setLoading(true);
    try {
      const data = await api.getChatMessages(chatId);
      if (loadId === latestLoad.current) setMessages(data?.data?.messages || []);
    } catch (err) {
      console.error('Failed to load messages:', err);
    } finally {
      if (loadId === latestLoad.current) setLoading(false);
    }
  }, []);

  const sendMessage = useCallback(
    async (chatId, content, receiverId) => {
      try {
        const data = await api.sendMessage({
          chat_id: chatId,
          content,
          receiver_id: receiverId,
        });
        const newMsg = data?.data?.messages;
        if (newMsg) {
          socket?.current?.emit('sendMessage', {
            messageId: newMsg.id,
            chat_id: chatId,
          });
          setMessages((prev) => [...prev, newMsg]);
        }
        return newMsg;
      } catch (err) {
        console.error('Failed to send message:', err);
        throw err;
      }
    },
    [socket],
  );

  const addMessage = useCallback((msg) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === msg.messageId)) return prev;
      return [
        ...prev,
        {
          id: msg.messageId,
          content: msg.content,
          sender_id: msg.sender_id,
          receiver_id: msg.receiver_id,
          sender_image: msg.sender_image,
          sender_username: msg.sender_username,
          created_at: msg.created_at,
          chat_id: msg.chat_id,
        },
      ];
    });
  }, []);

  const removeMessage = useCallback((messageId) => {
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  }, []);

  const handleTyping = useCallback((username) => {
    setTypingUser(username);
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => setTypingUser(''), 1500);
  }, []);

  useEffect(() => {
    return () => {
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
    };
  }, []);

  return {
    messages,
    setMessages,
    loading,
    typingUser,
    setTypingUser,
    loadMessages,
    sendMessage,
    addMessage,
    removeMessage,
    handleTyping,
  };
}
