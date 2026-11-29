/**
 * MySQL Database Client Service
 * Communicates with the backend MySQL Relational Engine (/api/mysql/*)
 * to persist and retrieve categories, services, users, passwords, reviews, favorites, search history, and notifications.
 */

import { API_CONFIG } from '../config/apiConfig';
import {
  NotificationItem,
  Review,
  SearchHistoryItem,
  ServiceCategory,
  TourismService,
  User,
} from '../types';

export interface MysqlDatabaseStatus {
  connected: boolean;
  engine: string;
  config: {
    host: string;
    port: number;
    user: string;
    database: string;
  };
  sqlDumpFile: string;
  dbFile: string;
  tableCounts: {
    categories: number;
    services: number;
    users: number;
    passwords: number;
    reviews: number;
    favorites: number;
    searchHistory: number;
    notifications: number;
  };
  recentQueries: Array<{ sql: string; timestamp: string }>;
}

/** Kết quả gọi API khi máy chủ có phản hồi (kể cả lỗi 4xx), để phân biệt "bị từ chối" với "mất kết nối". */
interface ApiResponse<T> {
  status: number;
  data: T | null;
}

class MysqlApiClient {
  private tokenProvider: () => Promise<string | null> = async () => null;
  private guestKeyProvider: () => Promise<string | null> = async () => null;

  /** Nơi lấy token đăng nhập (do storageService đăng ký) để gửi kèm header Authorization. */
  setTokenProvider(provider: () => Promise<string | null>) {
    this.tokenProvider = provider;
  }

  /** Mã bí mật riêng của thiết bị cho khách vãng lai, gửi kèm header X-Guest-Key khi chưa đăng nhập. */
  setGuestKeyProvider(provider: () => Promise<string | null>) {
    this.guestKeyProvider = provider;
  }

  private getBaseUrl(): string {
    return API_CONFIG.MYSQL_API_BASE_URL || '/api/mysql';
  }

  /** Trả về null nếu không kết nối được máy chủ. */
  private async send<T>(endpoint: string, options?: RequestInit): Promise<ApiResponse<T> | null> {
    if (!API_CONFIG.USE_MYSQL_DATABASE) return null;
    if (typeof fetch === 'undefined') return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);

    try {
      const token = await this.tokenProvider();
      const guestKey = token ? null : await this.guestKeyProvider();
      const response = await fetch(`${this.getBaseUrl()}${endpoint}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(guestKey ? { 'X-Guest-Key': guestKey } : {}),
          ...(options?.headers || {}),
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = (await response.json().catch(() => null)) as T | null;
      return { status: response.status, data };
    } catch {
      clearTimeout(timer);
      return null;
    }
  }

  private async request<T>(endpoint: string, options?: RequestInit): Promise<T | null> {
    const res = await this.send<T>(endpoint, options);
    return res && res.status >= 200 && res.status < 300 ? res.data : null;
  }

  async getStatus(): Promise<MysqlDatabaseStatus | null> {
    return await this.request<MysqlDatabaseStatus>('/status');
  }

  async getServices(): Promise<TourismService[] | null> {
    return await this.request<TourismService[]>('/services');
  }

  async saveServices(services: TourismService[]): Promise<boolean> {
    const res = await this.request<{ success: boolean }>('/services', {
      method: 'PUT',
      body: JSON.stringify(services),
    });
    return Boolean(res?.success);
  }

  async getCategories(): Promise<ServiceCategory[] | null> {
    return await this.request<ServiceCategory[]>('/categories');
  }

  async saveCategories(categories: ServiceCategory[]): Promise<boolean> {
    const res = await this.request<{ success: boolean }>('/categories', {
      method: 'PUT',
      body: JSON.stringify(categories),
    });
    return Boolean(res?.success);
  }

  async getUsers(): Promise<User[] | null> {
    return await this.request<User[]>('/users');
  }

  async saveUsers(users: User[]): Promise<boolean> {
    const res = await this.request<{ success: boolean }>('/users', {
      method: 'PUT',
      body: JSON.stringify(users),
    });
    return Boolean(res?.success);
  }

  /** Máy chủ kiểm tra mật khẩu và cấp token phiên. Trả về null nếu không kết nối được máy chủ. */
  async verifyPassword(username: string, password: string): Promise<{ valid: boolean; token?: string } | null> {
    const res = await this.request<{ valid: boolean; token?: string }>('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    return res ? { valid: Boolean(res.valid), token: res.token } : null;
  }

  /** Đặt mật khẩu lần đầu khi đăng ký. Trả về null nếu không kết nối được máy chủ. */
  async setPassword(username: string, password: string): Promise<boolean | null> {
    const res = await this.send<{ success: boolean }>('/auth/password', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    return res ? res.status === 200 : null;
  }

  /** Tài khoản gắn với token hiện tại (user: null nếu token sai/hết hiệu lực). Null nếu mất kết nối. */
  async getSession(): Promise<{ user: User | null } | null> {
    return await this.request<{ user: User | null }>('/auth/session');
  }

  async logout(): Promise<void> {
    await this.request('/auth/logout', { method: 'POST' });
  }

  /** Trả về mã HTTP (200 = đã gửi OTP, 404 = không có tài khoản) kèm mã OTP mô phỏng, null nếu mất kết nối. */
  async requestPasswordOtp(emailOrPhone: string): Promise<{ status: number; demoOtp?: string } | null> {
    const res = await this.send<{ demoOtp?: string }>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ emailOrPhone }),
    });
    return res ? { status: res.status, demoOtp: res.data?.demoOtp } : null;
  }

  /** Trả về { ok, error } với error là 'OTP_INVALID' | 'OTP_EXPIRED' | ..., null nếu mất kết nối. */
  async resetPasswordWithOtp(
    emailOrPhone: string,
    otp: string,
    password: string
  ): Promise<{ ok: boolean; error?: string } | null> {
    const res = await this.send<{ success?: boolean; error?: string }>('/auth/otp/reset', {
      method: 'POST',
      body: JSON.stringify({ emailOrPhone, otp, password }),
    });
    if (!res) return null;
    return { ok: res.status === 200, error: res.data?.error };
  }

  /** Tăng lượt ghé thăm trên máy chủ, trả về số lượt mới (null nếu thất bại). */
  async recordVisit(serviceId: string, incrementBy: number): Promise<number | null> {
    const res = await this.request<{ visitCount: number }>('/services/visit', {
      method: 'POST',
      body: JSON.stringify({ serviceId, incrementBy }),
    });
    return typeof res?.visitCount === 'number' ? res.visitCount : null;
  }

  async getReviews(): Promise<Review[] | null> {
    return await this.request<Review[]>('/reviews');
  }

  async saveReviews(reviews: Review[]): Promise<boolean> {
    const res = await this.request<{ success: boolean }>('/reviews', {
      method: 'PUT',
      body: JSON.stringify(reviews),
    });
    return Boolean(res?.success);
  }

  async getFavorites(userId: string): Promise<string[] | null> {
    return await this.request<string[]>(`/favorites?userId=${encodeURIComponent(userId)}`);
  }

  async saveFavorites(userId: string, serviceIds: string[]): Promise<boolean> {
    const res = await this.request<{ success: boolean }>(`/favorites?userId=${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: JSON.stringify(serviceIds),
    });
    return Boolean(res?.success);
  }

  async getSearchHistory(userId: string): Promise<SearchHistoryItem[] | null> {
    return await this.request<SearchHistoryItem[]>(`/search-history?userId=${encodeURIComponent(userId)}`);
  }

  async saveSearchHistory(userId: string, history: SearchHistoryItem[]): Promise<boolean> {
    const res = await this.request<{ success: boolean }>(`/search-history?userId=${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: JSON.stringify(history),
    });
    return Boolean(res?.success);
  }

  async getNotifications(): Promise<NotificationItem[] | null> {
    return await this.request<NotificationItem[]>('/notifications');
  }

  async saveNotifications(notifications: NotificationItem[]): Promise<boolean> {
    const res = await this.request<{ success: boolean }>('/notifications', {
      method: 'PUT',
      body: JSON.stringify(notifications),
    });
    return Boolean(res?.success);
  }

  async resetDatabase(): Promise<MysqlDatabaseStatus | null> {
    const res = await this.request<{ success: boolean; status: MysqlDatabaseStatus }>('/reset', {
      method: 'POST',
    });
    return res?.status || null;
  }
}

export const mysqlApiService = new MysqlApiClient();

