/**
 * Storage Service for Dalat Travel App
 * Wraps AsyncStorage with local web fallback for seamless dual Web & Mobile support.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Language,
  NotificationItem,
  Review,
  SearchHistoryItem,
  ServiceCategory,
  TourismService,
  User,
} from '../types';
import {
  INITIAL_CATEGORIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_REVIEWS,
  INITIAL_SERVICES,
  INITIAL_USERS,
} from '../data/dalatData';
import { mysqlApiService } from './mysqlApiService';

export const STORAGE_KEYS = {
  SERVICES: '@dalat_services_v3',
  CATEGORIES: '@dalat_categories_v3',
  USERS: '@dalat_users_v1',
  CURRENT_USER: '@dalat_current_user_v1',
  REVIEWS: '@dalat_reviews_v3',
  FAVORITES: '@dalat_favorites_v2',
  SEARCH_HISTORY: '@dalat_search_history_v1',
  NOTIFICATIONS: '@dalat_notifications_v3',
  LANGUAGE: '@dalat_language_v1',
  PASSWORDS: '@dalat_passwords_v1',
  AUTH_TOKEN: '@dalat_auth_token_v1',
  GUEST_KEY: '@dalat_guest_key_v1',
};

// Safe storage adapter (supports Web localStorage & React Native AsyncStorage)
class StorageAdapter {
  async getItem(key: string): Promise<string | null> {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
      return await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
      await AsyncStorage.setItem(key, value);
    } catch (e) {
      console.warn('Storage setItem failed:', e);
    }
  }

  async removeItem(key: string): Promise<void> {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
      await AsyncStorage.removeItem(key);
    } catch (e) {
      console.warn('Storage removeItem failed:', e);
    }
  }
}

const storage = new StorageAdapter();

// Mọi request tới máy chủ MySQL đều kèm token đăng nhập (nếu có)
mysqlApiService.setTokenProvider(() => storage.getItem(STORAGE_KEYS.AUTH_TOKEN));

// Mã khách riêng của thiết bị (32 ký tự hex), tạo một lần rồi giữ lại
mysqlApiService.setGuestKeyProvider(async () => {
  const saved = await storage.getItem(STORAGE_KEYS.GUEST_KEY);
  if (saved && /^[a-f0-9]{32}$/.test(saved)) return saved;
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const key = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  await storage.setItem(STORAGE_KEYS.GUEST_KEY, key);
  return key;
});

export const GUEST_USER: User = {
  id: 'USR_GUEST',
  username: '',
  email: '',
  fullName: 'Khách',
  phone: '',
  avatar: '',
  role: 'guest',
  status: 'active',
  createdAt: '',
};

class DalatStorageService {
  async initialize(): Promise<void> {
    try {
      // 1. Categories
      const catJson = await storage.getItem(STORAGE_KEYS.CATEGORIES);
      if (!catJson || JSON.parse(catJson).length < INITIAL_CATEGORIES.length) {
        await storage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(INITIAL_CATEGORIES));
      }

      // 2. Services (50 địa danh tiêu biểu từ cẩm nang)
      const srvJson = await storage.getItem(STORAGE_KEYS.SERVICES);
      if (!srvJson || JSON.parse(srvJson).length === 0) {
        await storage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(INITIAL_SERVICES));
      }

      // 3. Users
      const userJson = await storage.getItem(STORAGE_KEYS.USERS);
      if (!userJson) {
        await storage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
      }

      // 4. Normalize stored Guest & Admin user if present (default avatar)
      const currentJson = await storage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (currentJson) {
        try {
          const parsedCurrent = JSON.parse(currentJson);
          if (parsedCurrent && parsedCurrent.role === 'guest' && !parsedCurrent.fullName) {
            await storage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(GUEST_USER));
          } else if (parsedCurrent && parsedCurrent.role === 'admin' && parsedCurrent.avatar) {
            parsedCurrent.avatar = '';
            await storage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(parsedCurrent));
          }
        } catch {}
      }

      // 5. Reviews
      const revJson = await storage.getItem(STORAGE_KEYS.REVIEWS);
      if (!revJson) {
        await storage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(INITIAL_REVIEWS));
      }

      // 6-7. Favorites & Search History: lưu riêng theo người dùng (xem getFavorites / getSearchHistory)

      // 8. Notifications
      const notifJson = await storage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (!notifJson) {
        await storage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(INITIAL_NOTIFICATIONS));
      }
    } catch (e) {
      console.error('Initialization error in DalatStorageService:', e);
    }
  }

  // SERVICES CRUD (MySQL Database + AsyncStorage Cache)
  async getServices(): Promise<TourismService[]> {
    const enrichVisitCounts = (list: TourismService[]): TourismService[] =>
      list.map((s, idx) => {
        if (typeof s.visitCount === 'number' && s.visitCount > 0) return s;
        const initMatch = INITIAL_SERVICES.find(init => init.id === s.id) || INITIAL_SERVICES[idx];
        return {
          ...s,
          visitCount: initMatch?.visitCount || 2500,
        };
      });

    const mysqlServices = await mysqlApiService.getServices();
    if (mysqlServices && mysqlServices.length >= 1) {
      const enriched = enrichVisitCounts(mysqlServices);
      await storage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(enriched));
      return enriched;
    }

    const json = await storage.getItem(STORAGE_KEYS.SERVICES);
    if (!json) return INITIAL_SERVICES;
    try {
      const parsed = JSON.parse(json);
      if (Array.isArray(parsed) && parsed.length >= 1) {
        return enrichVisitCounts(parsed);
      }
    } catch {}
    return INITIAL_SERVICES;
  }

  async saveServices(services: TourismService[]): Promise<void> {
    await storage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(services));
    await mysqlApiService.saveServices(services);
  }

  // CATEGORIES CRUD (MySQL Database + AsyncStorage Cache)
  async getCategories(): Promise<ServiceCategory[]> {
    const mysqlCategories = await mysqlApiService.getCategories();
    if (mysqlCategories && mysqlCategories.length >= 1) {
      await storage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(mysqlCategories));
      return mysqlCategories;
    }

    const json = await storage.getItem(STORAGE_KEYS.CATEGORIES);
    return json ? JSON.parse(json) : INITIAL_CATEGORIES;
  }

  async saveCategories(categories: ServiceCategory[]): Promise<void> {
    await storage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
    await mysqlApiService.saveCategories(categories);
  }

  // USERS CRUD (MySQL Database + AsyncStorage Cache)
  async getUsers(): Promise<User[]> {
    const normalizeUsers = (list: User[]): User[] =>
      list.map(u => (u.role === 'admin' || u.id === 'USR_ADMIN' ? { ...u, avatar: '' } : u));

    const mysqlUsers = await mysqlApiService.getUsers();
    if (mysqlUsers && mysqlUsers.length >= 1) {
      const normalized = normalizeUsers(mysqlUsers);
      await storage.setItem(STORAGE_KEYS.USERS, JSON.stringify(normalized));
      return normalized;
    }

    const json = await storage.getItem(STORAGE_KEYS.USERS);
    return normalizeUsers(json ? JSON.parse(json) : INITIAL_USERS);
  }

  async saveUsers(users: User[]): Promise<void> {
    await storage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    await mysqlApiService.saveUsers(users);
  }

  // PASSWORDS: khi có MySQL thì máy chủ tự kiểm tra mật khẩu (không gửi mật khẩu về client).
  // Chỉ khi không kết nối được máy chủ mới dùng bản lưu cục bộ (AsyncStorage) làm dự phòng.
  private async getLocalPasswords(): Promise<Record<string, string>> {
    const defaults: Record<string, string> = {};
    INITIAL_USERS.forEach(u => {
      defaults[u.username.toLowerCase()] = u.username === 'admin' ? 'admin123' : '123456';
    });
    const json = await storage.getItem(STORAGE_KEYS.PASSWORDS);
    return { ...defaults, ...(json ? JSON.parse(json) : {}) };
  }

  async verifyPassword(username: string, passwordPlain: string): Promise<boolean> {
    const serverResult = await mysqlApiService.verifyPassword(username, passwordPlain);
    if (serverResult !== null) {
      if (serverResult.valid && serverResult.token) {
        await storage.setItem(STORAGE_KEYS.AUTH_TOKEN, serverResult.token);
      }
      return serverResult.valid;
    }

    const passwords = await this.getLocalPasswords();
    return passwords[username.toLowerCase()] === passwordPlain;
  }

  /** Đặt mật khẩu lần đầu (đăng ký). Chỉ lưu cục bộ khi không kết nối được máy chủ. */
  async setPassword(username: string, passwordPlain: string): Promise<boolean> {
    const savedOnServer = await mysqlApiService.setPassword(username, passwordPlain);
    if (savedOnServer !== null) return savedOnServer;

    await this.setLocalPassword(username, passwordPlain);
    return true;
  }

  async setLocalPassword(username: string, passwordPlain: string): Promise<void> {
    const passwords = await this.getLocalPasswords();
    passwords[username.toLowerCase()] = passwordPlain;
    await storage.setItem(STORAGE_KEYS.PASSWORDS, JSON.stringify(passwords));
  }

  // AUTH TOKEN (phiên đăng nhập do máy chủ cấp)
  async getAuthToken(): Promise<string | null> {
    return await storage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  }

  async clearAuthToken(): Promise<void> {
    await storage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
  }

  // CURRENT USER
  async getCurrentUser(): Promise<User | null> {
    const json = await storage.getItem(STORAGE_KEYS.CURRENT_USER);
    return json ? JSON.parse(json) : null;
  }

  async saveCurrentUser(user: User | null): Promise<void> {
    // Đăng xuất (về khách / xóa người dùng): hủy luôn phiên trên máy chủ
    if (!user || user.role === 'guest') {
      if (await this.getAuthToken()) {
        await mysqlApiService.logout();
        await this.clearAuthToken();
      }
    }
    if (user) {
      await storage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    } else {
      await storage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  }

  // REVIEWS CRUD (MySQL Database + AsyncStorage Cache)
  async getReviews(): Promise<Review[]> {
    // Không so sánh với số lượng dữ liệu mẫu: Admin xóa bớt đánh giá là hợp lệ, không được reset về dữ liệu mẫu
    const mysqlReviews = await mysqlApiService.getReviews();
    if (mysqlReviews && Array.isArray(mysqlReviews)) {
      await storage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(mysqlReviews));
      return mysqlReviews;
    }

    const json = await storage.getItem(STORAGE_KEYS.REVIEWS);
    if (!json) {
      await storage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(INITIAL_REVIEWS));
      return INITIAL_REVIEWS;
    }
    try {
      const parsed = JSON.parse(json);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch {}
    await storage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(INITIAL_REVIEWS));
    return INITIAL_REVIEWS;
  }

  async saveReviews(reviews: Review[]): Promise<void> {
    await storage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(reviews));
    await mysqlApiService.saveReviews(reviews);
  }

  // Yêu thích & lịch sử tìm kiếm được lưu riêng theo từng người dùng đang đăng nhập
  private async getCurrentUserId(): Promise<string> {
    const user = await this.getCurrentUser();
    return user?.id || GUEST_USER.id;
  }

  // FAVORITES (MySQL Database + AsyncStorage Cache, theo từng người dùng)
  async getFavorites(): Promise<string[]> {
    const userId = await this.getCurrentUserId();
    const cacheKey = `${STORAGE_KEYS.FAVORITES}_${userId}`;
    const mysqlFavorites = await mysqlApiService.getFavorites(userId);
    if (mysqlFavorites && Array.isArray(mysqlFavorites)) {
      await storage.setItem(cacheKey, JSON.stringify(mysqlFavorites));
      return mysqlFavorites;
    }

    const json = await storage.getItem(cacheKey);
    return json ? JSON.parse(json) : [];
  }

  async saveFavorites(serviceIds: string[]): Promise<void> {
    const userId = await this.getCurrentUserId();
    await storage.setItem(`${STORAGE_KEYS.FAVORITES}_${userId}`, JSON.stringify(serviceIds));
    await mysqlApiService.saveFavorites(userId, serviceIds);
  }

  // SEARCH HISTORY (MySQL Database + AsyncStorage Cache, theo từng người dùng)
  async getSearchHistory(): Promise<SearchHistoryItem[]> {
    const userId = await this.getCurrentUserId();
    const cacheKey = `${STORAGE_KEYS.SEARCH_HISTORY}_${userId}`;
    const mysqlHistory = await mysqlApiService.getSearchHistory(userId);
    if (mysqlHistory && Array.isArray(mysqlHistory)) {
      await storage.setItem(cacheKey, JSON.stringify(mysqlHistory));
      return mysqlHistory;
    }

    const json = await storage.getItem(cacheKey);
    return json ? JSON.parse(json) : [];
  }

  async saveSearchHistory(history: SearchHistoryItem[]): Promise<void> {
    const userId = await this.getCurrentUserId();
    await storage.setItem(`${STORAGE_KEYS.SEARCH_HISTORY}_${userId}`, JSON.stringify(history));
    await mysqlApiService.saveSearchHistory(userId, history);
  }

  // NOTIFICATIONS (MySQL Database + AsyncStorage Cache)
  async getNotifications(): Promise<NotificationItem[]> {
    const mysqlNotifs = await mysqlApiService.getNotifications();
    if (mysqlNotifs && Array.isArray(mysqlNotifs)) {
      await storage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(mysqlNotifs));
      return mysqlNotifs;
    }

    const json = await storage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    return json ? JSON.parse(json) : INITIAL_NOTIFICATIONS;
  }

  async saveNotifications(notifs: NotificationItem[]): Promise<void> {
    await storage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
    await mysqlApiService.saveNotifications(notifs);
  }

  // LANGUAGE
  async getLanguage(): Promise<Language> {
    const lang = await storage.getItem(STORAGE_KEYS.LANGUAGE);
    return lang === 'en' ? 'en' : 'vi';
  }

  async saveLanguage(lang: Language): Promise<void> {
    await storage.setItem(STORAGE_KEYS.LANGUAGE, lang);
  }

  // RESET
  async resetAll(): Promise<void> {
    await mysqlApiService.resetDatabase();
    await storage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(INITIAL_SERVICES));
    await storage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(INITIAL_CATEGORIES));
    await storage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    await storage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(INITIAL_USERS[0]));
    await storage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(INITIAL_REVIEWS));
    await storage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(INITIAL_NOTIFICATIONS));
  }
}

export const storageService = new DalatStorageService();
