// 京东抓 Cookie（http-request 拦截）
// 登录后 App 发出的请求里带 pt_key/pt_pin，这里抓到存进 $persistentStore 供任务脚本使用。
// 匹配：api.m.jd.com / un.m.jd.com（含 appjmp 换票请求的 query）

function run() {
  try {
    const req = $request || {};
    const headers = req.headers || {};
    const cookie = headers["Cookie"] || headers["cookie"] || "";
    const ua = headers["User-Agent"] || headers["user-agent"] || "";

    if (cookie.indexOf("pt_key=") >= 0) {
      const km = cookie.match(/pt_key=([^;]+)/);
      const pm = cookie.match(/pt_pin=([^;]+)/);
      if (km && pm) {
        const ck = "pt_key=" + km[1] + ";pt_pin=" + pm[1] + ";";
        const old = $persistentStore.read("jd_ck") || "";
        if (old !== ck) {
          $persistentStore.write(ck, "jd_ck");
          $notification.post("京东抓 ck", "", "已抓到登录态 pt_key（pin=" + decodeURIComponent(pm[1]) + "）");
        }
      }
    }

    if (ua && ua.indexOf("jdapp") >= 0) {
      $persistentStore.write(ua, "jd_ua");
    }
  } catch (e) {}
  $done({});
}

run();
