# dsh-account-balance-pill

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-4d6bfe">
  <img alt="Tested with DSH 0.2.2-alpha.2" src="https://img.shields.io/badge/DSH-tested%20with%200.2.2--alpha.2-4d6bfe">
  <img alt="Install from GitHub" src="https://img.shields.io/badge/install-GitHub-181717?logo=github">
  <br /><br />
  <a href="https://github.com/2392496291/dsh-account-balance-pill"><img src="https://img.shields.io/github/stars/2392496291/dsh-account-balance-pill?style=social" alt="GitHub stars"></a>
</p>

[English](README.md) | 中文

一个 **DeepSeek Harness** 插件：在底部输入框的统计栏里显示 **DeepSeek API Key 余额** 和 **当前对话的估算费用**。余额可以点击，打开 DeepSeek 开放平台的用量页面。已在 DSH `0.2.2-alpha.2`（DSH Desktop `0.13.2`）验证。

---

## 截图

<p align="center">
  <img src="example_img/bottom-bar.png" width="1000" alt="DSH 底部统计栏：余额、本会话费用、轮次与 token 统计、上下文占比">
</p>

<p align="center"><em>真实 DSH 底部栏：<b>余额</b>（API Key 余额，可点击）和 <b>本会话</b>（当前对话的估算费用）位于宿主自带的轮次、token 与上下文统计左侧。</em></p>

## 功能

### 余额

- **DeepSeek API Key 余额**：宿主读取 `DEEPSEEK_API_KEY` 凭据，请求 `https://api.deepseek.com/user/balance`。
- **点击跳转用量页**：余额是外链，指向 `https://platform.deepseek.com/usage`；桌面宿主会把它交给默认浏览器打开。
- 悬停显示充值余额 / 赠金余额和刷新状态。
- 可见时每 10 秒刷新，窗口聚焦、标签页重新可见时也会刷新；请求失败时保留上一次成功的数值。
- 没有 API Key 或没有可用余额行时自动隐藏。

### 本会话费用

- **只统计当前对话**：从该会话自己的 `assistant/message` usage 事件折叠计算，不读取其他会话或对话内容。
- 胶囊只显示**费用**，例如 `本会话 ¥7.85`；总 token、输入/缓存/输出拆分、模型明细、峰谷金额、跳过自定义模型的数量和更新时间都在悬停提示里。宿主原有的 `... tok` 统计继续作为一眼可见的 token 总数。
- **DeepSeek 峰谷计费**：按事件发生时间对齐北京时间的高峰时段和历史费率版本，具体规则见[费用计算](docs/cost-accounting.md)。
- **自定义模型不瞎算**：内置模型按仓库里的价目表计价；自定义提供商或模型仍计入 token 总数，但不计入费用，悬停会明确说明。
- 每 10 秒及聚焦/重新可见时刷新；宿主侧清理会话切换和关闭时的状态。

### 展示

- 在 `conversation.composer.dock` 注册两项，排在宿主统计之前：`balance`（order `-10`）和 `session-cost`（order `-9`）。
- 不提供设置页，不写入持久化配置。
- 底部栏变窄时，这两个胶囊保持完整标签，由宿主自己的统计项收缩。
- 无遥测、无 shell 命令、无原生模块、无安装脚本。

## 安装

本仓库尚未发布到 npm，请直接从 GitHub 安装预构建插件：

```sh
dsh plugin --profile web add github:2392496291/dsh-account-balance-pill
```

或者从本地克隆安装（开发时更方便）：

```sh
git clone https://github.com/2392496291/dsh-account-balance-pill.git
cd dsh-account-balance-pill
dsh plugin --profile web add .
```

然后启动或重启宿主：

```sh
dsh web
```

> **安装或更新后需要完整重启。** DSH 在启动时加载 profile generation；运行期间修改本目录或替换 generation 不会刷新当前进程里的客户端 bundle。桌面版请完全退出后重新打开。

余额胶囊需要 DSH 中配置名为 `DEEPSEEK_API_KEY` 的凭据（DeepSeek API 提供商使用的同一个 Key）。费用胶囊不需要 API Key，但只有内置路由能估算费用。

插件没有构建步骤：`lib/` 下的文件既是源码，也是 DSH 安装后加载的产物。

## 使用

- **余额**：悬停看充值/赠金拆分；点击打开 DeepSeek 开放平台用量页。
- **本会话费用**：悬停看总 token、输入/缓存/输出拆分、模型明细、峰谷金额、跳过自定义模型和更新时间。
- **总 token 在哪里看**：就在右侧宿主原有的 `... tok` 统计里。费用胶囊刻意只显示费用，避免重复。
- **本地 Qwen / 配置里自己添加的模型**：计入 token 总数，但不硬套价格。

## 兼容性

- **已验证**：DSH `0.2.2-alpha.2`，DSH Desktop `0.13.2`（macOS arm64，宿主运行时 Node `24.21`）。
- 客户端使用 `conversation.composer.dock` 插槽和会话级 `sessionId` prop；宿主使用 `ctx.connection.fetch.register` 和 `ctx.get("sessions")`。
- 其他 DSH 版本**未验证**。如果未来版本改动输入框插槽 props、会话事件结构或认证路由载体，可能需要小幅适配。
- 安装或更新后需要完整重启 DSH。

## 权限、副作用与边界

- **网络**：宿主只会在余额胶囊挂载期间请求 `GET https://api.deepseek.com/user/balance`，最多每 10 秒一次（另有聚焦/可见刷新）。没有其他请求、模型调用或遥测。
- **凭据**：API Key 由宿主通过 `ctx.credentials.resolve("DEEPSEEK_API_KEY")` 读取，只作为 Bearer 发往 `api.deepseek.com`；不会返回浏览器、不由本插件保存、不记录日志。
- **HTTP 接口**：DSH 认证连接下的两个 GET 路由：
  - `/api/account-balance-pill.balance` —— 清洗后的余额行（或错误）。
  - `/api/account-balance-pill.session-cost?session=<id>` —— 当前在线会话的费用报告。
  - 不新增监听端口，不提供免认证的 loopback 接口。
- **会话数据**：宿主通过 DSH sessions 服务读取当前在线会话的内存事件；不枚举其他会话日志，不保存会话内容。
- **文件系统**：无插件数据目录、无配置写入。费用折叠状态只在内存中（最多 64 个在线会话，LRU），会话关闭时清理。
- **Shell / 原生模块**：无。不使用 `child_process`、原生模块或下载的二进制。
- **外链**：点击余额会走桌面宿主正常的外链流程，在默认浏览器打开 DeepSeek 平台页面。
- **无安装生命周期脚本**，无需构建步骤。

## 测试

```sh
npm test
```

运行费用折叠、宿主路由、客户端渲染测试和 `scripts/validate.mjs`（Node 24，无依赖）。测试使用合成事件和模拟 Cordis 上下文，不请求 DeepSeek API。GitHub Actions 在 `ubuntu-latest` 上运行同一命令。

真实宿主检查记录在 [docs/verification.md](docs/verification.md)。这些是手动集成检查：CI 无法使用真实 `DEEPSEEK_API_KEY`，也无法启动真实 DSH 会话。

## 已知限制

- **是估算，不是账单。** 依据本地 usage 样本和价目表计算，不考虑折扣、免费额度、计费取整、税费或账单调整。
- **价目快照。** DeepSeek 费率及历史分段在 [`lib/cost.js`](lib/cost.js) 中；第三方目录是 DSH 内置 pi-ai 数据的生成快照。提供商调价需要更新表。
- **没有法定节假日日历。** 峰谷按 `lib/cost.js` 里的北京工作日/时段规则和周末切点判断。
- **只读取 API Key 余额。** 不是某些插件使用的 OAuth 账号登录余额。本插件不会把会话费用从显示的余额里扣除。
- **只针对当前会话。** 费用只显示输入框里当前选中的在线会话；不会扫描已关闭会话。
- **没有 npm 包。** 包名和 npm 上已有的无关余额插件相同；本仓库是安装渠道，暂时沿用本地工作名。

## 更新记录

### 0.3.1

- 本会话胶囊改成**只显示费用**；总 token、拆分和模型明细保留在悬停提示里，DSH 原有的 token 统计继续显示。
- 补齐仓库文档、测试、CI 和中英文 README。
- 余额和费用胶囊在底部栏变窄时不再被省略。

### 0.3.0

- 新增当前会话的 token 统计与估算费用：宿主路由、增量折叠缓存、价目表和悬停明细。
- 新增会话级费用胶囊。
- 余额保持可点击；费用为内置路由的估算。

### 0.2.3

- 余额胶囊改为外链，点击打开 DeepSeek 平台用量页。

### 0.2.0

- 余额来源改为 DeepSeek **API Key** 余额接口，使用认证后的宿主 fetch 路由。

## 许可

[MIT](LICENSE)。

本会话费用折叠和生成的第三方价目快照改编自 [azkbzxf/dsh-account-balance-pill](https://github.com/azkbzxf/dsh-account-balance-pill)（MIT）；详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。仓库展示结构参考了 [Tkingxiao/dsh-any-background](https://github.com/Tkingxiao/dsh-any-background)。

## 致谢与命名

这是一个独立插件，**不是** cheny5100 或 azkbzxf 的同名 npm 包 / GitHub 仓库。这边余额使用 DeepSeek API Key 凭据并支持点击跳转 API 平台；费用折叠改编自 azkbzxf 的 MIT 实现并做了改动（未定价 token 计入总数；使用认证的 `/api` 路由）。

由于 npm 上存在同名包，本项目**不发布到 npm**。如果以后要发布，建议先重命名包和仓库。
