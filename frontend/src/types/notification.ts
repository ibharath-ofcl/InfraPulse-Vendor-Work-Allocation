export type NotificationSeverity = 'INFO' | 'SUCCESS' | 'WARNING' | 'HIGH' | 'CRITICAL';

export interface PlatformNotificationItem {
  id: string;
  recipientUserId: string;
  category: string;
  severity: NotificationSeverity | string;
  eventType: string;
  title: string;
  message: string;
  referenceType?: string | null;
  referenceId?: string | null;
  deepLink?: string | null;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface PlatformNotificationPage {
  items: PlatformNotificationItem[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
  unreadCount: number;
}
