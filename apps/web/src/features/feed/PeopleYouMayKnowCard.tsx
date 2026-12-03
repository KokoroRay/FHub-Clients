import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus, UserCheck, Users, Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';
import { searchApi, SemanticSearchResultItem } from '../../services/api/searchApi';
import { followApi } from '../../services/api/studentApi';
import { normalizeMediaUrl } from '../../utils/mediaUtils';

// Widget "Gợi ý kết nối" (People You May Know) hiển thị trên sidebar Feed
export const PeopleYouMayKnowCard: React.FC = () => {
  const { currentUser } = useAuth();
  const { onlineUsers, checkOnlineStatus } = useRealtime();
  const [candidates, setCandidates] = useState<SemanticSearchResultItem[]>([]);
  const [followedIds, setFollowedIds] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    let active = true;
    const loadSuggestions = async () => {
      if (!currentUser?.id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const myId = Number(currentUser.id);
        const major = (currentUser as any)?.major || '';
        const query = major ? `sinh viên ngành ${major}` : 'sinh viên công nghệ phần mềm FPT';

        const [followingRes, searchRes] = await Promise.all([
          followApi.getFollowing(myId, 1, 100),
          searchApi.searchUsers({
            query,
            campus_id: (currentUser as any)?.campusId,
            limit: 12,
            score_threshold: 0.1,
          }),
        ]);

        const alreadyFollowing = new Set<number>(
          (followingRes?.items || []).map((u: any) => Number(u.user_id || u.userId)),
        );

        const filtered = (searchRes?.results || [])
          .filter((u) => u.entity_id !== myId && !alreadyFollowing.has(u.entity_id))
          .slice(0, 5);

        if (!active) return;
        setCandidates(filtered);
        if (filtered.length > 0) {
          void checkOnlineStatus(filtered.map((u) => u.entity_id));
        }
      } catch {
        if (active) setCandidates([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSuggestions();
    return () => {
      active = false;
    };
  }, [currentUser, checkOnlineStatus]);

  const handleToggleFollow = async (targetUserId: number) => {
    const isFollowed = Boolean(followedIds[targetUserId]);
    setFollowedIds((prev) => ({ ...prev, [targetUserId]: !isFollowed }));
    try {
      if (isFollowed) {
        await followApi.unfollowUser(targetUserId);
      } else {
        await followApi.followUser(targetUserId);
      }
    } catch {
      setFollowedIds((prev) => ({ ...prev, [targetUserId]: isFollowed }));
    }
  };

  if (!currentUser) return null;

  return (
    <div className="soft-ambient-glow-card bg-white dark:bg-[#272727] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
      <button
        type="button"
        onClick={() => setIsCollapsed((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
        title={isCollapsed ? 'Mở rộng gợi ý kết nối' : 'Thu gọn gợi ý kết nối'}
      >
        <div className="flex items-center gap-2">
          <Users className="h-3.5 w-3.5 text-orange-500" />
          <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors">
            GỢI Ý KẾT NỐI
          </h4>
        </div>
        {isCollapsed ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300" />
        ) : (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300" />
        )}
      </button>

      {!isCollapsed && (loading ? (
        <div className="flex items-center justify-center py-6 text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      ) : candidates.length === 0 ? (
        <p className="py-3 text-xs text-slate-500 dark:text-slate-400">
          Chưa có gợi ý mới lúc này.
        </p>
      ) : (
        <div className="space-y-3">
          {candidates.map((u) => {
            const name = u.full_name || u.display_name || u.title || `Sinh viên #${u.entity_id}`;
            const isOnline = Boolean(onlineUsers[u.entity_id]);
            const isFollowed = Boolean(followedIds[u.entity_id]);

            return (
              <div key={u.entity_id} className="flex items-center justify-between gap-2">
                <Link to={`/profile/${u.entity_id}`} className="flex min-w-0 items-center gap-2.5 group">
                  <div className="relative shrink-0">
                    {u.avatar_url ? (
                      <img
                        src={normalizeMediaUrl(u.avatar_url)}
                        alt={name}
                        className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-900/40 text-xs font-bold text-orange-600">
                        {name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    {isOnline && (
                      <span
                        title="Đang trực tuyến"
                        className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-900 bg-emerald-500"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-orange-600">
                      {name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {u.student_code || u.summary || 'Sinh viên FPTU'}
                    </p>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => handleToggleFollow(u.entity_id)}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    isFollowed
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      : 'bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 hover:bg-orange-100'
                  }`}
                >
                  {isFollowed ? (
                    <>
                      <UserCheck className="h-3 w-3" /> Đang theo dõi
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3 w-3" /> Theo dõi
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};
