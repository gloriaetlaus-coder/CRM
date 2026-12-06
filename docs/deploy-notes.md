# 部署说明（GitHub Pages）

## 地址

- 仓库：https://github.com/gloriaetlaus-coder/CRM
- 站点：https://gloriaetlaus-coder.github.io/CRM/

## 方式

静态托管，无构建步骤：仓库根目录的 `index.html` 即入口。`docs/` 为项目文档，不影响站点。

## Supabase

- Project URL 与 publishable key 内置在前端（设计上公开，非机密）
- 数据表与 RLS 建表 SQL：`docs/supabase-schema.sql`（Supabase 控制台 SQL Editor 手动执行）
- service_role key 不出现于任何前端文件与仓库

## 更新流程

1. 修改本地 `xingheng-cs-center/index.html`
2. 通过 GitHub Contents API 或 git push 更新仓库
3. Pages 自动重新构建（通常 1–2 分钟）
4. 线上打开验证：顶栏「共享库已连接」且数据可见

## 已知限制

- Supabase 域名在部分网络环境（尤其中国大陆）访问可能缓慢或不稳定；页面会自动降级为「本地离线」并如实提示，不伪装已同步
- 公开演示库任何访客可写，数据可能被他人修改——演示语义即如此；可用「重置演示数据」恢复