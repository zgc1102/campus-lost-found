export const DEMO_ANNOUNCEMENTS = [
  {
    id: 'demo-notice-1',
    title: '失物招领点调整通知',
    body: '校内失物招领点近期有调整，请以现场指示和最新公告为准。\n如果你有物品遗失或捡到物品，也可以直接在拾光里发布寻物 / 招领。',
    publishedAt: 1761954840000,
    pinned: true,
    demo: true
  },
  {
    id: 'demo-notice-2',
    title: '校园失物招领与爱心互助',
    body: '拾光里是清华校园公益失物招领与爱心互助平台。发布寻物、招领和爱心求助，AI 会协助审核和匹配。',
    publishedAt: 1761868440000,
    demo: true
  },
  {
    id: 'demo-notice-3',
    title: '拾光码：给失物一张身份证',
    body: '给水杯、电脑、校园卡贴一张自己的拾光码。捡到的人扫码后可以联系你，不需要公开手机号。',
    publishedAt: 1761782040000,
    demo: true
  },
  {
    id: 'demo-notice-4',
    title: '失物雷达：主动匹配',
    body: '发布寻物或招领后，系统会持续比对站内相似线索，匹配成功后通过通知提醒双方。',
    publishedAt: 1761695640000,
    demo: true
  },
  {
    id: 'demo-notice-5',
    title: '寻物侦探：按路线推理',
    body: '没发布也能用。填写丢了什么、走过哪里、平时放在口袋还是背包，智能助手会给出下一步寻找建议。',
    publishedAt: 1761609240000,
    demo: true
  }
]

export function demoToSlide(item) {
  return {
    star: item.pinned ? '📌' : '📢',
    name: item.title,
    sub: '校园公告 · ' + new Date(item.publishedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
    body: item.body || '',
    demo: true
  }
}
