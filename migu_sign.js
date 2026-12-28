// 咪咕悦看 - 签到任务脚本（cron 兜底 / 手动运行）
// 依赖：先打开一次咪咕悦看 → migu_capture 抓 Cookie，migu_autosign 抓 executeUrl
// 说明：executeUrl 里的 t token 是短时效防盗链 token，autosign 会在拦截瞬间自动签到；
//       本脚本是兜底——用最近一次缓存的 executeUrl + Cookie 再签一次。
//       若 t token 已过期会返回「防盗链校验失败」，此时重新打开 App 让 autosign 触发即可。

const P = 'migu_yuekan_';
const REF = 'https://n.cmread.com/nap/p/qdnew.jsp?hideAllTitleBar=1&titleTransparent=3&welfareIndex=1';

function get(url, headers, cb) {
  $httpClient.get({ url: url, headers: headers, timeout: 15 }, cb);
}

function main() {
  const cookie = $persistentStore.read(P + 'cookie');
  const ua = $persistentStore.read(P + 'ua') || 'CMREAD_iPhone_Appstore_1206*2622_V12.15.3';
  const exec = $persistentStore.read(P + 'executeUrl');

  if (!cookie) {
    $done({ title: '咪咕悦看签到', content: '未抓到 Cookie\n先打开咪咕悦看 → 福利中心，再回来运行' });
    return;
  }

  if (!exec) {
    // 没有 executeUrl，说明 autosign 没拦截到（可能今天已签到，或没进福利中心页）
    // 退而求其次：查签到状态
    get('https://n.cmread.com/nap/ftl/welfare_daily_sign.acq', {
      'User-Agent': ua, 'Cookie': cookie, 'x-requested-with': 'XMLHttpRequest', 'Referer': REF
    }, function (err, resp, data) {
      if (err) return $done({ title: '咪咕悦看签到', content: '查询失败: ' + err });
      try {
        const j = JSON.parse(data);
        $done({ title: '咪咕悦看签到', content: '无待签到的 executeUrl\n(可能今日已签到)\n' + String(data).slice(0, 150) });
      } catch (e) {
        $done({ title: '咪咕悦看签到', content: String(data).slice(0, 150) });
      }
    });
    return;
  }

  // 有 executeUrl，发起签到
  const fullUrl = exec.indexOf('http') === 0 ? exec : 'https://n.cmread.com' + exec;
  get(fullUrl, {
    'User-Agent': ua, 'Cookie': cookie, 'Referer': REF, 'x-requested-with': 'XMLHttpRequest', 'accept': '*/*'
  }, function (err, resp, data) {
    if (err) return $done({ title: '咪咕悦看签到', content: '签到请求失败: ' + err });
    try {
      const j = JSON.parse(data);
      const code = String(j.code || j.status || '');
      const msg = j.msg || j.message || '';
      if (code === '200' || code === '0') {
        $done({ title: '咪咕悦看签到', content: '签到成功 ✅ ' + msg });
      } else {
        $done({ title: '咪咕悦看签到', content: msg + '\n(code=' + code + ')\n若提示防盗链失败=t token 过期，重新打开 App 触发自动签到' });
      }
    } catch (e) {
      $done({ title: '咪咕悦看签到', content: String(data).slice(0, 150) });
    }
  });
}

main();
