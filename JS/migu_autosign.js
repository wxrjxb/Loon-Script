// 咪咕悦看 - 自动签到（http-response 拦截 queryUserCurrencyClock.json）
// 打开福利中心 → queryUserCurrencyClock.json 下发 executeUrl（含防盗链 t token）
// → 本脚本拦截响应，提取 executeUrl，立即发起签到。
// 签到接口校验的是 t token（防盗链），不需要 dSDaipTi（与碎片/抽奖不同）。

const P = 'migu_yuekan_';
const FALLBACK_REF = 'https://n.cmread.com/nap/p/qdnew.jsp?hideAllTitleBar=1&titleTransparent=3&welfareIndex=1';

function run() {
  let body = '';
  try { body = ($response && $response.body) || ''; } catch (e) {}

  const reqUrl = ($request && $request.url) || '';
  if (reqUrl.indexOf('queryUserCurrencyClock.json') < 0) {
    $done({});
    return;
  }

  let executeUrl = null;
  try {
    const j = JSON.parse(body);
    executeUrl = (j.date && j.date.executeUrl) || null;
  } catch (e) {}

  // Cookie：优先用 capture 缓存的完整 Cookie，其次用本次请求的 Cookie 头
  const reqHeaders = ($request && $request.headers) || {};
  const reqCookie = reqHeaders['Cookie'] || reqHeaders['cookie'] || '';
  const cookie = reqCookie || $persistentStore.read(P + 'cookie') || '';

  if (!executeUrl) {
    // 拿不到 executeUrl（可能今日已签到 / body 被 gzip / 接口异常）——通知一下方便排查
    let hint = '无 executeUrl';
    try {
      const j = JSON.parse(body);
      if (j.code && j.code !== '200') hint += ' | code=' + j.code + ' ' + (j.msg || '');
      else hint += ' | 可能今日已签到';
    } catch (e) {
      hint += ' | body 非 JSON: ' + String(body).slice(0, 60);
    }
    $notification.post('咪咕悦看·签到', '', hint);
    $done({});
    return;
  }

  // 存 executeUrl 给手动签到脚本兜底
  $persistentStore.write(executeUrl, P + 'executeUrl');
  $persistentStore.write(String(Date.now()), P + 'executeUrl_ts');

  // 立即签到
  const fullUrl = executeUrl.indexOf('http') === 0 ? executeUrl : 'https://n.cmread.com' + executeUrl;
  const ua = $persistentStore.read(P + 'ua') || reqHeaders['User-Agent'] || reqHeaders['user-agent'] || '';
  const ref = reqHeaders['Referer'] || reqHeaders['referer'] || FALLBACK_REF;

  $httpClient.get({
    url: fullUrl,
    headers: {
      'User-Agent': ua,
      'Cookie': cookie,
      'Referer': ref,
      'Origin': 'https://n.cmread.com',
      'x-requested-with': 'XMLHttpRequest',
      'accept': '*/*'
    },
    timeout: 15
  }, function (err, resp, data) {
    let title = '咪咕悦看·自动签到';
    let content = '';
    if (err) {
      content = '请求失败: ' + err;
    } else {
      try {
        const j = JSON.parse(data);
        const code = String(j.code || j.status || '');
        const msg = j.msg || j.message || '';
        if (code === '200' || code === '0') {
          content = '签到成功 ✅ ' + msg;
          $persistentStore.write('done', P + 'sign_status');
        } else {
          content = msg + ' (code=' + code + ')';
        }
      } catch (e) {
        content = '响应: ' + String(data).slice(0, 150);
      }
    }
    $notification.post(title, '', content);
    $done({});
  });
}

run();
