/* ===== Loon 脚本：天际线缔造者 改分 =====
 * 拦截 POST /api/game/score
 * 把 body 里 floors 改成目标值（默认 200，可经插件 [Argument] 覆盖）
 * 复用真实游戏铸造的 JWT（绑定 /api/game/score），仅改 body，绕开 15 分钟过期
 */
var TARGET_FLOORS = 200;
try {
  var a = $argument;
  if (typeof a === "string" && a) {
    var m = a.match(/(\d+)/);
    if (m) TARGET_FLOORS = parseInt(m[1], 10);
  } else if (a && typeof a === "object") {
    if (a.floors !== undefined) TARGET_FLOORS = parseInt(a.floors, 10);
    else if (a[0] !== undefined) TARGET_FLOORS = parseInt(a[0], 10);
  }
} catch (e) {}
if (!TARGET_FLOORS || TARGET_FLOORS < 1) TARGET_FLOORS = 200;

function run() {
  try {
    if (!$request || $request.method !== "POST") return $done({});
    if ($request.url.indexOf("builder.game.yeyanxiang.cn/api/game/score") < 0) return $done({});
    if (!$request.body) return $done({});

    var body = JSON.parse($request.body);
    if (typeof body.floors !== "number") return $done({});

    body.floors = TARGET_FLOORS;
    if (typeof body.perfect === "number" && body.perfect > TARGET_FLOORS) {
      body.perfect = TARGET_FLOORS;
    }
    $done({ request: { body: JSON.stringify(body) } });
  } catch (e) {
    $done({});
  }
}
run();
