# AI 客服接入条件调查报告（2026-12-06）

> 任务二/任务三配套文档。调查目的：查明官方专家 API 可行性；若不可行，给出独立模型 API 经服务端中间层的接入设计。本报告只陈述已验证事实与待用户提供的信息，不虚构接入成功。

## 一、方案 A：TeleAgent 官方专家 API —— 未确认存在，暂不可用

| 检查项 | 结论 |
|---|---|
| 是否有外部网页可调用的公开 API | ❌ 官方知识库检索（两轮，关键词：外部调用/API/HTTP/MCP）无「对外专家调用 API」条目 |
| 是否可调用已创建的星衡专家/Skill | ⚠️ 仅限 TeleAgent 会话内可用（已验证）；外部 HTTP 调用方式未确认存在 |
| 是否需要 API Key/授权 | 未知（无对应文档口径） |
| 是否支持外部网站 HTTP 调用 | ❌ MCP 仅支持 stdio 与 SSE，且方向是 TeleAgent 作为客户端调用外部工具，不把自身专家暴露给外部 |
| 本机运行时接口（127.0.0.1） | 存在但无文档、需本地鉴权，且公网 HTTPS 页面调用访客本机会被浏览器 CORS/私有网络访问策略拦截 —— 用户已决定不做 PoC |

**结论：方案 A 当前无法落地，需要官方未来提供接口或通过在线客服确认规划。**

## 二、方案 B：Supabase Edge Function + 独立模型 API（推荐路线）

### 架构（不动现有 AgentService，新增一个适配器）

```
聊天窗（现有，不改 UI）
  → AgentService.sendMessage(...)        ← 现有接口，签名不变
  → 新增 EdgeAdapter（fetch 调用 Edge Function）
      → Supabase Edge Function（服务端中间层，Deno 运行时）
          · 从 Supabase Secrets 读模型 API Key（永不进前端/仓库）
          · 携带星衡知识库四件套作为 System 上下文
          → 模型服务（OpenAI-compatible，如 DeepSeek）
      ← 返回结构化 JSON：{ reply, priority, escalate, ticketDraft }
```

- 前端改动量：仅新增 `registerAdapter('EdgeAdapter', {...})` 并把 `AgentService.adapterName` 切换过去（一行）；UnavailableAdapter 保留作为降级。现有 `sendMessage` 契约、会话存储、工单链路全部复用。
- `ticketDraft` 为十项模板字段，AI 判断需升级时返回，前端直接喂给现有 `openTicketForm` 预填流程（该链路已存在）。

### 知识文件如何提供给模型（三种可选，按优先级）

1. **随 Edge Function 部署**（推荐）：知识四件套是虚构演示内容、无真实客户数据，放入函数目录一起部署，或上传 Supabase Storage/专表，函数启动时读取拼接进 system prompt。仓库本来就是公开的演示项目，知识文件同步进 CRM 仓库无泄密问题（已向用户确认过的虚构边界）。
2. Supabase 表存储知识文本（`knowledge` 表，RLS 只读）。
3. 每次请求内联传递（不推荐，流量大）。

### 安全边界

- 模型 API Key 通过 `supabase secrets set` 存入 Secret 管理，仅 Edge Function 服务端可读；不写入前端 HTML、不进 GitHub 仓库
- 前端仅出现 Supabase URL + publishable key（现状不变）
- Edge Function 做简单防滥用（来源/频率限制可后续加）
- 未接通前 UI 继续显示「AI 服务未接入」；EdgeAdapter 部署后通过一次真实调用验证再切换状态，不伪造

### 真实 AI 六条能力要求 → 实现位置

| 要求 | 实现位置 |
|---|---|
| 1. 按知识库答产品功能 | system prompt 注入四件套 + 「只依据资料作答」约束 |
| 2. 按 FAQ/故障排查规则处理 | troubleshooting.md 六步结构写入 system prompt，函数侧要求逐轮单步 |
| 3. 遵守 P1/P2/P3 分级 | glossary 分级口径写入 system prompt，输出 priority 字段 |
| 4. 未覆盖问题明说+转人工 | 「知识库未覆盖时按坦白-相邻-出路三步回应」约束 + escalate 字段 |
| 5. 数据丢失/全员无法登录等紧急升级 | P1 规则写入 system prompt + escalate=true 时前端弹工单草稿 |
| 6. 转人工调用现有工单流程 | ticketDraft 十项字段 → 现有 openTicketForm 预填（链路已存在） |

### 需要用户提供（缺一不启动）

1. **模型服务商 + Base URL + API Key**（如 DeepSeek：`https://api.deepseek.com`，兼容 OpenAI Chat Completions 的均可）
2. **模型名**（如 `deepseek-chat`）
3. 确认知识文件放入本仓库公开存放（虚构演示内容，无涉密）
4. Supabase 项目的 Edge Function 使用权限（免费版即可部署，需 CLI 或 Dashboard 部署方式二选一：我可以给出现成函数代码由您在 Dashboard 粘贴部署，密钥用 `supabase secrets` 设置）

## 三、当前状态

- 聊天模块未做任何改动：AgentService / Adapters / registerAdapter / sendMessage 全部原样
- UnavailableAdapter 诚实降级保持在线上运行，AI 状态如实显示「未接入」
- 本文档仅是接入设计；在拿到模型 API 凭证前不写任何接入代码，不伪造接入成功
