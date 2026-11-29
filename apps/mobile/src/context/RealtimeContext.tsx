import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { resolveWsUrl } from '../constants/config';

// Kiểu dữ liệu trạng thái kết nối WebSocket thời gian thực
interface RealtimeContextType {
  isConnected: boolean;
}

const RealtimeContext = createContext<RealtimeContextType>({ isConnected: false });

// Provider quản lý kết nối WebSocket realtime, heartbeat và đồng bộ cache React Query
export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, token, currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptsRef = useRef(0);

  // Thiết lập, duy trì và tự động kết nối lại WebSocket theo phiên đăng nhập và AppState
  useEffect(() => {
    if (!isAuthenticated || !token || !currentUser?.userId) {
      wsRef.current?.close();
      wsRef.current = null;
      setIsConnected(false);
      return;
    }

    let isUnmounted = false;

    // Dọn dẹp các timer heartbeat và reconnect đang chạy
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

    // Khởi tạo kết nối WebSocket kèm heartbeat định kỳ và cơ chế exponential backoff khi mất kết nối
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

        // Lắng nghe sự kiện từ máy chủ và làm mới các query tương ứng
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
            // Bỏ qua các khung dữ liệu không phải JSON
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

    // Tự động kết nối lại khi ứng dụng quay về trạng thái hoạt động (foreground)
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

// Hook đọc trạng thái kết nối WebSocket realtime
export const useRealtime = () => useContext(RealtimeContext);
