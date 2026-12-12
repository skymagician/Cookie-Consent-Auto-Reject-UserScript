# Cookie Consent Auto-Reject 🍪

A userscript that answers cookie consent banners for you: keeps **strictly necessary cookies only** and switches every optional category off. If a site breaks, turn on functional cookies for that site with one click.

自动处理网站的 Cookie 同意弹窗：**只保留必要 Cookie**，统计、广告、营销、个性化、“合法利益”等可选类别一律关闭。如果某个网站因此功能异常，可以一键为该站开启“功能性 Cookie”并重新选择。

## 📥 安装

先安装脚本管理器：**Tampermonkey**（Chrome / Edge / Firefox）或 **Userscripts**（Safari）。

👉 **[安装 Cookie Consent Auto-Reject](https://raw.githubusercontent.com/skymagician/Cookie-Consent-Auto-Reject-UserScript/main/Cookie-Consent-Auto-Reject.user.js)**

## ✨ 怎么选

1. 有“全部拒绝 / 仅必要”按钮 → 直接点它。
2. 只有“设置”按钮 → 打开设置面板：必要类不动，其余全部关闭，再点“保存我的选择”。
3. 面板里每一项都有单独的“拒绝”按钮 → 逐项拒绝后保存。
4. **“全部接受”类按钮永远不点。**

- 内置 OneTrust、Cookiebot、Didomi、Usercentrics、Quantcast、TrustArc、Sourcepoint、Google Funding Choices、CookieYes、Complianz、Klaro、iubenda、Borlabs、consentmanager、Osano 等约 30 种常见 Cookie 平台的规则；不认识的弹窗用通用规则识别。
- 支持中文、英文、德、法、西、葡、意、荷、北欧、波兰、日、韩、俄、土耳其等语言的按钮文字。
- 能处理嵌在 iframe 和（开放的）Shadow DOM 里的弹窗。
- 只处理浮在页面上的弹窗，不会去点页面正文或页脚里的“Cookie 设置”链接。
- 每个页面最多监视 60 秒。

## 🔧 网站异常时

处理完后会弹出一个提示，贴在网站的 Cookie 悬浮图标旁边（没有图标时显示在底部居中）。点提示里的 **“网站异常？”**，脚本会为该站开启功能性 Cookie（语言、登录状态、视频嵌入等通常依赖它），清除该站的同意记录并刷新，重新自动选择。设置按站点保存。

脚本菜单中还有：

- 允许 / 取消本站的功能性 Cookie
- 清除本站同意记录并重新自动选择
- 在本站停用 / 启用脚本

## ⚠️ “付费或同意”网站

部分新闻网站（如 Spiegel、Heise、Welt、Corriere）的“拒绝”实际上是“订阅付费版”。这类弹窗脚本会**跳过不处理**，也绝不点击“拒绝并订阅”之类的按钮，留给你自己决定。

## 🐞 反馈

某个网站的弹窗没被处理或处理错了？欢迎 [提交 Issue](https://github.com/skymagician/Cookie-Consent-Auto-Reject-UserScript/issues)，附上网址即可。

## 📄 许可

[MIT](LICENSE)
