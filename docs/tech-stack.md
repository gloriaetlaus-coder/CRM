# 技术栈｜星衡 CRM 客户成功中心

| 项 | 选择 | 理由 |
|---|---|---|
| 形态 | 单文件 `index.html`（零依赖、双击即开） | 用户既有偏好：本地零依赖工具；作品集演示分发方便 |
| 框架 | 无框架，原生 JS + hash 路由 | 避免构建链，保证可移植 |
| 样式 | 内联 `<style>`，CSS 变量统一管理（`:root`） | 改样式只改变量 |
| 持久化 | localStorage，键 `xingheng_cs_center_v1` | 阶段 1 数据层要求 |
| 数据交换 | JSON 导入/导出（Blob 下载 / FileReader 读取） | 演示数据包可携带 |
| Agent 接入 | `AgentService` 抽象接口 + 适配器注册（当前仅 `UnavailableAdapter`） | 阶段 5 接入真实专家时新增适配器，不改上层 |
| 验证 | python3 http.server（127.0.0.1）+ Playwright 截图 / DOM 断言 | file:// 协议不走验证 |

## 统一接口契约（后续适配器实现同一签名）

```js
AgentService.sendMessage(sessionId, message, context)
  → { ok: boolean, source: 'agent' | 'system', reply: string, priority?: 'P1'|'P2'|'P3', escalate?: boolean }
```

- `UnavailableAdapter`：`ok:false, source:'system'`，返回明确的服务未接入说明，绝不生成拟 AI 内容。
- 未来 `OfficialAdapter` / `LocalRuntimeAdapter`：`ok:true, source:'agent'`，回复来自真实专家。

## 工单数据模型（十项字段，与现有 Skill 模板一一对应）

```js
Ticket = {
  id, customerId,
  identityRole,        // 1. 客户身份与角色（含推断依据或"待确认"）
  problemDescription,  // 2. 问题描述与客户诉求（客户原话提炼）
  impactScope,         // 3. 影响范围：个人/部分/全员
  priority,            // 4. P1/P2/P3（glossary 分级口径）
  confirmedFacts,      // 5. 已确认事实
  attemptedSteps,      // 6. 客户已尝试的操作
  pendingInfo,         // 7. 尚待确认的信息
  emotionNotes,        // 8. 客户情绪与沟通备注（仅描述，不定级）
  suggestedActions,    // 9. 建议处理事项（AI 建议，注明为建议）
  suggestedTeam,       // 10. 技术支持团队 / 客户成功团队（CSM）/ 商务团队
  status,              // 待处理/处理中/已升级/已关闭
  source,              // ai-session / manual
  createdAt, updatedAt
}
```
