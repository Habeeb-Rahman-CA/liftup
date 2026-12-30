import type { UserProfile, UpdateProfilePayload } from '@liftup/types';
import { requestJson } from './client';

export const usersApi = {
  getProfile(): Promise<UserProfile> {
    return requestJson('/api/v1/users/profile', 'Failed to fetch user profile');
  },

  updateProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
    return requestJson('/api/v1/users/profile', 'Failed to update profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteAccount(): Promise<{ success: boolean; message: string }> {
    return requestJson('/api/v1/users/me', 'Failed to delete account', {
      method: 'DELETE',
    });
  },
};
