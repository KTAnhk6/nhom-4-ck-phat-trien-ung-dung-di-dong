/**
 * Admin Dashboard Screen (Assigned to: Việt - Admin)
 * System overview metrics, navigation hub for all administrative operations.
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import { borderRadius, shadows, spacing } from '../../theme/spacing';
import { useLanguage } from '../../context/LanguageContext';
import { useTourism } from '../../context/TourismContext';
import { useAuth } from '../../context/AuthContext';
import { AdminStatsSummary, statsService } from '../../services/statsService';
import { mockApiService } from '../../services/mockApiService';
import { API_CONFIG, ADMOB_CONFIG } from '../../config/apiConfig';
import { INITIAL_CATEGORIES, INITIAL_SERVICES } from '../../data/dalatData';

export const AdminDashboardScreen: React.FC = () => {
  const { t, language } = useLanguage();
  const { navigate, goBack, refreshData } = useTourism();
  const { currentUser } = useAuth();

  const [stats, setStats] = useState<AdminStatsSummary | null>(null);
  const [isTestingApi, setIsTestingApi] = useState<boolean>(false);
  const [apiStatus, setApiStatus] = useState<'idle' | 'connected' | 'fallback'>('idle');
  const [apiMessage, setApiMessage] = useState<string>('');
  const [isSeeding, setIsSeeding] = useState<boolean>(false);

  useEffect(() => {
    statsService.getDashboardSummary().then(setStats);
  }, []);

  const handleTestConnection = async () => {
    setIsTestingApi(true);
    const result = await mockApiService.checkConnection();
    setIsTestingApi(false);
    if (result.connected) {
      setApiStatus('connected');
      setApiMessage(result.message);
      Alert.alert('Thành công', result.message);
    } else {
      setApiStatus('fallback');
      setApiMessage(result.message);
      Alert.alert(
        'Chế độ dự phòng (Fallback)',
        `${result.message}\n\nỨng dụng vẫn chạy mượt mà bằng cơ sở dữ liệu nội bộ (Local Storage). Sau khi bạn bấm Clone trên web MockAPI, dữ liệu sẽ tự động đồng bộ!`
      );
    }
  };

  const handleSeedData = async () => {
    Alert.alert(
      'Đẩy dữ liệu mẫu lên MockAPI',
      `Thao tác này sẽ tải ${INITIAL_SERVICES.length} điểm du lịch và ${INITIAL_CATEGORIES.length} danh mục mẫu lên MockAPI. Bạn có chắc chắn không?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đồng bộ ngay',
          onPress: async () => {
            setIsSeeding(true);
            try {
              const res = await mockApiService.seedInitialData(INITIAL_SERVICES, INITIAL_CATEGORIES);
              setIsSeeding(false);
              await refreshData();
              Alert.alert(
                'Hoàn tất đồng bộ',
                `Đã tải lên MockAPI:\n- ${res.servicesUploaded} dịch vụ\n- ${res.categoriesUploaded} danh mục!`
              );
            } catch (err: any) {
              setIsSeeding(false);
              Alert.alert('Lỗi đồng bộ', err.message || 'Không thể đồng bộ');
            }
          },
        },
      ]
    );
  };

  const adminModules = [
    {
      id: 'ADMIN_SERVICES',
      title: t('manageServices'),
      desc: language === 'vi' ? 'Thêm, sửa, xóa các điểm đến, cà phê, homestay' : 'Add, edit, delete attractions, cafes, homestays',
      icon: '🌲',
      color: colors.primary,
      count: stats?.totalServices || 0,
    },
    {
      id: 'ADMIN_CATEGORIES',
      title: t('manageCategories'),
      desc: language === 'vi' ? 'Quản lý 5 danh mục chính và kiểm tra ràng buộc' : 'Manage 5 main categories and check constraints',
      icon: '📁',
      color: colors.accent,
      count: stats?.totalCategories || 0,
    },
    {
      id: 'ADMIN_USERS',
      title: t('manageUsers'),
      desc: language === 'vi' ? 'Danh sách thành viên, khóa/mở khóa tài khoản' : 'User list, lock/unlock accounts',
      icon: '👥',
      color: '#3B82F6',
      count: stats?.totalUsers || 0,
    },
    {
      id: 'ADMIN_REVIEWS',
      title: t('manageReviews'),
      desc: language === 'vi'
        ? `Kiểm duyệt đánh giá trước khi hiển thị (${stats?.pendingReviewsCount || 0} chờ duyệt)`
        : `Approve reviews before public display (${stats?.pendingReviewsCount || 0} pending)`,
      icon: '⭐',
      color: colors.star,
      count: stats?.pendingReviewsCount
        ? `${stats.pendingReviewsCount} chờ duyệt`
        : `${stats?.totalReviews || 0}`,
    },
    {
      id: 'ADMIN_STATS',
      title: t('adminStatistics'),
      desc: language === 'vi'
        ? 'Thống kê số lượng khách từng địa điểm, địa điểm đông khách nhất & Top điểm đến'
        : 'Visitor stats per destination, most visited place & Top destinations',
      icon: '📊',
      color: colors.secondary,
      count: `👥 ${(stats?.totalVisitors || 0).toLocaleString('vi-VN')}`,
    },
    {
      id: 'ADMIN_NOTIFICATIONS',
      title: t('broadcastNotification'),
      desc: language === 'vi' ? 'Phát sóng tin tức lễ hội, ưu đãi tới du khách' : 'Broadcast festival news and special promotions',
      icon: '📢',
      color: '#8B5CF6',
      count: 'Broadcast',
    },
  ];

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Admin Top Header */}
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={goBack}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.headerTitle}>{t('adminDashboard')}</Text>
          <Text style={styles.headerSubtitle}>
            {language === 'vi' ? 'Xin chào' : 'Hello'} {currentUser?.fullName || 'Admin'} • {language === 'vi' ? 'Phụ trách: Việt' : 'Assigned: Việt'}
          </Text>
        </View>
        <View style={styles.adminTag}>
          <Text style={styles.adminTagText}>ADMIN PORTAL</Text>
        </View>
      </View>

      {/* Overview Stat Cards Row */}
      <View style={styles.statsRow}>
        <View style={[styles.statBox, shadows.subtle]}>
          <Text style={styles.statNumber}>{stats?.totalServices || 0}</Text>
          <Text style={styles.statLabel}>{language === 'vi' ? 'Địa điểm' : 'Places'}</Text>
        </View>
        <View style={[styles.statBox, shadows.subtle]}>
          <Text style={styles.statNumber}>
            {((stats?.totalVisitors || 0) / 1000).toFixed(1)}k
          </Text>
          <Text style={styles.statLabel}>{language === 'vi' ? 'Lượt khách' : 'Visitors'}</Text>
        </View>
        <View style={[styles.statBox, shadows.subtle]}>
          <Text style={[styles.statNumber, (stats?.pendingReviewsCount || 0) > 0 && { color: '#D97706' }]}>
            {stats?.pendingReviewsCount || 0}/{stats?.totalReviews || 0}
          </Text>
          <Text style={styles.statLabel}>{language === 'vi' ? 'Chờ duyệt' : 'Pending'}</Text>
        </View>
        <View style={[styles.statBox, shadows.subtle]}>
          <Text style={[styles.statNumber, { color: colors.star }]}>
            {stats?.averageRating || 5.0}★
          </Text>
          <Text style={styles.statLabel}>{language === 'vi' ? 'Điểm TB' : 'Avg Score'}</Text>
        </View>
      </View>

      {/* Web Admin Portal Launch Banner & Most Visited Spot Quick View */}
      <TouchableOpacity
        style={{
          backgroundColor: colors.primary,
          borderRadius: borderRadius.lg,
          padding: spacing.md,
          marginBottom: spacing.md,
          borderWidth: 1,
          borderColor: colors.primaryDark,
        }}
        onPress={() => navigate('ADMIN_WEB_PORTAL')}
        activeOpacity={0.88}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ color: '#FDE68A', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 }}>
              🖥️ GIAO DIỆN QUẢN TRỊ TRÊN WEB (FULL-SCREEN DESKTOP)
            </Text>
            <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginTop: 3 }}>
              Mở Cổng Quản Trị Web Admin & Thống Kê Lượt Khách
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11, marginTop: 3, lineHeight: 16 }}>
              {stats?.mostVisitedService
                ? `🥇 Đông khách nhất: ${stats.mostVisitedService.name} (${stats.mostVisitedService.visitCount.toLocaleString('vi-VN')} khách)`
                : 'Xem biểu đồ Top địa điểm đông khách nhất, thống kê 50 địa điểm & duyệt đánh giá trên Web'}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: '#FFFFFF',
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: borderRadius.sm,
            }}
          >
            <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>
              Mở Web ➔
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Tích hợp MockAPI & AdMob Status Card */}
      <View style={[styles.integrationCard, shadows.card]}>
        <View style={styles.integrationHeader}>
          <Text style={styles.integrationTitle}>
            {language === 'vi' ? '🔗 Tích hợp MockAPI & AdMob' : '🔗 MockAPI & AdMob Integration'}
          </Text>
          <View
            style={[
              styles.statusPill,
              apiStatus === 'connected' ? styles.statusPillSuccess : styles.statusPillFallback,
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                apiStatus === 'connected' ? styles.statusTextSuccess : styles.statusTextFallback,
              ]}
            >
              {apiStatus === 'connected' ? 'MockAPI Online' : 'Local Fallback (Active)'}
            </Text>
          </View>
        </View>

        <Text style={styles.endpointLabel}>Endpoint MockAPI:</Text>
        <Text style={styles.endpointText} numberOfLines={1}>
          {API_CONFIG.MOCK_API_BASE_URL}
        </Text>

        <View style={styles.actionButtonRow}>
          <TouchableOpacity
            style={[styles.btnAction, styles.btnTest]}
            onPress={handleTestConnection}
            disabled={isTestingApi}
          >
            {isTestingApi ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Text style={styles.btnActionText}>
                {language === 'vi' ? '⚡ Kiểm tra API' : '⚡ Test API'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnAction, styles.btnSeed]}
            onPress={handleSeedData}
            disabled={isSeeding}
          >
            {isSeeding ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Text style={styles.btnActionText}>
                {language === 'vi' ? '🚀 Đẩy dữ liệu mẫu' : '🚀 Seed Mock Data'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.admobInfoRow}>
          <Text style={styles.admobInfoText}>
            📢 <Text style={{ fontWeight: '700' }}>AdMob Status:</Text>{' '}
            {ADMOB_CONFIG.IS_ENABLED ? (language === 'vi' ? 'Đang bật' : 'Enabled') : (language === 'vi' ? 'Đang tắt' : 'Disabled')} • Unit ID: Test Banner (320x50)
          </Text>
        </View>
      </View>

      {/* Admin Management Grid */}
      <Text style={styles.sectionTitle}>
        {language === 'vi' ? 'Các chức năng quản lý hệ thống' : 'System Administration Modules'}
      </Text>
      <View style={styles.grid}>
        {adminModules.map(mod => (
          <TouchableOpacity
            key={mod.id}
            style={[styles.gridCard, shadows.card]}
            onPress={() => navigate(mod.id as any)}
            activeOpacity={0.8}
          >
            <View style={styles.cardHeader}>
              <View style={[styles.iconCircle, { backgroundColor: `${mod.color}15` }]}>
                <Text style={styles.cardIcon}>{mod.icon}</Text>
              </View>
              <Text style={[styles.badgeCount, { color: mod.color }]}>
                {mod.count}
              </Text>
            </View>

            <Text style={styles.cardTitle}>{mod.title}</Text>
            <Text style={styles.cardDesc} numberOfLines={2}>
              {mod.desc}
            </Text>
            <Text style={[styles.cardLink, { color: mod.color }]}>Truy cập ➔</Text>
          </TouchableOpacity>
        ))}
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
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  headerSubtitle: {
    fontSize: 11,
    color: colors.textMuted,
  },
  adminTag: {
    backgroundColor: colors.secondary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  adminTagText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: spacing.lg,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: borderRadius.md,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  statNumber: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  statLabel: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  grid: {
    gap: 10,
  },
  gridCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardIcon: {
    fontSize: 20,
  },
  badgeCount: {
    fontSize: 12,
    fontWeight: '800',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  cardDesc: {
    fontSize: 12,
    color: colors.textMuted,
    marginVertical: 4,
    lineHeight: 16,
  },
  cardLink: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  integrationCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  integrationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  integrationTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusPillSuccess: {
    backgroundColor: '#D1FAE5',
  },
  statusPillFallback: {
    backgroundColor: '#FEF3C7',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  statusTextSuccess: {
    color: '#065F46',
  },
  statusTextFallback: {
    color: '#92400E',
  },
  endpointLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
    marginTop: 4,
  },
  endpointText: {
    fontSize: 11,
    color: colors.text,
    backgroundColor: '#F1F5F9',
    padding: 6,
    borderRadius: 6,
    marginVertical: 6,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  actionButtonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  btnAction: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnTest: {
    backgroundColor: colors.primary,
  },
  btnSeed: {
    backgroundColor: colors.accent,
  },
  btnActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  admobInfoRow: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  admobInfoText: {
    fontSize: 11,
    color: colors.textMuted,
  },
});
