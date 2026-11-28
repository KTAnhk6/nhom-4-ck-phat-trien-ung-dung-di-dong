/**
 * Admin Statistics Screen (Assigned to: Việt - Admin)
 * Visual data reports:
 * - Most visited destination spotlight (#1)
 * - Top 10 most visited places ranking
 * - Visitor count statistics for every single destination (50/50 places)
 * - Category distribution, rating breakdown, and top-rated spots
 */

import React, { useEffect, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import { borderRadius, shadows, spacing } from '../../theme/spacing';
import { useLanguage } from '../../context/LanguageContext';
import { useTourism } from '../../context/TourismContext';
import { AdminStatsSummary, statsService } from '../../services/statsService';
import { normalizeText } from '../../services/chatbotService';

export const AdminStatsScreen: React.FC = () => {
  const { t } = useLanguage();
  const { goBack, navigateToDetail, navigate, recordServiceVisit } = useTourism();

  const [stats, setStats] = useState<AdminStatsSummary | null>(null);
  const [searchSpot, setSearchSpot] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'visits_desc' | 'visits_asc' | 'rating_desc'>('visits_desc');

  const loadStats = async () => {
    const data = await statsService.getDashboardSummary();
    setStats(data);
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleAddVisitor = async (serviceId: string, amount: number) => {
    await recordServiceVisit(serviceId, amount);
    await loadStats();
  };

  const maxVisitors = stats?.mostVisitedService?.visitCount || 1;

  const filteredAllSpots = React.useMemo(() => {
    if (!stats) return [];
    let list = [...stats.allServicesVisitorStats];
    if (selectedCategory !== 'ALL') {
      list = list.filter(s => s.categoryId === selectedCategory);
    }
    if (searchSpot.trim()) {
      const q = normalizeText(searchSpot);
      list = list.filter(
        s =>
          normalizeText(s.name).includes(q) ||
          normalizeText(s.district).includes(q) ||
          normalizeText(s.categoryName).includes(q)
      );
    }
    if (sortBy === 'visits_desc') {
      list.sort((a, b) => b.visitCount - a.visitCount);
    } else if (sortBy === 'visits_asc') {
      list.sort((a, b) => a.visitCount - b.visitCount);
    } else if (sortBy === 'rating_desc') {
      list.sort((a, b) => b.rating - a.rating || b.visitCount - a.visitCount);
    }
    return list;
  }, [stats, selectedCategory, searchSpot, sortBy]);

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={goBack}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.headerTitle}>{t('adminStatistics')}</Text>
          <Text style={styles.headerSubtitle}>
            Thống kê lượt khách từng địa điểm & Top điểm đến • Phụ trách: Việt
          </Text>
        </View>
        <TouchableOpacity
          style={styles.webPortalBtn}
          onPress={() => navigate('ADMIN_WEB_PORTAL')}
        >
          <Text style={styles.webPortalBtnText}>🖥️ Web Admin</Text>
        </TouchableOpacity>
      </View>

      {/* Summary KPI Row */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, shadows.subtle]}>
          <Text style={styles.kpiValue}>
            {(stats?.totalVisitors || 0).toLocaleString('vi-VN')}
          </Text>
          <Text style={styles.kpiLabel}>Tổng lượt khách</Text>
        </View>
        <View style={[styles.kpiBox, shadows.subtle]}>
          <Text style={styles.kpiValue}>{stats?.totalServices || 50}</Text>
          <Text style={styles.kpiLabel}>Địa điểm</Text>
        </View>
        <View style={[styles.kpiBox, shadows.subtle]}>
          <Text style={[styles.kpiValue, { color: '#D97706' }]}>
            {stats?.pendingReviewsCount || 0}
          </Text>
          <Text style={styles.kpiLabel}>Chờ duyệt</Text>
        </View>
        <View style={[styles.kpiBox, shadows.subtle]}>
          <Text style={[styles.kpiValue, { color: colors.star }]}>
            {stats?.averageRating || 4.8} ★
          </Text>
          <Text style={styles.kpiLabel}>Điểm TB</Text>
        </View>
      </View>

      {/* 1. SPOTLIGHT: ĐỊA ĐIỂM ĐẾN NHIỀU NHẤT (#1 MOST VISITED DESTINATION) */}
      {stats?.mostVisitedService && (
        <TouchableOpacity
          style={[styles.spotlightCard, shadows.card]}
          onPress={() => navigateToDetail(stats.mostVisitedService!.id)}
          activeOpacity={0.9}
        >
          <View style={styles.spotlightBadgeRow}>
            <View style={styles.crownBadge}>
              <Text style={styles.crownBadgeText}>
                🥇 ĐỊA ĐIỂM ĐƯỢC KHÁCH ĐẾN NHIỀU NHẤT ĐÀ LẠT (#1)
              </Text>
            </View>
            <Text style={styles.shareText}>
              Chiếm {stats.mostVisitedService.visitorSharePercent}% tổng lượng khách
            </Text>
          </View>

          <View style={styles.spotlightContent}>
            <Image
              source={{ uri: stats.mostVisitedService.image }}
              style={styles.spotlightImage}
            />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.spotlightName}>{stats.mostVisitedService.name}</Text>
              <Text style={styles.spotlightMeta}>
                {stats.mostVisitedService.categoryName} • 📍 {stats.mostVisitedService.district}
              </Text>
              <View style={styles.spotlightVisitorBox}>
                <Text style={styles.spotlightVisitorCount}>
                  👥 {stats.mostVisitedService.visitCount.toLocaleString('vi-VN')} lượt khách
                </Text>
              </View>
              <Text style={styles.spotlightRating}>
                ★ {stats.mostVisitedService.rating.toFixed(1)} ({stats.mostVisitedService.reviewCount} đánh giá)
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      )}

      {/* 2. TOP 10 ĐỊA ĐIỂM ĐÔNG KHÁCH NHẤT (TOP VISITED PLACES) */}
      <View style={[styles.card, shadows.card]}>
        <Text style={styles.cardTitle}>
          🔥 Top 10 Địa điểm thu hút nhiều khách nhất Đà Lạt
        </Text>
        <Text style={styles.cardDesc}>
          Xếp hạng theo tổng số lượng du khách đã ghé thăm và check-in thực tế
        </Text>

        <View style={{ marginTop: spacing.sm, gap: 10 }}>
          {stats?.topVisitedServices.map((srv, idx) => {
            const barWidth = Math.max(12, Math.round((srv.visitCount / maxVisitors) * 100));
            return (
              <TouchableOpacity
                key={srv.id}
                style={styles.topVisitedItem}
                onPress={() => navigateToDetail(srv.id)}
                activeOpacity={0.8}
              >
                <View style={styles.topPlaceRow}>
                  <View
                    style={[
                      styles.rankBadge,
                      idx === 0 && styles.rankBadgeFirst,
                      idx === 1 && styles.rankBadgeSecond,
                      idx === 2 && styles.rankBadgeThird,
                    ]}
                  >
                    <Text
                      style={[
                        styles.rankText,
                        idx <= 2 && styles.rankTextTop,
                      ]}
                    >
                      #{idx + 1}
                    </Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text style={styles.topPlaceName} numberOfLines={1}>
                      {srv.name}
                    </Text>
                    <Text style={styles.topPlaceCat}>
                      {srv.categoryName} • 📍 {srv.district}
                    </Text>
                  </View>
                  <View style={styles.topPlaceRating}>
                    <Text style={styles.visitorCountHighlight}>
                      👥 {srv.visitCount.toLocaleString('vi-VN')} khách
                    </Text>
                    <Text style={styles.reviewCountText}>
                      ★ {srv.rating.toFixed(1)} ({srv.reviewCount} đánh giá)
                    </Text>
                  </View>
                </View>
                <View style={[styles.barTrack, { marginTop: 5 }]}>
                  <View
                    style={[
                      styles.barFill,
                      idx === 0 && { backgroundColor: '#D97706' },
                      idx === 1 && { backgroundColor: colors.secondary },
                      { width: `${barWidth}%` },
                    ]}
                  />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 3. THỐNG KÊ SỐ LƯỢNG KHÁCH ĐẾN TỪNG ĐỊA ĐIỂM (TOÀN BỘ 50 ĐỊA ĐIỂM) */}
      <View style={[styles.card, shadows.card]}>
        <Text style={styles.cardTitle}>
          📋 Thống kê số lượng khách đến từng địa điểm ({filteredAllSpots.length}/{stats?.totalServices || 50})
        </Text>
        <Text style={styles.cardDesc}>
          Tra cứu và cập nhật số lượng khách đến tham quan chi tiết cho từng địa điểm trong hệ thống
        </Text>

        {/* Search Input */}
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Tìm kiếm địa điểm theo tên, khu vực..."
          placeholderTextColor={colors.textLight}
          value={searchSpot}
          onChangeText={setSearchSpot}
        />

        {/* Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginVertical: 8 }}
          contentContainerStyle={{ gap: 6 }}
        >
          {[
            { id: 'ALL', label: 'Tất cả (50)' },
            { id: 'CAT_ATTRACTION', label: '🏛️ Điểm tham quan' },
            { id: 'CAT_CAFE', label: '☕ Quán Cafe' },
            { id: 'CAT_FOOD', label: '🍲 Ẩm thực' },
            { id: 'CAT_STAY', label: '🏡 Lưu trú' },
          ].map(cat => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.filterChip,
                selectedCategory === cat.id && styles.filterChipActive,
              ]}
              onPress={() => setSelectedCategory(cat.id)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  selectedCategory === cat.id && styles.filterChipTextActive,
                ]}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Sort Row */}
        <View style={styles.sortRow}>
          <Text style={styles.sortLabel}>Sắp xếp:</Text>
          <TouchableOpacity
            style={[styles.sortBtn, sortBy === 'visits_desc' && styles.sortBtnActive]}
            onPress={() => setSortBy('visits_desc')}
          >
            <Text style={[styles.sortBtnText, sortBy === 'visits_desc' && styles.sortBtnTextActive]}>
              Đông khách nhất ↓
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sortBtn, sortBy === 'visits_asc' && styles.sortBtnActive]}
            onPress={() => setSortBy('visits_asc')}
          >
            <Text style={[styles.sortBtnText, sortBy === 'visits_asc' && styles.sortBtnTextActive]}>
              Ít khách nhất ↑
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sortBtn, sortBy === 'rating_desc' && styles.sortBtnActive]}
            onPress={() => setSortBy('rating_desc')}
          >
            <Text style={[styles.sortBtnText, sortBy === 'rating_desc' && styles.sortBtnTextActive]}>
              Điểm sao ★
            </Text>
          </TouchableOpacity>
        </View>

        {/* Full List of All Destinations */}
        <View style={{ marginTop: 8, maxHeight: 460 }}>
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator>
            {filteredAllSpots.map((spot, idx) => (
              <View key={spot.id} style={styles.spotVisitorRow}>
                <Text style={styles.spotIndex}>{idx + 1}.</Text>
                <TouchableOpacity
                  style={{ flex: 1, marginRight: 8 }}
                  onPress={() => navigateToDetail(spot.id)}
                >
                  <Text style={styles.spotNameText} numberOfLines={1}>
                    {spot.name}
                  </Text>
                  <Text style={styles.spotSubText}>
                    {spot.categoryName} • {spot.district} • ★ {spot.rating.toFixed(1)}
                  </Text>
                </TouchableOpacity>

                <View style={styles.spotRightActions}>
                  <View style={styles.visitorPill}>
                    <Text style={styles.visitorPillText}>
                      👥 {spot.visitCount.toLocaleString('vi-VN')}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.plusVisitorBtn}
                    onPress={() => handleAddVisitor(spot.id, 10)}
                  >
                    <Text style={styles.plusVisitorBtnText}>+10</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>

      {/* 4. Services & Visitors by Category Breakdown */}
      <View style={[styles.card, shadows.card]}>
        <Text style={styles.cardTitle}>📊 {t('statsCategoryBreakdown')}</Text>
        <View style={{ marginTop: spacing.sm, gap: 10 }}>
          {stats?.categoryStats.map(item => (
            <View key={item.categoryId}>
              <View style={styles.barLabelRow}>
                <Text style={styles.barLabelName}>{item.categoryName}</Text>
                <Text style={styles.barLabelValue}>
                  {item.count} dịch vụ • 👥 {item.totalVisitors.toLocaleString('vi-VN')} khách ({item.percentage}%)
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${item.percentage}%` }]} />
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* 5. Rating Distribution Breakdown */}
      <View style={[styles.card, shadows.card]}>
        <Text style={styles.cardTitle}>⭐ {t('statsRatingDistribution')}</Text>
        <Text style={styles.cardDesc}>
          Điểm trung bình toàn hệ thống: <Text style={styles.avgHighlight}>{stats?.averageRating || 5.0} / 5.0 ★</Text>
        </Text>
        <View style={{ marginTop: spacing.sm, gap: 8 }}>
          {stats?.ratingDistribution.map(item => (
            <View key={item.stars} style={styles.ratingBarRow}>
              <Text style={styles.starText}>{item.stars} ★</Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    styles.barFillGold,
                    { width: `${item.percentage}%` },
                  ]}
                />
              </View>
              <Text style={styles.ratingCountText}>
                {item.count} ({item.percentage}%)
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* 6. Top 5 Highest Rated Places */}
      <View style={[styles.card, shadows.card]}>
        <Text style={styles.cardTitle}>🏆 {t('statsTopServices')}</Text>
        <View style={{ marginTop: spacing.sm, gap: 8 }}>
          {stats?.topServices.map((srv, idx) => (
            <TouchableOpacity
              key={srv.id}
              style={styles.topPlaceRow}
              onPress={() => navigateToDetail(srv.id)}
            >
              <View
                style={[
                  styles.rankBadge,
                  idx === 0 && styles.rankBadgeFirst,
                  idx === 1 && styles.rankBadgeSecond,
                ]}
              >
                <Text
                  style={[
                    styles.rankText,
                    (idx === 0 || idx === 1) && styles.rankTextTop,
                  ]}
                >
                  #{idx + 1}
                </Text>
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.topPlaceName} numberOfLines={1}>
                  {srv.name}
                </Text>
                <Text style={styles.topPlaceCat}>
                  {srv.categoryName} • 👥 {srv.visitCount.toLocaleString('vi-VN')} khách
                </Text>
              </View>
              <View style={styles.topPlaceRating}>
                <Text style={styles.scoreText}>★ {srv.rating.toFixed(1)}</Text>
                <Text style={styles.reviewCountText}>({srv.reviewCount} đánh giá)</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={{ height: spacing.xxl }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.md,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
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
  webPortalBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.sm,
  },
  webPortalBtnText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: spacing.md,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: borderRadius.md,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  kpiValue: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  kpiLabel: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  spotlightCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  spotlightBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
    gap: 4,
  },
  crownBadge: {
    backgroundColor: '#D97706',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  crownBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
  },
  shareText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  spotlightContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  spotlightImage: {
    width: 84,
    height: 84,
    borderRadius: borderRadius.md,
  },
  spotlightName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  spotlightMeta: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  spotlightVisitorBox: {
    backgroundColor: '#FEF3C7',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  spotlightVisitorCount: {
    fontSize: 13,
    fontWeight: '900',
    color: '#B45309',
  },
  spotlightRating: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 4,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  cardDesc: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  avgHighlight: {
    fontWeight: '800',
    color: colors.primary,
  },
  topVisitedItem: {
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  visitorCountHighlight: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  searchInput: {
    marginTop: 10,
    height: 38,
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 12,
    color: colors.text,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: colors.cardMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  filterChipTextActive: {
    color: '#FFF',
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  sortLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  sortBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: colors.cardMuted,
  },
  sortBtnActive: {
    backgroundColor: colors.secondary,
  },
  sortBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
  },
  sortBtnTextActive: {
    color: '#FFF',
  },
  spotVisitorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  spotIndex: {
    width: 24,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  spotNameText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  spotSubText: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  spotRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  visitorPill: {
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  visitorPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  plusVisitorBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
  },
  plusVisitorBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFF',
  },
  barLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  barLabelName: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  barLabelValue: {
    fontSize: 11,
    color: colors.textMuted,
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.borderLight,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  barFillGold: {
    backgroundColor: colors.star,
  },
  ratingBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  starText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    width: 28,
  },
  ratingCountText: {
    fontSize: 11,
    color: colors.textLight,
    width: 60,
    textAlign: 'right',
  },
  topPlaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  rankBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.cardMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankBadgeFirst: {
    backgroundColor: '#FEF3C7',
  },
  rankBadgeSecond: {
    backgroundColor: '#E8F5E9',
  },
  rankBadgeThird: {
    backgroundColor: '#FDE68A',
  },
  rankText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
  },
  rankTextTop: {
    color: colors.primaryDark,
  },
  topPlaceName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  topPlaceCat: {
    fontSize: 10,
    color: colors.textMuted,
  },
  topPlaceRating: {
    alignItems: 'flex-end',
  },
  scoreText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.star,
  },
  reviewCountText: {
    fontSize: 9,
    color: colors.textLight,
  },
});
