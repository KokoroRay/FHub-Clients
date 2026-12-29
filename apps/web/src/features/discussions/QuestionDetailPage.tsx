import React, { useState, useEffect } from 'react';

import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  CheckCircle2,
  Check,
  ShieldCheck,
  Share2,
  Bookmark,
  ArrowLeft,
  Sparkles,
  Lock,
  Unlock,
  EyeOff,
  Pin,
  Copy,
  Code,
  Bold,
  Italic,
  List,
  Quote,
  Send,
  CornerDownRight,
  BarChart2,
  Edit3,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';
import { MentionInput, MentionText, extractMentionedUserIds, formatMentionPreview } from '../../components/common/MentionInput';
import { apiClient } from '../../services/api/client';
import { useLanguage } from '../../context/LanguageContext';
import { SeriesSidebarCard, invalidateSeriesCache } from '../../components/common/SeriesSidebarCard';
import { questionApi, alumniApi } from '../../services/api/contentApi';
import { voteApi, bookmarkApi, profileApi, notificationApi } from '../../services/api/studentApi';
import { courseNodesApi, semanticTagsApi, CourseNodeListItem, SemanticTagItemDto } from '../../services/api/adminApi';
import { CourseSelect } from '../../components/common/CourseSelect';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import { Answer, CommentItem, QuestionPost } from '../../types';
import { Card, CardBody, CardHeader } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { UserHoverCard } from '../../components/common/UserHoverCard';
import { Button } from '../../components/common/Button';
import { Textarea } from '../../components/common/Input';
import { MarkdownPreview } from '../../components/common/MarkdownPreview';
import { SocialShareModal } from '../../components/common/SocialShareModal';
import { resolveUserCampus } from '../../utils/taxonomyUtils';
import { VotingStatsModal } from './VotingStatsModal';
import { ContentActionMenu } from '../../components/common/ContentActionMenu';

export const QuestionDetailPage: React.FC = () => {
  const { formatDate, locale, t, language } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, currentRole, updateUser } = useAuth();
  const [highlightedAnchorId, setHighlightedAnchorId] = useState<string | null>(null);

  const [question, setQuestion] = useState<QuestionPost | null>(null);
  const [upvotes, setUpvotes] = useState(0);
  const [voteDetails, setVoteDetails] = useState<{ upvotes: number; downvotes: number }>({ upvotes: 0, downvotes: 0 });
  const [userVote, setUserVote] = useState<'UP' | 'DOWN' | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkId, setBookmarkId] = useState<number | string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [composerTab, setComposerTab] = useState<'write' | 'preview'>('write');
  const [isVotingStatsOpen, setIsVotingStatsOpen] = useState(false);
  const [isCopiedShare, setIsCopiedShare] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const handleShareQuestion = () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.clipboard && url) {
      navigator.clipboard.writeText(url);
      setIsCopiedShare(true);
      setTimeout(() => setIsCopiedShare(false), 2000);
    }
  };
  const [isLoading, setIsLoading] = useState(true);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [showEditQuestionModal, setShowEditQuestionModal] = useState(false);
  const [showDeleteQuestionModal, setShowDeleteQuestionModal] = useState(false);
  const [editingAnswerId, setEditingAnswerId] = useState<string | null>(null);
  const [editingAnswerBody, setEditingAnswerBody] = useState('');
  const [deletingAnswerId, setDeletingAnswerId] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [hiddenAnswerIds, setHiddenAnswerIds] = useState<Set<string>>(new Set());
  const [hiddenCommentIds, setHiddenCommentIds] = useState<Set<string>>(new Set());

  const toggleHideAnswer = (ansId: string) => {
    setHiddenAnswerIds(prev => {
      const next = new Set(prev);
      if (next.has(ansId)) next.delete(ansId);
      else next.add(ansId);
      return next;
    });
  };

  const toggleHideComment = (cmtId: string) => {
    setHiddenCommentIds(prev => {
      const next = new Set(prev);
      if (next.has(cmtId)) next.delete(cmtId);
      else next.add(cmtId);
      return next;
    });
  };
  const [editQuestionTitle, setEditQuestionTitle] = useState('');
  const [editQuestionBody, setEditQuestionBody] = useState('');
  const [editCourseCode, setEditCourseCode] = useState('');
  const [editSelectedCourse, setEditSelectedCourse] = useState<CourseNodeListItem | undefined>(undefined);
  const [editAvailableTags, setEditAvailableTags] = useState<SemanticTagItemDto[]>([]);
  const [editTagIds, setEditTagIds] = useState<number[]>([]);
  const [editComposerTab, setEditComposerTab] = useState<'write' | 'preview'>('write');
  const [isSavingEditQuestion, setIsSavingEditQuestion] = useState(false);
  const [editQuestionError, setEditQuestionError] = useState<string | null>(null);
  const [authorProfiles, setAuthorProfiles] = useState<Record<number, { fullName: string; avatarUrl?: string; campus?: string; role?: string }>>({});
  const { subscribeRoom, unsubscribeRoom, send: sendRealtime, on: onRealtime } = useRealtime();
  const [isSomeoneTyping, setIsSomeoneTyping] = useState(false);
  const [hasSeries, setHasSeries] = useState(false);

  useEffect(() => {
    if (!id) return;
    const numId = Number(id.replace(/\D/g, ''));
    if (!numId) return;

    const room = `post:QUESTION:${numId}`;
    subscribeRoom(room);

    let typingTimer: number | undefined;
    const offTyping = onRealtime('POST_TYPING', (evt) => {
      if (evt.payload?.room !== room) return;
      const typing = Boolean(evt.payload?.isTyping);
      setIsSomeoneTyping(typing);
      if (typingTimer) window.clearTimeout(typingTimer);
      if (typing) {
        typingTimer = window.setTimeout(() => setIsSomeoneTyping(false), 3000);
      }
    });

    const offLive = onRealtime('POST_LIVE_UPDATE', async (evt) => {
      const action = evt.payload?.action;
      if (action === 'ANSWER_CREATED' || action === 'COMMENT_CREATED') {
        try {
          const freshAnswers = await questionApi.getAnswers(numId);
          if (Array.isArray(freshAnswers)) {
            setAnswers((prev) => {
              const prevMap = new Map(prev.map((a) => [String(a.id), a]));
              return freshAnswers.map((fa: any) => {
                const aid = String(fa.answerId || fa.id);
                const existing = prevMap.get(aid);
                return existing
                  ? { ...existing, content: fa.body || existing.content, comments: fa.comments || existing.comments }
                  : {
                      id: aid,
                      questionId: String(numId),
                      content: fa.body || '',
                      author: {
                        id: String(fa.authorUserId || 0),
                        fullName: fa.authorDisplayName || `Sinh viên #${fa.authorUserId}`,
                        avatarUrl: fa.authorAvatarUrl || '',
                        role: fa.authorRole || 'Student',
                        karma: 0,
                      } as any,
                      createdAt: fa.createdAt || new Date().toISOString(),
                      upvotes: fa.upvoteCount || 0,
                      downvotes: fa.downvoteCount || 0,
                      isBestAnswer: Boolean(fa.isBestAnswer),
                      isModVerified: Boolean(fa.isModeratorVerified),
                      comments: fa.comments || [],
                    };
              });
            });
          }
        } catch {
          // Bỏ qua nếu refresh nền thất bại
        }
      } else if (action === 'VOTE_UPDATED' && evt.payload?.vote) {
        const v = evt.payload.vote;
        const targetId = Number(evt.payload.targetId);
        if (evt.payload.targetType === 'QUESTION' && targetId === numId) {
          setQuestion((prev: any) =>
            prev
              ? {
                  ...prev,
                  upvotes: v.upvotes ?? prev.upvotes,
                  downvotes: v.downvotes ?? prev.downvotes,
                }
              : prev,
          );
        }
      }
    });

    return () => {
      if (typingTimer) window.clearTimeout(typingTimer);
      offTyping();
      offLive();
      unsubscribeRoom(room);
    };
  }, [id, subscribeRoom, unsubscribeRoom, onRealtime]);

  const KNOWN_SEED_USERS: Record<number, string> = {
    1: 'Nguyễn Văn An',
    2: 'Trần Minh Hoàng',
    3: 'Lê Thị Mai',
    4: 'Phạm Đức Anh',
    5: 'Đỗ Hoàng Nam',
    6: 'Vũ Hải Đăng',
    7: 'Bùi Phương Thảo',
    8: 'Ngô Quốc Bảo',
    9: 'Lê Thị Thu Thảo',
    10: 'Trần Văn Mạnh',
  };

  const getAuthorDisplayName = (
    authorId?: string | number,
    displayName?: string | null,
    isAnon?: boolean
  ) => {
    if (isAnon) return t('common.anonymous', 'Ẩn danh FPTer');
    const numId = Number(authorId);
    if (numId && currentUser?.id && String(numId) === String(currentUser.id)) {
      return currentUser.fullName || (currentUser as any)?.displayName || currentUser.email?.split('@')[0] || t('common.you', 'Bạn');
    }
    // Ưu tiên tên thật vừa fetch từ Profile Service trước fallback cứng
    if (numId && authorProfiles[numId]?.fullName) return authorProfiles[numId].fullName;
    if (displayName && displayName.trim()) {
      const trimmed = displayName.trim();
      const isPlaceholder =
        trimmed.startsWith('Sinh viên') ||
        trimmed.startsWith('User #') ||
        trimmed === 'Thành viên FHub' ||
        trimmed === 'FHub Member' ||
        trimmed === 'Anonymous Student' ||
        (numId > 0 && KNOWN_SEED_USERS[numId] === trimmed);
      if (!isPlaceholder) return trimmed;
    }
    if (numId && KNOWN_SEED_USERS[numId]) return KNOWN_SEED_USERS[numId];
    return t('common.fhubMember', 'Thành viên FHub');
  };

  const getAuthorAvatar = (
    authorId?: string | number,
    avatarUrl?: string | null,
    isAnon?: boolean
  ) => {
    if (isAnon) return '';
    const numId = Number(authorId);
    if (numId && currentUser?.id && String(numId) === String(currentUser.id) && currentUser.avatarUrl) {
      return currentUser.avatarUrl;
    }
    if (numId && authorProfiles[numId]?.avatarUrl) return authorProfiles[numId].avatarUrl;
    if (avatarUrl && avatarUrl.trim()) return avatarUrl;
    return '';
  };

  const getAuthorCampus = (
    authorId?: string | number,
    authorCampus?: string | null,
    isAnon?: boolean
  ) => {
    if (isAnon) return '';
    const numId = Number(authorId);
    if (numId && currentUser?.id && String(numId) === String(currentUser.id)) {
      return resolveUserCampus(currentUser);
    }
    if (numId && authorProfiles[numId]?.campus) {
      return resolveUserCampus(authorProfiles[numId]);
    }
    if (authorCampus && authorCampus.trim()) {
      return resolveUserCampus({ campus: authorCampus.trim() });
    }
    return '';
  };

  const getAuthorRole = (
    authorId?: string | number,
    fallbackRole?: string | null,
    isAnon?: boolean
  ) => {
    if (isAnon) return 'Student';
    const numId = Number(authorId);
    if (numId && currentUser?.id && String(numId) === String(currentUser.id)) {
      if (currentUser.isExternal) return 'Sinh viên ngoài hệ thống';
      if (currentUser.role) return currentUser.role;
    }
    if (numId && (authorProfiles[numId] as any)?.isExternal) {
      return 'Sinh viên ngoài hệ thống';
    }
    if (numId && authorProfiles[numId]?.role) {
      return authorProfiles[numId].role!;
    }
    return fallbackRole || 'Student';
  };

  useEffect(() => {
    if (!id) return;
    const numId = Number(id.replace(/\D/g, ''));
    if (!numId) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;
    const fetchDetail = async () => {
      try {
        setIsLoading(true);
        const data = await questionApi.getQuestionById(numId);
        if (isMounted && data) {
          let mappedCourseCode = data.courseId ? `COURSE-${data.courseId}` : undefined;
          let mappedTags = ['fhub', 'qa'];

          try {
            const [cRes, tRes] = await Promise.all([
              courseNodesApi.getCourseNodes({ pageSize: 100 }),
              semanticTagsApi.getTags({ pageSize: 100 }),
            ]);
            const cItems = (cRes as any)?.items || cRes || [];
            if (Array.isArray(cItems) && data.courseId) {
              const found = cItems.find((c: any) => Number(c.id || c.courseNodeId) === Number(data.courseId));
              if (found) mappedCourseCode = found.code || found.courseCode;
            }
            const tItems = (tRes as any)?.items || (tRes as any)?.data?.items || tRes || [];
            if (Array.isArray(tItems) && data.semanticTagIds && data.semanticTagIds.length > 0) {
              const tagMap: Record<number, string> = {};
              tItems.forEach((t: any) => {
                const tid = Number(t.semanticTagId || t.id);
                const tname = (t.tagName || t.name || '').toLowerCase().trim();
                if (tid && tname) tagMap[tid] = tname;
              });
              mappedTags = data.semanticTagIds.map((id: number) => tagMap[id] || `tag-${id}`);
            }
          } catch {}

          setQuestion({
            id: String(data.questionId),
            title: data.title,
            content: data.body,
            courseCode: mappedCourseCode,
            author: {
              id: String(data.authorUserId || ''),
              fullName: getAuthorDisplayName(data.authorUserId, data.authorDisplayName, data.isAnonymous),
              role: 'Student',
              karma: data.upvoteCount || 0,
              campus: (data.authorUserId && currentUser?.id && String(data.authorUserId) === String(currentUser.id) ? resolveUserCampus(currentUser) : resolveUserCampus(data)),
              isAnonymous: data.isAnonymous,
            },
            tags: mappedTags,
            upvotes: data.upvoteCount || 0,
            downvotes: data.downvoteCount || 0,
            answersCount: data.answerCount || 0,
            viewsCount: data.viewCount || 0,
            isSolved: data.hasBestAnswer || false,
            isLocked: data.areCommentsLocked || false,
            isPinned: data.isPinned || false,
            createdAt: data.createdAt,
          });
          setIsLocked(data.areCommentsLocked || false);
          setIsPinned(data.isPinned || false);
        }

        // Fetch question vote stats from interaction service
        try {
          const qStats = await voteApi.getStats('QUESTION', numId);
          if (isMounted) {
            const baseUp = data?.upvoteCount || 0;
            const baseDown = data?.downvoteCount || 0;
            const hasLiveVotes = qStats.upvotes > 0 || qStats.downvotes > 0 || qStats.myVoteValue !== null;
            const effectiveUp = hasLiveVotes ? qStats.upvotes : baseUp;
            const effectiveDown = hasLiveVotes ? qStats.downvotes : baseDown;
            const effectiveScore = hasLiveVotes ? qStats.score : (baseUp - baseDown);
            setUpvotes(effectiveScore);
            setUserVote(qStats.myVoteValue === 1 ? 'UP' : qStats.myVoteValue === -1 ? 'DOWN' : null);
            setVoteDetails({ upvotes: effectiveUp, downvotes: effectiveDown });
          }
        } catch {
          if (isMounted && data) {
            const baseUp = data.upvoteCount || 0;
            const baseDown = data.downvoteCount || 0;
            setUpvotes(baseUp - baseDown);
            setVoteDetails({ upvotes: baseUp, downvotes: baseDown });
          }
        }

        // Fetch bookmark status for this question
        try {
          const bList = await bookmarkApi.getBookmarks('Question');
          const found = bList.find((b) => Number(b.targetId) === numId);
          if (found && isMounted) {
            setIsBookmarked(true);
            setBookmarkId(found.id);
          }
        } catch {}

        // Fetch caller's active votes across platform
        let myVotesMap: Record<string, number> = {};
        try {
          const myVotes = await voteApi.getMyVotes();
          myVotes.forEach((v) => {
            if (v.targetType === 'ANSWER') {
              myVotesMap[String(v.targetId)] = v.voteValue;
            }
          });
        } catch {}

        const answersData = await questionApi.getAnswers(numId);
        const answersWithComments = await Promise.all(
          (answersData || []).map(async (ans) => {
            if (ans.comments && ans.comments.length > 0) return ans;
            try {
              const cList = await questionApi.getAnswerComments(ans.answerId);
              const commentsArr = Array.isArray(cList) ? cList : ((cList as any)?.data || []);
              return { ...ans, comments: commentsArr };
            } catch {
              return { ...ans, comments: [] };
            }
          })
        );
        if (isMounted) {
          const mappedAnswers: Answer[] = (answersWithComments || []).map((ans) => {
            const userVoteVal = myVotesMap[String(ans.answerId)];
            return {
              id: String(ans.answerId),
              questionId: String(ans.questionId),
              author: {
                id: String(ans.authorUserId || ''),
                fullName: getAuthorDisplayName(ans.authorUserId, ans.authorDisplayName, ans.isAnonymous),
                avatarUrl: '',
                role: ans.isModeratorVerified ? 'Alumni' : 'Student',
                karma: 0,
                campus: (ans.authorUserId && currentUser?.id && String(ans.authorUserId) === String(currentUser.id) ? resolveUserCampus(currentUser) : resolveUserCampus(ans)),
                isAnonymous: ans.isAnonymous,
              },
              content: ans.body,
              upvotes: (ans.upvoteCount || 0) - (ans.downvoteCount || 0),
              downvotes: ans.downvoteCount || 0,
              userVote: userVoteVal === 1 ? 'UP' : userVoteVal === -1 ? 'DOWN' : null,
              isBestAnswer: ans.isBestAnswer || false,
              isModVerified: ans.isModeratorVerified || false,
              comments: (ans.comments && ans.comments.length > 0) ? ans.comments.map((c: any) => ({
                id: String(c.commentId),
                parentId: String(ans.answerId),
                author: {
                  id: String(c.authorUserId || ''),
                  fullName: getAuthorDisplayName(c.authorUserId, c.authorDisplayName, false)
                },
                content: c.body,
                createdAt: c.createdAt || 'Just now',
              })) : [],
              createdAt: ans.createdAt,
            };
          });
          setAnswers(mappedAnswers);

          // Batch fetch profiles for all non-anonymous authors
          const authorIdsToFetch = Array.from(new Set([
            !data.isAnonymous && data.authorUserId ? Number(data.authorUserId) : null,
            ...(answersData || []).filter((a: any) => !a.isAnonymous && a.authorUserId).map((a: any) => Number(a.authorUserId)),
            ...((answersData || []).flatMap((a: any) => (a.comments || []).filter((cm: any) => cm.authorUserId).map((cm: any) => Number(cm.authorUserId))))
          ])).filter((uid): uid is number => typeof uid === 'number' && uid > 0 && uid !== Number(currentUser?.id));

          if (authorIdsToFetch.length > 0) {
            Promise.all([
              Promise.allSettled(authorIdsToFetch.map(uid => profileApi.getProfile(uid))),
              Promise.allSettled(authorIdsToFetch.map(uid => profileApi.getUserRoleInfo(uid))),
            ])
              .then(([profileResults, roleResults]) => {
                if (!isMounted) return;
                const mapped: Record<number, { fullName: string; avatarUrl?: string; campus?: string; role?: string; isExternal?: boolean }> = {};
                authorIdsToFetch.forEach((uid, idx) => {
                  const pRes = profileResults[idx];
                  const rRes = roleResults[idx];
                  const p = pRes?.status === 'fulfilled' ? pRes.value : null;
                  const roleInfo = rRes?.status === 'fulfilled' ? rRes.value : null;
                  const name = p?.fullName || p?.displayName || p?.name || '';
                  if (name || roleInfo?.role) {
                    mapped[uid] = {
                      fullName: name,
                      avatarUrl: p?.avatarUrl || '',
                      campus: resolveUserCampus(p) || roleInfo?.campus || '',
                      role: roleInfo?.role,
                      isExternal: Boolean(roleInfo?.isExternal),
                    };
                  }
                });
                if (Object.keys(mapped).length > 0) {
                  setAuthorProfiles(prev => ({ ...prev, ...mapped }));
                }
              })
              .catch(() => {});
          }

          // Batch fetch answer vote statistics from interaction service
          const ansIdsToFetch = (answersData || [])
            .map((a: any) => Number(a.answerId))
            .filter((nid: number) => !isNaN(nid) && nid > 0);

          if (ansIdsToFetch.length > 0) {
            Promise.allSettled(ansIdsToFetch.map((nid: number) => voteApi.getStats('ANSWER', nid)))
              .then(results => {
                if (!isMounted) return;
                setAnswers(prev =>
                  prev.map(a => {
                    const numAId = Number(a.id);
                    const idx = ansIdsToFetch.indexOf(numAId);
                    if (idx !== -1 && results[idx].status === 'fulfilled') {
                      const st = (results[idx] as PromiseFulfilledResult<any>).value;
                      return {
                        ...a,
                        upvotes: st.score,
                        userVote: st.myVoteValue === 1 ? 'UP' : st.myVoteValue === -1 ? 'DOWN' : a.userVote,
                      };
                    }
                    return a;
                  })
                );
              })
              .catch(() => {});
          }
        }
      } catch (err) {
        if (isMounted) {
          setQuestion(null);
          setAnswers([]);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    fetchDetail();
    return () => { isMounted = false; };
  }, [id]);

  // Tự động cuộn và highlight đúng câu trả lời / bình luận khi mở từ thông báo (#answer-xxx hoặc #comment-xxx)
  useEffect(() => {
    if (isLoading || !location.hash) return;
    const rawHash = location.hash.replace(/^#/, '');
    if (!rawHash) return;
    const candidates = [rawHash, `answer-${rawHash}`, `comment-${rawHash}`];
    const timer = window.setTimeout(() => {
      for (const domId of candidates) {
        const el = document.getElementById(domId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setHighlightedAnchorId(domId);
          window.setTimeout(() => setHighlightedAnchorId((curr) => (curr === domId ? null : curr)), 3500);
          break;
        }
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [location.hash, isLoading, answers.length]);

    // Ownership & Permission Checks
  const isQuestionAuthor = Boolean(
    currentUser && (
      (question?.author?.id && (
        String(currentUser.id) === String(question.author.id) ||
        String(currentUser.id).replace(/\D/g, '') === String(question.author.id).replace(/\D/g, '')
      )) ||
      (currentUser.fullName && question?.author?.fullName && currentUser.fullName.trim().toLowerCase() === question.author.fullName.trim().toLowerCase())
    )
  );
  const isAdminOrMod = currentUser?.role === 'Admin' || currentUser?.role === 'Community Moderator';
  const canEditQuestion = isQuestionAuthor || isAdminOrMod;
  const canDeleteQuestion = isQuestionAuthor || isAdminOrMod;

  const isAnswerAuthor = (ans: Answer) => Boolean(
    currentUser && (
      (ans.author?.id && (
        String(currentUser.id) === String(ans.author.id) ||
        String(currentUser.id).replace(/\D/g, '') === String(ans.author.id).replace(/\D/g, '')
      )) ||
      (currentUser.fullName && ans.author?.fullName && currentUser.fullName.trim().toLowerCase() === ans.author.fullName.trim().toLowerCase())
    )
  );

  const canEditAnswer = (ans: Answer) => isAnswerAuthor(ans) || isAdminOrMod;
  const canDeleteAnswer = (ans: Answer) => isQuestionAuthor || isAnswerAuthor(ans) || isAdminOrMod;

  const isCommentAuthor = (cmt: CommentItem) => Boolean(
    currentUser && (
      (cmt.author?.id && (
        String(currentUser.id) === String(cmt.author.id) ||
        String(currentUser.id).replace(/\D/g, '') === String(cmt.author.id).replace(/\D/g, '')
      )) ||
      (currentUser.fullName && cmt.author?.fullName && currentUser.fullName.trim().toLowerCase() === cmt.author.fullName.trim().toLowerCase())
    )
  );

  const canMarkBestAnswer = isQuestionAuthor || isAdminOrMod;

  const [newAnswerContent, setNewAnswerContent] = useState('');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  const handleVoteQuestion = async (type: 'UP' | 'DOWN') => {
    if (!currentUser) {
      navigate('/login');
      return;
    }
    if (!id) return;
    const numId = Number(id.replace(/\D/g, ''));
    if (!numId) return;

    // Chặn tự vote câu hỏi của chính mình (BR-40, BR-79, CR-04)
    const questionAuthorId = Number(String(question?.author?.id || '').replace(/\D/g, ''));
    const myUserId = Number(String(currentUser?.id || '').replace(/\D/g, ''));
    if (questionAuthorId > 0 && myUserId > 0 && questionAuthorId === myUserId) {
      return;
    }

    const prevVote = userVote;
    const prevScore = upvotes;

    let nextVote: 'UP' | 'DOWN' | null = type;
    let nextScore = prevScore;

    if (prevVote === type) {
      nextVote = null;
      nextScore += type === 'UP' ? -1 : 1;
    } else if (prevVote === null) {
      nextScore += type === 'UP' ? 1 : -1;
    } else {
      nextScore += type === 'UP' ? 2 : -2;
    }

    setUserVote(nextVote);
    setUpvotes(nextScore);

    try {
      if (prevVote === type) {
        await voteApi.removeVote('QUESTION', numId);
      } else {
        await voteApi.vote({
          target_type: 'QUESTION',
          target_id: numId,
          vote_value: type === 'UP' ? 1 : -1,
          ...(questionAuthorId > 0 ? { owner_user_id: questionAuthorId } : {}),
        });
      }
      const stats = await voteApi.getStats('QUESTION', numId);
      setUpvotes(stats.score);
      setUserVote(stats.myVoteValue === 1 ? 'UP' : stats.myVoteValue === -1 ? 'DOWN' : null);
      setVoteDetails({ upvotes: stats.upvotes, downvotes: stats.downvotes });

      if (prevVote !== type && question?.author?.id && String(question.author.id) !== String(currentUser?.id)) {
        const senderName = currentUser?.fullName || (currentUser as any)?.displayName || t('common.peerStudent', 'Một bạn học');
        const isUp = type === 'UP';
        notificationApi.createNotification({
          recipientUserId: Number(question.author.id),
          type: isUp ? 'UPVOTE' : 'DOWNVOTE',
          title: isUp
            ? `${senderName} đã upvote câu hỏi của bạn`
            : `${senderName} đã downvote câu hỏi của bạn`,
          message: `"${question.title?.slice(0, 80)}..."`,
          actionUrl: `/discussions/${id}`,
          targetType: 'QUESTION',
          targetId: numId,
        });
      }
    } catch (err) {
      setUserVote(prevVote);
      setUpvotes(prevScore);
    }
  };

  const toggleBookmark = async () => {
    if (!id) return;
    const numId = Number(id.replace(/\D/g, ''));
    if (!numId) return;

    if (isBookmarked && bookmarkId) {
      try {
        await bookmarkApi.removeBookmark(bookmarkId);
        setIsBookmarked(false);
        setBookmarkId(null);
      } catch (err) {
        console.warn('Failed to remove bookmark:', err);
      }
    } else {
      try {
        const res = await bookmarkApi.addBookmark('Question', numId);
        setIsBookmarked(true);
        const bId = res?.bookmark_id ?? res?.data?.bookmark_id ?? res?.id;
        setBookmarkId(bId || Date.now());
      } catch (err) {
        console.warn('Failed to add bookmark:', err);
      }
    }
  };

  const handleVoteAnswer = async (ansId: string, type: 'UP' | 'DOWN') => {
    if (!currentUser) {
      navigate('/login');
      return;
    }
    const numAnsId = Number(ansId.replace(/\D/g, ''));
    if (!numAnsId) return;

    const currentAns = answers.find((a) => a.id === ansId);
    // Chặn tự vote câu trả lời của chính mình (BR-40, BR-79, CR-04)
    const ansAuthorId = Number(String(currentAns?.author?.id || '').replace(/\D/g, ''));
    const myUserId = Number(String(currentUser?.id || '').replace(/\D/g, ''));
    if (ansAuthorId > 0 && myUserId > 0 && ansAuthorId === myUserId) {
      return;
    }
    const prevVote = currentAns?.userVote || null;
    const prevScore = currentAns?.upvotes || 0;

    let nextVote: 'UP' | 'DOWN' | null = type;
    let nextScore = prevScore;

    if (prevVote === type) {
      nextVote = null;
      nextScore += type === 'UP' ? -1 : 1;
    } else if (prevVote === null) {
      nextScore += type === 'UP' ? 1 : -1;
    } else {
      nextScore += type === 'UP' ? 2 : -2;
    }

    setAnswers((prev) =>
      prev.map((a) => (a.id === ansId ? { ...a, userVote: nextVote, upvotes: nextScore } : a))
    );

    try {
      if (prevVote === type) {
        await voteApi.removeVote('ANSWER', numAnsId);
      } else {
        await voteApi.vote({
          target_type: 'ANSWER',
          target_id: numAnsId,
          vote_value: type === 'UP' ? 1 : -1,
          ...(ansAuthorId > 0 ? { owner_user_id: ansAuthorId } : {}),
        });
      }
      const stats = await voteApi.getStats('ANSWER', numAnsId);
      setAnswers((prev) =>
        prev.map((a) =>
          a.id === ansId
            ? {
                ...a,
                upvotes: stats.score,
                userVote: stats.myVoteValue === 1 ? 'UP' : stats.myVoteValue === -1 ? 'DOWN' : null,
              }
            : a
        )
      );

      if (prevVote !== type && currentAns?.author?.id && String(currentAns.author.id) !== String(currentUser?.id)) {
        const senderName = currentUser?.fullName || (currentUser as any)?.displayName || t('common.peerStudent', 'Một bạn học');
        const isUp = type === 'UP';
        notificationApi.createNotification({
          recipientUserId: Number(currentAns.author.id),
          type: isUp ? 'UPVOTE' : 'DOWNVOTE',
          title: isUp
            ? `${senderName} đã upvote câu trả lời của bạn`
            : `${senderName} đã downvote câu trả lời của bạn`,
          message: `"${currentAns.content?.slice(0, 80)}..."`,
          actionUrl: `/discussions/${id}#${ansId}`,
          targetType: 'QUESTION',
          targetId: Number((id || '').replace(/\D/g, '')) || numAnsId,
        });
      }
    } catch (err) {
      setAnswers((prev) =>
        prev.map((a) => (a.id === ansId ? { ...a, userVote: prevVote, upvotes: prevScore } : a))
      );
    }
  };

  const handleMarkBestAnswer = async (ansId: string) => {
    if (!question) return;
    const targetAns = answers.find(a => a.id === ansId);
    if (!targetAns) return;
    const isCurrentlyBest = !!targetAns.isBestAnswer;

    const numQId = Number(question.id.replace(/\D/g, ''));
    const numAnsId = Number(ansId.replace(/\D/g, ''));
    if (numQId) {
      try {
        if (isCurrentlyBest) {
          await questionApi.unmarkBestAnswer(numQId);
        } else if (numAnsId) {
          await questionApi.markBestAnswer(numQId, numAnsId);
        }
      } catch (err) {
        console.warn('API error toggling best answer:', err);
      }
    }
    setAnswers((prev) =>
      prev.map((a) => ({
        ...a,
        isBestAnswer: a.id === ansId ? !isCurrentlyBest : false,
      }))
    );
  };

  const handleSaveEditAnswer = async (ansId: string) => {
    if (!question || !editingAnswerBody.trim()) return;
    const numQId = Number(question.id.replace(/\D/g, ''));
    const numAnsId = Number(ansId.replace(/\D/g, ''));
    if (numQId && numAnsId) {
      try {
        await questionApi.updateAnswer(numQId, numAnsId, { body: editingAnswerBody.trim() });
      } catch (err) {
        console.warn('API error updating answer:', err);
      }
    }
    setAnswers(prev => prev.map(a => a.id === ansId ? { ...a, content: editingAnswerBody.trim() } : a));
    setEditingAnswerId(null);
    setEditingAnswerBody('');
  };

  const handleConfirmDeleteAnswer = async () => {
    if (!question || !deletingAnswerId) return;
    const numQId = Number(question.id.replace(/\D/g, ''));
    const numAnsId = Number(deletingAnswerId.replace(/\D/g, ''));
    if (numQId && numAnsId) {
      try {
        await questionApi.deleteAnswer(numQId, numAnsId);
      } catch (err) {
        console.warn('API error deleting answer:', err);
      }
    }
    setAnswers(prev => prev.filter(a => a.id !== deletingAnswerId));
    setDeletingAnswerId(null);
  };

  const handleToggleModVerified = (ansId: string) => {
    setAnswers((prev) =>
      prev.map((a) => (a.id === ansId ? { ...a, isModVerified: !a.isModVerified } : a))
    );
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      navigate('/login');
      return;
    }
    if (!question || !newAnswerContent.trim()) return;

    const numQId = Number(question.id.replace(/\D/g, ''));
    let createdAnsId = `ans-${Date.now()}`;
    if (numQId) {
      try {
        let answerCreatedViaAlumni = false;
        const activeToken = localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token') || '';
        const tokenPayload = (() => {
          try {
            const part = activeToken.split('.')[1];
            return part ? JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) : null;
          } catch {
            return null;
          }
        })();
        const rawRoles = tokenPayload?.role;
        const jwtHasAlumniRole = Array.isArray(rawRoles)
          ? rawRoles.includes('Alumni')
          : rawRoles === 'Alumni';

        if (currentUser?.role === 'Alumni' && jwtHasAlumniRole) {
          try {
            const res = await alumniApi.createExpertAnswer(numQId, { body: newAnswerContent.trim(), industryContext: 'Alumni Insight' });
            if (res && (res.answerId || res.data?.answerId)) {
              createdAnsId = String(res.answerId || res.data?.answerId);
              answerCreatedViaAlumni = true;
            }
          } catch (alumniErr: any) {
            const status = alumniErr?.status ?? alumniErr?.response?.status;
            const msg = String(alumniErr?.message || '');
            if (status !== 403 && status !== 401 && !/access denied|forbidden/i.test(msg)) {
              throw alumniErr;
            }
            console.warn('Alumni expert answer endpoint denied, falling back to standard question answer endpoint');
          }
        }

        if (!answerCreatedViaAlumni) {
          const res = await questionApi.createAnswer(numQId, { body: newAnswerContent.trim() });
          try {
            await apiClient.post('/api/reputation/events', {
              user_id: Number(currentUser?.id),
              rule_code: 'ANSWER_CREATED',
              source_type: 'Answer',
              source_id: Number(res.answerId || (res as any).id),
            });
            updateUser?.({ karma: ((currentUser as any)?.karma || 0) + 2 });
          } catch {}
          createdAnsId = String(res.answerId);
        }
      } catch (err) {
        console.warn('API error creating answer, saving locally:', err);
      }
    }

    const newAns: Answer = {
      id: createdAnsId,
      questionId: question.id,
      author: {
        id: currentUser?.id || 'usr-current',
        fullName: currentUser?.fullName || (currentUser as any)?.displayName || currentUser?.email?.split('@')[0] || t('common.you', 'Bạn'),
        avatarUrl: currentUser?.avatarUrl,
        role: currentUser?.role || 'Student',
        karma: currentUser?.karma || 0,
        campus: resolveUserCampus(currentUser),
      },
      content: newAnswerContent,
      upvotes: 0,
      downvotes: 0,
      userVote: null,
      isBestAnswer: false,
      isModVerified: false,
      comments: [],
      createdAt: new Date().toISOString(),
    };

    setAnswers([...answers, newAns]);
    setNewAnswerContent('');

    const senderName = currentUser?.fullName || (currentUser as any)?.displayName || t('common.peerStudent', 'Một bạn học');
    const notifiedUserIds = new Set<number>();
    const myNumericId = Number(String(currentUser?.id || '').replace(/\D/g, ''));
    if (myNumericId > 0) notifiedUserIds.add(myNumericId);

    if (question?.author?.id && String(question.author.id) !== String(currentUser?.id)) {
      const qAuthorId = Number(question.author.id);
      if (qAuthorId > 0) notifiedUserIds.add(qAuthorId);
      notificationApi.createNotification({
        recipientUserId: qAuthorId,
        type: 'ANSWER',
        title: `${senderName} đã trả lời câu hỏi của bạn`,
        message: `"${question.title?.slice(0, 80)}..."`,
        actionUrl: `/discussions/${id}#answer-${createdAnsId}`,
        targetType: 'QUESTION',
        targetId: numQId,
      });
    }

    // Gửi thông báo @Mention tới từng người dùng được gắn thẻ trong câu trả lời
    const answerMentions = extractMentionedUserIds(newAnswerContent);
    const answerPreview = formatMentionPreview(newAnswerContent).slice(0, 100);
    for (const mentionedUid of answerMentions) {
      if (notifiedUserIds.has(mentionedUid)) continue;
      notifiedUserIds.add(mentionedUid);
      notificationApi.createNotification({
        recipientUserId: mentionedUid,
        type: 'MENTION',
        title: `${senderName} đã nhắc đến bạn trong một câu trả lời`,
        message: answerPreview ? `"${answerPreview}"` : `"${question.title?.slice(0, 80)}"`,
        actionUrl: `/discussions/${id}#answer-${createdAnsId}`,
        targetType: 'QUESTION',
        targetId: numQId,
      });
    }
  };

  const handleAddComment = async (ansId: string) => {
    if (!currentUser) {
      navigate('/login');
      return;
    }
    const text = commentInputs[ansId];
    if (!text || !text.trim()) return;

    const numAnsId = Number(ansId.replace(/\D/g, ''));
    let commentId = `c-${Date.now()}`;
    if (numAnsId) {
      try {
        const res = await questionApi.createAnswerComment(numAnsId, { body: text.trim() });
        commentId = String(res.commentId);
      } catch (err) {
        console.warn('API error creating comment:', err);
      }
    }

    const newComment: CommentItem = {
      id: commentId,
      parentId: ansId,
      author: {
        id: currentUser?.id || 'usr-current',
        fullName: currentUser?.fullName || (currentUser as any)?.displayName || currentUser?.email?.split('@')[0] || t('common.you', 'Bạn'),
      },
      content: text,
      createdAt: t('common.justNow', 'Vừa xong'),
    };

    setAnswers((prev) =>
      prev.map((a) => (a.id === ansId ? { ...a, comments: [...a.comments, newComment] } : a))
    );
    setCommentInputs({ ...commentInputs, [ansId]: '' });

    const targetAns = answers.find(a => a.id === ansId);
    const senderName = currentUser?.fullName || (currentUser as any)?.displayName || t('common.peerStudent', 'Một bạn học');
    const cmtPreview = formatMentionPreview(text).slice(0, 100);
    const notifiedUserIds = new Set<number>();
    const myNumericId = Number(String(currentUser?.id || '').replace(/\D/g, ''));
    if (myNumericId > 0) notifiedUserIds.add(myNumericId);
    const targetQId = Number((id || '').replace(/\D/g, '')) || numAnsId;

    if (targetAns?.author?.id && String(targetAns.author.id) !== String(currentUser?.id)) {
      const ansAuthorId = Number(targetAns.author.id);
      if (ansAuthorId > 0) notifiedUserIds.add(ansAuthorId);
      notificationApi.createNotification({
        recipientUserId: ansAuthorId,
        type: 'COMMENT',
        title: `${senderName} đã bình luận vào câu trả lời của bạn`,
        message: `"${cmtPreview}"`,
        actionUrl: `/discussions/${id}#comment-${commentId}`,
        targetType: 'QUESTION',
        targetId: targetQId,
      });
    }

    // Gửi thông báo @Mention tới từng người dùng được gắn thẻ trong bình luận
    const commentMentions = extractMentionedUserIds(text);
    for (const mentionedUid of commentMentions) {
      if (notifiedUserIds.has(mentionedUid)) continue;
      notifiedUserIds.add(mentionedUid);
      notificationApi.createNotification({
        recipientUserId: mentionedUid,
        type: 'MENTION',
        title: `${senderName} đã nhắc đến bạn trong một bình luận`,
        message: `"${cmtPreview}"`,
        actionUrl: `/discussions/${id}#comment-${commentId}`,
        targetType: 'QUESTION',
        targetId: targetQId,
      });
    }
  };

  const copySnippet = (codeText: string) => {
    navigator.clipboard.writeText(codeText);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="p-12 text-center text-slate-400 text-xs">
        {t('Loading...')}
      </div>
    );
  }

  if (!question) {
    return (
      <div className="p-12 text-center space-y-4 bg-white rounded-2xl border border-slate-200">
        <h3 className="text-lg font-bold text-slate-800">{t('No data found')}</h3>
        <p className="text-xs text-slate-500">{t('questions.notFound', 'Câu hỏi này không tồn tại hoặc đã bị xóa.')}</p>
        <Link to="/discussions" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0076D1] hover:bg-blue-700">
          <ArrowLeft className="w-4 h-4" /> {t('Back to Discussions')}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
        <Link to="/courses" className="hover:text-blue-600 transition-colors">{t("Course Hub")}</Link>
        <span>/</span>
        {question.courseCode && (
          <>
            <Link to={`/courses/${question.courseCode}`} className="font-bold text-blue-600 hover:underline">
              {question.courseCode}
            </Link>
            <span>/</span>
          </>
        )}
        <Link to="/discussions" className="hover:text-blue-600 transition-colors">{t("Discussions")}</Link>
        <span>/</span>
        <span className="text-slate-400 truncate max-w-[200px]">{question.title}</span>
      </div>

      <div className={hasSeries ? 'grid grid-cols-1 lg:grid-cols-3 gap-6 items-start' : 'space-y-6'}>
        {/* Main Question & Answers Column */}
        <div className={hasSeries ? 'lg:col-span-2 space-y-6 min-w-0' : 'space-y-6'}>
      {/* Main Question Card (Figma Frame 5: Discussions Detail) */}
      <Card>
        <CardBody className="p-6 sm:p-8 space-y-5">

          {/* Header Metadata */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              {question.courseCode && (
                <Link to={`/courses/${question.courseCode}`}>
                  <Badge variant="primary" size="md">
                    {question.courseCode}
                  </Badge>
                </Link>
              )}
              {isPinned && <Badge variant="warning" size="sm">{t('Pinned')}</Badge>}
              {isLocked && <Badge variant="danger" size="sm" icon={<Lock className="w-3 h-3" />}>{t('Closed')}</Badge>}
              {question.isSolved && (
                <Badge variant="success" size="sm" icon={<CheckCircle2 className="w-3 h-3" />}>
                  {t("Đã giải quyết")}</Badge>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 leading-tight">
              {question.title}
            </h1>

            <div className="flex items-center justify-between gap-4 pt-2 border-b border-slate-100 dark:border-slate-800 pb-4 text-xs text-slate-500">
              <div className="flex items-center gap-2.5">
                {question.author.isAnonymous ? (
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold border border-purple-200 dark:border-purple-800 shrink-0">
                      <EyeOff className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{t('Anonymous FPTer')}</span>
                        <Badge variant="purple" size="sm">{t('Anonymous Author')}</Badge>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {t('questions.askedAt', 'Đã hỏi:')} {new Date(question.createdAt).toLocaleDateString(locale)} • {t('questions.views', 'Xem:')} {question.viewsCount} {t('questions.viewsSuffix', 'lượt')}
                      </span>
                    </div>
                  </div>
                ) : (
                  <UserHoverCard
                    userId={question.author.id}
                    initialData={{
                      fullName: getAuthorDisplayName(question.author.id, question.author.fullName, question.author.isAnonymous),
                      avatarUrl: getAuthorAvatar(question.author.id, question.author.avatarUrl, question.author.isAnonymous),
                      campus: question.author.campus,
                    }}
                  >
                    <div className="flex items-center gap-2.5 group cursor-pointer">
                      <img
                        src={normalizeMediaUrl(getAuthorAvatar(question.author.id, question.author.avatarUrl, question.author.isAnonymous)) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'}
                        alt={getAuthorDisplayName(question.author.id, question.author.fullName, question.author.isAnonymous)}
                        className="w-8 h-8 rounded-full object-cover group-hover:ring-2 group-hover:ring-[#0076D1] transition-all"
                      />
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-800 dark:text-slate-200 group-hover:text-[#0076D1] dark:group-hover:text-blue-400 group-hover:underline transition-colors">
                            {getAuthorDisplayName(question.author.id, question.author.fullName, question.author.isAnonymous)}
                          </span>
                          {getAuthorRole(question.author.id, question.author.role, question.author.isAnonymous) === 'Sinh viên ngoài hệ thống' && (
                            <Badge variant="info" size="sm">{t('Sinh viên ngoài hệ thống')}</Badge>
                          )}
                          {getAuthorCampus(question.author.id, question.author.campus, question.author.isAnonymous) ? (
                            <Badge variant="neutral" size="sm">{getAuthorCampus(question.author.id, question.author.campus, question.author.isAnonymous)}</Badge>
                          ) : null}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {t('questions.askedAt', 'Đã hỏi:')} {new Date(question.createdAt).toLocaleDateString(locale)} • {t('questions.views', 'Xem:')} {question.viewsCount} {t('questions.viewsSuffix', 'lượt')}
                        </span>
                      </div>
                    </div>
                  </UserHoverCard>
                )}
              </div>

              <div className="flex items-center gap-2">
                {canEditQuestion && (
                  <Button
                    id="btn-edit-question"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditQuestionTitle(question.title);
                      setEditQuestionBody(question.content);
                      setEditCourseCode(question.courseCode || '');
                      setEditSelectedCourse(undefined);
                      setEditComposerTab('write');
                      setEditQuestionError(null);
                      semanticTagsApi.getTags().then((res) => {
                        const list = res?.items || [];
                        setEditAvailableTags(list);
                        const matchedIds = list
                          .filter((tg) => question.tags.some((qt) => qt.toLowerCase() === tg.tagName.toLowerCase()))
                          .map((tg) => tg.semanticTagId);
                        setEditTagIds(matchedIds);
                      }).catch(() => {});
                      setShowEditQuestionModal(true);
                    }}
                    leftIcon={<Edit3 className="w-3.5 h-3.5 text-slate-500" />}
                  >
                    {t('Edit')}
                  </Button>
                )}
                {canDeleteQuestion && (
                  <Button
                    id="btn-delete-question"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowDeleteQuestionModal(true)}
                    className="text-red-600 hover:bg-red-50"
                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  >
                    {t('Delete')}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={isBookmarked ? 'secondary' : 'outline'}
                  onClick={toggleBookmark}
                  leftIcon={<Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-blue-600' : ''}`} />}
                >
                  {isBookmarked ? t('common.saved', 'Đã lưu') : t('common.bookmark', 'Lưu')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsShareModalOpen(true)}
                  leftIcon={<Share2 className="w-3.5 h-3.5" />}
                >
                  {t('common.share', 'Chia sẻ')}
                </Button>
                <ContentActionMenu
                  targetType="QUESTION"
                  targetId={question.id}
                  targetTitle={question.title}
                  shareUrl={typeof window !== 'undefined' ? window.location.href : ''}
                />
              </div>
            </div>
          </div>

          {/* Question Content with Markdown rendering */}
          <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <MarkdownPreview content={question.content} />
          </div>

          {/* Question Tags & Voting Action */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {question.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`/discussions?tag=${tag}`}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                >
                  #{tag}
                </Link>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-0.5 border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => handleVoteQuestion('UP')}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    userVote === 'UP' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>{upvotes}</span>
                </button>
                <button
                  onClick={() => handleVoteQuestion('DOWN')}
                  className={`p-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                    userVote === 'DOWN' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                onClick={() => setIsVotingStatsOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#0076D1] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                title={t("View Voting Stats Detail")}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>{t('Voting Stats')}</span>
              </button>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Accepted Best Answer Highlight Banner (Figma Frame 5) */}
      {answers.some((a) => a.isBestAnswer) && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-emerald-500/10 to-transparent border border-emerald-300/80 dark:border-emerald-800/80 flex items-center justify-between gap-3 text-emerald-950 dark:text-emerald-200 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-600 text-white shrink-0 shadow-xs">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-extrabold text-sm text-emerald-900 dark:text-emerald-200">
                {t('Accepted Best Answer by Author')}
              </h4>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                {t('questions.bestAnswerSolvedNotice', 'Câu trả lời chính xác đã giải quyết được vấn đề')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Answers Section List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black text-slate-900 dark:text-slate-100">
            {answers.length} {t('Answers')}
          </h2>
          <span className="text-xs text-slate-400">{t('questions.sortByHighestScore', 'Sắp xếp theo: Điểm cao nhất')}</span>
        </div>

        {answers.map((ans) => (
          <div
            key={ans.id}
            id={`answer-${ans.id}`}
            className={`scroll-mt-24 rounded-2xl transition-all duration-500 ${
              highlightedAnchorId === `answer-${ans.id}` ? 'ring-2 ring-[#0076D1] ring-offset-2 bg-blue-50/30 dark:bg-blue-950/20' : ''
            }`}
          >
          <Card
            className={`${ans.isBestAnswer ? 'border-2 border-emerald-500/80 shadow-xs ring-2 ring-emerald-500/10' : ''}`}
          >
            <CardBody className="p-6 space-y-4">
              {/* Answer Author */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {ans.author.isAnonymous ? (
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold border border-purple-200 dark:border-purple-800 shrink-0">
                        <EyeOff className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                            {getAuthorDisplayName(ans.author.id, ans.author.fullName, ans.author.isAnonymous)}
                          </span>
                          <Badge variant="purple" size="sm">{t("Ẩn danh")}</Badge>
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {`${t('questions.answeredAt', 'Trả lời:')} ${new Date(ans.createdAt).toLocaleDateString(locale)}`}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <UserHoverCard
                      userId={ans.author.id}
                      initialData={{
                        fullName: getAuthorDisplayName(ans.author.id, ans.author.fullName, ans.author.isAnonymous),
                        avatarUrl: getAuthorAvatar(ans.author.id, ans.author.avatarUrl, ans.author.isAnonymous),
                        campus: ans.author.campus,
                      }}
                    >
                      <div className="flex items-center gap-3 group cursor-pointer">
                        <img
                          src={normalizeMediaUrl(getAuthorAvatar(ans.author.id, ans.author.avatarUrl, ans.author.isAnonymous)) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'}
                          alt={getAuthorDisplayName(ans.author.id, ans.author.fullName, ans.author.isAnonymous)}
                          className="w-8 h-8 rounded-full object-cover group-hover:ring-2 group-hover:ring-[#0076D1] transition-all"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 group-hover:text-[#0076D1] dark:group-hover:text-blue-400 group-hover:underline transition-colors">
                              {getAuthorDisplayName(ans.author.id, ans.author.fullName, ans.author.isAnonymous)}
                            </span>
                            {(() => {
                              const ansRole = getAuthorRole(ans.author.id, ans.author.role, ans.author.isAnonymous);
                              return (
                                <Badge variant={ansRole === 'Alumni' ? 'warning' : ansRole === 'Sinh viên ngoài hệ thống' ? 'info' : 'purple'} size="sm">
                                  {t(ansRole)}
                                </Badge>
                              );
                            })()}
                            {getAuthorCampus(ans.author.id, ans.author.campus, ans.author.isAnonymous) ? (
                              <Badge variant="neutral" size="sm">{getAuthorCampus(ans.author.id, ans.author.campus, ans.author.isAnonymous)}</Badge>
                            ) : null}
                          </div>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {t("Karma: {p0} pts • {p1} {p2}", undefined, { p0: ans.author.karma.toLocaleString(locale), p1: t('questions.answeredAt', 'Trả lời:'), p2: new Date(ans.createdAt).toLocaleDateString(locale) })}
                          </span>
                        </div>
                      </div>
                    </UserHoverCard>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {ans.isBestAnswer && (
                    <Badge variant="success" size="md" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                      {t("Best Answer")}</Badge>
                  )}
                  {ans.isModVerified && (
                    <Badge variant="info" size="sm" icon={<Check className="w-3 h-3" />}>
                      {t("Mod Verified")}</Badge>
                  )}
                </div>
              </div>

              {/* Answer Content / Inline Edit Answer (3.4.7) */}
              {hiddenAnswerIds.has(ans.id) ? (
                <div className="p-3.5 my-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-dashed border-amber-300 dark:border-amber-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
                    <EyeOff className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>{t('questions.answerHiddenByAuthor', 'Câu trả lời này đã bị ẩn bởi chủ bài viết')}</span>
                  </div>
                  {(isQuestionAuthor || isAdminOrMod) && (
                    <button
                      type="button"
                      onClick={() => toggleHideAnswer(ans.id)}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {t('common.unhide', 'Bỏ ẩn')}
                    </button>
                  )}
                </div>
              ) : editingAnswerId === ans.id ? (
                <div id={`inline-edit-answer-${ans.id}`} className="space-y-2 p-3 bg-blue-50/60 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-800">
                  <label className="text-xs font-semibold text-blue-900 dark:text-blue-300 block">{t("Chỉnh sửa câu trả lời")}</label>
                  <textarea
                    rows={4}
                    value={editingAnswerBody}
                    onChange={(e) => setEditingAnswerBody(e.target.value)}
                    className="w-full p-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                  <div className="flex gap-2 justify-end">
                    <Button size="sm" variant="outline" onClick={() => { setEditingAnswerId(null); setEditingAnswerBody(''); }}>{t("Hủy")}</Button>
                    <Button size="sm" variant="primary" onClick={() => handleSaveEditAnswer(ans.id)}>{t("Lưu thay đổi")}</Button>
                  </div>
                </div>
              ) : (
                <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                  <MarkdownPreview content={ans.content} />
                </div>
              )}

              {/* Action Buttons on Answer */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleVoteAnswer(ans.id, 'UP')}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      ans.userVote === 'UP' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{ans.upvotes}</span>
                  </button>
                  <button
                    onClick={() => handleVoteAnswer(ans.id, 'DOWN')}
                    className={`p-1.5 rounded-lg text-xs cursor-pointer ${
                      ans.userVote === 'DOWN' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {canMarkBestAnswer && String(ans.author?.id || '') !== String(currentUser?.id || '') && (
                    <Button
                      size="sm"
                      variant={ans.isBestAnswer ? 'secondary' : 'outline'}
                      onClick={() => handleMarkBestAnswer(ans.id)}
                      leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                    >
                      {ans.isBestAnswer ? t('Cancel') : t('Best Answer')}
                    </Button>
                  )}
                  <ContentActionMenu
                    targetType="ANSWER"
                    targetId={ans.id}
                    targetTitle={`${t('questions.answerOf', 'Câu trả lời của')} ${ans.author?.fullName || t('common.studentNumber', 'Sinh viên')}`}
                    shareUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/discussions/${id}#answer-${ans.id}`}
                    isOwner={isQuestionAuthor || canDeleteAnswer(ans)}
                    canHide={isQuestionAuthor || isAdminOrMod}
                    isHidden={hiddenAnswerIds.has(ans.id)}
                    onHide={() => toggleHideAnswer(ans.id)}
                    hideLabel={t('questions.hideAnswer', 'Ẩn câu trả lời')}
                    onDelete={() => setDeletingAnswerId(ans.id)}
                    deleteLabel={t('questions.deleteAnswer', 'Xóa câu trả lời')}
                    canEdit={isAnswerAuthor(ans)}
                    onEdit={() => {
                      if (editingAnswerId === ans.id) {
                        setEditingAnswerId(null);
                        setEditingAnswerBody('');
                      } else {
                        setEditingAnswerId(ans.id);
                        setEditingAnswerBody(ans.content);
                      }
                    }}
                    editLabel={t('questions.editAnswer', 'Sửa câu trả lời')}
                  />
                </div>
              </div>

              {/* Comment Thread under Answer */}
              {ans.comments.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl">
                  {ans.comments.map((cmt) => (
                    <div
                      key={cmt.id}
                      id={`comment-${cmt.id}`}
                      className={`scroll-mt-24 rounded-lg text-xs text-slate-600 dark:text-slate-400 space-y-1 transition-all duration-500 ${
                        highlightedAnchorId === `comment-${cmt.id}` ? 'p-2 ring-2 ring-[#0076D1] bg-blue-50/70 dark:bg-blue-950/40' : ''
                      }`}
                    >
                      {editingCommentId === cmt.id ? (
                        <div id={`inline-edit-comment-${cmt.id}`} className="flex items-center gap-2 p-2 bg-blue-50/60 dark:bg-blue-950/40 rounded-lg border border-blue-200 dark:border-blue-800">
                          <input
                            type="text"
                            defaultValue={cmt.content}
                            id={`input-edit-comment-${cmt.id}`}
                            className="flex-1 px-2.5 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                          />
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              const inputEl = document.getElementById(`input-edit-comment-${cmt.id}`) as HTMLInputElement;
                              if (inputEl && inputEl.value.trim()) {
                                setAnswers(prev => prev.map(a => ({
                                  ...a,
                                  comments: a.comments.map(c => c.id === cmt.id ? { ...c, content: inputEl.value.trim() } : c)
                                })));
                              }
                              setEditingCommentId(null);
                            }}
                          >
                            {t("Cập nhật")}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingCommentId(null)}>{t("Hủy")}</Button>
                        </div>
                      ) : hiddenCommentIds.has(cmt.id) ? (
                        <div className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-dashed border-amber-200 dark:border-amber-900/60 text-xs text-amber-700 dark:text-amber-300">
                          <div className="flex items-center gap-1.5">
                            <EyeOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span className="italic">{t('questions.commentHidden', 'Bình luận này đã bị ẩn bởi chủ bài viết')}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {(isQuestionAuthor || isAdminOrMod) && (
                              <button
                                type="button"
                                onClick={() => toggleHideComment(cmt.id)}
                                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                {t('common.unhide', 'Bỏ ẩn')}
                              </button>
                            )}
                            <ContentActionMenu
                              targetType="OTHER"
                              targetId={cmt.id}
                              targetTitle={t("Bình luận của {p0}", undefined, { p0: getAuthorDisplayName(cmt.author.id, cmt.author.fullName) })}
                              shareUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/discussions/${id}#comment-${cmt.id}`}
                              isOwner={isQuestionAuthor || isCommentAuthor(cmt) || isAdminOrMod}
                              canHide={isQuestionAuthor || isAdminOrMod}
                              isHidden={true}
                              onHide={() => toggleHideComment(cmt.id)}
                              hideLabel={t('questions.hideComment', 'Ẩn bình luận')}
                              onDelete={() => setDeletingCommentId(cmt.id)}
                              deleteLabel={t('questions.deleteComment', 'Xóa bình luận')}
                              canEdit={isCommentAuthor(cmt)}
                              onEdit={() => setEditingCommentId(cmt.id)}
                              editLabel={t('questions.editComment', 'Sửa bình luận')}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                          <CornerDownRight className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="shrink-0">{getAuthorDisplayName(cmt.author.id, cmt.author.fullName)}:</span>
                          <MentionText text={cmt.content} className="font-normal text-slate-600 dark:text-slate-300 flex-1" />
                          <span className="text-[10px] text-slate-400 shrink-0 ml-auto">{formatDate(cmt.createdAt)}</span>
                          <ContentActionMenu
                            targetType="OTHER"
                            targetId={cmt.id}
                            targetTitle={t("Bình luận của {p0}", undefined, { p0: getAuthorDisplayName(cmt.author.id, cmt.author.fullName) })}
                            shareUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/discussions/${id}#comment-${cmt.id}`}
                            isOwner={isQuestionAuthor || isCommentAuthor(cmt) || isAdminOrMod}
                            canHide={isQuestionAuthor || isAdminOrMod}
                            isHidden={false}
                            onHide={() => toggleHideComment(cmt.id)}
                            hideLabel={t('questions.hideComment', 'Ẩn bình luận')}
                            onDelete={() => setDeletingCommentId(cmt.id)}
                            deleteLabel={t('questions.deleteComment', 'Xóa bình luận')}
                            canEdit={isCommentAuthor(cmt)}
                            onEdit={() => setEditingCommentId(cmt.id)}
                            editLabel={t('questions.editComment', 'Sửa bình luận')}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Inline Add Comment Input */}
              <div className="flex items-start gap-2 pt-2">
                <div className="flex-1">
                  <MentionInput
                    rows={1}
                    placeholder={t('Write a reply to the support team...')}
                    value={commentInputs[ans.id] || ''}
                    onChange={(val) => setCommentInputs({ ...commentInputs, [ans.id]: val })}
                    onSubmit={() => handleAddComment(ans.id)}
                    onTypingChange={(isTyping) => {
                      const numId = Number((id || '').replace(/\D/g, ''));
                      if (numId > 0) sendRealtime('POST_TYPING', { isTyping }, { room: `post:QUESTION:${numId}` });
                    }}
                    className="py-1.5 text-xs"
                  />
                </div>
                <Button size="sm" variant="secondary" onClick={() => handleAddComment(ans.id)}>{t('common.send', 'Gửi')}</Button>
              </div>
            </CardBody>
          </Card>
          </div>
        ))}
      </div>

      {/* Answer Composer (Figma Frame 5: Markdown Answer Editor) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {t('Your Answer')}
            </h3>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button
                onClick={() => setComposerTab('write')}
                className={`px-3 py-1 text-xs font-bold rounded-md cursor-pointer ${
                  composerTab === 'write' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-2xs' : 'text-slate-500'
                }`}
              >
                {t('questions.tabWrite', 'Soạn thảo')}
              </button>
              <button
                onClick={() => setComposerTab('preview')}
                className={`px-3 py-1 text-xs font-bold rounded-md cursor-pointer ${
                  composerTab === 'preview' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-2xs' : 'text-slate-500'
                }`}
              >
                {t('questions.tabPreview', 'Xem trước')}
              </button>
            </div>
          </div>
        </CardHeader>
        <CardBody className="p-5 space-y-4">
          {isLocked ? (
            <div className="p-8 text-center space-y-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
              <Lock className="w-8 h-8 mx-auto text-rose-500" />
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">{t('questions.lockedTitle', 'Thảo luận này đã bị khóa bình luận')}</h4>
              <p className="text-xs text-slate-500">{t('questions.lockedDesc', 'Điều hành viên đã tạm khóa thảo luận này để rà soát hoặc ngăn chặn vi phạm nội quy.')}</p>
            </div>
          ) : (
            <>
              {composerTab === 'write' ? (
                <div className="space-y-2">
              {/* Markdown Helper Toolbar */}
              <div className="flex items-center gap-1 pb-2 border-b border-slate-100 dark:border-slate-800 text-slate-500">
                <button
                  type="button"
                  onClick={() => setNewAnswerContent((c) => `${c}\n\`\`\`csharp\n// your code here\n\`\`\`\n`)}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs font-mono flex items-center gap-1 hover:text-blue-600 cursor-pointer"
                  title={t('questions.addCodeBlock', 'Thêm Code Block')}
                >
                  <Code className="w-3.5 h-3.5" /> <span>{t("Code")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewAnswerContent((c) => t("{p0} **in đậm** ", undefined, { p0: c }))}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs hover:text-blue-600 cursor-pointer"
                  title={t('questions.bold', 'In đậm')}
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setNewAnswerContent((c) => t("{p0} *in nghiêng* ", undefined, { p0: c }))}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs hover:text-blue-600 cursor-pointer"
                  title={t('questions.italic', 'In nghiêng')}
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setNewAnswerContent((c) => `${c}\n- Item 1\n- Item 2\n`)}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs hover:text-blue-600 cursor-pointer"
                  title={t('questions.list', 'Danh sách')}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setNewAnswerContent((c) => t("{p0}\n> Trích dẫn\n", undefined, { p0: c }))}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs hover:text-blue-600 cursor-pointer"
                  title={t('questions.quote', 'Trích dẫn')}
                >
                  <Quote className="w-3.5 h-3.5" />
                </button>
              </div>

              <MentionInput
                placeholder={t('questions.answerPlaceholder', 'Nhập nội dung giải đáp chi tiết, hướng dẫn từng bước và kèm code snippet mẫu... (gõ @ để gắn thẻ)')}
                rows={6}
                value={newAnswerContent}
                onChange={(val) => setNewAnswerContent(val)}
                onTypingChange={(isTyping) => {
                  const numId = Number((id || '').replace(/\D/g, ''));
                  if (numId > 0) sendRealtime('POST_TYPING', { isTyping }, { room: `post:QUESTION:${numId}` });
                }}
              />
              {isSomeoneTyping && (
                <p className="text-[11px] italic text-emerald-600 dark:text-emerald-400 animate-pulse pt-1">
                  Đang có người nhập câu trả lời hoặc bình luận...
                </p>
              )}
            </div>
          ) : (
            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl min-h-[160px] text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <MarkdownPreview content={newAnswerContent} />
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <p className="text-[11px] text-slate-400">
              💡 {t('questions.markdownHelperNotice', 'Hỗ trợ Markdown: dùng ```csharp để highlight code.')}
            </p>
            <Button
              variant="primary"
              onClick={handleSubmitAnswer}
              disabled={!newAnswerContent.trim()}
              leftIcon={<Send className="w-3.5 h-3.5" />}
              className="shadow-xs"
            >
              {t('Submit Answer')}</Button>
          </div>
        </>
      )}
    </CardBody>
      </Card>

          {/* Thanh chuyển nhanh Bài trước / Bài tiếp theo nếu câu hỏi thuộc Series */}
          <SeriesSidebarCard currentType="QUESTION" currentId={question.id} variant="footer" />
        </div>

        {/* Cột Sidebar bên phải: Điều hướng danh sách bài trong Series (giống trang Article) */}
        <div className={hasSeries ? 'space-y-5 lg:sticky lg:top-20' : 'hidden'}>
          <SeriesSidebarCard
            currentType="QUESTION"
            currentId={question.id}
            variant="sidebar"
            onSeriesAvailabilityChange={setHasSeries}
          />
        </div>
      </div>

      <VotingStatsModal
        isOpen={isVotingStatsOpen}
        onClose={() => setIsVotingStatsOpen(false)}
        question={question}
        upvotesCount={voteDetails.upvotes}
        downvotesCount={voteDetails.downvotes}
      />

      {/* ─── 3.4.4 Edit Question Post Modal (Full Parity with Create) ────────── */}
      {showEditQuestionModal && question && (
        <div id="modal-edit-question" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4 shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#0076D1]" />
                <span>{t("Chỉnh Sửa Câu Hỏi Học Thuật")}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowEditQuestionModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {editQuestionError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
                  {editQuestionError}
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">{t("Tiêu đề câu hỏi *")}</label>
                <input
                  type="text"
                  value={editQuestionTitle}
                  onChange={(e) => setEditQuestionTitle(e.target.value)}
                  className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0076D1]"
                />
              </div>

              <CourseSelect
                label={t("Môn học liên quan")}
                value={editCourseCode}
                onChange={(code, course) => {
                  setEditCourseCode(code);
                  setEditSelectedCourse(course);
                }}
                allowEmpty={true}
                emptyLabel="-- Chung (Không gắn môn) --"
                required={false}
              />

              {editAvailableTags.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                    {t("Thẻ ngữ nghĩa (Semantic Tags - Tối đa 5)")} ({editTagIds.length}/5)
                  </label>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                    {editAvailableTags.slice(0, 24).map((tg) => {
                      const active = editTagIds.includes(tg.semanticTagId);
                      return (
                        <button
                          key={tg.semanticTagId}
                          type="button"
                          onClick={() =>
                            setEditTagIds((prev) =>
                              prev.includes(tg.semanticTagId)
                                ? prev.filter((x) => x !== tg.semanticTagId)
                                : prev.length < 5
                                  ? [...prev, tg.semanticTagId]
                                  : prev
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0076D1] text-white'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-[#0076D1]'
                          }`}
                        >
                          #{tg.tagName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{t("Nội dung câu hỏi (Markdown) *")}</label>
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px]">
                    <button
                      type="button"
                      onClick={() => setEditComposerTab('write')}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        editComposerTab === 'write' ? 'bg-white dark:bg-slate-700 text-[#0076D1] shadow-2xs' : 'text-slate-500'
                      }`}
                    >
                      {t("Soạn thảo")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditComposerTab('preview')}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        editComposerTab === 'preview' ? 'bg-white dark:bg-slate-700 text-[#0076D1] shadow-2xs' : 'text-slate-500'
                      }`}
                    >
                      {t("Xem trước")}
                    </button>
                  </div>
                </div>

                {editComposerTab === 'write' ? (
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800">
                    <div className="flex items-center gap-1 px-2.5 py-1.5 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      {[
                        { icon: Bold, wrap: ['**', '**'], title: 'Bold' },
                        { icon: Italic, wrap: ['*', '*'], title: 'Italic' },
                        { icon: Code, wrap: ['\n```\n', '\n```\n'], title: 'Code Block' },
                        { icon: List, wrap: ['\n- ', ''], title: 'Bullet List' },
                        { icon: Quote, wrap: ['\n> ', ''], title: 'Quote' },
                      ].map(({ icon: Icon, wrap, title }) => (
                        <button
                          key={title}
                          type="button"
                          title={title}
                          onClick={() => setEditQuestionBody((prev) => `${prev}${wrap[0]}${wrap[1]}`)}
                          className="p-1.5 text-slate-500 hover:text-[#0076D1] hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={8}
                      value={editQuestionBody}
                      onChange={(e) => setEditQuestionBody(e.target.value)}
                      className="w-full p-3 text-xs bg-transparent font-mono resize-y focus:outline-none text-slate-900 dark:text-slate-100"
                    />
                  </div>
                ) : (
                  <div className="p-4 min-h-[180px] border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
                    <MarkdownPreview content={editQuestionBody || t('*Chưa có nội dung để xem trước*')} />
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 dark:border-slate-800 shrink-0">
              <button
                type="button"
                disabled={isSavingEditQuestion}
                onClick={() => setShowEditQuestionModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                {t("Hủy")}</button>
              <button
                id="btn-save-edit-question"
                type="button"
                disabled={isSavingEditQuestion}
                onClick={async () => {
                  if (!id) return;
                  if (!editQuestionTitle.trim() || !editQuestionBody.trim()) {
                    setEditQuestionError(t("Vui lòng nhập đầy đủ tiêu đề và nội dung câu hỏi."));
                    return;
                  }
                  const numId = Number(id.replace(/\D/g, ''));
                  setEditQuestionError(null);
                  setIsSavingEditQuestion(true);
                  try {
                    const selectedCourseId = Number(editSelectedCourse?.courseNodeId ?? editSelectedCourse?.id);
                    await questionApi.updateQuestion(numId, {
                      title: editQuestionTitle.trim(),
                      body: editQuestionBody.trim(),
                      courseId: selectedCourseId > 0 ? selectedCourseId : undefined,
                      semanticTagIds: editTagIds.length > 0 ? editTagIds : undefined,
                    });
                    const updatedTagNames = editAvailableTags
                      .filter((tg) => editTagIds.includes(tg.semanticTagId))
                      .map((tg) => tg.tagName);
                    setQuestion((prev) => prev ? ({
                      ...prev,
                      title: editQuestionTitle.trim(),
                      content: editQuestionBody.trim(),
                      courseCode: editCourseCode || prev.courseCode,
                      tags: updatedTagNames.length > 0 ? updatedTagNames : prev.tags,
                    }) : null);
                    setShowEditQuestionModal(false);
                  } catch (err: any) {
                    setEditQuestionError(err?.response?.data?.message || err?.message || t("Không thể lưu thay đổi câu hỏi."));
                  } finally {
                    setIsSavingEditQuestion(false);
                  }
                }}
                className="px-5 py-2 text-xs font-bold text-white bg-[#0076D1] hover:bg-blue-700 disabled:opacity-50 rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                {isSavingEditQuestion ? t("Đang lưu...") : t("Lưu thay đổi")}</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── 3.4.5 Delete Question Confirmation Modal ──────────────────────────── */}
      {showDeleteQuestionModal && question && (
        <div id="modal-delete-question" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 space-y-4 animate-in fade-in">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t("Xóa Bài Đăng Câu Hỏi")}</h3>
                <p className="text-xs text-slate-500">{t("Hành động không thể hoàn tác")}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t("Bạn có chắc chắn muốn xóa câu hỏi")} <strong>"{question.title}"</strong>{t("? Toàn bộ")} <strong>{answers.length}  {t("câu trả lời")}</strong>  {t("và các thảo luận liên quan sẽ bị xóa vĩnh viễn khỏi diễn đàn.")}</p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowDeleteQuestionModal(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                {t("Hủy")}</button>
              <button
                id="btn-confirm-delete-question"
                type="button"
                onClick={async () => {
                  if (!id) return;
                  const numId = Number(id.replace(/\D/g, ''));
                  try {
                    await questionApi.deleteQuestion(numId);
                    invalidateSeriesCache();
                    setShowDeleteQuestionModal(false);
                    navigate('/discussions');
                  } catch (err) {
                    console.error('Failed to delete question:', err);
                  }
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors shadow-xs"
              >
                {t("Xác nhận xóa")}</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── 3.4.8 Delete Answer Confirmation Modal ────────────────────────────── */}
      {deletingAnswerId && (
        <div id="modal-delete-answer" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 space-y-4 animate-in fade-in">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t("Xóa Câu Trả Lời")}</h3>
                <p className="text-xs text-slate-500">{t("Xác nhận xóa câu trả lời")}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t("Bạn có chắc chắn muốn xóa câu trả lời này? Điểm danh tiếng (Karma) tương ứng của bạn sẽ được hoàn lại về trạng thái trước đó.")}</p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingAnswerId(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                {t("Hủy")}</button>
              <button
                id="btn-confirm-delete-answer"
                type="button"
                onClick={handleConfirmDeleteAnswer}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors shadow-xs"
              >
                {t("Xác nhận xóa")}</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── 3.4.11 Delete Comment Confirmation Modal ──────────────────────────── */}
      {deletingCommentId && (
        <div id="modal-delete-comment" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 space-y-4 animate-in fade-in">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t("Xóa Bình Luận")}</h3>
                <p className="text-xs text-slate-500">{t("Gỡ bỏ ý kiến phản hồi")}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t("Bạn có chắc chắn muốn gỡ bỏ bình luận này khỏi câu trả lời?")}</p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingCommentId(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                {t("Hủy")}</button>
              <button
                id="btn-confirm-delete-comment"
                type="button"
                onClick={() => {
                  setAnswers(prev => prev.map(a => ({
                    ...a,
                    comments: a.comments.filter(c => c.id !== deletingCommentId)
                  })));
                  setDeletingCommentId(null);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors shadow-xs"
              >
                {t("Xác nhận xóa")}</button>
            </div>
          </div>
        </div>
      )}
      {question && (
        <SocialShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          title={question.title}
          url={typeof window !== 'undefined' ? window.location.href : `/discussions/${question.id}`}
          description={question.content?.slice(0, 160)}
        />
      )}
    </div>
  );
};
