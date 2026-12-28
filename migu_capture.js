// 咪咕悦看 - 凭证抓取（http-request 全局拦截）
// 打开 App 时自动抓 Cookie / UA / dSDaipTi。
// 首次抓到 Cookie 时弹一次通知（每 2 小时最多一次），用于确认脚本已生效。
// 放行：$done({})

const P = 'migu_yuekan_';

function run() {
  try {
    const req = $request;
    const headers = req.headers || {};
    const url = req.url || '';

    const cookie = headers['Cookie'] || headers['cookie'] || '';
    const ua = headers['User-Agent'] || headers['user-agent'] || '';

    if (cookie) {
      const prev = $persistentStore.read(P + 'cookie');
      $persistentStore.write(cookie, P + 'cookie');
      $persistentStore.write(String(Date.now()), P + 'cookie_ts');
      if (ua) $persistentStore.write(ua, P + 'ua');

      // 首次抓取 / 每 2 小时提醒一次，确认脚本在跑
      const lastNotice = Number($persistentStore.read(P + 'notice_ts') || 0);
      if (!prev || Date.now() - lastNotice > 2 * 3600 * 1000) {
        $persistentStore.write(String(Date.now()), P + 'notice_ts');
        $notification.post('咪咕悦看·凭证已抓到', '', 'Cookie 已更新，签到脚本可用');
      }
    }

    // 抓 dSDaipTi（按路径缓存）
    const m = url.match(/[?&]dSDaipTi=([^&]+)/);
    if (m) {
      const sig = decodeURIComponent(m[1]);
      $persistentStore.write(sig, P + 'sig');
      $persistentStore.write(url.split('?')[0], P + 'sig_' + url.split('?')[0]);
    }
  } catch (e) {}
  $done({});
}

run();
