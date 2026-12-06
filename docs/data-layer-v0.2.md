# 数据层架构（v0.2 共享数据库）

## 结论

前端保留单文件 `index.html`；数据源升级为 **Supabase PostgreSQL 共享库 + 本机缓存兜底**，原有 localStorage 与 JSON 导入导出完整保留。

## 结构

```
视图层（7 个视图，未改）
  ↓ 读写 Store.data（内存缓存，形状与 v0.1 一致）
Store（localStorage 持久化 + 云端写穿 + Realtime 重拉）
  ↓
Cloud（SupabaseBackend：CRUD / 订阅 / 初始化 / 重置）
  ↓
Supabase 五表：customers / opportunities / tickets / conversations / messages
```

## 关键行为

- **启动**：先渲染本机缓存（秒开）→ 连共享库 → 拉全量 → 水合 → 订阅 Realtime
- **写入**：本地缓存立即写 + 400ms 防抖 upsert 云端（按外键顺序：customers→opportunities→tickets→conversations）
- **消息**：append-only 直插 messages 表（先确保会话行存在）
- **Realtime**：任何变更 → 600ms 防抖全量重拉 → JSON 对比有变化才重渲染（保护聊天输入草稿）
- **离线**：连接失败→顶栏红点「本地离线」+ 详情说明 + 数据管理区显示「仅本机缓存（未同步）」；恢复后点「重新连接共享库」
- **初始化**：云端空库自动播种；旧库缺商机时按缺失项补齐（幂等 upsert）
- **重置**：云端清空五表后重新播种

## 安全边界

- 前端仅含 Project URL + publishable key（设计上公开）；service_role 从未进入前端或仓库
- RLS：五表 enable RLS，anon 仅演示数据 CRUD；建表等 DDL 用 publishable key 无法执行（实测 PGRST202/205 拒绝）
- 公开可写演示库已获用户知情：任何访客可修改演示数据，配重置兜底；页面页脚明示「任何访客均可查看与修改，请勿填入真实信息」