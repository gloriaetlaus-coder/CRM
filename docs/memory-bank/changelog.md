# 记忆库｜changelog.md

# 修改记录

## 2026-12-05
- 架构方案定稿并获用户确认（四层架构、AgentService 可替换适配器、三轨 API 验证）
- 建立项目文档五件套与记忆库
- 开工阶段 1：前端六个视图 + 数据层 + UnavailableAdapter 诚实降级聊天窗

## 2026-12-05 阶段 1 交付（v0.1）
- `index.html` 单文件 SPA：工作台 / 客户列表与详情 / AI 聊天 / 工单列表·详情·新建·流转 / 运营后台（含 JSON 导入导出与重置）
- 种子数据 10 家虚构客户、14 张工单；错误码（E1001–E4001）与故障场景（F01–F10）严格对齐现有 Skill 知识库口径，未发明新错误码
- 工单十项字段与 P1/P2/P3 分级直接映射 Skill 升级模板，未另行设计规则
- 修复：详情路由（customers/:id、tickets/:id）、子视图渲染调用、新建会话下拉事件、移动端 dashGrid 布局、聊天转人工预填仅在聊天入口生效
- 验证：7 个视图 DOM 断言 + 截图，3 张关键页视觉抽检通过；测试数据已重置

## 2026-12-06 v0.2 共享数据库版
- Supabase 接入：五表（customers/opportunities/tickets/conversations/messages）+ RLS anon 策略 + Realtime 广播；建表 SQL 落 docs/supabase-schema.sql
- 数据层重构：Store 内存缓存保持不变；新增 Cloud 层（loadAll/upsertCore 按外键顺序/insertMessage append-only/resetAll/subscribe）
- 新增功能：客户新建与编辑、商机列表与新建（五固定阶段+默认赢单率+输单必填原因）、运营后台商机阶段分布、顶栏数据库连接状态灯、重新连接按钮
- 修复：首次播种并行写导致外键冲突（改串行）；旧缓存缺商机实体不补齐（改缺失项补齐）；测试残留行导致种子跳过
- 断网降级：连接失败显示「本地离线」+ 原因 + 未同步提示，恢复后一键重连
- 验收 12 项完成（第 7 项依赖阶段 2）；GitHub 仓库 CRM 创建并推送；Pages 部署

