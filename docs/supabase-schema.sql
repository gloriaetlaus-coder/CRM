-- 星衡 CRM 客户成功中心 · Supabase 数据表设计（阶段1）
-- 字段严格映射现有前端数据模型；业务规则（P级/阶段/状态枚举）沿用现有 Skill 口径
-- 执行位置：Supabase 控制台 → SQL Editor → 新建查询 → 粘贴运行

-- ============ 1. customers 客户表 ============
create table if not exists public.customers (
  id text primary key,
  name text not null,
  industry text,
  tier text,
  category text,
  seats int default 0,
  "contractEnd" date,
  mrr numeric default 0,
  health int default 0,
  status text,
  "csManager" text,
  "contactPerson" text,
  "contactPhone" text,
  "contactEmail" text,
  "lastActive" timestamptz,
  notes text,
  updated_at timestamptz default now()
);

-- ============ 2. opportunities 商机表 ============
-- 规则来源：Skill glossary §3.2 + product-guide 模块二
-- 五固定阶段：初步接触/需求确认/方案报价/商务谈判/赢单/输单
-- 默认赢单率：初步接触10% 需求确认30% 方案报价50% 商务谈判70%（赢单100 输单0）
create table if not exists public.opportunities (
  id text primary key,
  "customerId" text not null references public.customers(id) on delete cascade,
  name text not null,                          -- 商机名称
  amount numeric not null default 0,           -- 商机金额
  stage text not null default '初步接触',       -- 商机阶段（五固定）
  "expectedCloseDate" date,                    -- 预计成交日期
  "lossReason" text,                           -- 输单原因（输单时必填）
  owner text,                                  -- 负责人（演示虚构人名）
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============ 3. tickets 工单表（十项模板 + 4 元字段） ============
create table if not exists public.tickets (
  id text primary key,
  "customerId" text not null references public.customers(id) on delete cascade,
  priority text not null check (priority in ('P1','P2','P3')),
  status text not null check (status in ('待处理','处理中','已升级','已关闭')),
  source text,
  "identityRole" text,          -- 1 客户身份与角色
  "problemDescription" text,   -- 2 问题描述与客户诉求
  "impactScope" text,          -- 3 影响范围
  "confirmedFacts" text,       -- 5 已确认事实
  "attemptedSteps" text,       -- 6 已尝试操作
  "pendingInfo" text,          -- 7 尚待确认信息
  "emotionNotes" text,         -- 8 情绪与备注
  "suggestedActions" text,     -- 9 建议处理事项
  "suggestedTeam" text,        -- 10 建议负责团队
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============ 4. conversations 会话表 ============
create table if not exists public.conversations (
  id text primary key,
  "customerId" text not null references public.customers(id) on delete cascade,
  started_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============ 5. messages 消息表 ============
create table if not exists public.messages (
  id bigserial primary key,
  "conversationId" text not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user','system','agent')),
  text text not null,
  meta jsonb,                   -- showActions/draftUserText 等附加信息
  created_at timestamptz default now()
);

-- ============ RLS：全部表开启，anon 只读写演示数据 ============
alter table public.customers enable row level security;
alter table public.opportunities enable row level security;
alter table public.tickets enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- publishable key 用户（anon）对五张表的完整读写（共享演示库）
create policy "demo read customers" on public.customers for select to anon using (true);
create policy "demo write customers" on public.customers for insert to anon with check (true);
create policy "demo update customers" on public.customers for update to anon using (true) with check (true);
create policy "demo delete customers" on public.customers for delete to anon using (true);

create policy "demo read opportunities" on public.opportunities for select to anon using (true);
create policy "demo write opportunities" on public.opportunities for insert to anon with check (true);
create policy "demo update opportunities" on public.opportunities for update to anon using (true) with check (true);
create policy "demo delete opportunities" on public.opportunities for delete to anon using (true);

create policy "demo read tickets" on public.tickets for select to anon using (true);
create policy "demo write tickets" on public.tickets for insert to anon with check (true);
create policy "demo update tickets" on public.tickets for update to anon using (true) with check (true);
create policy "demo delete tickets" on public.tickets for delete to anon using (true);

create policy "demo read conversations" on public.conversations for select to anon using (true);
create policy "demo write conversations" on public.conversations for insert to anon with check (true);
create policy "demo update conversations" on public.conversations for update to anon using (true) with check (true);
create policy "demo delete conversations" on public.conversations for delete to anon using (true);

create policy "demo read messages" on public.messages for select to anon using (true);
create policy "demo write messages" on public.messages for insert to anon with check (true);
create policy "demo update messages" on public.messages for update to anon using (true) with check (true);
create policy "demo delete messages" on public.messages for delete to anon using (true);

-- ============ 实时同步：开启五表 Replication ============
alter publication supabase_realtime add table public.customers;
alter publication supabase_realtime add table public.opportunities;
alter publication supabase_realtime add table public.tickets;
alter publication supabase_realtime add table public.conversations;
alter publication supabase_realtime add table public.messages;

-- ============ 升级 v2（2026-12-06，详见 supabase-upgrade-v2.sql） ============
-- 支持全局客服会话与免关联客户的快捷建单；全部为 additive 操作
alter table public.conversations alter column "customerId" drop not null;
alter table public.tickets alter column "customerId" drop not null;
alter table public.tickets add column if not exists "title" text;
alter table public.tickets add column if not exists "problemType" text;
alter table public.tickets add column if not exists "owner" text;

-- ============ 升级 v3（2026-12-07，详见 supabase-upgrade-v3.sql，含 v2 内容） ============
-- 会话归属 / 工单创建者 / 操作记录 / 状态枚举扩展；全部 additive
alter table public.conversations add column if not exists "ownerUserId" text;
alter table public.tickets add column if not exists "createdBy" text;
alter table public.tickets add column if not exists "actionLog" jsonb;
alter table public.tickets drop constraint if exists "tickets_status_check";
alter table public.tickets add constraint "tickets_status_check"
  check (status in ('待处理','处理中','已升级','待客户确认','已撤回','已关闭'));
