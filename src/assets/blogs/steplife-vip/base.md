> 本内容由我原创，采用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) 协议，请规范转载或引用。

> [!WARNING]
> 本内容违反了软件的用户协议。

## 前言

有朋友向我推荐这个软件，但很多实用功能需要付费。于是尝试绕过付费，顺便测试一下[溜溜梅](https://en.wikipedia.org/wiki/Large_language_model)的能力。

## 分析过程

首先翻了一下 APK 结构，在 native 没找到付费内容的特征，这些 lib 看着也不像主程序。再看 `classes*.dex`，找到很多相关字符串；但方法名混淆了，所以代码懒得看了，直接交给溜溜梅分析。

把整个 APK 直接给它分析，成功定位到 `classes2.dex` 中的目标 `com.lfb.android.footprint.Manager.u0`，以下是溜溜梅的讲解。


### 涉及到的类

- `Manager/u0`：`UserManager`，`g()` 是 UI 判断会员的入口
- `Manager/J` ：`GuestMembershipManager`，游客会员的本地缓存和读写
- `Manager/S` ：`MembershipCheckManager`，回前台定时校验会员
- `api/ApiService$getGuestMembership`：请求服务端游客会员状态

### 数据存储

`J` 持有一个 `SharedPreferences`，文件名 `guest_membership_prefs`。

- `vip_expire_time`：到期时间（ms 时间戳），唯一有效判定依据
- `guest_orders`：游客已购订单列表

`J` 的方法：

- `b()Z`：`getLong("vip_expire_time", 0) > System.currentTimeMillis()`
- `c(J expireTime, Z isVip)`：`isVip == true && expireTime > 0` 时写入 `vip_expire_time`，否则只打日志 `VIP status NOT updated`，不清旧值
- `a(J expireTime, String outTradeNo)`：游客下单补单：`max(expireTime, now) + 86400000`（+1 天），并追加一条 order 到 `guest_orders`

清除时机只有一处：`u0.i()`（登出或连续 5 次校验失败）`remove("vip_expire_time")`  和`remove("guest_orders")`。

### 判定入口

`u0.g()Z`：

```java
if (!f()) {                         // f() = user_id 非空，即已登录
    return J.getInstance(ctx).b();  // 游客
}
UserModel u = c();
if (!u.isVip()) return false;
return u.getVipExpireTime() > System.currentTimeMillis();
```

所以游客状态会员真假完全等于 `J.b()`，也就是 `vip_expire_time > now`。

但 `g()` 不是唯一出口，有 6 处绕过它直接调 `J.b()`：

- `ui/components/trackOverview/y3.invoke()`
- `ui/components/settingScreen/m.f(...)`（还直接 `getLong("vip_expire_time")` 显示到期时间）
- `VipSubscriptionActivityKt$VipSubscriptionScreen$...$callback`
- …

另外 `u0.b(J)` 也直接读 `guest_membership_prefs` 的 `vip_expire_time`，设置页和订阅页用它显示到期日期。

### 服务端下发链路

`AppLifecycleObserver` 回前台 `S.e()`，节流条件：`lastCheckTime` 距今 ≥ 6 小时（`21600000`）或存在待支付订单。

`S.checkMembershipStatus$1` 中游客分支：

1. 读 `android_id`
2. `api.f(deviceId)` → `ApiService$getGuestMembership$2`
   - `GET https://steplife.top/guest/membership?device_id=<android_id>&channel=pgy`
   - 解析 JSON：`is_vip`、`expire_time`、`days_remaining`、`version_config`
   - 构造 `ApiService$GuestMembershipStatus`
3. 回调里 `J.c(expireTime, isVip)` 写缓存
4. `isVip == true` 时调 `S.a(expireTime)` 做到期提醒

结论：游客会员是服务端验证和本地缓存，`g()` 只是最外层包装。

### 修改方案：服务端响应解析

位于 `.../api/ApiService$getGuestMembership$2` 的方法 `invokeSuspend`。

找到 `const-string v0, "is_vip"` 之后的 `move-result v12`，设为 `true`：

```smali
const/4 v12, 0x1
```

找到 `const-string v0, "expire_time"` 之后的 `move-result-wide v13`，修改到期日为很久以后：
  ```
  const-wide v13, 0x34cf837bc00L
  ```