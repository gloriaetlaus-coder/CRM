-- ============================================================
-- 星衡 CRM 共享演示库 · 升级脚本 v2（2026-12-06）
-- 适用版本：本轮「产品化优化」上线后的前端（全局会话 + 快捷建单）
-- 执行方式：Supabase 控制台 → SQL Editor → 粘贴执行一次
-- 全部为可空化/新增列操作（additive），不删不改任何现有数据；
-- 未执行前，前端会自动降级：全局会话与免关联工单仅本机保存。
-- ============================================================

-- 1) conversations.customerId 改为可空：支持「全局客服会话」（未关联客户）
alter table public.conversations alter column "customerId" drop not null;

-- 2) tickets.customerId 改为可空：支持「快捷建单」不关联客户
alter table public.tickets alter column "customerId" drop not null;

-- 3) tickets 新增快捷建单字段（均可空）：
--    标题 / 问题类型 / 负责人
alter table public.tickets add column if not exists "title" text;
alter table public.tickets add column if not exists "problemType" text;
alter table public.tickets add column if not exists "owner" text;

-- 执行完成后：进入「运营后台 → 演示环境管理 → 进入管理模式」，
-- 服务诊断中「共享库升级状态」应显示「当前版本字段均支持同步」。
