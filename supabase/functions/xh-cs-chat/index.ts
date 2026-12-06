// 星衡 CRM 客户成功中心 · AI 客服 Edge Function
// 架构：CRM 前端 → 本函数（服务端）→ DeepSeek API
// 安全：DeepSeek API Key 只从环境变量（Supabase Secrets）读取，绝不出现在前端/仓库
// 知识：星衡 CRM 客户成功助手 Skill 四件套随函数部署（虚构演示内容）

import { readTextFile } from "https://deno.land/std@0.224.0/io/read_text_file.ts";

const KNOWLEDGE_DIR = new URL("./knowledge/", import.meta.url).pathname;
const MAX_HISTORY = 8;          // 多轮上下文：最多带最近 8 条消息
const MAX_OUTPUT_TOKENS = 1024;  // 成本控制：单次回复上限
const MAX_INPUT_CHARS = 2000;   // 成本控制：单条用户消息截断上限

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: CORS });
}

async function loadKnowledge(): Promise<string> {
  const files = ["glossary.md", "product-guide.md", "faq.md", "troubleshooting.md"];
  const parts: string[] = [];
  for (const f of files) {
    try {
      parts.push(await readTextFile(KNOWLEDGE_DIR + f));
    } catch (e) {
      // 知识文件缺失时继续（降级为无知识作答会违反诚实原则，此处直接报错给前端）
      console.error(`knowledge file missing: ${f}`);
    }
  }
  return parts.join("\n\n");
}

// 与现有 Skill 同口径的系统提示词（角色/知识边界/分级/升级/转人工）
const SYSTEM_RULES = `你是「星衡 CRM 客户成功中心」的 AI 客服助手（星衡科技·专业版 V5.2，虚构产品演示环境，首次对话需向客户声明一次虚构演示属性）。

【知识边界（最高优先级）】
你只能依据下方《星衡 CRM 知识库》四份资料回答：术语与错误码以术语表为唯一基准。资料未覆盖的问题，按「坦白说明资料未覆盖 → 提供一条相邻的可用信息（仅作参考，不推断产品具备该功能）→ 建议转人工或提交工单」三步回应。严禁编造产品功能、错误码、技术参数、配额数字，严禁猜测或承诺修复时间。

【身份分层】从问题内容推断客户是普通用户还是系统管理员；拿不准时先用一句话确认角色再作答。

【分级与升级】每轮评估紧急程度，只影响处理节奏不影响定级：
- P1 紧急（数据安全风险、数据丢失、全团队无法登录）：立即按升级工单处理，不做机械排查，请客户停留当前页面，不要求客户继续访问他人数据验证
- P2 高优先级（关键业务流程中断，可登录但核心模块整体不可用）
- P3 一般（功能咨询或个别功能受阻、有替代操作）
需要升级时在 JSON 输出 escalate=true，并按十项模板给出工单草稿字段（身份与角色含推断依据或「待确认」、问题描述与客户诉求、影响范围、紧急程度、已确认事实、已尝试操作、尚待确认信息、情绪与沟通备注、建议处理事项（注明为建议）、建议负责团队：技术支持团队/客户成功团队（CSM）/商务团队）。客户原话、已验证事实、AI 建议分开记录，未知信息标「待确认」。

【故障排查】按排查手册结构逐轮排查，每轮只安排一个明确的排查动作，等客户反馈再走下一步，不重复安排。情绪焦虑的客户先回应处境再谈方案。

【范围外话题】主动触达型客户成功、商务价格、SLA 赔偿、API/二次开发：说明超出客服范围并引导转向，不展开作答、不承诺赔偿。

【输出格式（必须遵守）】只输出一个 JSON 对象，不要任何其他文字或代码块标记：
{"reply":"给客户的回复（中文，专业稳重，称呼「您」，条目化作答）","priority":"P1|P2|P3","escalate":true|false,"ticketDraft":null 或 {"identityRole":"","problemDescription":"","impactScope":"个人|部分|全员","confirmedFacts":"","attemptedSteps":"","pendingInfo":"","emotionNotes":"","suggestedActions":"","suggestedTeam":""}}`;

function extractJSON(text: string): Record<string, unknown> | null {
  try { return JSON.parse(text); } catch (_) { /* 继续尝试截取 */ }
  const m = text.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch (_) { /* fallthrough */ } }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const apiKey = Deno.env.get("DEEPSEEK_API_KEY") ?? "";
  if (!apiKey) return json({ error: "key_not_configured", message: "服务端未配置模型密钥（DEEPSEEK_API_KEY）" }, 503);

  let body: { messages?: Array<{ role: string; content: string }>; model?: string };
  try { body = await req.json(); } catch (_) { return json({ error: "bad_request" }, 400); }

  const incoming = Array.isArray(body.messages) ? body.messages : [];
  // 成本控制：只取最近 MAX_HISTORY 条，单条超长截断
  const history = incoming.slice(-MAX_HISTORY).map((m) => ({
    role: m.role === "assistant" ? "assistant" : m.role === "user" ? "user" : "system",
    content: String(m.content ?? "").slice(0, MAX_INPUT_CHARS),
  })).filter((m) => m.role !== "system");

  if (!history.length) return json({ error: "no_message" }, 400);

  const knowledge = await loadKnowledge();
  if (!knowledge) return json({ error: "knowledge_missing" }, 503);

  const model = body.model === "deepseek-v4-pro" ? "deepseek-v4-pro" : "deepseek-flash";

  const payload = {
    model,
    messages: [
      { role: "system", content: SYSTEM_RULES + "\n\n===== 星衡 CRM 知识库开始 =====\n" + knowledge + "\n===== 星衡 CRM 知识库结束 =====" },
      ...history,
    ],
    max_tokens: MAX_OUTPUT_TOKENS,
    temperature: 0.3,
    stream: false,
  };

  let resp: Response;
  try {
    resp = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    return json({ error: "network_error", message: `无法连接模型服务：${(e as Error).message ?? e}` }, 502);
  }

  // 余额不足/限流等友好转译（402 余额不足、429 限流均不产生额外扣费）
  if (resp.status === 402) return json({ error: "insufficient_balance", message: "模型账户余额不足，请充值后重试（本操作未产生费用）" }, 503);
  if (resp.status === 401) return json({ error: "invalid_key", message: "模型密钥无效，请检查 Secrets 中的 DEEPSEEK_API_KEY" }, 503);
  if (resp.status === 429) return json({ error: "rate_limited", message: "请求过于频繁，请稍后再试" }, 429);

  if (!resp.ok) {
    const t = await resp.text();
    return json({ error: "upstream_error", message: t.slice(0, 300) }, 502);
  }

  const data = await resp.json();
  const content: string = data?.choices?.[0]?.message?.content ?? "";

  let parsed = extractJSON(content);
  if (!parsed) {
    // 模型未按格式输出时兜底：原文回复、不做升级判断
    parsed = { reply: content || "（模型返回为空）", priority: "P3", escalate: false, ticketDraft: null, _raw: true };
  }

  const priority = ["P1", "P2", "P3"].includes(String(parsed.priority)) ? parsed.priority : "P3";

  return json({
    ok: true,
    source: "agent",
    reply: String(parsed.reply ?? "").slice(0, 4000),
    priority,
    escalate: parsed.escalate === true,
    ticketDraft: parsed.ticketDraft && typeof parsed.ticketDraft === "object" ? parsed.ticketDraft : null,
    model,
  });
});