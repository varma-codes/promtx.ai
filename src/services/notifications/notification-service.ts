export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

const notifications: NotificationItem[] = [];

export function createNotification(params: {
  userId: string;
  title: string;
  message: string;
}): NotificationItem {
  const item: NotificationItem = {
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId: params.userId,
    title: params.title,
    message: params.message,
    isRead: false,
    createdAt: new Date().toISOString()
  };
  notifications.push(item);
  return item;
}

export function getUserNotifications(userId: string): NotificationItem[] {
  return notifications.filter((n) => n.userId === userId);
}
