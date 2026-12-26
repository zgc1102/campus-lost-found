"""聊天实时安全守卫（独立模块）。

只负责聊天消息的快速风险发现和 AI 复核：
- 本地规则先秒级命中
- 命中后异步调用 DeepSeek 复核
- 结果给聊天界面做提示/警告

不负责举报记录、聊天发送、管理端页面。
"""
import json
import os
import queue
import re
import threading
import time
import uuid
import urllib.error
import urllib.request
import risk_profile
import moderation_policy
import enforcement
import chat_lexicon
import lexicon_lifecycle
import chat_escalation
from moderation_normalize import context_hint, is_obfuscated
import moderation_web

_LOCK = threading.Lock()
_QUEUE = queue.Queue()
_STARTED = False
_BASE_DIR = "."
ALERT_FILE = "chat_guard_alerts.json"


def init(base_dir):
    global _BASE_DIR
    _BASE_DIR = os.path.abspath(base_dir)


def _path():
    return os.path.join(_BASE_DIR, ALERT_FILE)


def _load():
    try:
        with open(_path(), "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except Exception:
        return []


def _save(rows):
    tmp = _path() + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(rows[-2000:], f, ensure_ascii=False, indent=2)
    os.replace(tmp, _path())


def _now():
    return int(time.time() * 1000)


def _clip(v, n):
    return str(v or "").strip()[:n]


def _context(messages):
    rows = []
    for m in (messages or [])[-12:]:
        who = "发布者" if m.get("from") == "owner" else "申请人"
        rows.append("%s：%s" % (who, _clip(m.get("text"), 300)))
    return "\n".join(rows)


def local_hits(text):
    return chat_lexicon.scan(text)


def _last_alert(kind, target_id):
    rows = _load()
    matches = [r for r in rows if r.get("kind") == kind and r.get("targetId") == target_id]
    return matches[-1] if matches else None


def status(kind, target_id, owner):
    alert = _last_alert(kind, target_id)
    if not alert:
        return {"active": False, "status": "", "warning": "", "reportId": ""}
    warning = ""
    if (alert.get("warningFor") == owner
            and alert.get("warning")
            and alert.get("status") not in ("dismissed", "resolved")):
        warning = alert.get("warning")
    notice = ""
    if (alert.get("counterpartFor") == owner
            and alert.get("counterpartNotice")
            and alert.get("status") in ("auto_warned", "auto_limited")):
        notice = alert.get("counterpartNotice")
    return {
        "active": alert.get("status") in ("reviewing", "reviewed",
                                          "auto_warned", "auto_limited"),
        "status": alert.get("status") or "",
        "warning": warning,
        "counterpartNotice": notice,
        "reportId": alert.get("id") or "",
    }


def admin_list():
    with _LOCK:
        rows = _load()
    return rows[-300:][::-1]


def get(alert_id):
    with _LOCK:
        rows = _load()
    return next((r for r in rows if r.get("id") == alert_id), None)


def _ai_config():
    return {
        "api_key": os.environ.get("REPORT_AI_API_KEY", "").strip(),
        "base_url": os.environ.get("REPORT_AI_BASE_URL", "https://api.deepseek.com").strip().rstrip("/"),
        "model": os.environ.get("REPORT_AI_MODEL", "deepseek-flash").strip(),
    }


def _ai_review(alert):
    cfg = _ai_config()
    if not cfg["api_key"]:
        return None
    prompt = (
        "你是校园失物招领平台的聊天安全审核员。只判断“当前消息”是否包含"
        "辱骂、人身威胁、恐吓报复、性骚扰、色情擦边、诈骗转账、广告刷屏、"
        "代考、隐私泄露，以及性别/地域/民族/性取向歧视、政治极端或煽动性言论。"
        "历史对话只能用来理解当前这句话的语境，不能把历史违规重复算到当前正常消息上。"
        "注意识别谐音、缩写、拆字、emoji、反讽和隐晦暗示；"
        "正常的报警、防身提醒、引用对方原话或正当维权不要误判。"
        "只输出 JSON，不要解释："
        '{"verdict":"safe|suspicious|violation","risk":0-100,'
        '"categories":["..."],"reason":"不超过60字"}\n\n'
        "当前消息：%s\n最近对话：\n%s\n规范化候选（仅帮助理解，不代表结论）：\n%s"
        % (_clip(alert.get("text"), 400), _context(alert.get("messages")), context_hint(alert.get("text")))
    )
    payload = {
        "model": cfg["model"],
        "temperature": 0,
        "max_tokens": 300,
        "response_format": {"type": "json_object"},
        "thinking": {"type": "disabled"},
        "messages": [
            {"role": "system", "content": "你是严格但克制的校园安全审核员，只输出 JSON。只判断当前消息本身；历史对话只用于理解语境，不要因为历史消息已经处理过就重复判定当前正常消息违规。要结合上下文识别辱骂威胁、歧视和政治极端内容，但不要把正常报警、引用或维权当成违规。"},
            {"role": "user", "content": prompt},
        ],
    }
    req = urllib.request.Request(
        cfg["base_url"] + "/chat/completions",
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json", "Authorization": "Bearer " + cfg["api_key"]},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as r:
            data = json.loads(r.read().decode("utf-8"))
        content = data["choices"][0]["message"]["content"] or ""
        m = re.search(r"\{[\s\S]*\}", content)
        obj = json.loads(m.group(0)) if m else {}
        verdict = obj.get("verdict")
        if verdict not in ("safe", "suspicious", "violation"):
            verdict = "suspicious"
        try:
            risk = max(0, min(100, int(obj.get("risk") or 0)))
        except Exception:
            risk = 0
        cats = obj.get("categories")
        return {
            "ok": True,
            "source": "ai",
            "verdict": verdict,
            "risk": risk,
            "categories": [str(x)[:30] for x in cats[:8]] if isinstance(cats, list) else [],
            "reason": _clip(obj.get("reason"), 240),
            "model": cfg["model"],
            "at": _now(),
        }
    except Exception as e:
        return {"ok": False, "source": "ai-error", "verdict": "suspicious", "risk": 0,
                "categories": [], "reason": "AI 复核暂时不可用：" + str(e)[:60], "model": cfg["model"], "at": _now()}


def _process(alert_id):
    with _LOCK:
        rows = _load()
        alert = next((r for r in rows if r.get("id") == alert_id), None)
    if not alert:
        return
    result = _ai_review(alert)
    if not result:
        return
    # 可选联网第二意见：仅对存疑/违规或有混淆迹象的消息，用带搜索的模型复核词义。
    try:
        if moderation_web.enabled() and (result.get("verdict") != "safe" or is_obfuscated(alert.get("text") or "")):
            _cfg = _ai_config()
            _web = moderation_web.review(
                alert.get("text") or "",
                mode="chat",
                context=_context(alert.get("messages")),
                api_key=_cfg.get("api_key") or "",
                base_url=_cfg.get("base_url") or "",
            )
            if _web:
                _web["ok"] = True
                result = moderation_web.merge_chat(result, _web)
    except Exception:
        pass
    if (not result.get("reason") or int(result.get("risk") or 0) == 0) and alert.get("localHits"):
        result = {
            "ok": True,
            "source": "local+ai-fallback",
            "verdict": "violation",
            "risk": 82,
            "categories": ["言语骚扰"],
            "reason": "AI 复核返回空结果，本地规则命中：" + "、".join(alert.get("localHits") or [])[:60],
            "model": result.get("model") or "",
            "at": _now(),
        }
    with _LOCK:
        rows = _load()
        alert = next((r for r in rows if r.get("id") == alert_id), None)
        if not alert:
            return
        alert["ai"] = result
        alert["ai"] = result
        alert["reviewedAt"] = _now()
        sender = alert.get("senderOwner") or ""
        history = risk_profile.get_level(sender)
        history_level = history.get("level", "normal")
        history_count = int(history.get("count") or 0)
        decision = moderation_policy.decide(result.get("verdict"), result.get("risk"),
                                            result.get("categories"), history_level,
                                            alert.get("localHits"))
        escalation = None
        if decision.get("action") in ("warn", "mute_chat"):
            escalation = chat_escalation.record(sender, alert.get("kind"), alert.get("targetId"))
            if escalation.get("action") in ("module", "platform"):
                decision = {
                    "action": "mute_chat",
                    "status": "auto_limited",
                    "reason": escalation.get("reason"),
                    "mute_minutes": escalation.get("minutes") or 30,
                    "escalated": escalation.get("action"),
                }
        alert["action"] = decision
        alert["status"] = decision.get("status") or "auto_safe"
        if decision.get("mute_minutes"):
            try:
                scope = "platform" if decision.get("escalated") == "platform" else "module:" + str(alert.get("kind") or "")
                enforcement.mute_chat(sender, decision.get("mute_minutes"),
                                      decision.get("reason"), alert.get("id"), scope)
                alert["mutedUntil"] = _now() + int(decision.get("mute_minutes")) * 60 * 1000
                alert["muteScope"] = scope
            except Exception:
                pass
        if decision.get("action") in ("warn", "mute_chat"):
            alert["warningFor"] = sender
            label = {"claim": "失物招领", "report": "拾光码", "help": "爱心求助"}.get(alert.get("kind"), "聊天")
            if decision.get("action") == "warn":
                strikes = (escalation or {}).get("strikes") or 1
                if history_count > 0:
                    alert["warning"] = (
                        "本次是第 %d 次提醒，不暂停聊天。你近 30 天在%s已有 %d 次不良记录；"
                        "再出现严重违规或连续违规，将暂停该板块，甚至全平台暂停。"
                        % (strikes, label, history_count)
                    )
                else:
                    alert["warning"] = (
                        "本次是第 %d 次提醒，不暂停聊天；普通提醒最多两次，"
                        "连续多次或严重违规将升级暂停。" % strikes
                    )
            else:
                is_platform = decision.get("escalated") == "platform" or alert.get("muteScope") == "platform"
                alert["warning"] = (
                    "基于你近期在%s的 %d 次不良记录和本次严重违规，本次已升级为全平台暂停 2 小时。"
                    % (label, history_count)
                    if is_platform
                    else "基于你近期在%s的 %d 次不良记录和本次严重违规，本次聊天已暂停；其他板块仍可使用。"
                    % (label, history_count)
                )
            alert["warningAt"] = _now()
            alert["counterpartFor"] = alert.get("targetOwner") or ""
            cats = "、".join((result.get("categories") or [])[:2])
            alert["counterpartNotice"] = (
                "对方因严重聊天违规%s，已被暂停聊天。" % (("（" + cats + "）") if cats else "")
                if decision.get("action") == "mute_chat"
                else "对方因聊天言语不当，已被系统提醒。"
            )
        if decision.get("action") in ("warn", "mute_chat"):
            try:
                risk_profile.note_violation(sender, "chat_guard",
                                            result.get("reason"), max(45, result.get("risk") or 0),
                                            alert.get("id"),
                                            "module:" + str(alert.get("kind") or ""))
                if escalation and escalation.get("countAsTwo"):
                    risk_profile.note_violation(sender, "chat_guard_escalation",
                                                "连续违规升级", 90, alert.get("id"),
                                                "module:" + str(alert.get("kind") or ""),
                                                dedupe=False)
            except Exception:
                pass
        for word in alert.get("localHits") or []:
            try:
                if decision.get("action") == "none":
                    lexicon_lifecycle.record_normal(word, alert.get("id"), result.get("reason"))
                else:
                    lexicon_lifecycle.record_violation(word, alert.get("id"), result.get("reason"))
            except Exception:
                pass
        _save(rows)


def _worker():
    while True:
        alert_id = _QUEUE.get()
        try:
            _process(alert_id)
        except Exception:
            pass
        finally:
            _QUEUE.task_done()


def start_worker():
    global _STARTED
    if _STARTED:
        return
    _STARTED = True
    threading.Thread(target=_worker, daemon=True).start()


def observe(kind, target_id, item_id, from_side, target_owner, text, messages, sender_owner=""):
    """每条聊天消息调用；本地命中或高风险用户才进入 AI 队列。"""
    hits = local_hits(text)
    forced = risk_profile.needs_full_scan(sender_owner, str(kind or "") + ":" + str(target_id or ""))
    if not hits and not forced:
        return None
    alert_id = "cg_" + uuid.uuid4().hex[:12]
    row = {
        "id": alert_id,
        "kind": kind,
        "targetId": target_id,
        "itemId": item_id or "",
        "fromSide": from_side,
        "senderOwner": sender_owner or "",
        "targetOwner": target_owner or "",
        "text": _clip(text, 500),
        "messages": (messages or [])[-12:],
        "localHits": hits,
        "forced": forced,
        "status": "reviewing",
        "createdAt": _now(),
    }
    with _LOCK:
        rows = _load()
        rows.append(row)
        _save(rows)
    _QUEUE.put(alert_id)
    return row
