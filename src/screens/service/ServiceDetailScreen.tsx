/**
 * Service Detail Screen (Assigned to: Bình - Trang chủ & Danh sách dịch vụ)
 * Rich detail presentation of a Dalat tourism spot with photos, hours, prices, map & reviews.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import { borderRadius, shadows, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useLanguage } from '../../context/LanguageContext';
import { useTourism } from '../../context/TourismContext';
import { useAuth } from '../../context/AuthContext';
import { RatingStars } from '../../components/RatingStars';
import { ServiceCard } from '../../components/ServiceCard';
import { AdBanner } from '../../components/AdBanner';
import { Review } from '../../types';
import { isSameServiceId, tourismService } from '../../services/tourismService';

interface ServiceDetailScreenProps {
  serviceId?: string;
}

export const ServiceDetailScreen: React.FC<ServiceDetailScreenProps> = ({ serviceId }) => {
  const { t, language } = useLanguage();
  const { currentUser } = useAuth();
  const {
    services,
    categories,
    goBack,
    isFavorite,
    toggleFavorite,
    navigateToReviews,
    navigate,
    currentScreen,
    recordServiceVisit,
  } = useTourism();

  const id = serviceId || currentScreen.serviceId;
  const service = services.find(s => isSameServiceId(s.id, id));
  const favorited = service ? isFavorite(service.id) : false;

  const matchedCat = categories?.find(c => c.id === service?.categoryId);
  const displayCategoryName = matchedCat
    ? (language === 'vi' ? matchedCat.nameVi : matchedCat.name)
    : (service?.categoryName || (language === 'vi' ? 'Dịch vụ Đà Lạt' : 'Dalat Service'));

  const [reviews, setReviews] = useState<Review[]>([]);
  const [checkedIn, setCheckedIn] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const approvedReviews = reviews.filter(r => r.status === 'approved');
  const displayRating = approvedReviews.length > 0
    ? Number((approvedReviews.reduce((sum, r) => sum + r.rating, 0) / approvedReviews.length).toFixed(1))
    : (service?.rating || 0);
  const displayReviewCount = approvedReviews.length > 0 ? approvedReviews.length : (service?.reviewCount || 0);
  const displayVisitCount = service?.visitCount || 2500;

  const relatedServices = useMemo(() => {
    if (!service) return [];
    const candidates = services.filter(
      s => s.categoryId === service.categoryId && !isSameServiceId(s.id, service.id)
    );
    const shuffled = [...candidates];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    return shuffled.slice(0, 3);
  }, [services, service]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    setCheckedIn(false);
    if (id) {
      tourismService.getReviewsForService(id, currentUser?.id).then(setReviews);
    }
  }, [id, currentUser?.id]);

  if (!service) {
    return (
      <View style={styles.errorCenter}>
        <Text style={styles.errorTitle}>
          {language === 'vi' ? 'Không tìm thấy dịch vụ' : 'Service not found'}
        </Text>
        <TouchableOpacity style={styles.backBtnError} onPress={goBack}>
          <Text style={styles.backBtnErrorText}>
            {language === 'vi' ? 'Quay lại' : 'Go back'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleCall = () => {
    if (service.phone) {
      Linking.openURL(`tel:${service.phone}`).catch(() => {
        Alert.alert(
          language === 'vi' ? 'Liên hệ' : 'Contact',
          `${language === 'vi' ? 'Số điện thoại' : 'Phone'}: ${service.phone}`
        );
      });
    }
  };

  // Xác định link Trang chủ chính thức (Cổng du lịch Lâm Đồng visitlamdong.vn hoặc website riêng)
  // Tính trực tiếp (không dùng hook) vì nằm sau lệnh return sớm khi chưa có service
  const officialWebsiteUrl = (() => {
    const raw = (service.website || '').trim();
    if (raw && !raw.includes('maps.google.com') && !raw.includes('google.com/maps')) {
      return raw;
    }
    const officialMap: Record<string, string> = {
      SRV_06_THIEN_VIEN_TRUC_LAM: 'https://visitlamdong.vn/vi/thienvientruclam',
      SRV_09_THAC_DATANLA: 'https://datanla.net',
      SRV_11_LANGBIANG: 'https://visitlamdong.vn/vi/langbiang',
      SRV_12_DOI_CHE_CAU_DAT: 'https://caudatfarm.com',
      SRV_16_TUI_MO_TO: 'https://visitlamdong.vn',
      SRV_19_LULULOLA_COFFEE: 'https://lululola.com',
      SRV_20_MAY_LANG_THANG: 'https://maylangthang.com.vn',
      SRV_41_DALAT_PALACE: 'https://dalatpalace.vn',
      SRV_42_ANA_MANDARA: 'https://anamandara-resort.com',
      SRV_43_TERRACOTTA_RESORT: 'https://terracottaresort.com',
      SRV_44_SWISS_BELRESORT: 'https://www.swiss-belhotel.com',
      SRV_45_MERCURE_DALAT: 'https://mercuredalatresort.com',
      SRV_46_HOTEL_COLLINE: 'https://hotelcolline.com',
    };
    return officialMap[service.id] || 'https://visitlamdong.vn';
  })();

  // Link mở Google Maps dẫn đường chuẩn xác theo tọa độ GPS
  const googleMapsGpsUrl = `https://www.google.com/maps/search/?api=1&query=${service.latitude},${service.longitude}`;

  const mainImage =
    service.images && service.images.length > 0
      ? service.images[0]
      : 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80';

  return (
    <View style={styles.container}>
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false}>
        {/* Hero Image Section with Back & Favorite overlays */}
        <View style={styles.heroWrapper}>
          <Image source={{ uri: mainImage }} style={styles.heroImage} resizeMode="cover" />

          {/* Top Floating Buttons */}
          <View style={styles.heroTopActions}>
            <TouchableOpacity style={styles.circleBtn} onPress={goBack} activeOpacity={0.8}>
              <Text style={styles.circleIcon}>←</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.circleBtn, favorited && styles.circleBtnActive]}
              onPress={() => toggleFavorite(service.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.heartIcon, favorited && styles.heartIconActive]}>
                {favorited ? '♥' : '♡'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Content Container */}
        <View style={styles.contentCard}>
          {/* Category Pill & Distance */}
          <View style={styles.tagRow}>
            <Text style={styles.categoryPill}>
              {displayCategoryName}
            </Text>
            <Text style={styles.distanceBadge}>
              📍 {language === 'vi' ? `Cách Chợ Đà Lạt ${service.distanceKm} km` : `${service.distanceKm} km from Dalat Market`}
            </Text>
          </View>

          {/* Title */}
          <Text style={styles.title}>{service.name}</Text>

          {/* Rating, Reviews & Visitor Count */}
          <View style={[styles.ratingRow, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              onPress={() => navigateToReviews(service.id)}
              activeOpacity={0.7}
            >
              <RatingStars rating={displayRating} size={18} showScore />
              <Text style={styles.reviewCountLink}>
                • {displayReviewCount} {t('customerReviews')} →
              </Text>
            </TouchableOpacity>

            <View
              style={{
                backgroundColor: colors.primaryMuted,
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 6,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                👥 {displayVisitCount.toLocaleString('vi-VN')} {language === 'vi' ? 'lượt khách' : 'visitors'}
              </Text>
            </View>
          </View>

          {/* Interactive Check-in Action */}
          <TouchableOpacity
            style={{
              backgroundColor: checkedIn ? colors.successLight : colors.cardMuted,
              borderColor: checkedIn ? colors.success : colors.border,
              borderWidth: 1,
              borderRadius: borderRadius.md,
              paddingVertical: 8,
              paddingHorizontal: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: spacing.md,
            }}
            onPress={async () => {
              if (!checkedIn) {
                await recordServiceVisit(service.id, 1);
                setCheckedIn(true);
              }
            }}
            activeOpacity={0.8}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: checkedIn ? colors.success : colors.text }}>
              {checkedIn
                ? language === 'vi'
                  ? '✓ Đã Check-in tại điểm đến này (+1 lượt khách thống kê)'
                  : '✓ Checked in at this destination (+1 visitor recorded)'
                : language === 'vi'
                  ? '📍 Check-in xác nhận đã đến tham quan địa điểm này'
                  : '📍 Check in to confirm your visit to this destination'}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>
              {checkedIn ? 'Đã ghi nhận' : '+ Check-in'}
            </Text>
          </TouchableOpacity>

          {/* Quick Info Grid (Price & Hours) */}
          <View style={styles.quickInfoBox}>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>{t('priceRangeLabel')}</Text>
              <Text style={styles.priceHighlight}>{service.priceDisplay}</Text>
            </View>
            <View style={styles.infoDivider} />
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>{t('openingHoursLabel')}</Text>
              <Text style={styles.infoValue}>🕒 {service.openingHours}</Text>
            </View>
          </View>

          {/* Address & Call Button */}
          <View style={styles.addressBox}>
            <View style={styles.addressLeft}>
              <Text style={styles.addressTitle}>{t('addressLabel')}:</Text>
              <Text style={styles.addressText}>{service.address}</Text>
              <Text style={styles.districtText}>
                {language === 'vi' ? 'Khu vực' : 'District'}: {service.district}
              </Text>
            </View>
            <TouchableOpacity style={styles.callBtn} onPress={handleCall} activeOpacity={0.8}>
              <Text style={styles.callIcon}>📞</Text>
              <Text style={styles.callText}>{t('callContact')}</Text>
            </TouchableOpacity>
          </View>

          {/* Official Website / Tourism Portal Button */}
          <TouchableOpacity
            style={[
              styles.mapShortcut,
              {
                marginBottom: 10,
                borderColor: '#C5D7F2',
                backgroundColor: '#F0F5FF',
              },
            ]}
            onPress={() => Linking.openURL(officialWebsiteUrl)}
            activeOpacity={0.85}
          >
            <Text style={styles.mapShortcutIcon}>🌐</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.mapShortcutTitle, { color: '#1E3A8A', fontWeight: '700' }]}>
                {language === 'vi' ? 'Trang chủ chính thức' : 'Official Website'}
              </Text>
              <Text style={[styles.mapShortcutCoords, { color: '#2563EB' }]} numberOfLines={1}>
                {officialWebsiteUrl.replace(/^https?:\/\//, '')} • {language === 'vi' ? 'Cổng thông tin & Website' : 'Portal & Official Info'}
              </Text>
            </View>
            <Text style={[styles.mapShortcutArrow, { color: '#1E3A8A' }]}>↗</Text>
          </TouchableOpacity>

          {/* Direct Google Maps Navigation by GPS Coordinates */}
          <TouchableOpacity
            style={[
              styles.mapShortcut,
              {
                marginBottom: 10,
                borderColor: '#D1E7DD',
                backgroundColor: '#F0F9F5',
              },
            ]}
            onPress={() => Linking.openURL(googleMapsGpsUrl)}
            activeOpacity={0.85}
          >
            <Text style={styles.mapShortcutIcon}>📍</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.mapShortcutTitle, { color: '#0F5132', fontWeight: '700' }]}>
                {language === 'vi' ? 'Mở Google Maps (Dẫn đường GPS)' : 'Open Google Maps (GPS Navigation)'}
              </Text>
              <Text style={[styles.mapShortcutCoords, { color: '#198754' }]} numberOfLines={1}>
                GPS: {service.latitude}, {service.longitude} • {service.address}
              </Text>
            </View>
            <Text style={[styles.mapShortcutArrow, { color: '#0F5132' }]}>↗</Text>
          </TouchableOpacity>

          {/* Location Map Shortcut (Minh Anh) */}
          <TouchableOpacity
            style={styles.mapShortcut}
            onPress={() => navigate('LOCATION_MAP', { serviceId: service.id })}
            activeOpacity={0.85}
          >
            <Text style={styles.mapShortcutIcon}>🗺️</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.mapShortcutTitle}>
                {language === 'vi' ? 'Xem vị trí trên bản đồ Đà Lạt' : 'View on Dalat Map'}
              </Text>
              <Text style={styles.mapShortcutCoords}>
                {language === 'vi'
                  ? `Tọa độ: ${service.latitude}, ${service.longitude} (Cách Chợ Đà Lạt ${service.distanceKm} km)`
                  : `Coords: ${service.latitude}, ${service.longitude} (${service.distanceKm} km from Dalat Market)`}
              </Text>
            </View>
            <Text style={styles.mapShortcutArrow}>➔</Text>
          </TouchableOpacity>

          {/* Description */}
          <Text style={styles.sectionHeading}>{t('aboutTab')}</Text>
          <Text style={styles.descriptionText}>{service.description}</Text>

          {/* Tags */}
          <View style={styles.tagsRow}>
            {service.tags.map((tag, i) => (
              <View key={i} style={styles.tagBadge}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
          </View>

          {/* Reviews Preview (Minh Anh) */}
          <View style={styles.reviewsHeader}>
            <Text style={styles.sectionHeading}>{t('customerReviews')}</Text>
            <TouchableOpacity onPress={() => navigateToReviews(service.id)}>
              <Text style={styles.viewAllReviewsText}>{t('viewAll')} →</Text>
            </TouchableOpacity>
          </View>

          {reviews.length > 0 ? (
            <View
              style={[
                styles.reviewCardPreview,
                reviews[0].status === 'pending' && {
                  backgroundColor: '#FFFBEB',
                  borderColor: '#F59E0B',
                },
              ]}
            >
              {reviews[0].status === 'pending' && (
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#B45309', marginBottom: 4 }}>
                  {language === 'vi'
                    ? '⏳ Đang chờ Admin duyệt (Chỉ mình bạn nhìn thấy)'
                    : '⏳ Pending Admin Approval (Only visible to you)'}
                </Text>
              )}
              <View style={styles.reviewAuthorRow}>
                {reviews[0].userAvatar && reviews[0].userId !== 'USR_ADMIN' ? (
                  <Image
                    source={{ uri: reviews[0].userAvatar }}
                    style={styles.reviewAvatar}
                  />
                ) : (
                  <View style={styles.reviewDefaultAvatar}>
                    <Text style={{ fontSize: 15 }}>👤</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.reviewAuthorName}>{reviews[0].userName}</Text>
                  <RatingStars rating={reviews[0].rating} size={12} />
                </View>
              </View>
              <Text style={styles.reviewCommentPreview} numberOfLines={3}>
                "{reviews[0].comment}"
              </Text>
            </View>
          ) : (
            <Text style={styles.noReviewsText}>{t('noReviewsYet')}</Text>
          )}

          {/* Add Review Trigger */}
          <TouchableOpacity
            style={styles.writeReviewBtn}
            onPress={() => navigateToReviews(service.id)}
            activeOpacity={0.8}
          >
            <Text style={styles.writeReviewText}>✍️ {t('writeReview')}</Text>
          </TouchableOpacity>

          {/* AdMob Contextual Banner */}
          <AdBanner placement="detail" />

          {/* Related Destinations */}
          {relatedServices.length > 0 && (
            <View style={styles.relatedSection}>
              <Text style={styles.sectionHeading}>{t('relatedPlaces')}</Text>
              {relatedServices.map(item => (
                <ServiceCard key={item.id} service={item} layout="list" />
              ))}
            </View>
          )}

          <View style={{ height: spacing.xxl }} />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  errorCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
  },
  backBtnError: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
  },
  backBtnErrorText: {
    color: '#FFF',
    fontWeight: '700',
  },
  heroWrapper: {
    width: '100%',
    height: 250,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroTopActions: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.subtle,
  },
  circleBtnActive: {
    backgroundColor: '#FFF',
  },
  circleIcon: {
    fontSize: 20,
    color: colors.primary,
    fontWeight: '700',
  },
  heartIcon: {
    fontSize: 20,
    color: colors.textLight,
  },
  heartIconActive: {
    color: colors.secondary,
  },
  contentCard: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -20,
    padding: spacing.lg,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.xs,
  },
  categoryPill: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  distanceBadge: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
  },
  title: {
    fontFamily: typography.fontEditorial, // Times New Roman
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginVertical: 4,
    letterSpacing: 0.5,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: 6,
  },
  reviewCountLink: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
  },
  quickInfoBox: {
    flexDirection: 'row',
    backgroundColor: colors.cardMuted,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  infoCol: {
    flex: 1,
  },
  infoDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.sm,
  },
  infoLabel: {
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: 2,
  },
  priceHighlight: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.secondary,
  },
  infoValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  addressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    marginBottom: spacing.md,
  },
  addressLeft: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  addressTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  addressText: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  districtText: {
    fontSize: 11,
    color: colors.primaryLight,
    fontWeight: '600',
    marginTop: 2,
  },
  callBtn: {
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  callIcon: {
    fontSize: 16,
  },
  callText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 2,
  },
  mapShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    gap: 10,
  },
  mapShortcutIcon: {
    fontSize: 22,
  },
  mapShortcutTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  mapShortcutCoords: {
    fontSize: 11,
    color: colors.primaryLight,
    marginTop: 1,
  },
  mapShortcutArrow: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '800',
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  descriptionText: {
    fontSize: 13,
    color: colors.text,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: spacing.lg,
  },
  tagBadge: {
    backgroundColor: colors.cardMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tagText: {
    fontSize: 11,
    color: colors.primaryLight,
    fontWeight: '600',
  },
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  viewAllReviewsText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  reviewCardPreview: {
    backgroundColor: colors.cardMuted,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  reviewAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  reviewAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  reviewDefaultAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  reviewAuthorName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  reviewCommentPreview: {
    fontSize: 12,
    color: colors.textMuted,
    fontStyle: 'italic',
    lineHeight: 16,
  },
  noReviewsText: {
    fontSize: 12,
    color: colors.textLight,
    fontStyle: 'italic',
    marginBottom: spacing.sm,
  },
  writeReviewBtn: {
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  writeReviewText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  relatedSection: {
    marginTop: spacing.md,
  },
});
