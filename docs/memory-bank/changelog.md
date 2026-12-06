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

## 2026-12-06 v0.3 手机端适配 + AI 接入调查
- 手机端（≤768px）纯 CSS 适配，桌面样式零改动：顶栏两行（logo/状态 + 横滑导航，修复 nav flex-basis 导致不换行的 bug）；KPI 双列；四类表格卡片化（td 加 data-label，CSS ::before 渲染字段名，t-full 整行文本列）；表单单列（modal .grid !important 覆盖内联双列）；弹窗全宽 92vh；触控高度（按钮 44-48px、输入 44px）；聊天面板 calc 高度 + 48px 发送按钮；body overflow-x 防溢出
- 手机端验证：375px 逐页截图（工作台/客户/详情/工单/详情/聊天/运营/弹窗），每页 overflowX=false；桌面 1440 回归（表格布局/徽标/搜索全通过）
- AI 接入调查落盘 docs/ai-integration-plan.md：官方专家 API 未确认存在（知识库两轮检索无口径；MCP 仅 stdio/SSE 方向相反）；方案 B = Supabase Edge Function 服务端中间层 + OpenAI-compatible 模型；密钥只入 Supabase Secrets；知识文件随函数部署；等待用户提供模型服务商+Key 后才动代码
- AgentService/Adapters/sendMessage 未改动一行

## 2026-12-06 v0.3.1 弹窗横向滚动修复
- 用户真机反馈：手机端新建客户弹窗可出现横向滑动与横向滚动条
- 根因：`.modal{overflow-y:auto}` 未声明 overflow-x，CSS 规范下另一方向计算为 auto，iOS 上任何控件 1px 超宽即出现横向滚动条
- 修复：基础 `.modal` 明确 `overflow-x:hidden`（桌面无视觉变化）；手机端追加 `.modal .grid > *, .fieldblock{min-width:0;max-width:100%}`、控件 `width:100%;max-width:100%;min-width:0`、date/number 输入 `appearance:none`
- 验证：375px 下新建客户/新建工单两弹窗 overflowX=hidden、scrollWidth=clientWidth=321、最宽输入 289px、截图无横滚条
- 偏好记录：线上地址一律裸贴，不用 ** 加粗包裹（用户明确要求）


## 2026-12-06 v0.5.3 真实 AI 首测两问题修复
- 问题一（前端显示原始 JSON）根因：模型回复正文含裸换行导致 JSON 非法，函数旧回退逻辑直接把原始 JSON 文本当回复输出。修复：解析器改五层容错（剥代码围栏→直接解析→截块解析→修复裸换行→正则捕 reply 字段容忍截断）+ DeepSeek response_format json_object 强制 JSON 模式 + 提示词明确 reply 第一个键、\n 转义；全部失败时如实返回 parse_failed 而非裸 JSON
- 问题二（回复混入旧话题）根因：云端 c001 会话存有验收期测试消息（手机端验收/报表超时等），多轮历史全量发给模型。修复：清空 conversations/messages 测试残留 + 提示词加「多轮焦点：重点回应最新用户消息」；前端历史切片逻辑本无错（只取当前会话 user/agent 8 条）
- 首页快捷入口过时文案「AI 在线客服（未接入）」改动态状态（在线/待充值/未部署等六档）+ 修二次 render 丢失更新的时序 bug（状态同步挂进 render 流程）
- 端到端验证（真实模型两次调用）：报表刷新问题回复准确引用知识库原文（15 分钟刷新/仪表盘实时）、自动声明虚构演示、多轮追问保持上下文（今日新增客户→仪表盘）、无 JSON 外壳、专家回复角标
