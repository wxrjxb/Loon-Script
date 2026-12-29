// 京东换票（http-response 拦截 un.m.jd.com/cgi-bin/app/appjmp）
// App 登录/切号时京东会发 appjmp 请求，302 响应的 Set-Cookie 里就是新的 pt_key/pt_pin。
// 这一步不需要任何签名，纯 302 换 cookie，直接在 Loon 里就能抓。

function run() {
  try {
    const reqUrl = ($request && $request.url) || "";
    if (reqUrl.indexOf("/cgi-bin/app/appjmp") < 0) {
      $done({});
      return;
    }

    const resp = $response || {};
    const headers = resp.headers || {};
    let sc = headers["Set-Cookie"] || headers["set-cookie"] || "";
    if (Array.isArray(sc)) sc = sc.join("; ");
    const text = String(sc);

    const km = text.match(/pt_key=([^;,]+)/);
    const pm = text.match(/pt_pin=([^;,]+)/);
    if (km && pm) {
      const ck = "pt_key=" + km[1] + ";pt_pin=" + pm[1] + ";";
      const old = $persistentStore.read("jd_ck") || "";
      if (old !== ck) {
        $persistentStore.write(ck, "jd_ck");
        $notification.post("京东换票", "", "appjmp 换到新 pt_key（pin=" + decodeURIComponent(pm[1]) + "）");
      }
    }
  } catch (e) {}
  $done({});
}

run();
