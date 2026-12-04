import { useEffect, useRef, useState } from "react";
import { Bell, Check, X } from "lucide-react";
import axios from "../../api/axios";

const apiBaseUrl = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/$/, "");

function NotificationBell({ userId }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;

    axios.get("/api/notifications")
      .then(({ data }) => {
        if (!active) return;
        setNotifications((current) => {
          const byId = new Map(data.data.notifications.map((item) => [item._id, item]));
          current.forEach((item) => {
            if (!byId.has(item._id)) byId.set(item._id, item);
          });
          return [...byId.values()]
            .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
            .slice(0, 50);
        });
        setUnreadCount((current) => Math.max(current, data.data.unreadCount));
        setError("");
      })
      .catch((requestError) => {
        console.error("Unable to load notifications:", requestError);
        if (active) {
          setError(requestError.response?.data?.message || "Unable to load notifications.");
        }
      });

    const events = new EventSource(`${apiBaseUrl}/api/notifications/events`, {
      withCredentials: true,
    });
    events.addEventListener("notification", (event) => {
      const notification = JSON.parse(event.data);
      setNotifications((current) => {
        if (current.some((item) => item._id === notification._id)) return current;
        return [notification, ...current].slice(0, 50);
      });
      setUnreadCount((current) => current + 1);
    });

    return () => {
      active = false;
      events.close();
    };
  }, [userId]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function closeOnOutsideClick(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [isOpen]);

  async function markAsRead(notification) {
    if (notification.isRead) return;
    try {
      await axios.patch(`/api/notifications/${notification._id}/read`);
      setNotifications((current) => current.map((item) => (
        item._id === notification._id ? { ...item, isRead: true } : item
      )));
      setUnreadCount((current) => Math.max(0, current - 1));
    } catch (requestError) {
      console.error("Unable to mark notification as read:", requestError);
      setError(requestError.response?.data?.message || "Unable to update notification.");
    }
  }

  async function markAllAsRead() {
    try {
      await axios.patch("/api/notifications/read-all");
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
      setError("");
    } catch (requestError) {
      console.error("Unable to mark all notifications as read:", requestError);
      setError(requestError.response?.data?.message || "Unable to update notifications.");
    }
  }

  async function clearNotification(notification) {
    try {
      await axios.delete(`/api/notifications/${notification._id}`);
      setNotifications((current) => current.filter((item) => item._id !== notification._id));
      if (!notification.isRead) setUnreadCount((current) => Math.max(0, current - 1));
    } catch (requestError) {
      console.error("Unable to clear notification:", requestError);
      setError(requestError.response?.data?.message || "Unable to clear notification.");
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="relative rounded-lg p-2 text-slate-400 transition hover:bg-slate-50 hover:text-slate-700"
      >
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] font-semibold leading-4 text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          aria-label="Notifications"
          className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
            <button
              type="button"
              onClick={markAllAsRead}
              disabled={!unreadCount}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:cursor-default disabled:text-slate-300"
            >
              Mark all as read
            </button>
          </div>
          {error && <p role="alert" className="px-4 py-2 text-xs text-red-600">{error}</p>}
          <ul className="max-h-[min(26rem,70vh)] divide-y divide-slate-100 overflow-y-auto">
            {notifications.map((notification) => (
              <li
                key={notification._id}
                className={`flex gap-3 px-4 py-3 ${notification.isRead ? "bg-white" : "bg-blue-50/70"}`}
              >
                <button
                  type="button"
                  onClick={() => markAsRead(notification)}
                  className="min-w-0 flex-1 text-left"
                  aria-label={`${notification.isRead ? "" : "Mark as read: "}${notification.title}`}
                >
                  <span className="block text-sm font-semibold text-slate-800">{notification.title}</span>
                  <span className="mt-1 block text-xs leading-5 text-slate-600">{notification.message}</span>
                  <time
                    className="mt-1.5 block text-[11px] text-slate-400"
                    dateTime={notification.createdAt}
                  >
                    {new Date(notification.createdAt).toLocaleString()}
                  </time>
                </button>
                <div className="flex shrink-0 items-start gap-1">
                  {!notification.isRead && <Check aria-hidden="true" size={14} className="mt-1 text-blue-600" />}
                  <button
                    type="button"
                    onClick={() => clearNotification(notification)}
                    aria-label={`Clear ${notification.title}`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X size={14} />
                  </button>
                </div>
              </li>
            ))}
            {!notifications.length && (
              <li className="px-4 py-8 text-center text-sm text-slate-400">You're all caught up.</li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}

export default NotificationBell;
