import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { resolveWsUrl } from '../constants/config';

interface RealtimeContextType {
  isConnected: boolean;
}

const RealtimeContext = createContext<RealtimeContextType>({ isConnected: false });

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, token, currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptsRef = useRef(0);

  useEffect(() => {
    if (!isAuthenticated || !token || !currentUser?.userId) {
      wsRef.current?.close();
      wsRef.current = null;
      setIsConnected(false);
      return;
    }

    let isUnmounted = false;

    const cleanupTimers = () => {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
      if (reconnectRef.current) {
        clearTimeout(reconnectRef.current);
        reconnectRef.current = null;
      }
    };

    const connect = () => {
      if (isUnmounted) return;
      cleanupTimers();

      const role = encodeURIComponent(currentUser.role || 'STUDENT');
      const wsUrl = `${resolveWsUrl('/api/communication/ws')}?token=${encodeURIComponent(
        token
      )}&userId=${currentUser.userId}&role=${role}`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (isUnmounted) return;
          attemptsRef.current = 0;
          setIsConnected(true);
          heartbeatRef.current = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'HEARTBEAT_PING', ts: Date.now() }));
            }
          }, 25000);
        };

        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data);
            const eventType = String(payload?.type || payload?.event || '').toUpperCase();
            if (eventType.includes('NOTIFICATION')) {
              queryClient.invalidateQueries({ queryKey: ['notifications'] });
            } else if (eventType.includes('CHAT_MESSAGE') || eventType.includes('MESSAGE')) {
              queryClient.invalidateQueries({ queryKey: ['conversations'] });
              queryClient.invalidateQueries({ queryKey: ['messages'] });
            } else if (eventType.includes('TICKET')) {
              queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
              queryClient.invalidateQueries({ queryKey: ['support-ticket'] });
            }
          } catch {
            // ignore non-JSON frames
          }
        };

        ws.onclose = () => {
          if (isUnmounted) return;
          setIsConnected(false);
          cleanupTimers();
          if (attemptsRef.current < 5) {
            const delay = Math.min(3000 * Math.pow(2, attemptsRef.current), 30000);
            attemptsRef.current += 1;
            reconnectRef.current = setTimeout(connect, delay);
          }
        };

        ws.onerror = () => {
          setIsConnected(false);
        };
      } catch {
        setIsConnected(false);
      }
    };

    connect();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && wsRef.current?.readyState !== WebSocket.OPEN) {
        attemptsRef.current = 0;
        connect();
      }
    });

    return () => {
      isUnmounted = true;
      sub.remove();
      cleanupTimers();
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [isAuthenticated, token, currentUser?.userId, currentUser?.role, queryClient]);

  return (
    <RealtimeContext.Provider value={{ isConnected }}>{children}</RealtimeContext.Provider>
  );
};

export const useRealtime = () => useContext(RealtimeContext);
