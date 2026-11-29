/**
 * Auth & User Service (Assigned to: Tuấn Anh)
 * Handles login, registration, password recovery, profile editing, and account status.
 */

import { Role, User } from '../types';
import { GUEST_USER, storageService } from './storageService';
import { mysqlApiService } from './mysqlApiService';

class AuthService {
  async login(usernameOrEmail: string, passwordPlain: string): Promise<{ success: boolean; user?: User; error?: string }> {
    const cleanInput = usernameOrEmail.trim().toLowerCase();

    const users = await storageService.getUsers();

    const user = users.find(
      u => u.username.toLowerCase() === cleanInput || u.email.toLowerCase() === cleanInput
    );

    if (!user) {
      return { success: false, error: 'Tài khoản không tồn tại trong hệ thống' };
    }

    if (user.status === 'blocked') {
      return { success: false, error: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên' };
    }

    // Mật khẩu mặc định: admin / admin123, các tài khoản mẫu khác / 123456
    const isValid = await storageService.verifyPassword(user.username, passwordPlain);
    if (!isValid) {
      return { success: false, error: 'Mật khẩu không chính xác' };
    }

    await storageService.saveCurrentUser(user);
    return { success: true, user };
  }

  async loginAsGuest(): Promise<{ success: boolean; user: User }> {
    await storageService.saveCurrentUser(GUEST_USER);
    return { success: true, user: GUEST_USER };
  }

  async register(data: {
    username: string;
    email: string;
    fullName: string;
    phone: string;
    passwordPlain: string;
    role?: Role;
  }): Promise<{ success: boolean; user?: User; error?: string }> {
    if (!data.username.trim() || !data.email.trim() || !data.fullName.trim() || !data.passwordPlain) {
      return { success: false, error: 'Vui lòng điền đầy đủ các thông tin bắt buộc (*)' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
      return { success: false, error: 'Địa chỉ Email không hợp lệ' };
    }
    if (data.passwordPlain.length < 4) {
      return { success: false, error: 'Mật khẩu phải có ít nhất 4 ký tự' };
    }

    const users = await storageService.getUsers();

    if (data.username.trim().toLowerCase() === 'guest' || data.username.trim().toLowerCase() === 'khach') {
      return { success: false, error: 'Tên đăng nhập "guest" là tài khoản hệ thống dành riêng cho Khách' };
    }

    if (users.some(u => u.username.toLowerCase() === data.username.trim().toLowerCase())) {
      return { success: false, error: 'Tên đăng nhập này đã được sử dụng' };
    }

    if (users.some(u => u.email.toLowerCase() === data.email.trim().toLowerCase())) {
      return { success: false, error: 'Địa chỉ Email này đã được đăng ký' };
    }

    const newUser: User = {
      id: `USR_${Date.now()}`,
      username: data.username.trim(),
      email: data.email.trim(),
      fullName: data.fullName.trim(),
      phone: data.phone.trim(),
      avatar: data.role === 'admin'
        ? 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80'
        : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      role: data.role || 'user',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    await storageService.saveUsers(users);
    const passwordSaved = await storageService.setPassword(newUser.username, data.passwordPlain);
    if (!passwordSaved) {
      return { success: false, error: 'Không lưu được mật khẩu cho tài khoản mới, vui lòng thử lại' };
    }
    return { success: true, user: newUser };
  }

  /** Bước 1 quên mật khẩu: máy chủ tạo mã OTP ngẫu nhiên và gửi về dưới dạng tin nhắn mô phỏng. */
  async requestPasswordOtp(emailOrPhone: string): Promise<{ success: boolean; error?: string; demoOtp?: string }> {
    if (!emailOrPhone.trim()) {
      return { success: false, error: 'Vui lòng nhập Email hoặc Số điện thoại' };
    }
    const result = await mysqlApiService.requestPasswordOtp(emailOrPhone.trim());
    const status = result ? result.status : null;
    if (status === null) {
      return { success: false, error: 'Không kết nối được máy chủ, không thể gửi mã OTP' };
    }
    if (status === 404) {
      return { success: false, error: 'Không tìm thấy tài khoản với Email/SĐT này' };
    }
    if (status !== 200) {
      return { success: false, error: 'Không gửi được mã OTP, vui lòng thử lại' };
    }
    return { success: true, demoOtp: result?.demoOtp };
  }

  /** Bước 2 quên mật khẩu: máy chủ kiểm tra OTP rồi mới đặt mật khẩu mới. */
  async resetPassword(
    emailOrPhone: string,
    otp: string,
    newPasswordPlain: string
  ): Promise<{ success: boolean; error?: string }> {
    const result = await mysqlApiService.resetPasswordWithOtp(emailOrPhone.trim(), otp.trim(), newPasswordPlain);
    if (result === null) {
      return { success: false, error: 'Không kết nối được máy chủ, vui lòng thử lại sau' };
    }
    if (!result.ok) {
      if (result.error === 'OTP_INVALID') {
        return { success: false, error: 'Mã OTP không chính xác' };
      }
      if (result.error === 'OTP_EXPIRED') {
        return { success: false, error: 'Mã OTP đã hết hạn hoặc chưa được gửi, vui lòng gửi lại mã' };
      }
      return { success: false, error: 'Không đặt lại được mật khẩu, vui lòng thử lại' };
    }
    return { success: true };
  }

  async updateProfile(userId: string, updates: Partial<User>): Promise<User | null> {
    const users = await storageService.getUsers();
    const index = users.findIndex(u => u.id === userId);

    if (index === -1) return null;

    const updatedUser = { ...users[index], ...updates };
    users[index] = updatedUser;
    await storageService.saveUsers(users);

    const currentUser = await storageService.getCurrentUser();
    if (currentUser && currentUser.id === userId) {
      await storageService.saveCurrentUser(updatedUser);
    }

    return updatedUser;
  }

  async toggleUserBlock(userId: string): Promise<User | null> {
    const users = await storageService.getUsers();
    const index = users.findIndex(u => u.id === userId);

    if (index === -1) return null;

    const newStatus = users[index].status === 'active' ? 'blocked' : 'active';
    users[index].status = newStatus;
    await storageService.saveUsers(users);

    return users[index];
  }

  async logout(): Promise<void> {
    await storageService.saveCurrentUser(null);
  }

  /**
   * Khi mở lại app: người dùng đã lưu chỉ còn hiệu lực nếu máy chủ xác nhận token phiên.
   * Không kết nối được máy chủ thì giữ nguyên (chế độ offline).
   */
  async restoreSession(storedUser: User | null): Promise<User | null> {
    if (!storedUser || storedUser.role === 'guest') return storedUser;
    const session = await mysqlApiService.getSession();
    if (session === null) return storedUser;
    if (session.user?.id !== storedUser.id) {
      await storageService.saveCurrentUser(null);
      return null;
    }
    return storedUser;
  }
}

export const authService = new AuthService();
