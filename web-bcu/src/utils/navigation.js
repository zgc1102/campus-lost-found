const STACK_KEY = 'bcu:viewStack'

function viewPart(key) {
  const text = String(key || '')
  const at = text.indexOf('|')
  return at < 0 ? text : text.slice(0, at)
}

export function viewFromRouteKey(key) {
  return viewPart(key)
}

export function readRouteStack() {
  try {
    const raw = sessionStorage.getItem(STACK_KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list.map((x) => String(x || '')).filter(Boolean) : []
  } catch (_) {
    return []
  }
}

export function writeRouteStack(list) {
  try {
    sessionStorage.setItem(STACK_KEY, JSON.stringify((list || []).map((x) => String(x || '')).filter(Boolean)))
  } catch (_) {}
}

// 兼容旧调用；现在返回目标取导航栈中的上一页，不再是一个覆盖式 key。
export function rememberReturn() {}

export function takeReturn(fallback = 'home') {
  const stack = readRouteStack()
  if (stack.length > 1) return viewPart(stack[stack.length - 2])
  return fallback
}
