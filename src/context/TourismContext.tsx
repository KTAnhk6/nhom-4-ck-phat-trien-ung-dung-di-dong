/**
 * Tourism Context & Navigation State Management
 * Coordinates services, search, filter, favorites, notifications, and screen transitions.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import mobileAds, {
  AdEventType,
  InterstitialAd,
  TestIds,
} from 'react-native-google-mobile-ads';
import {
  FilterOptions,
  NotificationItem,
  Review,
  SearchHistoryItem,
  ScreenName,
  ScreenState,
  ServiceCategory,
  TourismService,
} from '../types';
import { isSameServiceId, tourismService } from '../services/tourismService';
import { ADMOB_CONFIG } from '../config/apiConfig';
import { useAuth } from './AuthContext';

export const DEFAULT_FILTER: FilterOptions = {
  categoryId: 'ALL',
  minPrice: 0,
  maxPrice: 0,
  minRating: 0,
  district: 'ALL',
  sortBy: 'popular',
};

interface TourismContextType {
  // Data
  services: TourismService[];
  categories: ServiceCategory[];
  favorites: string[];
  searchHistory: SearchHistoryItem[];
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  isLoading: boolean;

  // Search & Filter
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  filter: FilterOptions;
  setFilter: React.Dispatch<React.SetStateAction<FilterOptions>>;
  resetFilter: () => void;
  filteredServices: TourismService[];

  // Navigation
  currentScreen: ScreenState;
  navigationStack: ScreenState[];
  navigate: (screen: ScreenName, params?: Partial<ScreenState>) => void;
  goBack: () => void;
  navigateToDetail: (serviceId: string) => void;
  navigateToCategory: (categoryId: string) => void;
  navigateToReviews: (serviceId: string) => void;
  navigateToSearch: (initialQuery?: string) => void;

  // Actions
  refreshData: () => Promise<void>;
  toggleFavorite: (serviceId: string) => Promise<boolean>;
  isFavorite: (serviceId: string) => boolean;
  addReview: (data: Omit<Review, 'id' | 'createdAt' | 'status'>) => Promise<Review>;
  approveReview: (reviewId: string) => Promise<void>;
  toggleReviewStatus: (reviewId: string) => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  recordServiceVisit: (serviceId: string, incrementBy?: number) => Promise<number>;
  addSearchQuery: (query: string) => Promise<void>;
  clearSearchHistory: () => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  broadcastNotification: (data: Omit<NotificationItem, 'id' | 'timestamp' | 'isRead'>) => Promise<NotificationItem>;
  addService: (data: Omit<TourismService, 'id' | 'createdAt' | 'rating' | 'reviewCount'>) => Promise<TourismService>;
  updateService: (service: TourismService) => Promise<void>;
  deleteService: (id: string) => Promise<void>;
  addCategory: (nameVi: string, nameEn: string, icon: string, description: string) => Promise<ServiceCategory>;
  deleteCategory: (id: string) => Promise<{ success: boolean; inUseCount?: number }>;

  // AdMob Interstitial Ads (Tối đa 1 lần / 3 phút khi chuyển trang)
  isInterstitialVisible: boolean;
  closeInterstitial: () => void;
  resetInterstitialCooldown: () => void;
  getCooldownRemainingSeconds: () => number;
}

const TourismContext = createContext<TourismContextType | undefined>(undefined);

export const TourismProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, isGuest, isAdmin, logout } = useAuth();
  const [services, setServices] = useState<TourismService[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filter, setFilter] = useState<FilterOptions>(DEFAULT_FILTER);
  const [filteredServices, setFilteredServices] = useState<TourismService[]>([]);

  // Navigation Stack
  const [currentScreen, setCurrentScreen] = useState<ScreenState>({ name: 'HOME' });
  const [navigationStack, setNavigationStack] = useState<ScreenState[]>([{ name: 'HOME' }]);

  // AdMob States (Theo chuẩn BinhGold24)
  const [, setAdsInitialized] = useState<boolean>(false);
  const [, setNavigationPending] = useState<boolean>(false);
  const [, setLastInterstitialTime] = useState<number>(0);
  const [isInterstitialVisible, setIsInterstitialVisible] = useState<boolean>(false);

  const interstitial = useMemo(
    () =>
      InterstitialAd.createForAdRequest(
        ADMOB_CONFIG.IS_TEST_MODE ? TestIds.INTERSTITIAL : ADMOB_CONFIG.INTERSTITIAL_ID,
        {
          requestNonPersonalizedAdsOnly: true,
        }
      ),
    []
  );

  const pendingNavigationRef = useRef<(() => void) | null>(null);
  // Tính chu kỳ từ lúc mở app để không hiện quảng cáo xen kẽ ngay lần chuyển trang đầu tiên
  const lastInterstitialShownRef = useRef<number>(Date.now());
  const interstitialLoadedRef = useRef<boolean>(false);
  const adsInitializedRef = useRef<boolean>(false);
  const retryInterstitialRef = useRef<any>(null);

  const COOLDOWN_MS = ADMOB_CONFIG.INTERSTITIAL_COOLDOWN_MS || 3 * 60 * 1000;
  const LAST_SHOWN_KEY = 'ads.lastInterstitialShownAt';

  const finishPendingNavigation = useCallback(() => {
    const pending = pendingNavigationRef.current;
    if (pending === null) return;
    pendingNavigationRef.current = null;
    setNavigationPending(false);
    setIsInterstitialVisible(false);

    // Bắt đầu chu kỳ tạm tắt quảng cáo trong 3 phút ngay sau khi người dùng bấm/đóng quảng cáo
    const closedAt = Date.now();
    lastInterstitialShownRef.current = closedAt;
    setLastInterstitialTime(closedAt);
    AsyncStorage.setItem(LAST_SHOWN_KEY, String(closedAt)).catch(() => { });

    pending();
  }, []);

  useEffect(() => {
    let active = true;

    const unsubscribeLoaded = interstitial.addAdEventListener(AdEventType.LOADED, () => {
      interstitialLoadedRef.current = true;
      if (retryInterstitialRef.current) {
        clearTimeout(retryInterstitialRef.current);
        retryInterstitialRef.current = null;
      }
    });

    const unsubscribeOpened = interstitial.addAdEventListener(AdEventType.OPENED, () => {
      const shownAt = Date.now();
      lastInterstitialShownRef.current = shownAt;
      setLastInterstitialTime(shownAt);
      AsyncStorage.setItem(LAST_SHOWN_KEY, String(shownAt)).catch(() => { });
    });

    const unsubscribeClosed = interstitial.addAdEventListener(AdEventType.CLOSED, () => {
      interstitialLoadedRef.current = false;
      finishPendingNavigation();
      interstitial.load();
    });

    const unsubscribeError = interstitial.addAdEventListener(AdEventType.ERROR, (adError: any) => {
      console.warn('Lỗi load Interstitial:', adError);
      interstitialLoadedRef.current = false;
      finishPendingNavigation();
      if (active && !retryInterstitialRef.current) {
        retryInterstitialRef.current = setTimeout(() => {
          retryInterstitialRef.current = null;
          interstitial.load();
        }, 30_000);
      }
    });

    mobileAds()
      .initialize()
      .then(async () => {
        if (!active) return;
        try {
          const savedTimestamp = Number(await AsyncStorage.getItem(LAST_SHOWN_KEY));
          if (Number.isFinite(savedTimestamp) && savedTimestamp > lastInterstitialShownRef.current) {
            lastInterstitialShownRef.current = savedTimestamp;
            setLastInterstitialTime(savedTimestamp);
          }
        } catch { }
        if (!active) return;
        adsInitializedRef.current = true;
        setAdsInitialized(true);
        interstitial.load();
      })
      .catch(() => { });

    return () => {
      active = false;
      unsubscribeLoaded();
      unsubscribeOpened();
      unsubscribeClosed();
      unsubscribeError();
      if (retryInterstitialRef.current) clearTimeout(retryInterstitialRef.current);
    };
  }, [finishPendingNavigation, interstitial]);

  const getCooldownRemainingSeconds = (): number => {
    if (lastInterstitialShownRef.current === 0) return 0;
    const elapsed = Date.now() - lastInterstitialShownRef.current;
    const remaining = COOLDOWN_MS - elapsed;
    return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
  };

  const resetInterstitialCooldown = () => {
    lastInterstitialShownRef.current = 0;
    setLastInterstitialTime(0);
    AsyncStorage.removeItem(LAST_SHOWN_KEY).catch(() => { });
  };

  const closeInterstitial = useCallback(() => {
    finishPendingNavigation();
    interstitial.load();
  }, [finishPendingNavigation, interstitial]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__closeInterstitial = closeInterstitial;
      (window as any).__resetInterstitialCooldown = resetInterstitialCooldown;
      (window as any).__setInterstitialCooldownSeconds = (seconds: number) => {
        const timestamp = Date.now() - (COOLDOWN_MS - seconds * 1000);
        lastInterstitialShownRef.current = timestamp;
        setLastInterstitialTime(timestamp);
      };
      (window as any).__getServicesCount = () => services.length;
      (window as any).__getServices = () => services;
    }
  }, [closeInterstitial, services, COOLDOWN_MS]);

  // Hàm kiểm tra và kích hoạt Interstitial Ads khi ấn nút chuyển trang (Chu kỳ: tắt tạm thời trong 3 phút sau khi xem quảng cáo)
  const executeWithInterstitialCheck = (targetScreen: ScreenName, executeAction: () => void) => {
    // Tài khoản Admin không bao giờ phải xem quảng cáo
    if (isAdmin || currentUser?.role === 'admin') {
      executeAction();
      return;
    }

    // Không bao giờ chặn hoặc hiện quảng cáo khi chuyển sang các trang đăng nhập/đăng ký
    if (targetScreen === 'LOGIN' || targetScreen === 'REGISTER' || targetScreen === 'FORGOT_PASSWORD') {
      executeAction();
      return;
    }

    // Nếu chuyển sang chính trang hiện tại
    if (currentScreen.name === targetScreen) {
      executeAction();
      return;
    }

    // Nếu đang trong quá trình hiển thị quảng cáo chờ tắt -> bỏ qua tránh click dồn
    if (pendingNavigationRef.current !== null) {
      return;
    }

    // Nếu tắt quảng cáo AdMob trong config hoặc có cờ chụp ảnh màn hình báo cáo
    if (!ADMOB_CONFIG.IS_ENABLED || (typeof window !== 'undefined' && (window as any).__DISABLE_ADS__)) {
      executeAction();
      return;
    }

    const now = Date.now();
    const cooldownFinished =
      lastInterstitialShownRef.current === 0 ||
      now - lastInterstitialShownRef.current >= COOLDOWN_MS;

    // Nếu chưa đủ 3 phút kể từ lần hiện trước -> chuyển trang ngay không hiện quảng cáo
    if (!cooldownFinished) {
      executeAction();
      return;
    }

    // 1. Đã qua 3 phút: Lưu lại hành động chuyển trang và bật hiển thị quảng cáo xen kẽ
    pendingNavigationRef.current = executeAction;
    setNavigationPending(true);
    setIsInterstitialVisible(true);

    const shownAt = Date.now();
    lastInterstitialShownRef.current = shownAt;
    setLastInterstitialTime(shownAt);
    AsyncStorage.setItem(LAST_SHOWN_KEY, String(shownAt)).catch(() => { });

    // 2. Kích hoạt AdMob SDK show nếu có
    interstitial.show().catch((adError: any) => {
      console.warn('Lỗi hiển thị quảng cáo Interstitial:', adError);
    });
  };

  const refreshData = async () => {
    setIsLoading(true);
    try {
      const [srvList, catList, favList, histList, notifList] = await Promise.all([
        tourismService.getAllServices(),
        tourismService.getCategories(),
        tourismService.getFavorites(),
        tourismService.getSearchHistory(),
        tourismService.getNotifications(),
      ]);
      setServices(srvList);
      setCategories(catList);
      setFavorites(favList);
      setSearchHistory(histList);
      setNotifications(notifList);
    } catch (e) {
      console.error('Error loading tourism data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  // Tải lại yêu thích & lịch sử tìm kiếm của đúng người dùng mỗi khi đổi tài khoản
  const userDataLoadedRef = useRef(false);
  useEffect(() => {
    if (!userDataLoadedRef.current) {
      userDataLoadedRef.current = true; // lần đầu đã được refreshData() tải
      return;
    }
    Promise.all([tourismService.getFavorites(), tourismService.getSearchHistory()])
      .then(([favList, histList]) => {
        setFavorites(favList);
        setSearchHistory(histList);
      })
      .catch(e => console.error('Error loading user data:', e));
  }, [currentUser?.id]);

  // Compute filtered services whenever search, filter or raw services change
  useEffect(() => {
    tourismService
      .filterAndSortServices(services, searchQuery, filter)
      .then(setFilteredServices);
  }, [services, searchQuery, filter]);

  // Navigation methods
  const navigate = (screen: ScreenName, params?: Partial<ScreenState>) => {
    // Chặn người dùng thường truy cập mọi trang Admin (kể cả ADMIN_WEB_PORTAL)
    if (screen.startsWith('ADMIN_') && currentUser?.role !== 'admin') {
      Alert.alert(
        'Không có quyền truy cập',
        'Khu vực này dành riêng cho Quản trị viên (Admin). Vui lòng đăng nhập với tài khoản Admin để truy cập.'
      );
      return;
    }

    if (screen === 'LOGIN' && isGuest) {
      logout();
    }

    executeWithInterstitialCheck(screen, () => {
      const nextState: ScreenState = { name: screen, ...params };
      setNavigationStack(prev => [...prev, nextState]);
      setCurrentScreen(nextState);
    });
  };

  // Quay lại không hiện quảng cáo xen kẽ (chỉ hiện khi mở trang mới)
  const goBack = () => {
    if (pendingNavigationRef.current !== null) return;
    if (navigationStack.length > 1) {
      const nextStack = [...navigationStack];
      nextStack.pop();
      const previous = nextStack[nextStack.length - 1];
      setNavigationStack(nextStack);
      setCurrentScreen(previous);
    } else {
      setCurrentScreen({ name: 'HOME' });
    }
  };

  const recordServiceVisit = async (serviceId: string, incrementBy = 1) => {
    const nextCount = await tourismService.recordServiceVisit(serviceId, incrementBy);
    setServices(prev =>
      prev.map(s =>
        isSameServiceId(s.id, serviceId)
          ? { ...s, visitCount: nextCount || (s.visitCount || 2500) + incrementBy }
          : s
      )
    );
    return nextCount;
  };

  const navigateToDetail = (serviceId: string) => {
    recordServiceVisit(serviceId, 1).catch(() => {});
    navigate('SERVICE_DETAIL', { serviceId });
  };

  const navigateToCategory = (categoryId: string) => {
    setFilter(prev => ({ ...prev, categoryId }));
    navigate('SERVICE_LIST', { categoryId });
  };

  const navigateToReviews = (serviceId: string) => {
    navigate('REVIEWS', { serviceId });
  };

  const navigateToSearch = (initialQuery?: string) => {
    if (initialQuery !== undefined) {
      setSearchQuery(initialQuery);
    }
    navigate('SEARCH');
  };

  const resetFilter = () => {
    setFilter(DEFAULT_FILTER);
  };

  // Actions (Tài khoản Khách được sử dụng đầy đủ mọi tính năng không bị giới hạn)
  const toggleFavorite = async (serviceId: string) => {
    const isNowFav = await tourismService.toggleFavorite(serviceId);
    setFavorites(prev =>
      isNowFav
        ? [...prev, serviceId]
        : prev.filter(id => !isSameServiceId(id, serviceId))
    );
    return isNowFav;
  };

  const isFavorite = (serviceId: string) => {
    if (!currentUser) {
      return false;
    }
    return favorites.some(favId => isSameServiceId(favId, serviceId));
  };

  const addReview = async (data: Omit<Review, 'id' | 'createdAt' | 'status'>) => {
    const newRev = await tourismService.addReview(data);
    await refreshData();
    return newRev;
  };

  const approveReview = async (reviewId: string) => {
    await tourismService.approveReview(reviewId);
    await refreshData();
  };

  const toggleReviewStatus = async (reviewId: string) => {
    await tourismService.toggleReviewStatus(reviewId);
    await refreshData();
  };

  const deleteReview = async (reviewId: string) => {
    await tourismService.deleteReview(reviewId);
    await refreshData();
  };

  const addSearchQuery = async (query: string) => {
    await tourismService.addSearchHistory(query);
    const hist = await tourismService.getSearchHistory();
    setSearchHistory(hist);
  };

  const clearSearchHistory = async () => {
    await tourismService.clearSearchHistory();
    setSearchHistory([]);
  };

  const markAllNotificationsRead = async () => {
    await tourismService.markAllNotificationsRead();
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const broadcastNotification = async (data: Omit<NotificationItem, 'id' | 'timestamp' | 'isRead'>) => {
    const newNotif = await tourismService.broadcastNotification(data);
    setNotifications(prev => [newNotif, ...prev]);
    return newNotif;
  };

  const addService = async (data: Omit<TourismService, 'id' | 'createdAt' | 'rating' | 'reviewCount'>) => {
    const newSrv = await tourismService.addService(data);
    await refreshData();
    return newSrv;
  };

  const updateService = async (service: TourismService) => {
    await tourismService.updateService(service);
    await refreshData();
  };

  const deleteService = async (id: string) => {
    await tourismService.deleteService(id);
    await refreshData();
  };

  const addCategory = async (nameVi: string, nameEn: string, icon: string, description: string) => {
    const newCat = await tourismService.addCategory(nameVi, nameEn, icon, description);
    await refreshData();
    return newCat;
  };

  const deleteCategory = async (id: string) => {
    const res = await tourismService.deleteCategory(id);
    if (res.success) {
      await refreshData();
    }
    return res;
  };

  const unreadNotificationCount = notifications.filter(n => !n.isRead).length;

  return (
    <TourismContext.Provider
      value={{
        services,
        categories,
        favorites: !currentUser ? [] : favorites,
        searchHistory,
        notifications,
        unreadNotificationCount,
        isLoading,
        searchQuery,
        setSearchQuery,
        filter,
        setFilter,
        resetFilter,
        filteredServices,
        currentScreen,
        navigationStack,
        navigate,
        goBack,
        navigateToDetail,
        navigateToCategory,
        navigateToReviews,
        navigateToSearch,
        refreshData,
        toggleFavorite,
        isFavorite,
        addReview,
        approveReview,
        toggleReviewStatus,
        deleteReview,
        recordServiceVisit,
        addSearchQuery,
        clearSearchHistory,
        markAllNotificationsRead,
        broadcastNotification,
        addService,
        updateService,
        deleteService,
        addCategory,
        deleteCategory,
        isInterstitialVisible,
        closeInterstitial,
        resetInterstitialCooldown,
        getCooldownRemainingSeconds,
      }}
    >
      {children}
    </TourismContext.Provider>
  );
};

export const useTourism = () => {
  const context = useContext(TourismContext);
  if (!context) {
    throw new Error('useTourism must be used within a TourismProvider');
  }
  return context;
};
