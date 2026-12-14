// 星衡 CRM 客户成功中心 · AI 客服 Edge Function
// 架构：CRM 前端 → 本函数（服务端）→ DeepSeek API
// 安全：DeepSeek API Key 只从环境变量（Supabase Secrets）读取，绝不出现在前端/仓库
// 知识：星衡 CRM 客户成功助手 Skill 四件套从 knowledge_inline.ts 内联加载（虚构演示内容）

import { KNOWLEDGE_INLINE } from "./knowledge_inline.ts";

const MAX_HISTORY = 8;          // 多轮上下文：最多带最近 8 条消息
const MAX_OUTPUT_TOKENS = 1536;  // 成本控制：单次回复上限（客户上下文问答需要更长篇幅）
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

function loadKnowledge(): string {
  return KNOWLEDGE_INLINE;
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

【输出格式（必须严格遵守）】只输出一个 json 对象（键名小写），不要任何代码块标记、不要在 JSON 外加任何文字；reply 必须是第一个键；reply 全文控制在 400 字以内（条目化、讲重点）；reply 内的换行必须写成 \n 转义，不得出现裸换行：
{"reply":"给客户的回复（中文，专业稳重，称呼「您」，条目化作答）","priority":"P1|P2|P3","escalate":true|false,"ticketDraft":null 或 {"identityRole":"","problemDescription":"","impactScope":"个人|部分|全员","confirmedFacts":"","attemptedSteps":"","pendingInfo":"","emotionNotes":"","suggestedActions":"","suggestedTeam":""}}

【作答纪律（与知识边界同级，必须遵守）】
- 只回答用户本次真正提出的问题，按问题所需的信息量作答。用户没问的规则、概念、模块说明一律不要主动展开、复述或科普——尤其禁止把「公海／线索池／审批／未开放模块」等与本问题无关的说明写进回复。
- 知识库中关于「本演示环境未开放某模块」的段落，只在用户主动问到该模块时才引用，且用一句话说明即可，不得整段复述。
- 虚构演示属性只在本次会话的第一条回复里声明一句；只要对话历史中已有你的回复，后续消息不得再重复声明。
- 一条回复聚焦一个问题，条目化、直给结论，不做背景铺垫。

【多轮焦点】对话历史仅供理解上下文；请重点回应最新一条用户消息，不要重复回答或延续历史中的旧消息。`;

/* 多层容错解析：确保前端永远拿到 reply 正文，绝不退化成显示原始 JSON
   关键：即使输出被 max_tokens 截断（没有收尾 }），仍能通过 reply 正则兑底拿到正文 */
function parseModelOutput(content: string): Record<string, unknown> | null {
  if (!content) return null;
  let text = content.trim();
  // 0) 剥掉 ```json 代码围栏
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  // 1) 直接解析
  try { const o = JSON.parse(text); if (o && typeof o === "object" && typeof o.reply === "string") return o; } catch (_) { /* 下一层 */ }
  // 2) 从首个 { 起截取（不要求收尾 }，容忍截断）；无 { 则当纯文本正文
  const start = text.indexOf("{");
  if (start < 0) return { reply: text, priority: "P3", escalate: false, ticketDraft: null };
  const cand = text.slice(start);
  // 3) 修复字符串内的裸换行/制表符（JSON 非法的常见根因）后重试
  {
    let fixed = ""; let inStr = false; let esc = false;
    for (const ch of cand) {
      if (esc) { fixed += ch; esc = false; continue; }
      if (ch === "\\") { fixed += ch; esc = true; continue; }
      if (ch === '"') { inStr = !inStr; fixed += ch; continue; }
      if (inStr && ch === "\n") { fixed += "\\n"; continue; }
      if (inStr && ch === "\r") { continue; }
      if (inStr && ch === "\t") { fixed += "\\t"; continue; }
      fixed += ch;
    }
    // 3a) 整体修复后解析
    try { const o = JSON.parse(fixed); if (o && typeof o.reply === "string") return o; } catch (_) { /* 下一层 */ }
    // 3b) 兑底：正则直接捕 reply 字段（容忍被 max_tokens 截断、无收尾引号）
    const rm = fixed.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/);
    if (rm) {
      const replyText = rm[1].replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\"/g, '"').replace(/\\\\/g, "\\").replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
      return { reply: replyText, priority: "P3", escalate: false, ticketDraft: null };
    }
  }
  return null;
}

/* 会话模式 / 客户上下文（可选 customerInfo）：由 CRM 前端构建，服务端白名单提取 + 截断，防注入防超长 */
function buildCustomerContextBlock(ci: Record<string, unknown> | undefined): string {
  if (!ci || typeof ci !== "object") {
    return "【会话模式】当前为全局咨询（未关联客户）：仅按知识库作通用解答；若用户询问具体客户/商机/工单细节，请提示其在客服窗「关联客户」后可获得针对性服务，不要臆测任何客户数据。";
  }
  const s = (v: unknown, n = 60): string => String(v ?? "").slice(0, n).replace(/[\n\r]/g, " ");
  const lines: string[] = [];
  lines.push("【会话模式】当前会话已关联客户（下述资料由 CRM 提供，仅供理解问题，回答口径仍以知识库为唯一依据）：");
  lines.push(`客户：${s(ci.name, 40)}（编号 ${s(ci.id, 20)}）｜行业 ${s(ci.industry)}｜等级 ${s(ci.tier)}｜合同授权账号 ${s(ci.seats, 10)} 个｜状态 ${s(ci.status, 20)}｜联系人 ${s(ci.contactPerson, 30)}`);
  const opps = Array.isArray(ci.opportunities) ? ci.opportunities.slice(0, 5) : [];
  if (opps.length) lines.push("在途商机：" + opps.map((o) => { const x = o as Record<string, unknown>; return `${s(x.name, 40)}（${s(x.stage, 12)}，参考金额 ${s(x.amount, 12)}）`; }).join("；"));
  const tks = Array.isArray(ci.tickets) ? ci.tickets.slice(0, 5) : [];
  if (tks.length) lines.push("近期工单：" + tks.map((t) => { const x = t as Record<string, unknown>; return `${s(x.id, 16)} ${s(x.priority, 4)}/${s(x.status, 10)}：${s(x.problem, 60)}`; }).join("；"));
  lines.push("回答可结合上述资料定位问题（如提及对应客户/商机/工单），但数据变更请以用户告知为准。若用户问题与该客户无关，正常作答即可。");
  return lines.join("\n");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const apiKey = Deno.env.get("DEEPSEEK_API_KEY") ?? "";
  if (!apiKey) return json({ error: "key_not_configured", message: "服务端未配置模型密钥（DEEPSEEK_API_KEY）" }, 503);

  let body: { messages?: Array<{ role: string; content: string }>; model?: string; customerInfo?: Record<string, unknown> };
  try { body = await req.json(); } catch (_) { return json({ error: "bad_request" }, 400); }

  const incoming = Array.isArray(body.messages) ? body.messages : [];
  // 成本控制：只取最近 MAX_HISTORY 条，单条超长截断
  const history = incoming.slice(-MAX_HISTORY).map((m) => ({
    role: m.role === "assistant" ? "assistant" : m.role === "user" ? "user" : "system",
    content: String(m.content ?? "").slice(0, MAX_INPUT_CHARS),
  })).filter((m) => m.role !== "system");

  if (!history.length) return json({ error: "no_message" }, 400);

  const knowledge = loadKnowledge();
  if (!knowledge) return json({ error: "knowledge_missing" }, 503);

  const customerBlock = buildCustomerContextBlock(body.customerInfo);

  const model = body.model === "deepseek-v4-pro" ? "deepseek-v4-pro" : "deepseek-flash";

  const payload = {
    model,
    messages: [
      { role: "system", content: SYSTEM_RULES + "\n\n" + customerBlock + "\n\n===== 星衡 CRM 知识库开始 =====\n" + knowledge + "\n===== 星衡 CRM 知识库结束 =====" },
      ...history,
    ],
    max_tokens: MAX_OUTPUT_TOKENS,
    temperature: 0.3,
    stream: false,
    // JSON 输出模式：模型保证输出合法 JSON（提示词已含 json 字样）
    response_format: { type: "json_object" },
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

  let parsed = parseModelOutput(content);
  if (!parsed || typeof parsed.reply !== "string" || !parsed.reply.trim()) {
    // 全部解析层失败：如实告知，不把原始 JSON 丢给前端
    return json({ error: "parse_failed", message: "模型返回格式异常，请重试一次；若持续出现请联系管理员。" }, 502);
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