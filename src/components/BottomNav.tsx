/**
 * Bottom Navigation Bar - Modern Editorial
 * Thanh tác vụ đơn màu (100% Solid Monochromatic Taskbar)
 * Sử dụng biểu tượng hình học đơn sắc hoàn toàn (không dùng emoji nhiều màu)
 * trên nền đơn màu đồng nhất.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { useLanguage } from '../context/LanguageContext';
import { useTourism } from '../context/TourismContext';
import { useAuth } from '../context/AuthContext';
import { ScreenName } from '../types';

const MonochromeIcon: React.FC<{ screen: ScreenName; color: string }> = ({ screen, color }) => {
  switch (screen) {
    case 'HOME':
      return (
        <View style={iconStyles.iconBox}>
          <View
            style={{
              width: 10,
              height: 10,
              borderTopWidth: 1.8,
              borderLeftWidth: 1.8,
              borderColor: color,
              transform: [{ rotate: '45deg' }],
              marginBottom: -5,
            }}
          />
          <View
            style={{
              width: 12,
              height: 9,
              borderWidth: 1.8,
              borderTopWidth: 0,
              borderColor: color,
              borderBottomLeftRadius: 1.5,
              borderBottomRightRadius: 1.5,
            }}
          />
        </View>
      );
    case 'SERVICE_LIST':
      return (
        <View style={[iconStyles.iconBox, { width: 15, height: 15, flexDirection: 'row', flexWrap: 'wrap', gap: 2.5 }]}>
          {[0, 1, 2, 3].map(i => (
            <View
              key={i}
              style={{
                width: 6,
                height: 6,
                borderRadius: 1.2,
                borderWidth: 1.6,
                borderColor: color,
              }}
            />
          ))}
        </View>
      );
    case 'SEARCH':
      return (
        <View style={iconStyles.iconBox}>
          <View
            style={{
              width: 11,
              height: 11,
              borderRadius: 5.5,
              borderWidth: 1.8,
              borderColor: color,
              marginRight: 3,
              marginBottom: 3,
            }}
          />
          <View
            style={{
              position: 'absolute',
              bottom: 2,
              right: 2,
              width: 6,
              height: 1.8,
              backgroundColor: color,
              transform: [{ rotate: '45deg' }],
              borderRadius: 1,
            }}
          />
        </View>
      );
    case 'CHATBOT':
      return (
        <View style={iconStyles.iconBox}>
          <View
            style={{
              width: 15,
              height: 12,
              borderRadius: 3.5,
              borderWidth: 1.8,
              borderColor: color,
              flexDirection: 'row',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 2.5,
            }}
          >
            <View style={{ width: 2, height: 2, borderRadius: 1, backgroundColor: color }} />
            <View style={{ width: 2, height: 2, borderRadius: 1, backgroundColor: color }} />
            <View style={{ width: 2, height: 2, borderRadius: 1, backgroundColor: color }} />
          </View>
        </View>
      );
    case 'PROFILE':
    default:
      return (
        <View style={iconStyles.iconBox}>
          <View
            style={{
              width: 6.5,
              height: 6.5,
              borderRadius: 3.25,
              borderWidth: 1.7,
              borderColor: color,
              marginBottom: 1.5,
            }}
          />
          <View
            style={{
              width: 13,
              height: 6,
              borderTopLeftRadius: 6.5,
              borderTopRightRadius: 6.5,
              borderWidth: 1.7,
              borderBottomWidth: 0,
              borderColor: color,
            }}
          />
        </View>
      );
  }
};

export const BottomNav: React.FC = () => {
  const { t, language } = useLanguage();
  const { currentScreen, navigate } = useTourism();
  const { isAdmin, isGuest } = useAuth();

  const getProfileLabel = () => {
    if (isAdmin) return t('navAdmin');
    if (isGuest) return language === 'vi' ? 'Khách' : 'Guest';
    return t('navProfile');
  };

  const tabs: { screen: ScreenName; label: string }[] = [
    { screen: 'HOME', label: t('navHome') },
    { screen: 'SERVICE_LIST', label: t('navServices') },
    { screen: 'SEARCH', label: t('navSearch') },
    { screen: 'CHATBOT', label: t('navChatbot') },
    { screen: 'PROFILE', label: getProfileLabel() },
  ];

  const isTabActive = (screen: ScreenName) => {
    if (currentScreen.name === screen) return true;
    if (screen === 'SERVICE_LIST' && currentScreen.name === 'SERVICE_DETAIL') return true;
    if (screen === 'PROFILE' && currentScreen.name.startsWith('ADMIN_')) return true;
    return false;
  };

  // Đơn màu hoàn toàn (Single Solid Monochrome Color)
  const MONO_BG = colors.taskbarBg; // #181818
  const MONO_FG = '#FFFFFF';

  return (
    <View style={[styles.container, { backgroundColor: MONO_BG, borderTopColor: MONO_BG }]}>
      {tabs.map(tab => {
        const active = isTabActive(tab.screen);
        return (
          <TouchableOpacity
            key={tab.screen}
            style={[styles.tabItem, { opacity: active ? 1 : 0.6 }]}
            onPress={() => navigate(tab.screen)}
            activeOpacity={0.75}
          >
            <MonochromeIcon screen={tab.screen} color={MONO_FG} />
            <Text style={[styles.tabLabel, active && styles.activeTabLabel]}>
              {tab.label}
            </Text>
            <View
              style={[
                styles.indicatorLine,
                { backgroundColor: active ? MONO_FG : 'transparent' },
              ]}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const iconStyles = StyleSheet.create({
  iconBox: {
    width: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

const styles = StyleSheet.create({
  container: {
    height: 60,
    flexDirection: 'row',
    backgroundColor: '#181818',
    borderTopWidth: 1,
    borderTopColor: '#181818',
    paddingBottom: 2,
  },
  tabItem: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 4,
  },
  tabLabel: {
    fontFamily: typography.fontSans,
    fontSize: 10,
    fontWeight: '500',
    color: '#FFFFFF',
    marginTop: 4,
    letterSpacing: 0.3,
  },
  activeTabLabel: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  indicatorLine: {
    width: 16,
    height: 2,
    borderRadius: 1,
    marginTop: 3,
  },
});
