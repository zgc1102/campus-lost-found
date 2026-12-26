// 管理端独立 API 层：只依赖管理端 token，不读取用户端游客身份、账号缓存或页面状态。
const API_BASE = '/bcu-api'

async function adminCall(path, options = {}) {
  const { token = '', timeout = 20000, method = 'GET', body, headers: extraHeaders = {} } = options
  const headers = { ...extraHeaders }
  if (token) headers['X-Admin-Token'] = token
  if (body !== undefined && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  let res
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body !== undefined ? body : undefined,
      signal: controller.signal
    })
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('读取超时，请检查网络后重试')
    throw e
  } finally {
    clearTimeout(timer)
  }
  if (!res.ok) {
    let message = 'HTTP ' + res.status
    let bodyData = null
    try {
      bodyData = await res.json()
      if (bodyData && bodyData.error) message = bodyData.error
    } catch (_) {}
    const err = new Error(message)
    err.status = res.status
    err.body = bodyData
    throw err
  }
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

export const adminApi = {
  adminLogin(password) {
    return adminCall('/login', { method: 'POST', body: JSON.stringify({ password }) })
  },
  adminItems(token) {
    return adminCall('/admin/items', { token, timeout: 60000 })
  },
  adminStats(token) {
    return adminCall('/admin/stats', { token, timeout: 60000 })
  },
  adminConfig(token) {
    return adminCall('/admin/ai/config', { token, timeout: 60000 })
  },
  adminSaveConfig(config, token) {
    return adminCall('/admin/ai/config', { method: 'POST', token, body: JSON.stringify(config) })
  },
  adminAccounts(token) {
    return adminCall('/admin/accounts', { token, timeout: 60000 })
  },
  adminBanAccount(id, banned, token) {
    return adminCall('/admin/accounts/' + encodeURIComponent(id) + '/ban', {
      method: 'POST', token, body: JSON.stringify({ banned })
    })
  },
  adminSpecialNumbers(token) {
    return adminCall('/admin/special-numbers', { token, timeout: 60000 })
  },
  adminSpecialSave(phone, remove, token) {
    return adminCall('/admin/special-numbers', {
      method: 'POST', token, body: JSON.stringify({ phone, remove })
    })
  },
  adminReset(token) {
    return adminCall('/admin/reset', { method: 'POST', token })
  },
  adminAiTest(config, token) {
    return adminCall('/admin/ai/test', { method: 'POST', token, body: JSON.stringify(config) })
  },
  adminPhoneApprove(id, token) {
    return adminCall('/admin/items/' + encodeURIComponent(id) + '/phone-approve', {
      method: 'POST', token
    })
  },
  adminAiReview(id, token) {
    return adminCall('/admin/ai/review/' + encodeURIComponent(id), { method: 'POST', token })
  },
  adminAiReviewAll(token) {
    return adminCall('/admin/ai/review-all', { method: 'POST', token })
  },
  adminAnnouncements(token) {
    return adminCall('/admin/announcements', { token, timeout: 60000 })
  },
  adminCreateAnnouncement(payload, token) {
    return adminCall('/admin/announcements', { method: 'POST', token, body: JSON.stringify(payload) })
  },
  adminPatchAnnouncement(id, payload, token) {
    return adminCall('/admin/announcements/' + encodeURIComponent(id), {
      method: 'PATCH', token, body: JSON.stringify(payload)
    })
  },
  adminDeleteAnnouncement(id, token) {
    return adminCall('/admin/announcements/' + encodeURIComponent(id), { method: 'DELETE', token })
  },
  adminDeploy(token) {
    return adminCall('/admin/deploy', { method: 'POST', token })
  },
  adminDeployLog(token) {
    return adminCall('/admin/deploy-log', { token, timeout: 60000 })
  },
  adminPatch(id, payload, token) {
    return adminCall('/admin/items/' + encodeURIComponent(id), {
      method: 'PATCH', token, body: JSON.stringify(payload)
    })
  },
  adminReports(token) {
    return adminCall('/admin/moderation/reports', { token, timeout: 60000 })
  },
  adminAppeals(token) {
    return adminCall('/admin/moderation/appeals', { token, timeout: 60000 })
  },
  adminUnmute(token, owner, scope = '') {
    return adminCall('/admin/enforcement/unmute/' + encodeURIComponent(owner)
      + (scope ? '?scope=' + encodeURIComponent(scope) : ''), {
      method: 'PATCH', token, body: '{}'
    })
  }
}
