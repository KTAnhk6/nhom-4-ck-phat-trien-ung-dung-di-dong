/**
 * Add Review Modal (Assigned to: Minh Anh - Đánh giá & tương tác người dùng)
 * Interactive star selection, comment input, and review submission.
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import { borderRadius, shadows, spacing } from '../../theme/spacing';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useTourism } from '../../context/TourismContext';
import { RatingStars } from '../../components/RatingStars';

interface AddReviewModalProps {
  visible: boolean;
  serviceId: string;
  serviceName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const AddReviewModal: React.FC<AddReviewModalProps> = ({
  visible,
  serviceId,
  serviceName,
  onClose,
  onSuccess,
}) => {
  const { t, language } = useLanguage();
  const { currentUser, isGuest } = useAuth();
  const { addReview, navigate } = useTourism();

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [guestName, setGuestName] = useState(
    currentUser?.fullName && currentUser.fullName !== 'Khách'
      ? currentUser.fullName
      : 'Khách Du Lịch'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!comment.trim()) {
      Alert.alert(
        language === 'vi' ? 'Thông báo' : 'Notice',
        language === 'vi' ? 'Vui lòng nhập nội dung đánh giá của bạn' : 'Please enter your review content'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      // Hiệu ứng delay gửi bài đánh giá lên hàng đợi kiểm duyệt của Admin
      await new Promise<void>(resolve => setTimeout(() => resolve(), 650));

      const displayAuthorName =
        isGuest || currentUser?.role === 'guest'
          ? guestName.trim() || (language === 'vi' ? 'Khách Du Lịch' : 'Tourist Guest')
          : currentUser?.fullName || (language === 'vi' ? 'Du Khách' : 'Tourist');

      await addReview({
        serviceId,
        serviceName,
        userId: currentUser?.id || 'USR_GUEST',
        userName: displayAuthorName,
        userAvatar:
          currentUser?.avatar ||
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
        rating,
        comment: comment.trim(),
      });
      setComment('');
      setRating(5);
      Alert.alert(
        language === 'vi' ? '⏳ Đã gửi (Chờ Admin duyệt)' : '⏳ Submitted (Pending Admin Approval)',
        language === 'vi'
          ? 'Bài đánh giá của bạn đã được ghi nhận! Hiện tại chỉ mình bạn nhìn thấy đánh giá này. Sau khi Admin phê duyệt, đánh giá sẽ hiển thị công khai cho tất cả mọi người.'
          : 'Your review has been recorded! Currently only you can see this review. Once approved by Admin, it will be publicly visible to all other users.'
      );
      onSuccess();
    } catch (e) {
      Alert.alert(
        language === 'vi' ? 'Lỗi' : 'Error',
        language === 'vi' ? 'Không thể gửi đánh giá, vui lòng thử lại' : 'Could not submit review, please try again'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, shadows.floating]}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{t('writeReview')}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.serviceNameText}>{serviceName}</Text>

          {/* Moderation Policy Banner */}
          <View style={{ backgroundColor: '#FDF4E7', padding: 10, borderRadius: 6, marginBottom: 12, borderWidth: 1, borderColor: '#F59E0B' }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#B45309', marginBottom: 2 }}>
              {language === 'vi' ? '⏳ CƠ CHẾ KIỂM DUYỆT ĐÁNH GIÁ CỦA ADMIN' : '⏳ ADMIN REVIEW MODERATION POLICY'}
            </Text>
            <Text style={{ fontSize: 11, color: colors.text, lineHeight: 15 }}>
              {language === 'vi'
                ? 'Lúc đầu chỉ mình bạn nhìn thấy bài đánh giá vừa đăng. Sau khi Quản trị viên (Admin) phê duyệt, bài đánh giá mới hiển thị công khai tới tất cả người dùng khác.'
                : 'Initially, only you can see your submitted review. Once approved by the Administrator, it will become visible to all other users.'}
            </Text>
          </View>

          {(isGuest || currentUser?.role === 'guest') && (
            <View style={{ marginBottom: 10 }}>
              <Text style={styles.commentLabel}>
                {language === 'vi' ? 'Tên hiển thị của bạn (Tài khoản Khách):' : 'Your display name (Guest):'}
              </Text>
              <TextInput
                style={[styles.commentInput, { height: 40, marginBottom: 4, paddingVertical: 8 }]}
                placeholder={language === 'vi' ? 'Nhập tên của bạn...' : 'Enter your name...'}
                placeholderTextColor={colors.textLight}
                value={guestName}
                onChangeText={setGuestName}
              />
            </View>
          )}

          {/* Star Rating Picker */}
          <View style={styles.starSection}>
            <Text style={styles.starLabel}>{t('ratingLabel')}:</Text>
            <RatingStars
              rating={rating}
              size={32}
              interactive
              onRatingChange={setRating}
            />
            <Text style={styles.starScoreHint}>
              {rating === 5 && (language === 'vi' ? 'Tuyệt vời (5 sao)' : 'Excellent (5 stars)')}
              {rating === 4 && (language === 'vi' ? 'Rất tốt (4 sao)' : 'Very Good (4 stars)')}
              {rating === 3 && (language === 'vi' ? 'Bình thường (3 sao)' : 'Average (3 stars)')}
              {rating === 2 && (language === 'vi' ? 'Chưa hài lòng (2 sao)' : 'Poor (2 stars)')}
              {rating === 1 && (language === 'vi' ? 'Rất tệ (1 sao)' : 'Terrible (1 star)')}
            </Text>
          </View>

          {/* Comment Input */}
          <Text style={styles.commentLabel}>
            {language === 'vi' ? 'Nhận xét của bạn:' : 'Your review:'}
          </Text>
          <TextInput
            style={styles.commentInput}
            placeholder={t('yourComment')}
            placeholderTextColor={colors.textLight}
            value={comment}
            onChangeText={setComment}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />

          {/* Action Buttons */}
          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>{t('cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, isSubmitting && { opacity: 0.75 }]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator size="small" color="#FFF" />
                  <Text style={styles.submitText}>
                    {language === 'vi' ? 'Đang gửi chờ duyệt...' : 'Submitting...'}
                  </Text>
                </View>
              ) : (
                <Text style={styles.submitText}>{t('submitReview')}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    padding: spacing.md,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.cardMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeIcon: {
    fontSize: 14,
    color: colors.textMuted,
  },
  serviceNameText: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  starSection: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    backgroundColor: colors.cardMuted,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  starLabel: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 6,
  },
  starScoreHint: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.star,
    marginTop: 6,
  },
  commentLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 6,
  },
  commentInput: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    height: 100,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 13,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  btnRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cardMuted,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  submitBtn: {
    flex: 2,
    height: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFF',
  },
});
