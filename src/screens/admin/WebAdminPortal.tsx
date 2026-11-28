/**
 * Web Admin Portal (Assigned to: Việt - Admin)
 * Giao diện Quản trị viên chuyên biệt trên Web (Full-screen Desktop Dashboard):
 * - Thống kê địa điểm nào được khách đến nhiều nhất (#1 Most Visited Spotlight)
 * - Bảng xếp hạng Top 10 các địa điểm đông khách nhất Đà Lạt
 * - Bảng thống kê chi tiết số lượng khách đến TỪNG địa điểm (50/50 địa điểm)
 * - Hàng đợi kiểm duyệt đánh giá có hiệu ứng delay (Duyệt để hiển thị cho các user khác)
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import { borderRadius, shadows, spacing } from '../../theme/spacing';
import { useTourism } from '../../context/TourismContext';
import { useAuth } from '../../context/AuthContext';
import { AdminStatsSummary, statsService } from '../../services/statsService';
import { normalizeText } from '../../services/chatbotService';
import { tourismService } from '../../services/tourismService';
import { Review } from '../../types';

type WebTab = 'OVERVIEW' | 'VISITORS_ALL' | 'REVIEWS';

export const WebAdminPortal: React.FC = () => {
  const {
    navigate,
    navigateToDetail,
    approveReview,
    toggleReviewStatus,
    deleteReview,
    recordServiceVisit,
  } = useTourism();
  const { currentUser } = useAuth();

  const [activeTab, setActiveTab] = useState<WebTab>('OVERVIEW');
  const [stats, setStats] = useState<AdminStatsSummary | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isFullScreenWeb, setIsFullScreenWeb] = useState<boolean>(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Filters for 50 destinations table
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'visits_desc' | 'visits_asc' | 'rating_desc'>('visits_desc');

  // Filter for reviews
  const [reviewFilter, setReviewFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'HIDDEN'>('ALL');

  const loadAllData = async () => {
    const [summary, revList] = await Promise.all([
      statsService.getDashboardSummary(),
      tourismService.getAllReviews(),
    ]);
    setStats(summary);
    const sortedRevs = [...revList].sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    setReviews(sortedRevs);
  };

  useEffect(() => {
    // Chỉ tài khoản Admin đã đăng nhập mới được ở lại cổng Web Admin
    if (currentUser?.role !== 'admin') {
      navigate('LOGIN');
      return;
    }
    loadAllData();
    // navigate/loadAllData được tạo mới mỗi lần render; chỉ chạy lại khi quyền người dùng đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.role]);

  // Tự động mở rộng khung #phone-frame thành toàn màn hình Desktop trên Web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const frame = document.getElementById('phone-frame');
      if (frame) {
        if (isFullScreenWeb) {
          frame.style.maxWidth = '100vw';
          frame.style.width = '100vw';
          frame.style.height = '100vh';
          frame.style.maxHeight = '100vh';
          frame.style.borderRadius = '0px';
          frame.style.border = 'none';
        } else {
          frame.style.maxWidth = '440px';
          frame.style.width = '100%';
          frame.style.height = '94vh';
          frame.style.maxHeight = '920px';
          frame.style.borderRadius = '36px';
          frame.style.border = '9px solid #1E1E1E';
        }
      }
      return () => {
        if (frame) {
          frame.style.maxWidth = '440px';
          frame.style.width = '100%';
          frame.style.height = '94vh';
          frame.style.maxHeight = '920px';
          frame.style.borderRadius = '36px';
          frame.style.border = '9px solid #1E1E1E';
        }
      };
    }
  }, [isFullScreenWeb]);

  const handleAddVisitor = async (serviceId: string, amount: number) => {
    setProcessingId(`visit_${serviceId}`);
    await new Promise<void>(r => setTimeout(() => r(), 300));
    await recordServiceVisit(serviceId, amount);
    await loadAllData();
    setProcessingId(null);
  };

  const handleApproveReview = async (rev: Review) => {
    setProcessingId(rev.id);
    try {
      await approveReview(rev.id);
      await loadAllData();
      Alert.alert(
        '✅ Đã duyệt bài đánh giá',
        `Bài đánh giá của "${rev.userName}" về "${rev.serviceName}" đã được Admin duyệt và hiện công khai cho tất cả người dùng khác!`
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleHideReview = async (rev: Review) => {
    setProcessingId(rev.id);
    try {
      await toggleReviewStatus(rev.id);
      await loadAllData();
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteReview = async (rev: Review) => {
    setProcessingId(rev.id);
    try {
      await deleteReview(rev.id);
      await loadAllData();
    } finally {
      setProcessingId(null);
    }
  };

  const filteredSpots = useMemo(() => {
    if (!stats) return [];
    let list = [...stats.allServicesVisitorStats];
    if (selectedCategory !== 'ALL') {
      list = list.filter(s => s.categoryId === selectedCategory);
    }
    if (searchQuery.trim()) {
      const q = normalizeText(searchQuery);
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
  }, [stats, selectedCategory, searchQuery, sortBy]);

  const filteredReviews = useMemo(() => {
    return reviews.filter(r => {
      if (reviewFilter === 'PENDING') return r.status === 'pending';
      if (reviewFilter === 'APPROVED') return r.status === 'approved';
      if (reviewFilter === 'HIDDEN') return r.status === 'hidden';
      return true;
    });
  }, [reviews, reviewFilter]);

  const maxVisitors = stats?.mostVisitedService?.visitCount || 1;
  const pendingCount = reviews.filter(r => r.status === 'pending').length;

  return (
    <View style={styles.container}>
      {/* Top Web Admin Navbar */}
      <View style={styles.topNavbar}>
        <View style={styles.brandRow}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandBadgeText}>WEB ADMIN</Text>
          </View>
          <View>
            <Text style={styles.brandTitle}>
              ĐÀ LẠT WANDER • HỆ THỐNG QUẢN TRỊ & THỐNG KÊ DU LỊCH TRÊN WEB
            </Text>
            <Text style={styles.brandSubtitle}>
              Quản trị viên: {currentUser?.fullName || 'Trần Văn Việt (Admin)'} • Đồng bộ MySQL & App thời gian thực
            </Text>
          </View>
        </View>

        <View style={styles.navActions}>
          {Platform.OS === 'web' && (
            <TouchableOpacity
              style={styles.modeToggleBtn}
              onPress={() => setIsFullScreenWeb(prev => !prev)}
            >
              <Text style={styles.modeToggleBtnText}>
                {isFullScreenWeb ? '📱 Thu nhỏ khung Mobile' : '🖥️ Mở rộng toàn màn hình Web'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.backAppBtn}
            onPress={() => navigate('ADMIN_DASHBOARD')}
          >
            <Text style={styles.backAppBtnText}>← Về Admin App</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.backAppBtn, { backgroundColor: colors.secondary }]}
            onPress={() => navigate('HOME')}
          >
            <Text style={styles.backAppBtnText}>🏠 Trang chủ</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Navigation Tabs Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'OVERVIEW' && styles.tabBtnActive]}
          onPress={() => setActiveTab('OVERVIEW')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'OVERVIEW' && styles.tabBtnTextActive]}>
            🏆 Tổng quan & Top Địa điểm đông khách nhất
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'VISITORS_ALL' && styles.tabBtnActive]}
          onPress={() => setActiveTab('VISITORS_ALL')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'VISITORS_ALL' && styles.tabBtnTextActive]}>
            👥 Thống kê số khách từng địa điểm ({stats?.totalServices || 50} địa điểm)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'REVIEWS' && styles.tabBtnActive]}
          onPress={() => setActiveTab('REVIEWS')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'REVIEWS' && styles.tabBtnTextActive]}>
            ⏳ Duyệt bài đánh giá ({pendingCount} chờ duyệt / {reviews.length} tổng)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabBtn}
          onPress={() => navigate('ADMIN_SERVICES')}
        >
          <Text style={styles.tabBtnText}>🌲 Quản lý Dịch vụ</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabBtn}
          onPress={() => navigate('ADMIN_USERS')}
        >
          <Text style={styles.tabBtnText}>👤 Quản lý User</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.bodyContent}>
        {/* KPI SUMMARY ROW */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, shadows.card]}>
            <Text style={styles.kpiLabel}>👥 TỔNG LƯỢT KHÁCH THAM QUAN</Text>
            <Text style={styles.kpiBigValue}>
              {(stats?.totalVisitors || 0).toLocaleString('vi-VN')}
            </Text>
            <Text style={styles.kpiSub}>Lượt khách trên toàn bộ 50 điểm đến</Text>
          </View>

          <View style={[styles.kpiCard, styles.kpiCardHighlight, shadows.card]}>
            <Text style={[styles.kpiLabel, { color: '#B45309' }]}>
              🥇 ĐỊA ĐIỂM ĐẾN NHIỀU NHẤT (#1)
            </Text>
            <Text style={[styles.kpiBigValue, { color: '#B45309', fontSize: 17 }]} numberOfLines={1}>
              {stats?.mostVisitedService?.name || 'Quảng trường Lâm Viên'}
            </Text>
            <Text style={[styles.kpiSub, { color: '#92400E', fontWeight: '700' }]}>
              👥 {(stats?.mostVisitedService?.visitCount || 18450).toLocaleString('vi-VN')} lượt khách ({stats?.mostVisitedService?.visitorSharePercent || 5.1}%)
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.kpiCard, pendingCount > 0 && styles.kpiCardPending, shadows.card]}
            onPress={() => setActiveTab('REVIEWS')}
          >
            <Text style={styles.kpiLabel}>⏳ ĐÁNH GIÁ CHỜ ADMIN DUYỆT</Text>
            <Text style={[styles.kpiBigValue, { color: pendingCount > 0 ? '#D97706' : colors.success }]}>
              {pendingCount} bài chờ duyệt
            </Text>
            <Text style={styles.kpiSub}>
              {stats?.approvedReviewsCount || 0} bài đã duyệt công khai
            </Text>
          </TouchableOpacity>

          <View style={[styles.kpiCard, shadows.card]}>
            <Text style={styles.kpiLabel}>⭐ ĐIỂM ĐÁNH GIÁ TRUNG BÌNH</Text>
            <Text style={[styles.kpiBigValue, { color: colors.star }]}>
              {stats?.averageRating || 4.8} / 5.0 ★
            </Text>
            <Text style={styles.kpiSub}>
              {stats?.totalServices || 50} dịch vụ • {stats?.totalCategories || 4} danh mục
            </Text>
          </View>
        </View>

        {/* ================= TAB 1: OVERVIEW & TOP VISITED PLACES ================= */}
        {activeTab === 'OVERVIEW' && (
          <>
            {/* #1 MOST VISITED DESTINATION SPOTLIGHT BANNER */}
            {stats?.mostVisitedService && (
              <View style={[styles.mostVisitedBanner, shadows.card]}>
                <Image
                  source={{ uri: stats.mostVisitedService.image }}
                  style={styles.mostVisitedImg}
                />
                <View style={styles.mostVisitedInfo}>
                  <View style={styles.mostVisitedTagRow}>
                    <View style={styles.goldBadge}>
                      <Text style={styles.goldBadgeText}>
                        🏆 TOP 1 ĐỊA ĐIỂM ĐƯỢC ĐẾN NHIỀU NHẤT ĐÀ LẠT
                      </Text>
                    </View>
                    <Text style={styles.mostVisitedCategory}>
                      {stats.mostVisitedService.categoryName} • 📍 {stats.mostVisitedService.district}
                    </Text>
                  </View>

                  <Text style={styles.mostVisitedTitle}>{stats.mostVisitedService.name}</Text>
                  <Text style={styles.mostVisitedAddress}>
                    Địa chỉ: {stats.mostVisitedService.address} • Giá: {stats.mostVisitedService.priceDisplay}
                  </Text>

                  <View style={styles.mostVisitedStatsRow}>
                    <View style={styles.mostVisitedStatPill}>
                      <Text style={styles.mostVisitedStatValue}>
                        👥 {stats.mostVisitedService.visitCount.toLocaleString('vi-VN')} lượt khách đến
                      </Text>
                    </View>
                    <View style={styles.mostVisitedStatPill}>
                      <Text style={styles.mostVisitedStatValue}>
                        📊 Chiếm {stats.mostVisitedService.visitorSharePercent}% tổng khách toàn TP
                      </Text>
                    </View>
                    <View style={styles.mostVisitedStatPill}>
                      <Text style={styles.mostVisitedStatValue}>
                        ★ {stats.mostVisitedService.rating.toFixed(1)} ({stats.mostVisitedService.reviewCount} đánh giá)
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.mostVisitedActions}>
                  <TouchableOpacity
                    style={styles.primaryActionBtn}
                    onPress={() => navigateToDetail(stats.mostVisitedService!.id)}
                  >
                    <Text style={styles.primaryActionBtnText}>Xem chi tiết ➔</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryActionBtn}
                    onPress={() => handleAddVisitor(stats.mostVisitedService!.id, 50)}
                  >
                    <Text style={styles.secondaryActionBtnText}>+50 khách đoàn</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* TWO-COLUMN ANALYTICS GRID */}
            <View style={styles.twoColGrid}>
              {/* LEFT COL: TOP 10 MOST VISITED PLACES */}
              <View style={[styles.colCard, { flex: 1.35 }, shadows.card]}>
                <View style={styles.sectionHeaderRow}>
                  <View>
                    <Text style={styles.sectionTitle}>
                      🔥 Bảng xếp hạng Top 10 Địa điểm đông khách nhất
                    </Text>
                    <Text style={styles.sectionSubtitle}>
                      Thống kê trực tiếp những điểm đến thu hút lượng khách tham quan lớn nhất Đà Lạt
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.viewAllLinkBtn}
                    onPress={() => setActiveTab('VISITORS_ALL')}
                  >
                    <Text style={styles.viewAllLinkText}>Xem đủ 50 địa điểm ➔</Text>
                  </TouchableOpacity>
                </View>

                <View style={{ marginTop: 12, gap: 10 }}>
                  {stats?.topVisitedServices.map((srv, index) => {
                    const widthPct = Math.max(12, Math.round((srv.visitCount / maxVisitors) * 100));
                    return (
                      <View key={srv.id} style={styles.topTenRow}>
                        <View style={styles.topTenHeader}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                            <View
                              style={[
                                styles.rankCircle,
                                index === 0 && { backgroundColor: '#D97706' },
                                index === 1 && { backgroundColor: '#475569' },
                                index === 2 && { backgroundColor: '#B45309' },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.rankCircleText,
                                  index <= 2 && { color: '#FFF' },
                                ]}
                              >
                                #{index + 1}
                              </Text>
                            </View>
                            <TouchableOpacity
                              style={{ flex: 1, marginLeft: 10 }}
                              onPress={() => navigateToDetail(srv.id)}
                            >
                              <Text style={styles.topTenName}>{srv.name}</Text>
                              <Text style={styles.topTenMeta}>
                                {srv.categoryName} • 📍 {srv.district} • ★ {srv.rating.toFixed(1)} ({srv.reviewCount} đánh giá)
                              </Text>
                            </TouchableOpacity>
                          </View>

                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={styles.topTenVisitorCount}>
                              👥 {srv.visitCount.toLocaleString('vi-VN')} lượt khách
                            </Text>
                            <Text style={styles.topTenShareText}>
                              {srv.visitorSharePercent}% tổng lượng khách
                            </Text>
                          </View>
                        </View>

                        <View style={styles.progressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              index === 0 && { backgroundColor: '#D97706' },
                              index === 1 && { backgroundColor: colors.secondary },
                              { width: `${widthPct}%` },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* RIGHT COL: CATEGORY VISITOR BREAKDOWN & TOP RATED */}
              <View style={{ flex: 1, gap: 16 }}>
                {/* Category Visitors */}
                <View style={[styles.colCard, shadows.card]}>
                  <Text style={styles.sectionTitle}>
                    📊 Thống kê Lượt khách theo Danh mục
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    Tổng hợp số lượng dịch vụ và tổng lượng khách đến từng nhóm ngành
                  </Text>
                  <View style={{ marginTop: 12, gap: 12 }}>
                    {stats?.categoryStats.map(cat => {
                      const catShare =
                        stats.totalVisitors > 0
                          ? Math.round((cat.totalVisitors / stats.totalVisitors) * 100)
                          : 0;
                      return (
                        <View key={cat.categoryId}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                              {cat.categoryName} ({cat.count} điểm)
                            </Text>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.primary }}>
                              👥 {cat.totalVisitors.toLocaleString('vi-VN')} khách ({catShare}%)
                            </Text>
                          </View>
                          <View style={styles.progressTrack}>
                            <View style={[styles.progressFill, { width: `${catShare}%` }]} />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>

                {/* Top Rated */}
                <View style={[styles.colCard, shadows.card]}>
                  <Text style={styles.sectionTitle}>
                    ⭐ Top 5 Địa điểm có Điểm đánh giá cao nhất
                  </Text>
                  <View style={{ marginTop: 10, gap: 8 }}>
                    {stats?.topServices.map((srv, idx) => (
                      <TouchableOpacity
                        key={srv.id}
                        style={styles.compactTopRow}
                        onPress={() => navigateToDetail(srv.id)}
                      >
                        <Text style={styles.compactRank}>#{idx + 1}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.compactName}>{srv.name}</Text>
                          <Text style={styles.compactMeta}>
                            {srv.categoryName} • 👥 {srv.visitCount.toLocaleString('vi-VN')} khách
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.star }}>
                            ★ {srv.rating.toFixed(1)}
                          </Text>
                          <Text style={{ fontSize: 10, color: colors.textMuted }}>
                            {srv.reviewCount} đánh giá
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          </>
        )}

        {/* ================= TAB 2: ALL 50 DESTINATIONS VISITOR TABLE ================= */}
        {activeTab === 'VISITORS_ALL' && (
          <View style={[styles.colCard, shadows.card]}>
            <Text style={styles.sectionTitle}>
              📋 Bảng thống kê số lượng khách đến từng địa điểm ({filteredSpots.length}/{stats?.totalServices || 50} địa điểm)
            </Text>
            <Text style={styles.sectionSubtitle}>
              Theo dõi chính xác số lượng du khách ghé thăm từng địa điểm và cập nhật lượt khách đoàn theo thời gian thực
            </Text>

            {/* Filter & Search Toolbar */}
            <View style={styles.tableToolbar}>
              <TextInput
                style={styles.tableSearchInput}
                placeholder="🔍 Tìm kiếm theo tên địa điểm, phường/xã, danh mục..."
                placeholderTextColor={colors.textLight}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />

              <View style={styles.toolbarPills}>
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
                      styles.toolbarChip,
                      selectedCategory === cat.id && styles.toolbarChipActive,
                    ]}
                    onPress={() => setSelectedCategory(cat.id)}
                  >
                    <Text
                      style={[
                        styles.toolbarChipText,
                        selectedCategory === cat.id && styles.toolbarChipTextActive,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.toolbarPills}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>
                  Sắp xếp:
                </Text>
                {[
                  { id: 'visits_desc', label: 'Đông khách nhất ↓' },
                  { id: 'visits_asc', label: 'Ít khách nhất ↑' },
                  { id: 'rating_desc', label: 'Điểm đánh giá ★' },
                ].map(opt => (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.toolbarChip,
                      sortBy === opt.id && { backgroundColor: colors.secondary, borderColor: colors.secondary },
                    ]}
                    onPress={() => setSortBy(opt.id as any)}
                  >
                    <Text
                      style={[
                        styles.toolbarChipText,
                        sortBy === opt.id && styles.toolbarChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Table Header */}
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.thCell, { width: 45 }]}>Hạng</Text>
              <Text style={[styles.thCell, { flex: 2.2 }]}>Tên địa điểm du lịch</Text>
              <Text style={[styles.thCell, { flex: 1.3 }]}>Danh mục & Khu vực</Text>
              <Text style={[styles.thCell, { flex: 0.9, textAlign: 'center' }]}>Đánh giá</Text>
              <Text style={[styles.thCell, { flex: 1.2, textAlign: 'right' }]}>Số lượng khách đến</Text>
              <Text style={[styles.thCell, { flex: 1.2, textAlign: 'right' }]}>Cập nhật lượt khách</Text>
            </View>

            {/* Table Rows */}
            {filteredSpots.map((spot, idx) => {
              const isBusy = processingId === `visit_${spot.id}`;
              return (
                <View
                  key={spot.id}
                  style={[
                    styles.tableDataRow,
                    idx === 0 && sortBy === 'visits_desc' && { backgroundColor: '#FFFBEB' },
                  ]}
                >
                  <View style={{ width: 45, justifyContent: 'center' }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: idx < 3 ? '#D97706' : colors.textMuted,
                      }}
                    >
                      #{idx + 1}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={{ flex: 2.2, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                    onPress={() => navigateToDetail(spot.id)}
                  >
                    <Image source={{ uri: spot.image }} style={styles.tableThumb} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tableSpotName}>{spot.name}</Text>
                      <Text style={styles.tableSpotAddr} numberOfLines={1}>
                        {spot.address}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <View style={{ flex: 1.3 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary }}>
                      {spot.categoryName}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      📍 {spot.district}
                    </Text>
                  </View>

                  <View style={{ flex: 0.9, alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: colors.star }}>
                      ★ {spot.rating.toFixed(1)}
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textMuted }}>
                      ({spot.reviewCount} đánh giá)
                    </Text>
                  </View>

                  <View style={{ flex: 1.2, alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: colors.primary }}>
                      👥 {spot.visitCount.toLocaleString('vi-VN')} khách
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textMuted }}>
                      Chiếm {spot.visitorSharePercent}% toàn TP
                    </Text>
                  </View>

                  <View
                    style={{
                      flex: 1.2,
                      flexDirection: 'row',
                      justifyContent: 'flex-end',
                      gap: 6,
                    }}
                  >
                    {isBusy ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <>
                        <TouchableOpacity
                          style={styles.quickVisitBtn}
                          onPress={() => handleAddVisitor(spot.id, 1)}
                        >
                          <Text style={styles.quickVisitBtnText}>+1</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.quickVisitBtn, { backgroundColor: colors.primary }]}
                          onPress={() => handleAddVisitor(spot.id, 10)}
                        >
                          <Text style={[styles.quickVisitBtnText, { color: '#FFF' }]}>+10 khách</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* ================= TAB 3: REVIEW MODERATION QUEUE ================= */}
        {activeTab === 'REVIEWS' && (
          <View style={[styles.colCard, shadows.card]}>
            <Text style={styles.sectionTitle}>
              ⏳ Kiểm duyệt bài đánh giá của Người dùng & Khách ({pendingCount} bài chờ duyệt)
            </Text>
            <Text style={styles.sectionSubtitle}>
              Lúc đầu bài đánh giá mới chỉ hiển thị cho chính người đăng. Sau khi Admin bấm "✓ Duyệt hiển thị" (có hiệu ứng delay xử lý), bài đánh giá mới hiển thị cho tất cả các user khác.
            </Text>

            <View style={[styles.toolbarPills, { marginTop: 12, marginBottom: 12 }]}>
              {[
                { id: 'ALL', label: `Tất cả (${reviews.length})` },
                { id: 'PENDING', label: `⏳ Chờ duyệt (${pendingCount})` },
                {
                  id: 'APPROVED',
                  label: `✅ Đã duyệt (${reviews.filter(r => r.status === 'approved').length})`,
                },
                {
                  id: 'HIDDEN',
                  label: `🚫 Đã ẩn (${reviews.filter(r => r.status === 'hidden').length})`,
                },
              ].map(tab => (
                <TouchableOpacity
                  key={tab.id}
                  style={[
                    styles.toolbarChip,
                    reviewFilter === tab.id && styles.toolbarChipActive,
                  ]}
                  onPress={() => setReviewFilter(tab.id as any)}
                >
                  <Text
                    style={[
                      styles.toolbarChipText,
                      reviewFilter === tab.id && styles.toolbarChipTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ gap: 10 }}>
              {filteredReviews.map(item => {
                const isPending = item.status === 'pending';
                const isHidden = item.status === 'hidden';
                const isBusy = processingId === item.id;

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.webReviewRow,
                      isPending && {
                        backgroundColor: '#FFFBEB',
                        borderColor: '#F59E0B',
                        borderWidth: 1.5,
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                          👤 {item.userName}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                          • 📍 {item.serviceName}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.star }}>
                          • ★ {item.rating}/5
                        </Text>
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 6,
                            backgroundColor: isPending
                              ? '#FEF3C7'
                              : isHidden
                                ? colors.dangerLight
                                : colors.successLight,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '800',
                              color: isPending
                                ? '#B45309'
                                : isHidden
                                  ? colors.danger
                                  : colors.success,
                            }}
                          >
                            {isPending
                              ? '⏳ CHỜ DUYỆT (CHỈ NGƯỜI ĐĂNG THẤY)'
                              : isHidden
                                ? '🚫 ĐÃ ẨN'
                                : '✅ ĐÃ DUYỆT CÔNG KHAI'}
                          </Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 13, color: colors.text, marginTop: 6 }}>
                        "{item.comment}"
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {isBusy ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <ActivityIndicator size="small" color={colors.primary} />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                            Đang duyệt...
                          </Text>
                        </View>
                      ) : (
                        <>
                          {isPending ? (
                            <>
                              <TouchableOpacity
                                style={styles.approveWebBtn}
                                onPress={() => handleApproveReview(item)}
                              >
                                <Text style={styles.approveWebBtnText}>✓ Duyệt hiển thị</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.hideWebBtn}
                                onPress={() => handleToggleHideReview(item)}
                              >
                                <Text style={styles.hideWebBtnText}>🚫 Từ chối / Ẩn</Text>
                              </TouchableOpacity>
                            </>
                          ) : (
                            <TouchableOpacity
                              style={styles.hideWebBtn}
                              onPress={() => handleToggleHideReview(item)}
                            >
                              <Text style={styles.hideWebBtnText}>
                                {isHidden ? '✓ Duyệt hiển thị lại' : '🚫 Ẩn bài'}
                              </Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={styles.deleteWebBtn}
                            onPress={() => handleDeleteReview(item)}
                          >
                            <Text style={styles.deleteWebBtnText}>🗑️ Xóa</Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F2EE',
  },
  topNavbar: {
    backgroundColor: '#181818',
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandBadge: {
    backgroundColor: '#D97706',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  brandBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  brandSubtitle: {
    color: '#A3A3A3',
    fontSize: 11,
    marginTop: 1,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modeToggleBtn: {
    backgroundColor: '#2E2E2E',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#404040',
  },
  modeToggleBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  backAppBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  backAppBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  tabBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: colors.cardMuted,
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  tabBtnTextActive: {
    color: '#FFFFFF',
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    padding: spacing.lg,
    paddingBottom: 60,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    minWidth: 200,
    backgroundColor: '#FFFFFF',
    borderRadius: borderRadius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  kpiCardHighlight: {
    backgroundColor: '#FFFBEB',
    borderColor: '#F59E0B',
    borderWidth: 1.5,
  },
  kpiCardPending: {
    backgroundColor: '#FFFDF5',
    borderColor: '#F59E0B',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  kpiBigValue: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.primary,
    marginVertical: 4,
  },
  kpiSub: {
    fontSize: 11,
    color: colors.textMuted,
  },
  mostVisitedBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: borderRadius.lg,
    padding: 16,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  mostVisitedImg: {
    width: 120,
    height: 100,
    borderRadius: borderRadius.md,
  },
  mostVisitedInfo: {
    flex: 1,
    minWidth: 240,
  },
  mostVisitedTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  goldBadge: {
    backgroundColor: '#D97706',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  goldBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '900',
  },
  mostVisitedCategory: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  mostVisitedTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.text,
  },
  mostVisitedAddress: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  mostVisitedStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  mostVisitedStatPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  mostVisitedStatValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B45309',
  },
  mostVisitedActions: {
    gap: 8,
  },
  primaryActionBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 6,
    alignItems: 'center',
  },
  primaryActionBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    backgroundColor: colors.cardMuted,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryActionBtnText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  twoColGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  colCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: borderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderLight,
    minWidth: 300,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  viewAllLinkBtn: {
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  viewAllLinkText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  topTenRow: {
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  topTenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  rankCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.cardMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankCircleText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.text,
  },
  topTenName: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
  },
  topTenMeta: {
    fontSize: 11,
    color: colors.textMuted,
  },
  topTenVisitorCount: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.primary,
  },
  topTenShareText: {
    fontSize: 10,
    color: colors.textMuted,
  },
  progressTrack: {
    height: 7,
    backgroundColor: colors.borderLight,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  compactTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: 10,
  },
  compactRank: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.secondary,
    width: 24,
  },
  compactName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  compactMeta: {
    fontSize: 11,
    color: colors.textMuted,
  },
  tableToolbar: {
    marginVertical: 12,
    gap: 8,
  },
  tableSearchInput: {
    height: 40,
    backgroundColor: colors.background,
    borderRadius: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 13,
    color: colors.text,
  },
  toolbarPills: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  toolbarChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: colors.cardMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toolbarChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  toolbarChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  toolbarChipTextActive: {
    color: '#FFF',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardMuted,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thCell: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.text,
  },
  tableDataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  tableThumb: {
    width: 42,
    height: 42,
    borderRadius: 6,
  },
  tableSpotName: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
  },
  tableSpotAddr: {
    fontSize: 11,
    color: colors.textMuted,
  },
  quickVisitBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: colors.cardMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickVisitBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.text,
  },
  webReviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    padding: 12,
    backgroundColor: colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  approveWebBtn: {
    backgroundColor: colors.success,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  approveWebBtnText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  hideWebBtn: {
    backgroundColor: colors.cardMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hideWebBtnText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  deleteWebBtn: {
    backgroundColor: colors.dangerLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  deleteWebBtnText: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: '800',
  },
});
