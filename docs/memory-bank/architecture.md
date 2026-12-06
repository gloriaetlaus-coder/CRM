# 记忆库｜architecture.md

# 架构决策

## 2026-12-05 架构定稿（用户已确认）

四层架构：
- L1 前端展示层：工作台 / 客户 / 客户详情 / AI 聊天 / 工单 / 工单详情 / 运营后台，hash 路由单文件 SPA
- L2 Agent 服务层（可替换核心）：统一接口 `AgentService.sendMessage(sessionId, message, context)`，适配器注册制。当前仅 UnavailableAdapter（诚实降级）。OfficialAdapter / LocalRuntimeAdapter 待验证后新增，上层不改
- L3 数据层：localStorage（键 `xingheng_cs_center_v1`）+ JSON 导入导出，全虚构演示数据
- L4 TeleAgent 集成层（只读）：现有专家 + Skill 知识库四件套，Web 端不复制不复用改写

## 关键决策

1. 工单模型十项字段直接映射 Skill 升级模板（SKILL.md 第 67-81 行），P 级口径取自 glossary.md「紧急程度分级」表；不发明新规则。
2. 聊天窗系统回复必须带「系统提示 · 非 AI 回复」角标——诚实性优先于演示效果。
3. AgentService 返回结构含 `ok/source/priority/escalate`，为阶段 5 真实接入预留，UI 已处理两种 source 的差异化展示。
4. API 验证三轨并行（官方客服确认 / 本机 PoC / 架构兜底），本阶段仅落地兜底形态。
