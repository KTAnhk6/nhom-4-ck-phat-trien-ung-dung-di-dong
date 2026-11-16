/**
 * Manage Reviews Screen (Assigned to: Việt - Admin)
 * Review moderation: approve pending reviews (with processing delay), hide/unhide, and delete spam.
 * Ensures new reviews only appear to other users after Admin approval.
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import { borderRadius, shadows, spacing } from '../../theme/spacing';
import { useLanguage } from '../../context/LanguageContext';
import { useTourism } from '../../context/TourismContext';
import { Review } from '../../types';
import { tourismService } from '../../services/tourismService';

type ReviewFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'HIDDEN';

export const ManageReviewsScreen: React.FC = () => {
  const { t, language } = useLanguage();
  const { approveReview, toggleReviewStatus, deleteReview, goBack } = useTourism();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [filterStatus, setFilterStatus] = useState<ReviewFilter>('ALL');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadReviews = async () => {
    const list = await tourismService.getAllReviews();
    // Ưu tiên hiển thị các bài đánh giá đang chờ duyệt ('pending') lên đầu danh sách
    const sorted = [...list].sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    setReviews(sorted);
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const handleApprove = async (rev: Review) => {
    setProcessingId(rev.id);
    try {
      await approveReview(rev.id);
      await loadReviews();
      Alert.alert(
        language === 'vi' ? '✅ Đã phê duyệt đánh giá' : '✅ Review Approved',
        language === 'vi'
          ? `Đánh giá của "${rev.userName}" tại "${rev.serviceName}" đã được duyệt và hiện công khai cho tất cả người dùng!`
          : `Review by "${rev.userName}" for "${rev.serviceName}" is now publicly visible to all users!`
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleHide = async (rev: Review) => {
    setProcessingId(rev.id);
    try {
      await toggleReviewStatus(rev.id);
      await loadReviews();
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = (rev: Review) => {
    Alert.alert(
      language === 'vi' ? 'Xác nhận xóa' : 'Confirm Delete',
      language === 'vi'
        ? `Bạn có chắc chắn muốn xóa vĩnh viễn đánh giá của "${rev.userName}"?`
        : `Are you sure you want to permanently delete the review by "${rev.userName}"?`,
      [
        { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
        {
          text: language === 'vi' ? 'Xóa vĩnh viễn' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            setProcessingId(rev.id);
            try {
              await deleteReview(rev.id);
              await loadReviews();
              Alert.alert(
                language === 'vi' ? 'Thành công' : 'Success',
                language === 'vi' ? 'Đã xóa đánh giá!' : 'Review deleted!'
              );
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  const pendingCount = reviews.filter(r => r.status === 'pending').length;
  const approvedCount = reviews.filter(r => r.status === 'approved').length;
  const hiddenCount = reviews.filter(r => r.status === 'hidden').length;

  const filteredReviews = reviews.filter(r => {
    if (filterStatus === 'PENDING') return r.status === 'pending';
    if (filterStatus === 'APPROVED') return r.status === 'approved';
    if (filterStatus === 'HIDDEN') return r.status === 'hidden';
    return true;
  });

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={goBack}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.headerTitle}>{t('manageReviews')}</Text>
          <Text style={styles.headerSubtitle}>
            {reviews.length} đánh giá ({pendingCount} chờ duyệt) • Phụ trách: Việt
          </Text>
        </View>
      </View>

      {/* Moderation Policy Banner */}
      <View style={styles.policyBanner}>
        <Text style={styles.policyTitle}>
          ⏳ Kiểm duyệt đánh giá trước khi hiển thị công khai
        </Text>
        <Text style={styles.policyDesc}>
          Bài đánh giá mới do người dùng/khách đăng sẽ ở trạng thái <Text style={{ fontWeight: '800' }}>CHỜ DUYỆT</Text> (chỉ người đăng nhìn thấy). Admin bấm <Text style={{ fontWeight: '800', color: colors.success }}>"✓ Duyệt hiển thị"</Text> thì mọi người dùng khác mới xem được.
        </Text>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterTabsRow}>
        <TouchableOpacity
          style={[styles.filterTab, filterStatus === 'ALL' && styles.filterTabActive]}
          onPress={() => setFilterStatus('ALL')}
        >
          <Text style={[styles.filterTabText, filterStatus === 'ALL' && styles.filterTabTextActive]}>
            Tất cả ({reviews.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, filterStatus === 'PENDING' && styles.filterTabPendingActive]}
          onPress={() => setFilterStatus('PENDING')}
        >
          <Text style={[styles.filterTabText, filterStatus === 'PENDING' && styles.filterTabTextActive]}>
            ⏳ Chờ duyệt ({pendingCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, filterStatus === 'APPROVED' && styles.filterTabActive]}
          onPress={() => setFilterStatus('APPROVED')}
        >
          <Text style={[styles.filterTabText, filterStatus === 'APPROVED' && styles.filterTabTextActive]}>
            ✅ Đã duyệt ({approvedCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, filterStatus === 'HIDDEN' && styles.filterTabActive]}
          onPress={() => setFilterStatus('HIDDEN')}
        >
          <Text style={[styles.filterTabText, filterStatus === 'HIDDEN' && styles.filterTabTextActive]}>
            🚫 Đã ẩn ({hiddenCount})
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredReviews}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const isPending = item.status === 'pending';
          const isHidden = item.status === 'hidden';
          const isProcessing = processingId === item.id;

          return (
            <View
              style={[
                styles.reviewCard,
                shadows.card,
                isPending && styles.reviewCardPending,
              ]}
            >
              <View style={styles.headerRow}>
                {item.userAvatar && item.userId !== 'USR_ADMIN' ? (
                  <Image source={{ uri: item.userAvatar }} style={styles.avatar} />
                ) : (
                  <View style={styles.defaultAvatar}>
                    <Text style={{ fontSize: 18 }}>👤</Text>
                  </View>
                )}
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.userName}>{item.userName}</Text>
                  <Text style={styles.serviceName}>📍 {item.serviceName}</Text>
                </View>
                <View style={styles.ratingBadge}>
                  <Text style={styles.ratingText}>★ {item.rating}</Text>
                </View>
              </View>

              <Text style={styles.commentText}>"{item.comment}"</Text>

              <View style={styles.actionRow}>
                <View
                  style={[
                    styles.statusBadge,
                    isPending
                      ? styles.statusBadgePending
                      : isHidden
                        ? styles.statusBadgeHidden
                        : styles.statusBadgeApproved,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      isPending
                        ? styles.statusTextPending
                        : isHidden
                          ? styles.statusTextHidden
                          : styles.statusTextApproved,
                    ]}
                  >
                    {isPending
                      ? '⏳ CHỜ ADMIN DUYỆT'
                      : isHidden
                        ? '🚫 ĐÃ ẨN'
                        : '✅ ĐÃ DUYỆT HIỂN THỊ'}
                  </Text>
                </View>

                {isProcessing ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                      Đang xử lý...
                    </Text>
                  </View>
                ) : (
                  <View style={styles.btnGroup}>
                    {isPending ? (
                      <>
                        <TouchableOpacity
                          style={styles.approveBtn}
                          onPress={() => handleApprove(item)}
                        >
                          <Text style={styles.approveBtnText}>✓ Duyệt hiển thị</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.hideBtn}
                          onPress={() => handleToggleHide(item)}
                        >
                          <Text style={styles.hideBtnText}>🚫 Ẩn</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <TouchableOpacity
                        style={styles.hideBtn}
                        onPress={() => handleToggleHide(item)}
                      >
                        <Text style={styles.hideBtnText}>
                          {isHidden ? '✓ Duyệt hiển thị lại' : '🚫 Ẩn đi'}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDelete(item)}
                    >
                      <Text style={styles.deleteBtnText}>🗑️ Xóa</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>Không có đánh giá nào trong mục này</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cardMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backIcon: {
    fontSize: 18,
    color: colors.primary,
    fontWeight: '700',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  headerSubtitle: {
    fontSize: 11,
    color: colors.textMuted,
  },
  policyBanner: {
    backgroundColor: '#FFFBEB',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  policyTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  policyDesc: {
    fontSize: 11,
    color: colors.text,
    lineHeight: 15,
    marginTop: 2,
  },
  filterTabsRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    gap: 6,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.cardMuted,
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: colors.primary,
  },
  filterTabPendingActive: {
    backgroundColor: '#D97706',
  },
  filterTabText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
  },
  filterTabTextActive: {
    color: '#FFF',
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  reviewCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  reviewCardPending: {
    borderColor: '#F59E0B',
    borderWidth: 1.5,
    backgroundColor: '#FFFDF5',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  defaultAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cardMuted,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  userName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  serviceName: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '600',
    marginTop: 1,
  },
  ratingBadge: {
    backgroundColor: colors.cardMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.star,
  },
  commentText: {
    fontSize: 12,
    color: colors.text,
    marginVertical: 8,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: 8,
    flexWrap: 'wrap',
    gap: 6,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgePending: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  statusBadgeApproved: {
    backgroundColor: colors.successLight,
  },
  statusBadgeHidden: {
    backgroundColor: colors.dangerLight,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  statusTextPending: {
    color: '#B45309',
  },
  statusTextApproved: {
    color: colors.success,
  },
  statusTextHidden: {
    color: colors.danger,
  },
  btnGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  approveBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.success,
    borderRadius: borderRadius.sm,
  },
  approveBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFF',
  },
  hideBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.cardMuted,
    borderRadius: borderRadius.sm,
  },
  hideBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
  },
  deleteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.dangerLight,
    borderRadius: borderRadius.sm,
  },
  deleteBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.danger,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
  },
  emptyTitle: {
    fontSize: 14,
    color: colors.textMuted,
  },
});
