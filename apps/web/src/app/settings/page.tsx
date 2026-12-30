'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { usersApi, notificationsApi, clearAuthStorage } from '@/lib/api-client';
import { offlineDB } from '@/lib/offline-db';
import {
  getPushSupportInfo,
  getCurrentPushSubscription,
  subscribeBrowserToPush,
  unsubscribeBrowserFromPush,
  type PushSupportInfo,
} from '@/lib/push-notifications';
import { isNativeApp } from '@/lib/runtime';
import { syncNativeDailyReminder, sendNativeTestNotification } from '@/lib/native-notifications';
import {
  Button,
  Input,
  Label,
  Badge,
  SwitchCard,
  ErrorBanner,
  EditButton,
  ConfirmDialog,
  UserAvatar,
  AVATAR_COLORS,
  resolveAvatarColor,
} from '@/components/ui';
import {
  User,
  Palette,
  Bell,
  BellRing,
  Clock,
  Check,
  Loader2,
  Send,
  Smartphone,
  CheckCircle2,
  Shield,
  FileText,
  Trash2,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import type { NotificationPreferenceDto } from '@liftup/types';

export default function SettingsPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshProfile } = useAuth();

  // Profile state (username & avatar background color)
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [name, setName] = useState('');
  const [avatarColor, setAvatarColor] = useState<string>('emerald');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  // Notifications state
  const [pushSupport, setPushSupport] = useState<PushSupportInfo>({
    supported: false,
    isIOS: false,
    isStandalone: false,
    permission: 'unsupported',
  });
  const [isDeviceSubscribed, setIsDeviceSubscribed] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferenceDto | null>(null);
  const [reminderTime, setReminderTime] = useState('07:30');
  const [loadingNotif, setLoadingNotif] = useState(true);
  const [togglingPush, setTogglingPush] = useState(false);
  const [savingTime, setSavingTime] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [notifSuccess, setNotifSuccess] = useState<string | null>(null);

  // Delete Account state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setAvatarColor(resolveAvatarColor(user.avatar).id);
    }
  }, [user]);

  const loadNotificationState = useCallback(async () => {
    const native = isNativeApp();
    if (native) {
      setPushSupport({
        supported: true,
        isIOS: false,
        isStandalone: true,
        permission: 'granted',
      });
    } else {
      setPushSupport(getPushSupportInfo());
    }
    try {
      const [prefs, browserSub] = await Promise.all([
        notificationsApi.getPreferences(),
        native ? Promise.resolve(null) : getCurrentPushSubscription().catch(() => null),
      ]);
      setNotifPrefs(prefs);
      setReminderTime(prefs.workoutReminderTime || '07:30');
      setIsDeviceSubscribed(native ? Boolean(prefs.enabled) : Boolean(browserSub));
    } catch (err: any) {
      setNotifError(err.message || 'Failed to load notification settings');
    } finally {
      setLoadingNotif(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadNotificationState();
    }
  }, [user, loadNotificationState]);

  const showTempNotifSuccess = (msg: string) => {
    setNotifSuccess(msg);
    window.setTimeout(() => setNotifSuccess(null), 3500);
  };

  // Profile Save Handler
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError(null);
    setProfileSaved(false);

    try {
      await usersApi.updateProfile({
        name: name.trim() || undefined,
        avatar: avatarColor,
      });
      await refreshProfile();
      setIsEditingProfile(false);
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 3000);
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelEditProfile = () => {
    if (user) {
      setName(user.name || '');
      setAvatarColor(resolveAvatarColor(user.avatar).id);
    }
    setProfileError(null);
    setIsEditingProfile(false);
  };

  // Master Push Toggle Handler
  const handleTogglePush = async (enable: boolean) => {
    setTogglingPush(true);
    setNotifError(null);
    setNotifSuccess(null);

    try {
      if (isNativeApp()) {
        await syncNativeDailyReminder(enable, reminderTime);
        const updatedPrefs = await notificationsApi.updatePreferences({
          enabled: enable,
          workoutReminderEnabled: enable,
        });
        setNotifPrefs(updatedPrefs);
        setIsDeviceSubscribed(enable);
        showTempNotifSuccess(
          enable
            ? 'Daily workout notifications enabled on this device.'
            : 'Notifications disabled on this device.',
        );
        return;
      }

      if (enable) {
        const { publicKey, configured } = await notificationsApi.getVapidPublicKey();
        if (!configured || !publicKey) {
          throw new Error(
            'Push notifications are not configured on the server yet (missing VAPID keys).',
          );
        }

        const subscriptionPayload = await subscribeBrowserToPush(publicKey);
        const updatedPrefs = await notificationsApi.subscribe(subscriptionPayload);
        setNotifPrefs(updatedPrefs);
        setIsDeviceSubscribed(true);
        setPushSupport(getPushSupportInfo());
        showTempNotifSuccess('Push notifications enabled on this device.');
      } else {
        const endpoint = await unsubscribeBrowserFromPush();
        const updatedPrefs = endpoint
          ? await notificationsApi.unsubscribe(endpoint)
          : await notificationsApi.updatePreferences({ enabled: false });
        setNotifPrefs(updatedPrefs);
        setIsDeviceSubscribed(false);
        showTempNotifSuccess('Push notifications disabled on this device.');
      }
    } catch (err: any) {
      setNotifError(err.message || 'Failed to update push notification subscription');
    } finally {
      setTogglingPush(false);
    }
  };

  // Daily Workout Reminder Toggle Handler
  const handleToggleWorkoutReminder = async (enabled: boolean) => {
    setNotifError(null);
    try {
      if (isNativeApp()) {
        await syncNativeDailyReminder(enabled, reminderTime);
      }
      const updated = await notificationsApi.updatePreferences({
        workoutReminderEnabled: enabled,
      });
      setNotifPrefs(updated);
    } catch (err: any) {
      setNotifError(err.message || 'Failed to update workout reminder setting');
    }
  };

  // Save Reminder Time Handler
  const handleSaveReminderTime = async () => {
    setSavingTime(true);
    setNotifError(null);
    try {
      if (isNativeApp() && notifPrefs?.workoutReminderEnabled) {
        await syncNativeDailyReminder(true, reminderTime);
      }
      const updated = await notificationsApi.updatePreferences({
        workoutReminderTime: reminderTime,
      });
      setNotifPrefs(updated);
      showTempNotifSuccess(`Daily workout reminder set for ${reminderTime}.`);
    } catch (err: any) {
      setNotifError(err.message || 'Failed to save reminder time');
    } finally {
      setSavingTime(false);
    }
  };

  // Send Test Notification Handler
  const handleSendTest = async () => {
    setSendingTest(true);
    setNotifError(null);
    setNotifSuccess(null);
    try {
      if (isNativeApp()) {
        await sendNativeTestNotification();
        showTempNotifSuccess('Test notification scheduled on this device.');
        return;
      }
      const res = await notificationsApi.sendTest();
      if (res.success) {
        showTempNotifSuccess(
          `Test notification sent to ${res.sent} ${res.sent === 1 ? 'device' : 'devices'}.`,
        );
      } else {
        setNotifError('Could not deliver test notification. Try disabling and re-enabling push.');
      }
    } catch (err: any) {
      setNotifError(err.message || 'Failed to send test notification');
    } finally {
      setSendingTest(false);
    }
  };

  // Permanently Delete Account Handler
  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      await usersApi.deleteAccount();
      clearAuthStorage();
      await offlineDB.clearActiveSession().catch(() => {});
      try {
        window.localStorage.removeItem('liftup_active_workout_v1');
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(new CustomEvent('liftup:session-expired'));
      setDeleteConfirmOpen(false);
      router.replace('/login');
    } catch (err: any) {
      setDeleteError(err?.message || 'Failed to delete account');
      setDeleteConfirmOpen(false);
    } finally {
      setDeletingAccount(false);
    }
  };

  if (authLoading || !user) {
    return (
      <main className="flex-1 p-3.5 sm:p-8 max-w-2xl mx-auto w-full space-y-4 pb-32 sm:pb-20 animate-pulse">
        <div className="h-8 w-36 bg-zinc-800/80 rounded-xl" />
        <div className="h-56 bg-zinc-900/80 border border-zinc-800 rounded-2xl" />
        <div className="h-64 bg-zinc-900/80 border border-zinc-800 rounded-2xl" />
      </main>
    );
  }

  const isPushActive = Boolean(notifPrefs?.enabled && isDeviceSubscribed);
  const timeChanged = notifPrefs && reminderTime !== notifPrefs.workoutReminderTime;

  return (
    <main className="flex-1 p-3.5 sm:p-8 max-w-2xl mx-auto w-full space-y-5 sm:space-y-6 pb-32 sm:pb-20">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">Settings</h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Manage your profile details and daily workout reminders.
        </p>
      </div>

      {/* ------------------------------------------------------------------- */}
      {/* 1. PROFILE SECTION (Username & Avatar Color)                        */}
      {/* ------------------------------------------------------------------- */}
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800/90 overflow-hidden">
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-400">
              <User className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Profile</h2>
              <p className="text-[11px] text-zinc-400">Your display name and avatar color</p>
            </div>
          </div>

          {!isEditingProfile && (
            <EditButton
              variant="outline"
              size="md"
              onClick={() => {
                setProfileError(null);
                setProfileSaved(false);
                setIsEditingProfile(true);
              }}
              title="Edit profile"
            />
          )}
        </div>

        <div className="p-4 space-y-4">
          <ErrorBanner message={profileError} onDismiss={() => setProfileError(null)} />

          {profileSaved && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Profile saved.</span>
            </div>
          )}

          {!isEditingProfile ? (
            /* Read-Only View Mode */
            <div className="flex items-center gap-3.5 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80">
              <UserAvatar name={user.name} email={user.email} color={user.avatar} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-zinc-100 truncate">
                  {user.name || 'Athlete'}
                </p>
                <p className="text-xs text-zinc-400 truncate mt-0.5">{user.email}</p>
              </div>
            </div>
          ) : (
            /* Edit Mode */
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Avatar Preview + Color Picker */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80">
                <UserAvatar name={name} email={user.email} color={avatarColor} size="lg" />

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="text-[11px] font-medium text-zinc-400 flex items-center gap-1.5">
                    <Palette className="h-3.5 w-3.5 text-zinc-500" />
                    <span>Avatar Color</span>
                  </div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {AVATAR_COLORS.map(color => {
                      const isSelected = avatarColor === color.id;
                      return (
                        <button
                          key={color.id}
                          type="button"
                          onClick={() => setAvatarColor(color.id)}
                          title={color.label}
                          aria-label={`Select ${color.label} avatar color`}
                          aria-pressed={isSelected}
                          className={`h-8 w-8 rounded-full border flex items-center justify-center transition-transform active:scale-95 touch-manipulation cursor-pointer ${
                            color.swatch
                          } ${
                            isSelected
                              ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-zinc-950 scale-105'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5 text-white stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Username / Display Name */}
              <div className="space-y-1">
                <Label htmlFor="settings-name" className="text-[11px] font-medium text-zinc-400">
                  Username
                </Label>
                <Input
                  id="settings-name"
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Enter your display name"
                  autoFocus
                  className="bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs h-9 rounded-xl focus:border-emerald-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={savingProfile}
                  onClick={handleCancelEditProfile}
                  className="text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 text-xs h-9 px-3.5 rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingProfile}
                  className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-9 px-4 rounded-xl font-medium gap-1.5"
                >
                  {savingProfile ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Save Profile</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------------- */}
      {/* 2. NOTIFICATIONS SECTION (VAPID Web Push & Daily Workout Reminder)  */}
      {/* ------------------------------------------------------------------- */}
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800/90 overflow-hidden">
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-400">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Notifications</h2>
              <p className="text-[11px] text-zinc-400">
                Daily workout reminder for your active schedule
              </p>
            </div>
          </div>

          {!loadingNotif && notifPrefs && (
            <Badge
              variant="outline"
              className={
                isPushActive
                  ? 'border-emerald-800/80 bg-emerald-950/60 text-emerald-300 text-[10px]'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-500 text-[10px]'
              }
            >
              {isPushActive ? 'Active' : 'Off'}
            </Badge>
          )}
        </div>

        <div className="p-4 space-y-4">
          <ErrorBanner message={notifError} onDismiss={() => setNotifError(null)} />

          {notifSuccess && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notifSuccess}</span>
            </div>
          )}

          {!pushSupport.supported && pushSupport.reason && (
            <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-amber-200 text-xs flex items-start gap-2.5">
              <Smartphone className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{pushSupport.reason}</span>
            </div>
          )}

          {loadingNotif ? (
            <div className="py-6 flex items-center justify-center text-zinc-500 text-xs gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
              <span>Loading notification settings...</span>
            </div>
          ) : (
            <>
              {/* Master Push Toggle */}
              <SwitchCard
                checked={isPushActive}
                onChange={handleTogglePush}
                disabled={togglingPush || !pushSupport.supported}
                title="Push Notifications"
                subtitle={
                  togglingPush
                    ? 'Updating subscription...'
                    : isPushActive
                      ? `Subscribed on this device (${notifPrefs?.subscribedDevicesCount || 1} total)`
                      : 'Receive workout reminders even when the app is closed'
                }
                icon={<BellRing className="h-4 w-4" />}
              />

              {/* Daily Workout Reminder Toggle & Time Picker */}
              <div className="space-y-3 pt-1">
                <SwitchCard
                  checked={Boolean(notifPrefs?.workoutReminderEnabled)}
                  onChange={handleToggleWorkoutReminder}
                  disabled={!isPushActive}
                  title="Daily Workout Reminder"
                  subtitle="Notifies you which workout session is scheduled today"
                  icon={<Clock className="h-4 w-4" />}
                />

                {/* Configurable Time */}
                <div
                  className={`p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    !isPushActive || !notifPrefs?.workoutReminderEnabled ? 'opacity-50' : ''
                  }`}
                >
                  <div>
                    <Label htmlFor="reminder-time" className="text-xs font-semibold text-zinc-200">
                      Reminder Time
                    </Label>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Based on your timezone ({user.timezone || 'UTC'})
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Input
                      id="reminder-time"
                      type="time"
                      value={reminderTime}
                      disabled={!isPushActive || !notifPrefs?.workoutReminderEnabled || savingTime}
                      onChange={e => setReminderTime(e.target.value)}
                      className="h-9 w-auto px-3 rounded-xl bg-zinc-900 border-zinc-800 text-zinc-100 font-mono text-xs focus:border-emerald-600 [color-scheme:dark]"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        !isPushActive ||
                        !notifPrefs?.workoutReminderEnabled ||
                        savingTime ||
                        !timeChanged
                      }
                      onClick={handleSaveReminderTime}
                      className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-9 px-3 rounded-xl font-medium"
                    >
                      {savingTime ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Send Test Notification */}
              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-3 flex-wrap">
                <p className="text-[11px] text-zinc-400">Send a test alert to this device.</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!isPushActive || sendingTest}
                  onClick={handleSendTest}
                  className="border-zinc-700 bg-zinc-950 hover:bg-zinc-800 text-zinc-200 hover:text-emerald-300 text-xs h-9 px-3.5 rounded-xl gap-1.5"
                >
                  {sendingTest ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                  <span>{sendingTest ? 'Sending...' : 'Send Test Notification'}</span>
                </Button>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------------- */}
      {/* 3. LEGAL SECTION (Privacy Policy & Terms of Service)                */}
      {/* ------------------------------------------------------------------- */}
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800/90 overflow-hidden">
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-400">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Legal</h2>
            <p className="text-[11px] text-zinc-400">Privacy policy and terms of service</p>
          </div>
        </div>

        <div className="p-4 space-y-2.5">
          <Link
            href="/privacy"
            className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-950 transition-colors group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 text-emerald-400">
                <Shield className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-100">Privacy Policy</p>
                <p className="text-[11px] text-zinc-400 truncate">
                  How your workout and account data are handled
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-zinc-500 group-hover:text-zinc-200 transition-colors shrink-0" />
          </Link>

          <Link
            href="/terms"
            className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-950 transition-colors group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 text-emerald-400">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-100">Terms of Service</p>
                <p className="text-[11px] text-zinc-400 truncate">
                  Usage terms and exercise safety disclaimer
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-zinc-500 group-hover:text-zinc-200 transition-colors shrink-0" />
          </Link>
        </div>
      </section>

      {/* ------------------------------------------------------------------- */}
      {/* 4. DANGER ZONE (Delete Account Card)                                */}
      {/* ------------------------------------------------------------------- */}
      <section className="rounded-2xl bg-zinc-900 border border-red-950/80 overflow-hidden">
        <div className="p-4 border-b border-red-950/60 bg-red-950/15 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-950/80 border border-red-900/80 text-red-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Danger Zone</h2>
            <p className="text-[11px] text-zinc-400">Permanent account actions</p>
          </div>
        </div>

        <div className="p-4 space-y-3">
          <ErrorBanner message={deleteError} onDismiss={() => setDeleteError(null)} />

          <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-100">Delete Account</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Permanently remove your account, workout schedules, custom exercises, and logs.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={deletingAccount}
              onClick={() => setDeleteConfirmOpen(true)}
              className="border-red-900/70 bg-red-950/40 hover:bg-red-950/80 text-red-300 hover:text-red-200 text-xs h-9 px-3.5 rounded-xl gap-1.5 shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Account</span>
            </Button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        title="Delete your account?"
        variant="danger"
        confirmLabel="Delete Permanently"
        isLoading={deletingAccount}
        onConfirm={handleDeleteAccount}
        onClose={() => {
          if (!deletingAccount) setDeleteConfirmOpen(false);
        }}
        description={
          <div>
            This permanently deletes your account (
            <strong className="text-zinc-100">{user.email}</strong>) and all workout schedules,
            custom exercises, and logged sessions. This cannot be undone.
          </div>
        }
      />
    </main>
  );
}
