"""Retained image history for claims and pickup reports.

The old schema stored only the latest image (``supplementImage`` / ``photo``).
Keep that field for backward compatibility, but always expose and append to a
history list so a new upload never replaces the original evidence.
"""


def _moderation(value):
    if isinstance(value, dict):
        return {k: v for k, v in value.items()
                if k in ("ok", "safe", "category", "confidence", "reason")}
    return {}


def _row(item, fallback_at=0):
    if isinstance(item, str):
        return {"image": item, "moderation": {}, "at": fallback_at}
    if not isinstance(item, dict):
        return None
    image = str(item.get("image") or "").strip()
    if not image:
        return None
    return {
        "image": image,
        "moderation": _moderation(item.get("moderation") or item.get("imageModeration")),
        "at": int(item.get("at") or item.get("createdAt") or fallback_at or 0),
    }


def claim_images(claim):
    rows = claim.get("supplementImages") or []
    out = []
    for item in rows:
        row = _row(item, claim.get("updatedAt") or claim.get("createdAt") or 0)
        if row:
            out.append(row)
    if not out and claim.get("supplementImage"):
        out.append({
            "image": claim["supplementImage"],
            "moderation": _moderation(claim.get("imageModeration")),
            "at": int(claim.get("imageUpdatedAt") or claim.get("updatedAt") or claim.get("createdAt") or 0),
        })
    return out


def append_claim_image(claim, image, moderation, at):
    rows = claim_images(claim)
    row = {"image": image, "moderation": _moderation(moderation), "at": int(at or 0)}
    rows.append(row)
    claim["supplementImages"] = rows
    claim["supplementImage"] = image
    claim["imageModeration"] = row["moderation"]
    claim["imageUpdatedAt"] = row["at"]
    return row


def report_images(report):
    rows = report.get("photos") or []
    out = []
    for item in rows:
        row = _row(item, report.get("createdAt") or 0)
        if row:
            out.append(row)
    if not out and report.get("photo"):
        out.append({
            "image": report["photo"],
            "moderation": _moderation(report.get("photoModeration")),
            "at": int(report.get("photoUpdatedAt") or report.get("createdAt") or 0),
        })
    return out


def append_report_image(report, image, moderation, at):
    rows = report_images(report)
    row = {"image": image, "moderation": _moderation(moderation), "at": int(at or 0)}
    rows.append(row)
    report["photos"] = rows
    report["photo"] = image
    report["photoModeration"] = row["moderation"]
    report["photoUpdatedAt"] = row["at"]
    return row
