
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { OwnerSidebar } from "../../../components/owner-dashboard/owner-sidebar";
import {
  BellIcon,
  CalendarIcon,
  FileIcon,
  GridIcon,
  StoreIcon,
  UserIcon,
} from "../../../components/owner-dashboard/dashboard-icons";
import styles from "./admin-shell.module.css";

function UsersIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.2 11.1a3.2 3.2 0 1 0-4.4-3 3.2 3.2 0 0 0 4.4 3Z" />
      <path d="M3.8 19.2c.7-2.8 3-4.7 5.9-4.7s5.2 1.9 5.9 4.7" />
      <path d="M14.4 12.2a2.7 2.7 0 1 0-3.3-4" />
      <path d="M15.8 19.2c-.3-1.4-1.1-2.6-2.2-3.4" />
    </svg>
  );
}

function EarningsIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.5" y="6.5" width="17" height="12" rx="2" />
      <path d="M7.5 10.5h4M7.5 14.5h2" />
      <circle cx="16" cy="12.5" r="2" />
    </svg>
  );
}

function ReviewsIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 3.8 2.5 5.1 5.6.8-4.1 4 .9 5.6-4.9-2.6-4.9 2.6.9-5.6-4.1-4 5.6-.8L12 3.8Z" />
    </svg>
  );
}

const navigationItems = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    icon: GridIcon,
    group: "Manage",
  },
  {
    href: "/admin/users",
    label: "Users",
    icon: UsersIcon,
    group: "Manage",
  },
  {
    href: "/admin/bookings",
    label: "Bookings",
    icon: CalendarIcon,
    group: "Manage",
  },
  {
    href: "/admin/pet-marketplace",
    label: "Pet Marketplace",
    icon: StoreIcon,
    group: "Manage",
    activePrefixes: ["/admin/marketplace"],
  },
  {
    href: "/admin/blogs",
    label: "Blogs",
    icon: FileIcon,
    group: "Manage",
  },
  {
    href: "/admin/earnings",
    label: "Earnings",
    icon: EarningsIcon,
    group: "Manage",
  },
  {
    href: "/admin/finance",
    label: "Finance operations",
    icon: EarningsIcon,
    group: "Manage",
  },
  {
    href: "/admin/reviews",
    label: "Reviews",
    icon: ReviewsIcon,
    group: "Manage",
  },
  {
    href: "/admin/profile",
    label: "My Profile",
    icon: UserIcon,
    group: "Account",
  },
];

function getRoleLabel(role) {
  if (!role) return "";

  if (role === "admin") {
    return "System Admin";
  }

  return String(role)
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function AdminShell({ admin, children }) {
  const router = useRouter();

  const [pendingAds, setPendingAds] = useState(0);

  const notificationButtonRef = useRef(null);

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [notificationsActionError, setNotificationsActionError] = useState("");
  const [notificationsActionLoading, setNotificationsActionLoading] = useState(false);
  const [notificationRefresh, setNotificationRefresh] = useState(0);

  const unreadNotificationCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  const name = admin?.fullName || "Admin User";
  const roleLabel = getRoleLabel(admin?.role);

  useEffect(() => {
    fetch("/api/admin/ads?status=pending")
      .then((response) => (response.ok ? response.json() : []))
      .then((ads) => setPendingAds(Array.isArray(ads) ? ads.length : 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return undefined;

    let cancelled = false;

    (async () => {
      try {
        const response = await fetch("/api/admin/notifications");

        if (response.status === 401 || response.status === 403) {
          router.replace("/login");
          return;
        }

        let payload;

        try {
          payload = await response.json();
        } catch {
          throw new Error(
            `Notification service returned an invalid response (HTTP ${response.status}).`
          );
        }

        if (!response.ok) {
          throw new Error(
            payload.message ||
              `Notifications request failed (HTTP ${response.status}).`
          );
        }

        const validNotifications =
          Array.isArray(payload.notifications) &&
          payload.notifications.every(
            (notification) =>
              notification &&
              typeof notification.notification_id === "string" &&
              typeof notification.is_read === "boolean" &&
              typeof notification.created_date === "string"
          );

        if (!validNotifications) {
          throw new Error(
            "Notification service returned data in an unexpected format."
          );
        }

        if (!cancelled) {
          setNotifications(payload.notifications);
        }
      } catch (loadError) {
        if (!cancelled) {
          setNotificationsError(
            loadError instanceof TypeError
              ? "The notification service could not be reached. Check your network and try again."
              : loadError.message || "Notifications could not be loaded."
          );
        }
      } finally {
        if (!cancelled) {
          setNotificationsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [notificationsOpen, notificationRefresh, router]);

  async function markAllNotificationsRead() {
    setNotificationsActionError("");
    setNotificationsActionLoading(true);

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      let payload;

      try {
        payload = await response.json();
      } catch {
        throw new Error(
          `Notification service returned an invalid response (HTTP ${response.status}).`
        );
      }

      if (!response.ok) {
        throw new Error(
          payload.message ||
            `Notifications update failed (HTTP ${response.status}).`
        );
      }

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        }))
      );
    } catch (actionError) {
      setNotificationsActionError(
        actionError instanceof TypeError
          ? "The notification service could not be reached. Check your network and try again."
          : actionError.message || "Notifications could not be updated."
      );
    } finally {
      setNotificationsActionLoading(false);
    }
  }

  function toggleNotifications() {
    if (!notificationsOpen) {
      setNotificationsLoading(true);
      setNotificationsError("");
      setNotificationsActionError("");
    }

    setNotificationsOpen((open) => !open);
  }

  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message || "Logout failed.");
      }

      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return (
    <div className={`${styles.shell} admin-shell`}>
      <OwnerSidebar
        items={navigationItems.map((item) => ({
          ...item,
          ...(item.label === "Pet Marketplace" ? { badge: pendingAds } : {}),
        }))}
        homeHref="/admin/dashboard"
        navigationLabel="Admin navigation"
        navigationId="admin-sidebar-navigation"
        navigationName="admin"
        onLogout={handleLogout}
      />
      <main className={styles.mainContent}>
        <header className={styles.topBar}>
          <div className={styles.headerActions}>
            <div className={styles.notificationWrap}>
              <button
                type="button"
                className={styles.notificationButton}
                ref={notificationButtonRef}
                aria-label={`Notifications${
                  notifications.length
                    ? `, ${unreadNotificationCount} unread`
                    : ""
                }`}
                aria-controls={
                  notificationsOpen
                    ? "admin-notifications-panel"
                    : undefined
                }
                aria-expanded={notificationsOpen}
                onClick={toggleNotifications}
              >
                <BellIcon className="size-[18px]" />

                {unreadNotificationCount > 0 && (
                  <span className={styles.notificationBadge}>
                    {unreadNotificationCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <section
                  className={styles.notificationPanel}
                  id="admin-notifications-panel"
                  aria-label="Notifications"
                >
                  <div className={styles.notificationPanelHeading}>
                    <strong>Notifications</strong>

                    {unreadNotificationCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        disabled={notificationsActionLoading}
                      >
                        {notificationsActionLoading
                          ? "Marking…"
                          : "Mark all read"}
                      </button>
                    )}
                  </div>

                  {notificationsError ? (
                    <div
                      className={styles.notificationMessage}
                      role="alert"
                    >
                      <p>{notificationsError}</p>

                      <button
                        type="button"
                        onClick={() => {
                          setNotificationsError("");
                          setNotificationsLoading(true);
                          setNotificationRefresh((value) => value + 1);
                        }}
                      >
                        Try again
                      </button>
                    </div>
                  ) : notificationsLoading ? (
                    <p
                      className={styles.notificationMessage}
                      role="status"
                    >
                      Loading notifications…
                    </p>
                  ) : notifications.length ? (
                    <ul className={styles.notificationList}>
                      {notifications.map((notification) => (
                        <li
                          className={
                            notification.is_read
                              ? styles.notificationItem
                              : `${styles.notificationItem} ${styles.notificationUnread}`
                          }
                          key={notification.notification_id}
                        >
                          <span>
                            {notification.message ||
                              "You have a new notification."}
                          </span>

                          <time dateTime={notification.created_date}>
                            {new Intl.DateTimeFormat("en-US", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            }).format(
                              new Date(notification.created_date)
                            )}
                          </time>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.notificationMessage}>
                      No notifications yet.
                    </p>
                  )}

                  {notificationsActionError && (
                    <p
                      className={styles.notificationActionError}
                      role="alert"
                    >
                      {notificationsActionError}
                    </p>
                  )}
                </section>
              )}
            </div>

            <i aria-hidden="true" />

            <div className={styles.adminIdentity}>
              <div className={styles.identityText}>
                <strong>{name}</strong>
                {roleLabel && <span>{roleLabel}</span>}
              </div>

              <span className={styles.identityAvatar}>
                {name.slice(0, 1).toUpperCase()}
              </span>
            </div>
          </div>
        </header>

        <div className={`${styles.pageContent} admin-page-content`}>
          {children}
        </div>
      </main>
    </div>
  );
}
