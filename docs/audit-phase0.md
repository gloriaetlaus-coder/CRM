# 阶段 0 审计报告｜星衡 CRM 客户成功中心（2026-12-06）

> 审计方式：逐文件实际读取，非假设。含 index.html 892 行代码走查、docs/ 全量核对、TeleAgent 本机端口只读复测、官方知识库检索、Skill 知识库（glossary/product-guide）口径核对。

## 1. 项目现状（实际文件）

```
xingheng-cs-center/
├── index.html          892 行，单文件 SPA（零依赖，localStorage）
└── docs/
    ├── PRD.md / design-document.md / tech-stack.md / implementation-plan.md
    └── memory-bank/  progress / architecture / preferences / ui-conventions / changelog
```

- 尚无 GitHub 仓库、无部署版本、无 backups/ 备份目录。
- 尚无 opportunities（商机）实体——现有前端数据模型只有 customers / tickets / chatSessions。

## 2. 已实现功能（代码级确认）

| 模块 | 位置 | 状态 |
|---|---|---|
| 工作台（KPI + 最近工单 + AI 状态卡） | Views.dashboard L393 | ✅ |
| 客户列表（搜索/行业/版本筛选）+ 客户详情（档案/健康度/关联工单/快捷会话/快捷建单） | L430/L467 | ✅ |
| AI 在线客服（会话列表/警示横幅/消息气泡/转人工预填） | L514 | ✅ |
| 工单列表（P级/状态/团队/搜索筛选）+ 详情（十项模板/复制摘要/状态流转）+ 新建表单 | L611/L644 | ✅ |
| 运营后台（P级/状态/团队/行业分布 + 风险客户 + JSON 导入导出/重置） | L727 | ✅ |
| AgentService 抽象 + 适配器注册制 | L292–325 | ✅ |

## 3. 数据模型（现状，直接映射为数据库表的依据）

- **customers**（16 字段）：id, name, industry, tier, category, seats, contractEnd, mrr, health, status, csManager, contactPerson, contactPhone, contactEmail, lastActive, notes
- **tickets**（十项模板 + 4 元字段）：identityRole, problemDescription, impactScope, priority(P1/P2/P3), confirmedFacts, attemptedSteps, pendingInfo, emotionNotes, suggestedActions, suggestedTeam + status(待处理/处理中/已升级/已关闭), source(ai-session/manual), customerId, createdAt/updatedAt
- **chatSessions**：{ id, customerId, startedAt, messages:[{ role: user|system|agent, text, time, showActions, draftUserText }] } → 对应目标表 conversations + messages
- **opportunities**（当前不存在）：目标字段需按 Skill 口径设计——商机名称、金额、五固定阶段（初步接触→需求确认→方案报价→商务谈判→赢单/输单）、预计成交日期、输单原因（输单必填）、阶段默认赢单率 10/30/50/70%（glossary §3.2 + product-guide 模块二）

## 4. AgentService 与适配器现状

- 契约：`sendMessage(sessionId, message, context) → { ok, source: 'system'|'agent', reply, priority?, escalate? }`
- 已注册：仅 `UnavailableAdapter`（诚实降级，三重明示）。**OfficialAdapter / LocalRuntimeAdapter 尚未实现**（代码中仅有 UI 提示文案）。
- UI 已预置 `source==='agent'` 的渲染分支（「专家回复」角标）——接入真实适配器时上层无需改动。

## 5. AI 调用能力验证结果（2026-12-06 复测）

| 通道 | 状态 | 证据 |
|---|---|---|
| 官方专家调用 API | ❌ 未确认存在 | TeleAgent 官方知识库检索无「专家/会话对外 API」条目；MCP 仅支持 stdio/SSE 且方向为 TeleAgent→外部工具，不暴露自身 |
| 本机运行时接口 | ⚠️ 存在但未验证可用 | 127.0.0.1:19876（HTTP，根路径 404）；127.0.0.1:4397（HTTP 401 `local_auth_missing`，JSON）。存在已验证；**能否定向调用专家、如何鉴权均未验证**（无文档内部实现） |
| 会话内调用专家 | ✅ 已验证 | TeleAgent 对话中加载专家 Skill 可获得真实回复（此前多轮演示确认） |

**GitHub Pages 附加限制**：静态托管无后端；HTTPS 公网页调用访客本机 127.0.0.1 会受 CORS 与浏览器 Private Network Access 限制（大概率被现代浏览器拦截，未实测）。即 LocalRuntimeAdapter 即使 PoC 通过，也只对本机演示有效，对公网访客无效。

## 6. 阶段 1/2 关键设计决策（待用户确认后实施）

- 数据层改造采用**内存缓存 + 可插拔后端**最小改动方案：Store.data 形状不变，新增 DataBackend 接口（SupabaseBackend / LocalBackend），Realtime 事件更新缓存并重渲染；云端不可用时显式降级 LocalBackend + 连接状态横幅（不伪装已同步）。
- 备份策略：动手前先复制 index.html → backups/index-v0.1.html。
- RLS：五表开启 RLS，anon 仅演示表读写；Service Role Key 不进前端。
- opportunities 表字段严格取自 Skill glossary，不发明新规则。
