// 京东校园 - 签到 + 浏览领豆（免 h5st 签名）
// 接口：campusTask_interact_load / campusTask_interact_invoke
// 网关：api.m.jd.com/client.action?functionId=...  appid=schoolChannelHome
// 凭证：Cookie 里的 pt_key / pt_pin（jd_capture.js 自动抓，或 [Argument] ck 手动填）
// 说明：校园接口不签 h5st，只有 appid/functionId/loginType/loginWQBiz/body 五个表单字段，
//       可以直接用普通 HTTPS 请求发，这是京东任务里少数能在 Loon 上纯 JS 跑通的活动。

const API = "https://api.m.jd.com/client.action";
const APPID = "schoolChannelHome";
const ACT_ID = "93";
const BABEL = "ttt11";
const PAGE = "https://pro.m.jd.com/mall/active/3B6CgwugAyBR67P3MSNhykj5Eqyr/index.html?mTabId=3B6CgwugAyBR67P3MSNhykj5Eqyr&babelChannel=ttt11&embedMTab=1";
const UA = "jdapp;iPhone;16.1.50;;;M/5.0;appBuild/171135;lang/zh_CN";

const LOAD = "campusTask_interact_load";
const INVOKE = "campusTask_interact_invoke";
const OPT_DONE = 0, OPT_TAKE = 1, OPT_REWARD = 2;
const TYPE_BROWSE = 1, TYPE_SIGN = 5, TYPE_HOME = 10234;
const STATUS_TAKE = 0, STATUS_DOING = 1, STATUS_CLAIM = 2, STATUS_DONE = 3;
const SIGN_DONE = 2;

function arg(key, def) {
  try {
    if (typeof $argument === "object" && $argument && $argument[key] !== undefined && $argument[key] !== "") return $argument[key];
  } catch (e) {}
  return def;
}

function post(url, form, cookie, ua) {
  return new Promise(function (resolve) {
    const body = Object.keys(form).map(function (k) {
      return encodeURIComponent(k) + "=" + encodeURIComponent(form[k]);
    }).join("&");
    $httpClient.post({
      url: url,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept": "application/json, text/plain, */*",
        "Origin": "https://pro.m.jd.com",
        "Referer": PAGE,
        "User-Agent": ua,
        "Cookie": cookie
      },
      body: body,
      timeout: 15000
    }, function (err, resp, data) {
      if (err) return resolve({ _err: String(err) });
      let j = null;
      try { j = JSON.parse(data); } catch (e) { j = null; }
      if (j === null) return resolve({ _err: "非JSON", _raw: String(data).slice(0, 200) });
      j._status = resp ? (resp.status || resp.statusCode || 0) : 0;
      resolve(j);
    });
  });
}

function call(functionId, fields, cookie, ua) {
  const form = {
    appid: APPID,
    functionId: functionId,
    loginType: "2",
    loginWQBiz: functionId,
    body: JSON.stringify(fields)
  };
  return post(API + "?functionId=" + functionId, form, cookie, ua);
}

function load(requestType, cookie, ua) {
  return call(LOAD, {
    interactActId: ACT_ID,
    clientChannel: 0,
    requestType: requestType,
    babelChannel: BABEL
  }, cookie, ua);
}

function invoke(taskId, itemId, optType, taskType, requestType, cookie, ua) {
  return call(INVOKE, {
    interactActId: ACT_ID,
    taskId: taskId,
    itemId: itemId,
    optType: optType,
    taskType: taskType,
    clientChannel: 0,
    requestType: requestType,
    babelChannel: BABEL
  }, cookie, ua);
}

function innerText(j) {
  const d = j && j.data;
  return String((d && d.businessContext) || j.message || j.code || "");
}

function rewardBeans(j) {
  const r = j && j.data && j.data.rewardInfo;
  if (r && String(r.rewardName) === "京豆") return parseInt(r.rewardNum, 10) || 0;
  return 0;
}

function browseWait(task) {
  const text = String(task.taskName || "") + String(task.subTitleName || "");
  const m = text.match(/(\d+)\s*[sS秒]/g);
  let max = 0;
  if (m) { m.forEach(function (s) { const n = parseInt(s, 10); if (n > max) max = n; }); }
  return (max || 5) + 2;
}

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

async function main() {
  const cookie = arg("ck", "").trim() || $persistentStore.read("jd_ck") || "";
  const ua = arg("ua", "").trim() || UA;
  if (!cookie || cookie.indexOf("pt_key=") < 0) {
    return $done({ title: "京东校园", content: "没有 Cookie\n先打开京东 App（或登录后从抓包拿 pt_key），让 jd_capture 抓取；或在插件 [Argument] 里手动填 ck" });
  }

  const out = [];
  let total = 0;

  // ---- 签到 ----
  const sign = await load(0, cookie, ua);
  if (sign._err) return $done({ title: "京东校园", content: "签到查询失败: " + sign._err });
  const m = sign.data && sign.data.signBeanModule;
  if (m) {
    if (parseInt(m.todaySignStatus, 10) === SIGN_DONE) {
      out.push("签到：今天已签，连续 " + (m.continuousDays || 0) + " 天");
    } else if (m.taskId) {
      const r = await invoke(m.taskId, m.itemId || "1", OPT_DONE, TYPE_SIGN, 0, cookie, ua);
      if (r && r.success === true) {
        const b = rewardBeans(r); total += b;
        out.push("签到：京豆🥔 x" + b);
      } else {
        out.push("签到：" + innerText(r));
      }
    }
  }

  // ---- 浏览任务 ----
  for (let round = 0; round < 60; round++) {
    const info = await load(1, cookie, ua);
    if (info._err) { out.push("任务列表失败: " + info._err); break; }
    const rows = (info.data && info.data.interactTasks) || [];
    if (!Array.isArray(rows)) break;
    let done = true;
    for (const t of rows) {
      if (!t || typeof t !== "object") continue;
      const taskType = parseInt(t.taskType, 10);
      const status = parseInt(t.status, 10);
      const name = String(t.taskName || "任务");
      // 只做奖励是京豆的浏览任务
      if (taskType === TYPE_BROWSE && t.reward && String(t.reward.rewardName) === "京豆") {
        if (status === STATUS_DONE) continue;
        done = false;
        const taskId = String(t.taskId || ""), itemId = String(t.itemId || "");
        if (!taskId || !itemId) continue;
        if (status === STATUS_CLAIM) {
          const c = await invoke(taskId, itemId, OPT_REWARD, TYPE_BROWSE, 1, cookie, ua);
          if (c && c.success === true) { const b = rewardBeans(c); total += b; out.push("浏览 " + name + "：领奖 京豆🥔 x" + b); }
          else out.push("浏览 " + name + "：领奖 " + innerText(c));
          continue;
        }
        if (status === STATUS_TAKE) {
          const tk = await invoke(taskId, itemId, OPT_TAKE, TYPE_BROWSE, 1, cookie, ua);
          if (!tk || tk.success !== true) { out.push("浏览 " + name + "：领取 " + innerText(tk)); continue; }
        }
        const wait = browseWait(t);
        await sleep(wait * 1000);
        const f = await invoke(taskId, itemId, OPT_DONE, TYPE_BROWSE, 1, cookie, ua);
        if (!f || f.success !== true) { out.push("浏览 " + name + "：" + innerText(f)); continue; }
        const msg = innerText(f);
        if (msg.indexOf("领奖") >= 0) {
          const c = await invoke(taskId, itemId, OPT_REWARD, TYPE_BROWSE, 1, cookie, ua);
          if (c && c.success === true) { const b = rewardBeans(c); total += b; out.push("浏览 " + name + "：京豆🥔 x" + b); }
          else out.push("浏览 " + name + "：领奖 " + innerText(c));
        } else {
          const b = rewardBeans(f); total += b;
          out.push("浏览 " + name + (b ? "：京豆🥔 x" + b : "：已完成"));
        }
      }
    }
    if (done) break;
  }

  out.push("─── 本次合计：京豆🥔 x" + total + " ───");
  $done({ title: "京东校园", content: out.join("\n") });
}

main();
