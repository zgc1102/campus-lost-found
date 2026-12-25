"""Read helpers for the owner-side pickup-code activity pages."""
import media_history


def new_notify_count(tag):
    total = int(tag.get("notifyCount") or 0)
    seen = int(tag.get("notifySeenCount") or 0)
    return max(0, total - seen)


def mark_notifications_seen(tag):
    tag["notifySeenCount"] = int(tag.get("notifyCount") or 0)
    return tag


def owner_activity(tag):
    return {
        "lastNotifyAt": int(tag.get("lastNotifyAt") or 0),
        "newNotifyCount": new_notify_count(tag),
    }


def notification_row(report):
    photos = media_history.report_images(report)
    return {
        "id": report.get("id") or "",
        "at": int(report.get("createdAt") or 0),
        "itemName": report.get("itemName") or "",
        "message": report.get("message") or "",
        "status": report.get("status") or "pending",
        "photos": photos,
    }
