-- ============================================================
-- 星衡 CRM 共享演示库 · 升级脚本 v3（2026-12-07）
-- 适用版本：第三轮「产品逻辑整改」上线后的前端
-- 执行方式：Supabase 控制台 → SQL Editor → 粘贴执行一次
-- 本脚本包含并取代 v2（v2 的全部内容已并入，幂等可重复执行）
-- 未执行前，前端自动降级：会话归属/新状态工单/操作记录仅本机保存，界面如实提示
-- ============================================================

-- ============ 第一部分：v2 原有内容（幂等） ============

-- 1) conversations.customerId 改为可空：支持「全局客服会话」（未关联客户）
alter table public.conversations alter column "customerId" drop not null;

-- 2) tickets.customerId 改为可空：支持「快捷建单」不关联客户
alter table public.tickets alter column "customerId" drop not null;

-- 3) tickets 快捷建单字段（均可空）：标题 / 问题类型 / 负责人
alter table public.tickets add column if not exists "title" text;
alter table public.tickets add column if not exists "problemType" text;
alter table public.tickets add column if not exists "owner" text;

-- ============ 第二部分：v3 新增（本次整改） ============

-- 4) conversations 增加「创建者归属」列：演示员工身份的会话隔离字段
--    （值如 u-csm-zhou；为空 = 升级前的历史公共会话）
alter table public.conversations add column if not exists "ownerUserId" text;

-- 5) tickets 增加「创建者」与「操作记录」列（均可空）：
--    createdBy = 创建该工单的演示员工 ID；actionLog = JSON 数组操作历史
alter table public.tickets add column if not exists "createdBy" text;
alter table public.tickets add column if not exists "actionLog" jsonb;

-- 6) tickets 状态枚举扩展：新增「待客户确认」「已撤回」两个生命周期状态
--    （原四状态保留，存量数据不受影响）
alter table public.tickets drop constraint if exists "tickets_status_check";
alter table public.tickets add constraint "tickets_status_check"
  check (status in ('待处理','处理中','已升级','待客户确认','已撤回','已关闭'));

-- 执行完成后：进入「运营后台 → 演示环境管理 → 进入管理模式」，
-- 服务诊断应显示各能力均支持同步；前端无需再改代码。

-- ============================================================
-- 回滚方案（仅在必要时使用；先确认新状态/新列数据已清空或可丢弃）
-- ============================================================
-- alter table public.tickets drop constraint if exists "tickets_status_check";
-- alter table public.tickets add constraint "tickets_status_check"
--   check (status in ('待处理','处理中','已升级','已关闭'));
-- alter table public.tickets drop column if exists "createdBy";
-- alter table public.tickets drop column if exists "actionLog";
-- alter table public.conversations drop column if exists "ownerUserId";
-- 注意：回滚前需将「待客户确认/已撤回」状态的工单改回旧状态，否则加回旧约束会失败：
--   update public.tickets set status = '处理中' where status in ('待客户确认','已撤回');
