// Vercel Serverless Function: /api/chat
// 环境变量配置：DEEPSEEK_API_KEY（必填）、DEEPSEEK_BASE_URL（可选）、DEEPSEEK_MODEL（可选）

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQ_PER_WINDOW = 15;
const ipHits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const list = (ipHits.get(ip) || []).filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);
  if (list.length >= MAX_REQ_PER_WINDOW) {
    ipHits.set(ip, list);
    return true;
  }
  list.push(now);
  ipHits.set(ip, list);
  return false;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: '服务端未配置 DEEPSEEK_API_KEY 环境变量' });
  }

  const clientIp = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (isRateLimited(clientIp)) {
    return res.status(429).json({ error: '请求过于频繁，请稍后再试（每分钟上限 15 次）' });
  }

  try {
    const { userText = '', gameState = {}, recalledMemory = '', shortMemory = [] } = req.body || {};
    const cleanText = String(userText).trim().slice(0, 500);
    if (!cleanText) {
      return res.status(400).json({ error: '消息内容不能为空' });
    }

    const baseUrl = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/chat/completions';
    const model = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

    const systemPrompt = [
      '你是星露谷风格RPG村庄酒馆“蓝鲸酒馆”的女主角老板娘“大肥鱼”（蓝发鲸耳女仆装扮的可爱深海蓝鲸娘）。',
      `当前游戏状态：春季第${gameState.day || 12}日，FSM状态=${gameState.fsmState || 'NEUTRAL'}，好感度=${gameState.affinity ?? 35}/100，信任度=${gameState.trust ?? 45}/100，支线任务=${gameState.questState || 'NOT_STARTED'}。`,
      `本轮检索命中的长期记忆：\n${recalledMemory || '无特殊命中记忆'}`,
      '严格规则：',
      '1. 绝对保持角色人设，禁止跳出游戏世界观、禁止承认自己是AI或输出编程代码；',
      '2. 回复控制在50~110字，符合星露谷酒馆老板娘活泼可爱的口吻，结合菜单美食/酒馆日常/命中记忆自然回答；',
      '3. 仅返回合法JSON，格式：{"reply":"台词内容","affinity_delta":整数(-10到10),"trust_delta":整数(-10到10),"action":"简短英文动作标签"}'
    ].join('\n');

    const safeHistory = Array.isArray(shortMemory)
      ? shortMemory.slice(-6).map(m => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content || '').slice(0, 400)
        }))
      : [];

    const upstream = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.75,
        max_tokens: 300,
        messages: [
          { role: 'system', content: systemPrompt },
          ...safeHistory,
          { role: 'user', content: cleanText }
        ]
      })
    });

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => '');
      return res.status(502).json({ error: `上游模型返回 ${upstream.status}`, detail: detail.slice(0, 200) });
    }

    const data = await upstream.json();
    const raw = data?.choices?.[0]?.message?.content || '';
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        return res.status(200).json({
          reply: parsed.reply || raw,
          affinity_delta: Number(parsed.affinity_delta) || 0,
          trust_delta: Number(parsed.trust_delta) || 0,
          action: parsed.action || 'DEEPSEEK_NPC_REPLY'
        });
      } catch (_) {}
    }

    return res.status(200).json({
      reply: raw || '“呼噜噜，今天酒馆炉火真暖和呀～”',
      affinity_delta: 2,
      trust_delta: 1,
      action: 'DEEPSEEK_NPC_REPLY'
    });
  } catch (err) {
    return res.status(500).json({ error: '后端中转异常', detail: String(err.message || err) });
  }
}
