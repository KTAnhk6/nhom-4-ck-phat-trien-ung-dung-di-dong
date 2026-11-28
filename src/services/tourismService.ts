/**
 * Tourism Service Module
 * Handles queries, filtering, sorting, reviews, favorites, search history, and CRUD.
 */

import {
  FilterOptions,
  NotificationItem,
  Review,
  SearchHistoryItem,
  ServiceCategory,
  TourismService,
} from '../types';
import { API_CONFIG } from '../config/apiConfig';
import { mockApiService } from './mockApiService';
import { mysqlApiService } from './mysqlApiService';
import { GUEST_USER, storageService } from './storageService';

export function extractServiceNumericIndex(id?: string): number | null {
  if (!id) return null;
  const trimmed = String(id).trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const m = trimmed.match(/^SRV_0*(\d+)_/i);
  return m ? Number(m[1]) : null;
}

export function isSameServiceId(idA?: string, idB?: string): boolean {
  if (!idA || !idB) return false;
  if (idA === idB) return true;
  const numA = extractServiceNumericIndex(idA);
  const numB = extractServiceNumericIndex(idB);
  return numA !== null && numA === numB;
}

class TourismServiceManager {
  // ================= SERVICES =================

  async getAllServices(): Promise<TourismService[]> {
    if (API_CONFIG.USE_MYSQL_DATABASE) {
      return await storageService.getServices();
    }
    if (API_CONFIG.USE_MOCK_API) {
      try {
        const remoteList = await mockApiService.getServices();
        if (remoteList && remoteList.length >= 50) {
          // Lưu cache vào local storage để khi offline vẫn mượt mà
          await storageService.saveServices(remoteList);
          return remoteList;
        }
      } catch (e) {
        console.warn('MockAPI offline hoặc chưa clone, fallback dữ liệu nội bộ:', e);
      }
    }
    return await storageService.getServices();
  }

  async getServiceById(id: string): Promise<TourismService | null> {
    if (!API_CONFIG.USE_MYSQL_DATABASE && API_CONFIG.USE_MOCK_API) {
      try {
        const remoteItem = await mockApiService.getServiceById(id);
        if (remoteItem) return remoteItem;
      } catch {
        // fallback to storage
      }
    }
    const list = await storageService.getServices();
    return list.find(s => isSameServiceId(s.id, id)) || null;
  }

  async filterAndSortServices(
    services: TourismService[],
    searchQuery: string,
    filter: FilterOptions
  ): Promise<TourismService[]> {
    let result = [...services];

    // 1. Text Search (name, tags, address, description)
    if (searchQuery.trim()) {
      // Bỏ dấu tiếng Việt để "cafe" vẫn khớp "cà phê", "cau dat" vẫn khớp "Cầu Đất"
      const norm = (v: string) =>
        (v || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/g, 'd');
      const q = norm(searchQuery.trim());
      // "cafe", "ca phe" và "coffee" được coi là cùng một từ
      const synonymGroups = [['cafe', 'ca phe', 'coffee']];
      const variants = [q];
      for (const group of synonymGroups) {
        const word = group.find(w => q.includes(w));
        if (word) group.forEach(w => w !== word && variants.push(q.replace(word, w)));
      }
      const matches = (v?: string) => !!v && variants.some(x => norm(v).includes(x));
      result = result.filter(
        s =>
          matches(s.name) ||
          matches(s.categoryName) ||
          matches(s.address) ||
          matches(s.district) ||
          (Array.isArray(s.tags) && s.tags.some(t => typeof t === 'string' && matches(t))) ||
          matches(s.description)
      );
    }

    // 2. Category Filter
    if (filter.categoryId && filter.categoryId !== 'ALL') {
      const targetCat = filter.categoryId;
      const idMap: Record<string, string> = {
        '1': 'CAT_ATTRACTION',
        '2': 'CAT_CAFE',
        '3': 'CAT_FOOD',
        '4': 'CAT_STAY',
      };
      const normalizedTarget = idMap[targetCat] || targetCat;
      result = result.filter(s => s.categoryId === normalizedTarget || s.categoryId === targetCat);
    }

    // 3. District Filter
    if (filter.district && filter.district !== 'ALL') {
      result = result.filter(s => s.district === filter.district);
    }

    // 4. Rating Filter
    if (filter.minRating > 0) {
      result = result.filter(s => s.rating >= filter.minRating);
    }

    // 5. Price Range Filter
    if (filter.maxPrice > 0) {
      result = result.filter(
        s => s.priceMin >= filter.minPrice && s.priceMin <= filter.maxPrice
      );
    }

    // 6. Sorting
    switch (filter.sortBy) {
      case 'rating_desc':
        result.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
        break;
      case 'price_asc':
        result.sort((a, b) => a.priceMin - b.priceMin);
        break;
      case 'price_desc':
        result.sort((a, b) => b.priceMin - a.priceMin);
        break;
      case 'distance_asc':
        result.sort((a, b) => a.distanceKm - b.distanceKm);
        break;
      case 'name_asc':
        result.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
        break;
      case 'popular':
      default:
        result.sort((a, b) => (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0) || b.rating - a.rating);
        break;
    }

    return result;
  }

  async addService(data: Omit<TourismService, 'id' | 'createdAt' | 'rating' | 'reviewCount'>): Promise<TourismService> {
    const list = await storageService.getServices();
    const newService: TourismService = {
      ...data,
      id: `SRV_${Date.now()}`,
      rating: 5.0,
      reviewCount: 0,
      visitCount: data.visitCount ?? 1200,
      createdAt: new Date().toISOString(),
    };

    if (API_CONFIG.USE_MOCK_API) {
      try {
        const created = await mockApiService.createService(newService);
        if (created && created.id) {
          newService.id = String(created.id);
        }
      } catch (e) {
        console.warn('MockAPI create error, saved locally instead:', e);
      }
    }

    list.unshift(newService);
    await storageService.saveServices(list);
    return newService;
  }

  async updateService(service: TourismService): Promise<void> {
    if (API_CONFIG.USE_MOCK_API) {
      try {
        await mockApiService.updateService(service.id, service);
      } catch (e) {
        console.warn('MockAPI update error, updated locally instead:', e);
      }
    }

    const list = await storageService.getServices();
    const index = list.findIndex(s => s.id === service.id);
    if (index !== -1) {
      list[index] = service;
      await storageService.saveServices(list);
    }
  }

  async deleteService(id: string): Promise<void> {
    if (API_CONFIG.USE_MOCK_API) {
      try {
        await mockApiService.deleteService(id);
      } catch (e) {
        console.warn('MockAPI delete error, deleted locally instead:', e);
      }
    }

    const list = await storageService.getServices();
    const filtered = list.filter(s => s.id !== id);
    await storageService.saveServices(filtered);
  }

  async recordServiceVisit(serviceId: string, incrementBy = 1): Promise<number> {
    // Máy chủ tự cộng lượt xem (người thường chỉ +1), không ghi đè cả bảng dịch vụ
    const serverCount = await mysqlApiService.recordVisit(serviceId, incrementBy);
    if (serverCount !== null) return serverCount;

    const list = await storageService.getServices();
    const idx = list.findIndex(s => isSameServiceId(s.id, serviceId));
    if (idx !== -1) {
      const nextCount = Math.max(0, (list[idx].visitCount || 2500) + incrementBy);
      list[idx] = {
        ...list[idx],
        visitCount: nextCount,
      };
      await storageService.saveServices(list);
      return nextCount;
    }
    return 0;
  }

  // ================= CATEGORIES =================

  async getCategories(): Promise<ServiceCategory[]> {
    let categories: ServiceCategory[] = [];
    if (!API_CONFIG.USE_MYSQL_DATABASE && API_CONFIG.USE_MOCK_API) {
      try {
        const remoteCats = await mockApiService.getCategories();
        if (remoteCats && remoteCats.length > 0) {
          categories = remoteCats;
          await storageService.saveCategories(remoteCats);
        }
      } catch {
        // fallback to storage
      }
    }

    if (categories.length === 0) {
      categories = await storageService.getCategories();
    }

    const services = await storageService.getServices();

    // augment with item counts
    return categories.map(cat => ({
      ...cat,
      count: services.filter(s => s.categoryId === cat.id).length,
    }));
  }

  async addCategory(nameVi: string, nameEn: string, icon: string, description: string): Promise<ServiceCategory> {
    const categories = await storageService.getCategories();
    const newCat: ServiceCategory = {
      id: `CAT_${Date.now()}`,
      name: nameEn || nameVi,
      nameVi,
      icon: icon || '📍',
      description,
    };
    categories.push(newCat);
    await storageService.saveCategories(categories);
    return newCat;
  }

  async deleteCategory(id: string): Promise<{ success: boolean; inUseCount?: number }> {
    const services = await storageService.getServices();
    const inUse = services.filter(s => s.categoryId === id);
    if (inUse.length > 0) {
      return { success: false, inUseCount: inUse.length };
    }

    const categories = await storageService.getCategories();
    const updated = categories.filter(c => c.id !== id);
    await storageService.saveCategories(updated);
    return { success: true };
  }

  // ================= REVIEWS (Minh Anh & Admin Moderation) =================

  private async recalculateServiceStats(serviceId: string, allReviews: Review[]): Promise<void> {
    const approvedReviews = allReviews.filter(
      r => isSameServiceId(r.serviceId, serviceId) && r.status === 'approved'
    );
    const totalRating = approvedReviews.reduce((sum, r) => sum + r.rating, 0);
    const avgRating =
      approvedReviews.length > 0
        ? Number((totalRating / approvedReviews.length).toFixed(1))
        : 5.0;

    const services = await storageService.getServices();
    const sIndex = services.findIndex(s => isSameServiceId(s.id, serviceId));
    if (sIndex !== -1) {
      services[sIndex] = {
        ...services[sIndex],
        rating: avgRating,
        reviewCount: approvedReviews.length,
      };
      await storageService.saveServices(services);
    }
  }

  /**
   * Trả về danh sách đánh giá của 1 dịch vụ:
   * - Đánh giá đã được Admin duyệt (`status === 'approved'`) hiển thị cho TẤT CẢ mọi người.
   * - Đánh giá đang chờ duyệt (`status === 'pending'`) CHỈ hiển thị cho chính người đăng (`viewerUserId`),
   *   những người dùng khác chưa thể nhìn thấy cho tới khi Admin phê duyệt.
   */
  async getReviewsForService(serviceId: string, viewerUserId?: string): Promise<Review[]> {
    const all = await storageService.getReviews();
    return all.filter(r => {
      if (!isSameServiceId(r.serviceId, serviceId)) return false;
      if (r.status === 'approved') return true;
      if (r.status === 'pending' && viewerUserId) {
        if (r.userId === viewerUserId) return true;
        // Máy chủ gán id riêng USR_GUEST_xxx cho đánh giá của khách và chỉ trả về đánh giá chờ duyệt của chính thiết bị này
        return viewerUserId === GUEST_USER.id && r.userId.startsWith(`${GUEST_USER.id}_`);
      }
      return false;
    });
  }

  async getAllReviews(): Promise<Review[]> {
    return await storageService.getReviews();
  }

  async addReview(
    reviewData: Omit<Review, 'id' | 'createdAt' | 'status'>,
    options?: { delayMs?: number }
  ): Promise<Review> {
    const delayMs = options?.delayMs ?? 700;
    if (delayMs > 0) {
      await new Promise<void>(resolve => setTimeout(() => resolve(), delayMs));
    }

    const all = await storageService.getReviews();
    const newReview: Review = {
      ...reviewData,
      id: `REV_${Date.now()}`,
      createdAt: new Date().toISOString(),
      // Mặc định ở trạng thái 'pending' (Chờ Admin duyệt):
      // Lúc đầu chỉ người đăng nhìn thấy, sau khi Admin duyệt mới hiện cho tất cả user khác.
      status: 'pending',
    };
    all.unshift(newReview);
    await storageService.saveReviews(all);

    return newReview;
  }

  async approveReview(reviewId: string, delayMs = 500): Promise<void> {
    if (delayMs > 0) {
      await new Promise<void>(resolve => setTimeout(() => resolve(), delayMs));
    }
    const all = await storageService.getReviews();
    const index = all.findIndex(r => r.id === reviewId);
    if (index !== -1) {
      all[index].status = 'approved';
      await storageService.saveReviews(all);
      await this.recalculateServiceStats(all[index].serviceId, all);
    }
  }

  async toggleReviewStatus(reviewId: string, delayMs = 450): Promise<void> {
    if (delayMs > 0) {
      await new Promise<void>(resolve => setTimeout(() => resolve(), delayMs));
    }
    const all = await storageService.getReviews();
    const index = all.findIndex(r => r.id === reviewId);
    if (index !== -1) {
      const currentStatus = all[index].status;
      // Nếu đang pending hoặc hidden -> chuyển sang approved; nếu đang approved -> chuyển sang hidden
      all[index].status = currentStatus === 'approved' ? 'hidden' : 'approved';
      await storageService.saveReviews(all);
      await this.recalculateServiceStats(all[index].serviceId, all);
    }
  }

  async deleteReview(reviewId: string, delayMs = 400): Promise<void> {
    if (delayMs > 0) {
      await new Promise<void>(resolve => setTimeout(() => resolve(), delayMs));
    }
    const all = await storageService.getReviews();
    const target = all.find(r => r.id === reviewId);
    const updated = all.filter(r => r.id !== reviewId);
    await storageService.saveReviews(updated);
    if (target) {
      await this.recalculateServiceStats(target.serviceId, updated);
    }
  }

  // ================= FAVORITES =================

  async getFavorites(): Promise<string[]> {
    return await storageService.getFavorites();
  }

  async toggleFavorite(serviceId: string): Promise<boolean> {
    const favs = await storageService.getFavorites();
    const exists = favs.some(id => isSameServiceId(id, serviceId));
    let updated: string[];
    if (exists) {
      updated = favs.filter(id => !isSameServiceId(id, serviceId));
    } else {
      updated = [...favs, serviceId];
    }
    await storageService.saveFavorites(updated);
    return !exists;
  }

  // ================= SEARCH HISTORY (Quang) =================

  async getSearchHistory(): Promise<SearchHistoryItem[]> {
    return await storageService.getSearchHistory();
  }

  async addSearchHistory(query: string): Promise<void> {
    if (!query || !query.trim()) return;
    const history = await storageService.getSearchHistory();
    const filtered = history.filter(h => h.query.toLowerCase() !== query.toLowerCase().trim());
    filtered.unshift({
      id: `${Date.now()}`,
      query: query.trim(),
      timestamp: new Date().toISOString(),
    });
    // keep maximum 10 items
    await storageService.saveSearchHistory(filtered.slice(0, 10));
  }

  async clearSearchHistory(): Promise<void> {
    await storageService.saveSearchHistory([]);
  }

  // ================= NOTIFICATIONS =================

  async getNotifications(): Promise<NotificationItem[]> {
    return await storageService.getNotifications();
  }

  async markAllNotificationsRead(): Promise<void> {
    const list = await storageService.getNotifications();
    const updated = list.map(n => ({ ...n, isRead: true }));
    await storageService.saveNotifications(updated);
  }

  async broadcastNotification(data: Omit<NotificationItem, 'id' | 'timestamp' | 'isRead'>): Promise<NotificationItem> {
    const list = await storageService.getNotifications();
    const newNotif: NotificationItem = {
      ...data,
      id: `NOTIF_${Date.now()}`,
      timestamp: new Date().toISOString(),
      isRead: false,
    };
    list.unshift(newNotif);
    await storageService.saveNotifications(list);
    return newNotif;
  }
}

export const tourismService = new TourismServiceManager();
