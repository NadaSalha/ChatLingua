import { useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../lib/urls';

export function useSocket(enabled = true) {
  const socketRef = useRef(null);

  useEffect(() => {
    if (!enabled) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    if (socketRef.current) {
      socketRef.current.disconnect();
    }

    const socket = io(SOCKET_URL, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: true,
      // Connected below, one tick after mount (see connectTimer).
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      timeout: 20000,
    });

    socketRef.current = socket;

    console.info('[Socket] Connecting...', socket.io.uri);
    socket.on('connect', () => {
      console.info('[Socket] Connected', socket.io.uri);
    });
    socket.on('connect_error', (error) => {
      console.error('[Socket] Connection error:', error?.message || error);
    });
    socket.on('disconnect', (reason) => {
      console.warn('[Socket] Disconnected:', reason);
    });
    socket.on('reconnect', (attempt) => {
      console.info('[Socket] Reconnected after attempt', attempt);
    });
    socket.on('reconnecting', (attempt) => {
      console.info('[Socket] Reconnecting...', attempt);
    });

    // React StrictMode (dev) mounts, unmounts and remounts synchronously.
    // Connecting on the next tick means the throwaway first mount is cleaned
    // up before it opens a connection, instead of aborting a websocket
    // mid-handshake (which the Vite proxy logs as "write ECONNABORTED").
    const connectTimer = setTimeout(() => socket.connect(), 0);

    return () => {
      clearTimeout(connectTimer);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [enabled]);

  const emit = useCallback((event, ...args) => {
    socketRef.current?.emit(event, ...args);
  }, []);

  const on = useCallback((event, handler) => {
    socketRef.current?.on(event, handler);
    return () => socketRef.current?.off(event, handler);
  }, []);

  const off = useCallback((event, handler) => {
    socketRef.current?.off(event, handler);
  }, []);

  return { socket: socketRef, emit, on, off };
}
