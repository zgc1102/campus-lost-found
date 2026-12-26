"""Normalize text for moderation without making a single word a verdict.

The normalizer produces several views of the same text:

- raw: NFKC, lower case, zero-width characters removed
- compact: spaces, punctuation, symbols and emoji removed
- canonical: common network homophones and rare-character variants folded
  (for example 出生 -> 畜生, 傻屄 -> 傻逼), used as a *candidate* view only
- pinyin: tone-less Hanyu Pinyin, so "sha bi", "shabi" and "傻 逼" meet
- initials: first letters of each syllable, so "sb" can reach the AI

The caller must use these as recall signals / model context, not as an
automatic final decision. The AIs still judge the whole sentence.
"""
import re
import unicodedata

try:
    from pypinyin import Style, lazy_pinyin
except Exception:  # pragma: no cover - the server still runs without pinyin
    Style = None
    lazy_pinyin = None

_ZERO_WIDTH = re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060\ufeff\u00ad]")
_HAN = r"\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff"
_KEEP = re.compile(r"[^a-z0-9" + _HAN + r"]")
_ASCII_TOKEN = re.compile(r"[a-z]{2,}")

# Common phrase-level network variants. These are not used to replace the
# original text; they add a normalized view for recall and model context.
PHRASE_VARIANTS = {
    "傻逼": ["傻屄", "煞笔", "沙比", "傻批", "杀笔", "傻比", "傻b", "sb", "shabi"],
    "畜生": ["出生", "初生", "畜牲", "出生啊"],
    "操你妈": ["草泥马", "草你妈", "操你马", "草你马", "操你娘"],
    "杂种": ["杂皮", "扎皮", "杂种仔"],
}

# A small rare-character fold for characters that frequently appear in
# insults and are often used to evade ordinary keyword matching.
RARE_CHARS = {
    "屄": "逼",
    "㞗": "鸡",
    "肏": "操",
    "屌": "吊",
    "㚻": "鸡",
    "尻": "考",
}

# Short phrase patterns used only as candidate recall.  "出生" is a normal
# word and must never be rejected by itself; it is one candidate form of
# 畜生 and the AI will examine the context.
_FOLD_PAIRS = []
for _canonical, _variants in PHRASE_VARIANTS.items():
    for _v in _variants:
        _FOLD_PAIRS.append((_v, _canonical))
_FOLD_PAIRS.sort(key=lambda x: len(x[0]), reverse=True)


def _readable(text):
    return _ZERO_WIDTH.sub("", unicodedata.normalize("NFKC", str(text or "")).lower())


def _compact(text):
    return _KEEP.sub("", text)


def _canonical(text):
    out = text
    for ch, repl in RARE_CHARS.items():
        if ch in out:
            out = out.replace(ch, repl)
    for variant, canonical in _FOLD_PAIRS:
        if variant in out:
            out = out.replace(variant, canonical)
    return out


def _rare_only(text):
    out = text
    for ch, repl in RARE_CHARS.items():
        if ch in out:
            out = out.replace(ch, repl)
    return out


def _pinyin(text):
    if not lazy_pinyin or not text:
        return ""
    try:
        parts = lazy_pinyin(text, style=Style.NORMAL, errors="default")
        return "".join(str(x) for x in parts).lower()
    except Exception:
        return ""


def _initials(text):
    if not lazy_pinyin or not text:
        return ""
    try:
        parts = lazy_pinyin(text, style=Style.FIRST_LETTER, errors="default")
        return "".join(str(x)[:1] for x in parts).lower()
    except Exception:
        return ""


def forms(text):
    raw = _readable(text)
    compact = _compact(raw)
    canonical = _canonical(compact)
    return {
        "raw": raw,
        "compact": compact,
        "canonical": canonical,
        "pinyin": _pinyin(compact),
        "canonical_pinyin": _pinyin(canonical),
        "initials": _initials(compact),
        "canonical_initials": _initials(canonical),
    }


def _variants(word):
    base = _compact(_readable(word))
    values = {base, _canonical(base)}
    for ph in PHRASE_VARIANTS.get(base, []) or []:
        values.add(_compact(_readable(ph)))
        values.add(_canonical(_compact(_readable(ph))))
    # Some words are themselves a variant of a canonical phrase.
    for variant, canonical in _FOLD_PAIRS:
        if base == _compact(_readable(variant)):
            values.add(_canonical(base))
    if pinyin_available() and len(re.findall(r"[" + _HAN + r"]", base)) >= 2:
        for value in list(values):
            values.add(_pinyin(value))
            values.add(_initials(value))
            values.add(_pinyin(_canonical(value)))
            values.add(_initials(_canonical(value)))
    values = {v for v in values if v and len(v) >= 2}
    return values


def pinyin_available():
    return lazy_pinyin is not None


def contains_variant(text, word):
    """Return True when text matches word in normal, compact, rare/homophone
    or pinyin/initial form. This is a recall function, not a punishment.
    """
    base_forms = _variants(word)
    if not base_forms:
        return False
    t = forms(text)
    haystacks = {
        t["compact"], t["canonical"], t["pinyin"],
        t["canonical_pinyin"], t["initials"], t["canonical_initials"],
    }
    for variant in base_forms:
        if variant.isascii():
            # Short initials such as "sb" should not match inside an English
            # word. Longer pinyin can be matched in the compact stream.
            if len(variant) <= 2:
                if re.search(r"(?<![a-z])" + re.escape(variant) + r"(?![a-z])", t["raw"]):
                    return True
            elif variant in t["compact"] or variant in t["pinyin"] or variant in t["canonical"]:
                return True
        elif variant in t["compact"] or variant in t["canonical"]:
            return True
    return False


def context_hint(text, limit=4):
    """Small, privacy-conscious hint added to AI prompts. It never includes
    the full original text and never makes a decision.
    """
    t = forms(text)
    hints = []
    if t["compact"] != t["raw"] and any(ch.isalnum() for ch in t["compact"]):
        hints.append("去空格/符号：" + t["compact"][:180])
    if t["canonical"] != t["compact"] and any(ch in t["raw"] for ch in RARE_CHARS):
        hints.append("生僻字候选归一：" + _rare_only(t["compact"])[:180])
    if t["pinyin"]:
        hints.append("拼音：" + t["pinyin"][:220])
    if t["initials"]:
        hints.append("拼音首字母：" + t["initials"][:220])
    return "\n".join(hints[:limit])


def is_obfuscated(text):
    """Whether the text shows signs of deliberate or accidental evasion.

    The AI still receives the text even when this is False.  This flag is
    used only to decide whether an optional web search second opinion is
    worth the extra latency.
    """
    raw = _readable(text)
    compact = _compact(raw)
    if compact and raw != compact:
        # spaces or symbols between CJK / Han-containing tokens
        if re.search(r"[" + _HAN + r"][\s·•._\-*/\\|]+[" + _HAN + r"]", raw):
            return True
    if any(ch in raw for ch in RARE_CHARS):
        return True
    return False
