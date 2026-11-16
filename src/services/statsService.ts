/**
 * Admin Statistics Service (Assigned to: Việt)
 * Aggregates system metrics, visitor counts per destination, most visited places,
 * review moderation counts, category breakdowns, and top ratings.
 */

import { storageService } from './storageService';

export interface CategoryStat {
  categoryId: string;
  categoryName: string;
  count: number;
  percentage: number;
  totalVisitors: number;
}

export interface RatingStat {
  stars: number;
  count: number;
  percentage: number;
}

export interface VisitorSpotStat {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  district: string;
  address: string;
  visitCount: number;
  rating: number;
  reviewCount: number;
  priceDisplay: string;
  image: string;
  visitorSharePercent: number;
}

export interface AdminStatsSummary {
  totalServices: number;
  totalCategories: number;
  totalUsers: number;
  totalReviews: number;
  pendingReviewsCount: number;
  approvedReviewsCount: number;
  totalVisitors: number;
  averageRating: number;
  categoryStats: CategoryStat[];
  ratingDistribution: RatingStat[];
  mostVisitedService: VisitorSpotStat | null;
  topVisitedServices: VisitorSpotStat[];
  allServicesVisitorStats: VisitorSpotStat[];
  topServices: {
    id: string;
    name: string;
    rating: number;
    reviewCount: number;
    visitCount: number;
    categoryName: string;
  }[];
}

class AdminStatsService {
  async getDashboardSummary(): Promise<AdminStatsSummary> {
    const services = await storageService.getServices();
    const categories = await storageService.getCategories();
    const users = await storageService.getUsers();
    const reviews = await storageService.getReviews();

    const totalServices = services.length;
    const totalCategories = categories.length;
    const totalUsers = users.length;
    const totalReviews = reviews.length;
    const pendingReviewsCount = reviews.filter(r => r.status === 'pending').length;
    const approvedReviewsCount = reviews.filter(r => r.status === 'approved').length;

    // Total visitors across all destinations
    const totalVisitors = services.reduce((acc, s) => acc + (s.visitCount || 2500), 0);

    // Average rating
    const totalRatingSum = services.reduce((acc, s) => acc + s.rating, 0);
    const averageRating =
      totalServices > 0 ? Number((totalRatingSum / totalServices).toFixed(1)) : 5.0;

    // Category breakdown (with visitor count per category)
    const categoryStats: CategoryStat[] = categories.map(cat => {
      const catServices = services.filter(s => s.categoryId === cat.id);
      const count = catServices.length;
      const percentage = totalServices > 0 ? Math.round((count / totalServices) * 100) : 0;
      const catVisitors = catServices.reduce((sum, s) => sum + (s.visitCount || 2500), 0);
      return {
        categoryId: cat.id,
        categoryName: cat.nameVi,
        count,
        percentage,
        totalVisitors: catVisitors,
      };
    });

    // Rating distribution (1 to 5 stars)
    const ratingDistribution: RatingStat[] = [5, 4, 3, 2, 1].map(stars => {
      const count = reviews.filter(r => Math.round(r.rating) === stars).length;
      const percentage = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
      return {
        stars,
        count,
        percentage,
      };
    });

    // All services sorted by visitor count (descending)
    const allServicesVisitorStats: VisitorSpotStat[] = [...services]
      .sort((a, b) => (b.visitCount || 2500) - (a.visitCount || 2500) || b.rating - a.rating)
      .map(s => {
        const vCount = s.visitCount || 2500;
        const share =
          totalVisitors > 0 ? Number(((vCount / totalVisitors) * 100).toFixed(1)) : 0;
        return {
          id: s.id,
          name: s.name,
          categoryId: s.categoryId,
          categoryName: s.categoryName || 'Dịch vụ Đà Lạt',
          district: s.district,
          address: s.address,
          visitCount: vCount,
          rating: s.rating,
          reviewCount: s.reviewCount,
          priceDisplay: s.priceDisplay,
          image:
            s.images && s.images.length > 0
              ? s.images[0]
              : 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80',
          visitorSharePercent: share,
        };
      });

    const mostVisitedService =
      allServicesVisitorStats.length > 0 ? allServicesVisitorStats[0] : null;
    const topVisitedServices = allServicesVisitorStats.slice(0, 10);

    // Top 5 highest rated services
    const topServices = [...services]
      .sort((a, b) => b.rating - a.rating || (b.visitCount || 0) - (a.visitCount || 0))
      .slice(0, 5)
      .map(s => ({
        id: s.id,
        name: s.name,
        rating: s.rating,
        reviewCount: s.reviewCount,
        visitCount: s.visitCount || 2500,
        categoryName: s.categoryName || 'Dịch vụ',
      }));

    return {
      totalServices,
      totalCategories,
      totalUsers,
      totalReviews,
      pendingReviewsCount,
      approvedReviewsCount,
      totalVisitors,
      averageRating,
      categoryStats,
      ratingDistribution,
      mostVisitedService,
      topVisitedServices,
      allServicesVisitorStats,
      topServices,
    };
  }
}

export const statsService = new AdminStatsService();
