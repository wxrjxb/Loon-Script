// 咪咕悦看 - 自动签到（http-response 拦截 queryUserCurrencyClock.json）
// 原理：App 打开福利中心 → 发 queryUserCurrencyClock.json（带新鲜 dSDaipTi）
//       → 服务端下发 executeUrl（含短时效的防盗链 t token）
//       → 本脚本拦截响应，提取 executeUrl，立即用 $httpClient 发起签到
//       （t token 刚下发最新鲜，此时签到能过防盗链校验，不需要 dSDaipTi）
// 放行原响应：$done({})（不改 body，App 界面不受影响）

const P = 'migu_yuekan_';
const REF = 'https://n.cmread.com/nap/p/qdnew.jsp?hideAllTitleBar=1&titleTransparent=3&welfareIndex=1';

function run() {
  let body = '';
  try {
    body = $response ? ($response.body || '') : '';
  } catch (e) {}

  // 只处理签到日历接口
  const url = ($request && $request.url) || '';
  if (url.indexOf('queryUserCurrencyClock.json') < 0) {
    $done({});
    return;
  }

  let executeUrl = null;
  try {
    const j = JSON.parse(body);
    executeUrl = (j.date && j.date.executeUrl) || null;
  } catch (e) {}

  const cookie = ($request.headers && ($request.headers['Cookie'] || $request.headers['cookie'])) || '';

  if (!executeUrl) {
    // 没拿到 executeUrl（可能已签到或接口异常），仍放行
    $done({});
    return;
  }

  // 存 executeUrl 给手动签到脚本兜底
  $persistentStore.write(executeUrl, P + 'executeUrl');
  $persistentStore.write(String(Date.now()), P + 'executeUrl_ts');

  // 立即签到
  const fullUrl = executeUrl.indexOf('http') === 0 ? executeUrl : 'https://n.cmread.com' + executeUrl;
  const ua = $persistentStore.read(P + 'ua') ||
    ($request.headers && ($request.headers['User-Agent'] || $request.headers['user-agent'])) || '';

  $httpClient.get({
    url: fullUrl,
    headers: {
      'User-Agent': ua,
      'Cookie': cookie,
      'Referer': REF,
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
        const code = j.code || j.status || '';
        const msg = j.msg || j.message || '';
        content = 'code=' + code + ' ' + msg;
        if (String(code) === '200' || String(code) === '0') {
          content = '签到成功 ✅ ' + msg;
          $persistentStore.write('done', P + 'sign_status');
        } else {
          content = '签到结果: ' + msg + ' (code=' + code + ')';
        }
      } catch (e) {
        content = String(data).slice(0, 120);
      }
    }
    $notification.post(title, '', content);
    $done({});
  });
}

run();
