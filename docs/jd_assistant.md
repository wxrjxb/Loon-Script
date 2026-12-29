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

## h5st 5.3 签名在 Loon 里已跑通（补环境完成）

京豆频道签到、农场等接口要 h5st，签名算法在 `assets/jdkit/payload/utils/h5st_5_3.js`（JS）里，流程：

1. 加载京东签名库 `https://storage.360buyimg.com/webcontainer/main/js_security_v3_main_0.1.8.js`
2. 先向 `cactus.jd.com/request_algo` 换正式令牌 tk03（本地 tk06 会被网关 403）
3. body 先 SHA-256，再 `ParamsSignMain.signSync` 产出 10 段 h5st

之前担心「JSCore 无 DOM、缺 crypto.subtle」会打 405，实测**全部能补**：

- Loon JSCore 原生有 `crypto.getRandomValues`、`XMLHttpRequest`、`fetch`、`TextEncoder`、`atob`、`Uint8Array`（无 `crypto.subtle`，但签名库只用 getRandomValues，SHA-256 用纯 JS 内联实现）。
- `window/navigator/document/screen/canvas` 桩用 `Object.defineProperty` 覆盖（Loon 的 navigator 是只读 getter，直接赋值会报 `Cannot set property`）。
- 库是 IIFE，必须先补环境再加载。

交付 `JS/jd_h5st.js`（247KB，内联签名库 + 补环境 + SHA-256 + 换 tk03），已在真实 Loon 隧道用 `loon_script_run` 验证成功，产出**带 tk03 的 h5st 5.3**（10 段完整）。

用法（cron 脚本，`$argument` 传 JSON）：
```json
{"functionId":"findBeanSceneNew","appId":"ed9a2","appid":"signed_wh5_ihub","body":"{}","client":"apple","clientVersion":"16.1.50","pageUrl":"https://pro.m.jd.com/mall/active/xxx/index.html"}
```

下一步接具体任务（京豆频道签到 `findBeanSceneNew`/`bff_rightsCenter_interaction` 等）时，把 `jd_h5st.js` 的 `_signH5st` 内联进任务脚本即可，签名层不用再动。
