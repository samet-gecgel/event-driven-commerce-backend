import type { UserRole } from '@prisma/client';

export interface UserResponse {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateProfileInput {
  firstName?: string | undefined;
  lastName?: string | undefined;
}

export interface UpdateUserInput {
  firstName?: string | undefined;
  lastName?: string | undefined;
  role?: UserRole | undefined;
  isActive?: boolean | undefined;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface UserListQuery {
  page?: number | undefined;
  limit?: number | undefined;
  role?: UserRole | undefined;
  isActive?: boolean | undefined;
  search?: string | undefined;
}
