/**
 * 星衡 CRM 客户成功中心 · 前端运行时配置
 *
 * 说明（务必阅读）：
 * 1. 这里的 supabaseKey 是 Supabase 的 publishable key（公开 key）。
 *    Supabase 官方设计为「可放浏览器」的 key：它只能读写被 RLS 策略允许的演示数据，
 *    无法建表、改表结构或访问其他数据。它不是机密，写在浏览器端属于正常用法。
 *
 * 2. 真正的机密（service_role key、任何模型 API Key）绝不会出现在本文件或任何前端代码：
 *    - service_role key：只在 Supabase 控制台/服务端使用
 *    - 模型 API Key：只存放在 Supabase Edge Function 的 Secrets（环境变量）中
 *
 * 3. 若需轮换此公开 key（例如想作废曾经暴露的值）：
 *    Supabase 控制台 → Project Settings → API Keys → 创建新 publishable key 并撤销旧 key
 *    → 将新值替换到下方 supabaseKey → 重新部署 index.html + config.js
 */
window.XH_CONFIG = {
  supabaseUrl: 'https://enhpgatmbjvfxkyngkim.supabase.co',
  supabaseKey: 'sb_publishable_uqNMDFG1nrhRF4HO0lBCNw_XlqaZTHW'
};