import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Bell, 
  Check, 
  CheckCheck, 
  Trash2, 
  Settings, 
  Mail, 
  MessageSquare, 
  FileText, 
  BookOpen, 
  Star, 
  Users, 
  ExternalLink,
  RotateCcw,
  Loader2,
  ShieldAlert,
  Clock,
  Image as ImageIcon,
  AlertCircle,
  X
} from 'lucide-react';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import { notificationApi, NotificationItem as ApiNotificationItem } from '../../services/api/studentApi';
import { contentModerationApi, QuarantinedItemDto } from '../../services/api/contentApi';
import { NotificationDetailModal } from '../../components/common/NotificationDetailModal';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtime } from '../../context/RealtimeContext';


// Tách các URL hình ảnh khỏi chuỗi Markdown và trả về văn bản sạch cùng danh sách ảnh
function extractMediaUrlsFromMarkdown(markdown?: string): { cleanText: string; imageUrls: string[] } {
  if (!markdown) return { cleanText: '', imageUrls: [] };
  const imageUrls: string[] = [];

  // Khớp cú pháp ảnh Markdown ![alt](url)
  let cleanText = markdown.replace(/!\[.*?\]\((https?:\/\/[^\s\)]+)\)/g, (_, url) => {
    if (!imageUrls.includes(url)) imageUrls.push(url);
    return '';
  });

  // Khớp liên kết tệp ảnh dạng [image.png](url)
  cleanText = cleanText.replace(/\[([^\]]+?\.(?:png|jpg|jpeg|webp|gif))\]\((https?:\/\/[^\s\)]+)\)/gi, (_, _fn, url) => {
    if (!imageUrls.includes(url)) imageUrls.push(url);
    return '';
  });

  // Khớp đường dẫn URL ảnh trực tiếp
  cleanText = cleanText.replace(/(https?:\/\/[^\s\)]+?\.(?:png|jpg|jpeg|webp|gif))/gi, (match) => {
    if (!imageUrls.includes(match)) imageUrls.push(match);
    return '';
  });

  return { cleanText: cleanText.trim(), imageUrls };
}

// Cấu trúc hiển thị của một thông báo trên giao diện
interface NotificationItem {
  id: string;
  type: 'message' | 'article' | 'material' | 'evaluation' | 'community' | 'moderation';
  typeLabel: string;
  typeColor: string;
  courseCode?: string;
  time: string;
  title: string;
  description: string;
  actionText: string;
  actionUrl: string;
  isRead: boolean;
}

// Trang trung tâm thông báo hỗ trợ lọc, đồng bộ WebSocket thời gian thực và kháng cáo kiểm duyệt
export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { formatDate, formatTime, locale, t } = useLanguage();
  const { on } = useRealtime();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'read'>('all');
  const [loading, setLoading] = useState(false);
  const [selectedNotifForDetail, setSelectedNotifForDetail] = useState<NotificationItem | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [detailNotif, setDetailNotif] = useState<NotificationItem | null>(null);
  const [quarantinedItems, setQuarantinedItems] = useState<QuarantinedItemDto[]>([]);
  const [appealReasonText, setAppealReasonText] = useState('');
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState(false);
  const [appealSuccessMsg, setAppealSuccessMsg] = useState<string | null>(null);

  // Tải danh sách nội dung bị tạm giữ khi mở Modal chi tiết thông báo
  useEffect(() => {
    if (detailNotif) {
      setAppealReasonText('');
      setAppealSuccessMsg(null);
      contentModerationApi.getMyQuarantinedItems()
        .then(items => setQuarantinedItems(items || []))
        .catch(err => console.warn('Could not load quarantined items for modal:', err));
    }
  }, [detailNotif]);

  // Gửi đơn kháng cáo kiểm duyệt cho nội dung đang bị tạm giữ
  const handleModalAppealSubmit = async (item: QuarantinedItemDto) => {
    if (!appealReasonText.trim()) {
      alert(t('Vui lòng nhập lý do hoặc giải trình kháng cáo.'));
      return;
    }
    setIsSubmittingAppeal(true);
    try {
      await contentModerationApi.submitAppeal(item.targetType, item.targetId, appealReasonText.trim());
      setAppealSuccessMsg(t('Đơn kháng cáo của bạn đã được gửi thành công tới Ban quản trị (https://ops.fhub.com.vn/moderation) để xem xét lại!'));
      setQuarantinedItems(prev => prev.map(q => q.contentModerationId === item.contentModerationId ? { ...q, status: 'APPEAL_PENDING', appealReason: appealReasonText.trim() } : q));
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || t('Lỗi gửi kháng cáo.'));
    } finally {
      setIsSubmittingAppeal(false);
    }
  };

  // Tải danh sách thông báo từ API và ánh xạ loại, nhãn, màu sắc tương ứng
  const fetchLiveNotifications = async () => {
    try {
      setLoading(true);
      const liveItems = await notificationApi.getNotifications({ pageSize: 50 });
      if (liveItems && liveItems.length > 0) {
        const mapped: NotificationItem[] = liveItems.map(item => {
          const rawType = (item.type || '').toLowerCase();
          let mappedType: NotificationItem['type'] = 'community';
          let label = t('notifications.typeCommunity', 'Thông báo chung');
          let color = 'bg-sky-50 text-sky-800 border-sky-100';

          if (rawType.includes('message')) {
            mappedType = 'message';
            label = t('notifications.typeMessage', 'Tin nhắn mới');
            color = 'bg-sky-50 text-sky-700 border-sky-100';
          } else if (rawType.includes('upvote') || rawType.includes('downvote')) {
            mappedType = 'article';
            label = rawType.includes('downvote')
              ? t('notifications.typeDownvote', 'Downvote bài viết')
              : t('notifications.typeUpvote', 'Upvote bài viết');
            color = rawType.includes('downvote')
              ? 'bg-rose-50 text-rose-700 border-rose-100'
              : 'bg-emerald-50 text-emerald-700 border-emerald-100';
          } else if (rawType.includes('answer')) {
            mappedType = 'article';
            label = t('notifications.typeAnswer', 'Câu trả lời mới');
            color = 'bg-indigo-50 text-indigo-700 border-indigo-100';
          } else if (rawType.includes('comment')) {
            mappedType = 'article';
            label = t('notifications.typeComment', 'Bình luận mới');
            color = 'bg-blue-50 text-blue-700 border-blue-100';
          } else if (rawType.includes('article')) {
            mappedType = 'article';
            label = t('notifications.typeArticle', 'Tương tác bài viết');
            color = 'bg-emerald-50 text-emerald-700 border-emerald-100';
          } else if (rawType.includes('material')) {
            mappedType = 'material';
            label = t('notifications.typeMaterial', 'Tài liệu học tập');
            color = 'bg-blue-50 text-blue-700 border-blue-100';
          } else if (rawType.includes('evaluation') || rawType.includes('review')) {
            mappedType = 'evaluation';
            label = t('notifications.typeEvaluation', 'Đánh giá môn học');
            color = 'bg-blue-50 text-blue-700 border-blue-100';
          }

          return {
            id: String(item.id),
            type: mappedType,
            typeLabel: label,
            typeColor: color,
            time: item.createdAt ? item.createdAt : t('profile.recent', 'Gần đây'),
            title: item.title || t('notifications.title', 'Thông báo'),
            description: item.message || '',
            actionText: t('notifications.viewDetails', 'Chi tiết thông báo'),
            actionUrl: item.actionUrl || '/notifications',
            isRead: item.isRead,
          };
        });

        setNotifications(mapped);
      } else {
        setNotifications([]);
      }
    } catch (err) {
      console.warn('Failed to load live notifications from Communication service:', err);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveNotifications();
  }, []);

  // Lắng nghe sự kiện WebSocket thời gian thực để cập nhật trạng thái thông báo
  useEffect(() => {
    const unsubNew = on('NOTIFICATION_NEW', () => {
      fetchLiveNotifications();
    });
    const unsubRead = on('NOTIFICATION_READ', (evt) => {
      const notifId = String(evt.payload?.notificationId || '');
      setNotifications((prev) => prev.map((n) => n.id === notifId ? { ...n, isRead: true } : n));
    });
    const unsubAllRead = on('NOTIFICATION_ALL_READ', () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    });
    const unsubDel = on('NOTIFICATION_DELETED', (evt) => {
      const notifId = String(evt.payload?.notificationId || '');
      setNotifications((prev) => prev.filter((n) => n.id !== notifId));
    });

    return () => {
      unsubNew();
      unsubRead();
      unsubAllRead();
      unsubDel();
    };
  }, [on]);


  const unreadCount = notifications.filter(n => !n.isRead).length;
  const readCount = notifications.filter(n => n.isRead).length;

  const filteredNotifications = notifications.filter(n => {
    if (activeTab === 'unread') return !n.isRead;
    if (activeTab === 'read') return n.isRead;
    return true;
  });

  // Đánh dấu một thông báo là đã đọc (chỉ cập nhật UI khi máy chủ xác nhận)
  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await notificationApi.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    } catch (err) {
      console.warn('Could not mark notification as read on API:', err);
    }
  };

  // Đánh dấu đã đọc khi người dùng xác nhận trên thông báo chưa đọc (chỉ cập nhật UI khi máy chủ xác nhận)
  const handleToggleRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = notifications.find(n => n.id === id);
    if (!target || target.isRead) return;

    try {
      await notificationApi.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    } catch (err) {
      console.warn('Could not mark notification on API:', err);
    }
  };

  // Xóa thông báo khỏi API và danh sách hiện tại (chỉ cập nhật UI khi máy chủ xác nhận)
  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await notificationApi.deleteNotification(id);
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (err) {
      console.warn('Could not delete notification on API:', err);
    }
  };

  // Đánh dấu tất cả thông báo là đã đọc (chỉ cập nhật UI khi máy chủ xác nhận)
  const handleMarkAllAsRead = async () => {
    try {
      await notificationApi.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (err) {
      console.warn('Could not mark all notifications as read on API:', err);
    }
  };

  // Tải lại toàn bộ luồng thông báo từ máy chủ
  const handleResetFeed = () => {
    fetchLiveNotifications();
  };

  // Trả về biểu tượng tương ứng theo từng loại thông báo
  const getTypeIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'message':
        return <MessageSquare className="w-5 h-5 text-sky-600" />;
      case 'article':
        return <FileText className="w-5 h-5 text-emerald-600" />;
      case 'material':
        return <BookOpen className="w-5 h-5 text-blue-600" />;
      case 'evaluation':
        return <Star className="w-5 h-5 text-blue-600" />;
      case 'community':
      default:
        return <Users className="w-5 h-5 text-sky-600" />;
    }
  };

  return (
    <div className="space-y-6 w-full pb-12">
      {/* Tiêu đề trang và thanh Filter theo trạng thái đọc */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold text-[#181C22]">{t('notifications.title', 'Notifications')}</h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EBF5FF] text-[#0076D1] border border-[#BFDBFE]">
                {unreadCount} {t('notifications.unread', 'unread')}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            {t('notifications.subtitle', 'Stay updated on activity across the FHub community and academic spaces.')}
          </p>
        </div>

        {/* Các tab lọc và nút thao tác nhanh */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-medium border border-slate-200">
            <button
              onClick={() => setActiveTab('all')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'all'
                  ? 'bg-white text-[#0076D1] font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{t('notifications.all', 'All')}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'all' ? 'bg-blue-100 text-[#0076D1]' : 'bg-slate-200 text-slate-600'
              }`}>
                {notifications.length}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('unread')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'unread'
                  ? 'bg-white text-[#0076D1] font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{t('notifications.tabUnread', 'Unread')}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'unread' ? 'bg-blue-100 text-[#0076D1]' : 'bg-slate-200 text-slate-600'
              }`}>
                {unreadCount}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('read')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'read'
                  ? 'bg-white text-[#0076D1] font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{t('notifications.tabRead', 'Read')}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'read' ? 'bg-blue-100 text-[#0076D1]' : 'bg-slate-200 text-slate-600'
              }`}>
                {readCount}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleMarkAllAsRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0076D1] hover:bg-blue-50 border border-blue-200 rounded-xl transition-colors disabled:opacity-50 disabled:pointer-events-none"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{t('notifications.markAllRead', 'Mark all as read')}</span>
            </button>
            <Link
              to="/settings"
              title={t('notifications.settings', 'Notification Settings')}
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Khung danh sách thông báo chính */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-100 overflow-hidden">
        {/* Thanh tiêu đề luồng thông báo */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold tracking-wider text-slate-500 uppercase">
              {t('notifications.streamFeed', 'STREAM FEED')}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-xs text-slate-500">
              {t('notifications.displayingInteractions', 'Displaying latest interactions')}
            </span>
            {loading && (
              <span className="inline-flex items-center gap-1 text-xs text-[#0076D1]">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{t('notifications.syncing', 'Đang đồng bộ...')}</span>
              </span>
            )}
          </div>
          <button
            onClick={handleResetFeed}
            className="flex items-center gap-1 text-xs text-slate-500 hover:text-[#0076D1] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t('notifications.resetFeed', 'Reset Feed')}</span>
          </button>
        </div>

        {/* Danh sách các mục thông báo */}
        {filteredNotifications.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Bell className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium text-slate-600">{t('notifications.emptyTitle', 'No notifications found')}</p>
            <p className="text-xs text-slate-400 mt-1">{t('notifications.emptyDesc', 'You are all caught up with community updates.')}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => { handleMarkAsRead(notif.id); setDetailNotif(notif); }}
                className={`flex items-start gap-4 p-5 transition-colors cursor-pointer group hover:bg-slate-50/80 ${
                  !notif.isRead ? 'bg-blue-50/30' : 'bg-white'
                }`}
              >
                {/* Biểu tượng loại thông báo */}
                <div className="shrink-0 mt-0.5 p-2.5 rounded-xl bg-slate-100 border border-slate-200 group-hover:bg-white group-hover:shadow-xs transition-all">
                  {getTypeIcon(notif.type)}
                </div>

                {/* Khu vực nội dung thông báo */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${notif.typeColor}`}>
                      {t(notif.typeLabel) || notif.typeLabel}
                    </span>
                    {notif.courseCode && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        {notif.courseCode}
                      </span>
                    )}
                    <span className="text-xs text-slate-400 ml-auto">
                      {formatDate(notif.time, { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <h3 className={`text-sm ${!notif.isRead ? 'font-bold text-[#181C22]' : 'font-semibold text-slate-800'}`}>
                    {notif.title}
                  </h3>

                  <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                    {notif.description}
                  </p>

                  <div className="mt-2.5 flex items-center gap-2" onClick={(e) => { e.stopPropagation(); handleMarkAsRead(notif.id); setDetailNotif(notif); }}>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0076D1] group-hover:underline">
                      <span>{t(notif.actionText)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </span>
                  </div>
                </div>

                {/* Chấm trạng thái chưa đọc và các nút thao tác */}
                <div className="shrink-0 flex items-center gap-1.5 self-center ml-2">
                  {!notif.isRead && (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0076D1] ring-4 ring-blue-100 mr-2" />
                  )}
                  <button
                    id={`btn-toggle-read-${notif.id}`}
                    onClick={(e) => handleToggleRead(notif.id, e)}
                    title={notif.isRead ? t('notifications.markAsUnread', 'Mark as unread') : t('notifications.markAsRead', 'Mark as read')}
                    className="p-1.5 text-slate-400 hover:text-[#0076D1] hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    id={`btn-delete-notif-${notif.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTargetId(notif.id);
                    }}
                    title={t('notifications.delete', 'Delete notification')}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal chi tiết thông báo và khu vực kháng cáo kiểm duyệt */}
      {detailNotif && (() => {
        const isModerationNotice = detailNotif.type === 'moderation' ||
          detailNotif.description.includes('kháng cáo') ||
          detailNotif.description.includes('tạm giữ') ||
          detailNotif.description.includes('từ chối') ||
          detailNotif.description.includes('tiêu chuẩn cộng đồng') ||
          detailNotif.description.includes('Ban quản trị') ||
          detailNotif.actionUrl?.includes('quarantine') ||
          detailNotif.actionUrl?.includes('appeals');

        const matchedItem = quarantinedItems.find(q =>
          (detailNotif.description && detailNotif.description.includes(q.targetTitle)) ||
          (detailNotif.title && detailNotif.title.includes(q.targetTitle))
        ) || (isModerationNotice && quarantinedItems.length > 0 ? quarantinedItems[0] : null);

        const rawContent = matchedItem?.targetContentExcerpt || detailNotif.description;
        const extractedMedia = extractMediaUrlsFromMarkdown(rawContent);

        return (
          <div id="modal-notification-detail" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-xl w-full p-6 space-y-4 my-8">
              {/* Phần đầu Modal */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${detailNotif.typeColor}`}>
                    {detailNotif.typeLabel}
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatDate(detailNotif.time, { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <button
                  onClick={() => setDetailNotif(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tiêu đề thông báo */}
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {detailNotif.title}
                </h3>
              </div>

              {/* Cảnh báo kiểm duyệt và chi tiết lý do vi phạm */}
              {isModerationNotice && (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 space-y-2">
                  <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200 font-bold text-xs">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Lý do cảnh báo & Tạm giữ bài viết:</span>
                  </div>
                  <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed font-medium">
                    {matchedItem?.violationReason || detailNotif.description}
                  </p>
                  {matchedItem && (
                    <div className="flex items-center gap-3 text-[11px] font-semibold text-rose-600 pt-1 border-t border-rose-200/60 dark:border-rose-900/40">
                      <span>Số lần từ chối: {matchedItem.rejectCount}/3 (Từ chối 3 lần sẽ xóa vĩnh viễn)</span>
                      {matchedItem.remainingHours > 0 && (
                        <span>• Còn {matchedItem.remainingHours}h trong hạn 3 ngày</span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Nội dung bài viết và ảnh xem trước đã trích xuất */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Nội dung bài viết:
                </span>
                {matchedItem?.targetTitle && (
                  <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    {matchedItem.targetTitle}
                  </h4>
                )}
                {extractedMedia.cleanText && (
                  <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {extractedMedia.cleanText}
                  </p>
                )}

                {/* Lưới hình ảnh xem trước */}
                {extractedMedia.imageUrls.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                      <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                      <span>Hình ảnh đính kèm ({extractedMedia.imageUrls.length}):</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {extractedMedia.imageUrls.map((imgUrl, i) => {
                        const finalUrl = normalizeMediaUrl(imgUrl);
                        return (
                          <a
                            key={i}
                            href={finalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900/5 aspect-video"
                          >
                            <img
                              src={finalUrl}
                              alt={`Hình ảnh ${i + 1}`}
                              className="w-full h-full object-cover transition-transform group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold gap-1">
                              <span>Xem ảnh gốc</span>
                              <ExternalLink className="w-3 h-3" />
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Khu vực gửi kháng cáo kiểm duyệt */}
              {isModerationNotice && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 space-y-3">
                  <div className="flex items-center gap-2 text-amber-900 dark:text-amber-100 font-bold text-xs">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    <span>Mục Kháng cáo & Giải trình bài viết (Hạn 3 ngày)</span>
                  </div>

                  {appealSuccessMsg && (
                    <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
                      {appealSuccessMsg}
                    </div>
                  )}

                  {matchedItem?.status === 'APPEAL_PENDING' ? (
                    <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 space-y-1">
                      <div className="flex items-center gap-1.5 text-blue-800 dark:text-blue-200 font-bold text-xs">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Đã gửi kháng cáo - Đang chờ Ban quản trị duyệt lại</span>
                      </div>
                      <p className="text-xs text-blue-700 dark:text-blue-300">
                        Bài viết đã được chuyển vào hàng đợi kiểm duyệt tại <strong>https://ops.fhub.com.vn/moderation</strong>. Ban quản trị sẽ sớm xem xét và phản hồi.
                      </p>
                      {matchedItem.appealReason && (
                        <p className="text-xs italic text-blue-600 dark:text-blue-400 mt-1">
                          Lý do bạn đã gửi: "{matchedItem.appealReason}"
                        </p>
                      )}
                    </div>
                  ) : matchedItem && matchedItem.rejectCount < 3 && matchedItem.remainingHours > 0 ? (
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Lý do kháng cáo (giải thích ngữ cảnh nội dung hoặc hình ảnh để Ban quản trị xem xét lại):
                      </label>
                      <textarea
                        value={appealReasonText}
                        onChange={(e) => setAppealReasonText(e.target.value)}
                        placeholder="Ví dụ: Hình ảnh này là hình ảnh học tập môn học / sơ đồ minh họa, không mang tính chất 18+..."
                        rows={3}
                        className="w-full text-xs p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                      />
                      <button
                        onClick={() => handleModalAppealSubmit(matchedItem)}
                        disabled={isSubmittingAppeal || !appealReasonText.trim()}
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                      >
                        {isSubmittingAppeal ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Đang gửi kháng cáo...</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>Gửi kháng cáo đến Ban quản trị (ops.fhub.com.vn)</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : matchedItem && (matchedItem.rejectCount >= 3 || matchedItem.remainingHours <= 0) ? (
                    <div className="p-2.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-xs text-rose-800 dark:text-rose-200 font-semibold">
                      Bài viết đã bị từ chối 3 lần hoặc đã hết thời hạn 3 ngày. Nội dung đã bị xóa vĩnh viễn và không thể kháng cáo thêm.
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Nếu đây là bài viết bị tạm giữ, bạn có thể kiểm tra danh sách đầy đủ tại mục Cài đặt tài khoản.
                    </p>
                  )}
                </div>
              )}

              {/* Chân Modal */}
              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setDetailNotif(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                >
                  {t('common.close', 'Đóng')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal xác nhận xóa thông báo */}
      {deleteTargetId && (
        <div id="modal-delete-notification" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 space-y-4 animate-in fade-in">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2.5 rounded-xl bg-red-50">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{t("Delete Notification")}</h3>
                <p className="text-xs text-slate-500">{t("Remove from activity feed")}</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t("Are you sure you want to delete this notification from your personal activity stream?")}</p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTargetId(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                {t("Cancel")}</button>
              <button
                id="btn-confirm-delete-notif"
                type="button"
                onClick={(e) => {
                  handleDelete(deleteTargetId, e);
                  setDeleteTargetId(null);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors shadow-xs"
              >
                {t("Delete Notification")}</button>
            </div>
          </div>
        </div>
      )}

      {/* Thẻ thông tin cấu hình gửi email tổng hợp định kỳ */}
      <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-blue-50 text-[#0076D1] border border-blue-100 shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800">{t('notifications.emailDigestTitle', 'Email Digest Delivery')}</h4>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('notifications.emailDigestDesc', 'A weekly digest of unread mentions and answers will be sent to your student mail.')}
            </p>
          </div>
        </div>
        <Link
          to="/settings"
          className="text-xs font-bold text-[#0076D1] hover:underline whitespace-nowrap px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/50 hover:bg-blue-50 self-start sm:self-auto"
        >
          {t('notifications.manageDigest', 'Manage Digest Settings')}
        </Link>
      </div>
    </div>
  );
};
