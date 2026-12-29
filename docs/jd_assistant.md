# 京东任务助手 → Loon/BoxJS 移植

## 结论

APK 里那套京东脚本**主体是 Python**（Chaquopy 内嵌 CPython 3.13），Loon 脚本引擎只能跑 JS，所以「直接订阅 Python」行不通，必须**移植成 JS** 做成 BoxJS 订阅。

BoxJS 那套 = 订阅一个插件 URL → 下载多个 JS → `$persistentStore` 数据面板 + cron 定时 + 通知，Loon 完全支持。

移植时按「是否要 h5st 签名」分两类：

| 接口 | 是否要 h5st | Loon 可行性 |
|---|---|---|
| 京东校园 `campusTask_interact_load/invoke` | 否 | ✅ 纯 JS 直接跑通（本包已实现） |
| 换票 `un.m.jd.com/cgi-bin/app/appjmp` | 否 | ✅ 纯 302 换 cookie（本包已实现） |
| AP 活动 `apReportTaskPreInfo/apTaskList` | 否（h5st=null） | ✅ 可移植 |
| 京豆频道签到 `findBeanSceneNew/bff_rightsCenter_interaction` | 是（h5st 5.3） | ⚠️ 需补浏览器环境，见下 |
| 农场/金融/抽奖等大部分任务 | 是（h5st 5.3 / AAR2） | ⚠️ 需补环境 + JS 移植 |

## 本包已交付

```
Plugin/JDAssistant.lpx   插件入口（订阅安装）
JS/jd_capture.js         http-request 抓 pt_key/pt_pin（自动维护登录态）
JS/jd_token.js           http-response 换票（appjmp 302 → pt_key）
JS/jd_campus.js          cron 签到+浏览领豆（免 h5st，纯 JS 跑通）
```

### 安装

Loon 里添加插件订阅：

```
https://raw.githubusercontent.com/wxrjxb/Loon-Script/main/Plugin/JDAssistant.lpx
```

1. 打开京东 App 随便点几下（触发抓 ck），或登录/切号触发换票。
2. 每天 07:25 自动跑校园签到 + 浏览领豆，结果推通知。

## h5st 5.3 签名在 Loon 里的移植方案

京豆频道签到、农场等接口要 h5st，签名算法在 `assets/jdkit/payload/utils/h5st_5_3.js`（JS）里，流程：

1. 加载京东签名库 `https://storage.360buyimg.com/webcontainer/main/js_security_v3_main_0.1.8.js`
2. 先向 `cactus.jd.com/request_algo` 换正式令牌 tk03（本地 tk06 会被网关 403）
3. body 先 SHA-256，再 `ParamsSignMain.sign({functionId, appid, body, client, clientVersion})` 产出 10 段 h5st

卡点：`js_security_v3_main_0.1.8.js` 需要浏览器环境（window/document/navigator/crypto.subtle/canvas），Loon 的 JSCore 没有 DOM。移植要内联签名库 + 手补环境桩，量大且容易被打 405（原 APK 正是因此才用真实 WebView 跑签名）。

两条路：

1. **Loon 里补环境**：把 `js_security_v3_main_0.1.8.js` 内联进 `jd_h5st.js`，补 `window/navigator/document/canvas/performance` 桩，`crypto.subtle` Loon 原生支持。可跑通部分 appId，但环境指纹缺失时网关会 405。
2. **Loon 抓 ck → 推青龙**：Loon 只负责 MITM 抓 `pt_key` + 通知，真正跑任务交给有 Python 环境的青龙面板（直接跑 APK 里解出来的原版 jdkit）。这是京东脚本生态的标准玩法，稳定不 405。

签名 JS 原文已在逆向交付里：`jdkit_decrypted.zip/utils/h5st_5_3.js`、`farm_edge_sign.js`，可直接内联移植。
