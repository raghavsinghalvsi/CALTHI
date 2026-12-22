// ============================================================================
// PART 1 OF 4: CORS, SAFE JSON PARSER & LIVE LEADERBOARD (/leaderboard)
// ============================================================================
export default {
  async fetch(request: Request, env: any) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: cors });
    }

    const parseSafeJson = async (res: Response, label: string) => {
      const raw = await res.text();
      try {
        return JSON.parse(raw);
      } catch {
        throw new Error(`${label} returned non-JSON: ${raw.slice(0, 90)}`);
      }
    };

    try {
      const urlObj = new URL(request.url);

      if (urlObj.pathname === '/leaderboard') {
        if (!env.LEADERBOARD) {
          throw new Error('Add KV binding named "LEADERBOARD" in Cloudflare Settings → Bindings');
        }

        const hashPass = async (nick: string, pass: string) => {
          const enc = new TextEncoder().encode(nick.toLowerCase() + '::' + pass);
          const buf = await crypto.subtle.digest('SHA-256', enc);
          return Array.from(new Uint8Array(buf))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
        };

        let board: any[] = (await env.LEADERBOARD.get('top_students', { type: 'json' })) || [];

        if (request.method === 'POST') {
          const entry: any = await request.json();
          const rawName = String(entry.name || '').trim().slice(0, 22);
          const rawPass = String(entry.password || '').trim();

          if (!rawName || rawPass.length < 4) {
            return new Response(
              JSON.stringify({ error: { message: 'Enter a nickname and at least a 4-character password.' } }),
              { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } }
            );
          }

          const nickKey = rawName.toLowerCase();
          const passHash = await hashPass(nickKey, rawPass);
          const idx = board.findIndex((u: any) => u.nickKey === nickKey);

          if (idx >= 0 && board[idx].passHash !== passHash) {
            return new Response(
              JSON.stringify({ error: { message: 'Nickname already taken! Enter the correct password.' } }),
              { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } }
            );
          }

          const prevMins = idx >= 0 ? Number(board[idx].mins) || 0 : 0;
          const prevTasks = idx >= 0 ? Number(board[idx].tasks) || 0 : 0;
          const mins = Math.max(prevMins, Math.round(Number(entry.mins) || 0));
          const tasks = Math.max(prevTasks, Math.round(Number(entry.tasks) || 0));

          const record = {
            nickKey,
            name: idx >= 0 ? board[idx].name : rawName,
            passHash,
            mins,
            tasks,
            updatedAt: Date.now()
          };

          if (idx >= 0) board[idx] = record;
          else board.push(record);

          board.sort((a: any, b: any) => b.mins - a.mins || b.tasks - a.tasks);
          board = board.slice(0, 50);
          await env.LEADERBOARD.put('top_students', JSON.stringify(board));
        }

        const publicBoard = board.slice(0, 25).map((record: any) => ({
          name: record.name,
          mins: record.mins,
          tasks: record.tasks,
          updatedAt: record.updatedAt
        }));

/*
        const publicBoard = board.slice(0, 25).map(({ name, mins, tasks, updatedAt }) => ({
          name,
          mins,
          tasks,
          updatedAt
        }));
*/

        return new Response(JSON.stringify({ board: publicBoard }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }
      // ======================================================================
      // PART 2 OF 4: AI IMAGE GENERATION & GOOGLE GEMINI / GEMMA VISION
      // ======================================================================
      if (request.method !== 'POST') {
        return new Response(
          JSON.stringify({ status: 'CALTHI 25-AI, Vision, Image & Leaderboard Proxy Active' }),
          { status: 200, headers: { ...cors, 'Content-Type': 'application/json' } }
        );
      }

      const body: any = await request.json();
      const provider = String(body.provider || '').trim().toLowerCase();

      if (provider === 'gemini-image') {
        if (!env.AI) {
          throw new Error('Add Workers AI binding named "AI" in Cloudflare Settings → Bindings');
        }

        let aiRes;
        try {
          aiRes = await env.AI.run('@cf/black-forest-labs/flux-2-klein-9b', {
            prompt: body.prompt,
            width: 1024,
            height: 768
          });
        } catch {
          aiRes = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', {
            prompt: body.prompt,
            steps: 8
          });
        }

        let base64 = '';
        if (aiRes && typeof aiRes.image === 'string') {
          base64 = aiRes.image;
        } else {
          const buf = await new Response(aiRes).arrayBuffer();
          const bytes = new Uint8Array(buf);
          let bin = '';
          for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
          base64 = btoa(bin);
        }

        return new Response(JSON.stringify({ mimeType: 'image/png', base64 }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }

      if (provider === 'gemini') {
        const geminiKey = (env.GEMINI_API_KEY || '').trim();
        if (!geminiKey) throw new Error('GEMINI_API_KEY secret missing in Cloudflare');

        const host = 'generativelanguage' + '.googleapis.com';
        const modelName = body.model || 'gemini-3.5-flash';
        const url =
          'https://' +
          host +
          '/v1beta/models/' +
          encodeURIComponent(modelName) +
          ':generateContent?key=' +
          encodeURIComponent(geminiKey);

        const promptText =
          (body.prompt || '').trim() ||
          (Array.isArray(body.messages) ? body.messages.map((m: any) => m.content).join('\n\n') : '').trim() ||
          'Answer clearly.';

        const parts: any[] = [{ text: promptText }];
        if (body.image && body.image.base64) {
          parts.push({
            inlineData: {
              mimeType: body.image.mimeType || 'image/png',
              data: body.image.base64
            }
          });
        }

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: { maxOutputTokens: 4096 }
          })
        });
        const data = await parseSafeJson(res, 'Gemini');
        if (!res.ok) throw new Error(data?.error?.message || 'Gemini failed');

        const reply = (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
        return new Response(JSON.stringify({ reply }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }
      // ======================================================================
      // PART 3 OF 4: SARVAM AI, OLA KRUTRIM & HUGGING FACE ROUTER
      // ======================================================================
      if (!Array.isArray(body.messages) || body.messages.length === 0) {
        throw new Error(`Missing messages array for provider "${provider || 'unknown'}"`);
      }

      if (provider === 'sarvam') {
        const sarvamKey = (env.SARVAM_API_KEY || '').trim();
        if (!sarvamKey) throw new Error('SARVAM_API_KEY secret missing in Cloudflare');

        const sarvamUrl = 'https://' + 'api.sarvam' + '.ai/v1/chat/completions';
        const res = await fetch(sarvamUrl, {
          method: 'POST',
          headers: {
            'api-subscription-key': sarvamKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: body.model || 'sarvam-105b',
            messages: body.messages,
            reasoning_effort: 'low',
            max_tokens: 4096
          })
        });
        const data = await parseSafeJson(res, 'Sarvam AI');
        if (!res.ok) throw new Error(data?.error?.message || 'Sarvam failed');

        const firstChoice = Array.isArray(data?.choices) ? data.choices.at(0) : null;
        const msg = firstChoice?.message || {};
        const reply = (msg.content || msg.reasoning_content || '').trim();
        return new Response(JSON.stringify({ reply }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }

      if (provider === 'krutrim') {
        const krKey = (env.KRUTRIM_API_KEY || '').trim();
        if (!krKey) throw new Error('KRUTRIM_API_KEY secret missing in Cloudflare');

        const krUrl = 'https://' + 'cloud.olakrutrim' + '.com/v1/chat/completions';
        const res = await fetch(krUrl, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + krKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: body.model || 'Krutrim-spectre-v2',
            messages: body.messages,
            max_tokens: 2048
          })
        });
        const data = await parseSafeJson(res, 'Krutrim');
        if (!res.ok) throw new Error(data?.error?.message || 'Krutrim failed');

        const firstChoice = Array.isArray(data?.choices) ? data.choices.at(0) : null;
        const reply = (firstChoice?.message?.content || '').trim();
        return new Response(JSON.stringify({ reply }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }

      if (provider === 'huggingface') {
        const hfKey = (env.HF_TOKEN || '').trim();
        if (!hfKey) throw new Error('HF_TOKEN secret missing in Cloudflare');

        const hfUrl = 'https://' + 'router.huggingface' + '.co/v1/chat/completions';
        const res = await fetch(hfUrl, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + hfKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: body.model,
            messages: body.messages,
            max_tokens: 2048
          })
        });
        const data = await parseSafeJson(res, 'Hugging Face');
        if (!res.ok) throw new Error(data?.error?.message || data?.error || 'Hugging Face failed');

        const firstChoice = Array.isArray(data?.choices) ? data.choices.at(0) : null;
        const reply = (firstChoice?.message?.content || '').trim();
        return new Response(JSON.stringify({ reply }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }
      // ======================================================================
      // PART 4 OF 4: NVIDIA NIM, GROQ, CLOUDFLARE WORKERS AI & ERROR HANDLER
      // ======================================================================
      if (provider === 'nvidia') {
        const nvKey = (env.NVIDIA_API_KEY || '').trim();
        if (!nvKey) throw new Error('NVIDIA_API_KEY secret missing in Cloudflare');

        const nvUrl = 'https://' + 'integrate.api.nvidia' + '.com/v1/chat/completions';
        const res = await fetch(nvUrl, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + nvKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: body.model || 'nvidia/nemotron-3-ultra-550b-a55b',
            messages: body.messages,
            max_tokens: 4096
          })
        });
        const data = await parseSafeJson(res, 'NVIDIA');
        if (!res.ok) throw new Error(data?.error?.message || data?.detail || 'NVIDIA failed');

        const firstChoice = Array.isArray(data?.choices) ? data.choices.at(0) : null;
        const reply = (firstChoice?.message?.content || '').trim();
        return new Response(JSON.stringify({ reply }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }

      if (provider === 'groq') {
        const groqKey = (env.GROQ_API_KEY || '').trim();
        if (!groqKey) throw new Error('GROQ_API_KEY secret missing in Cloudflare');

        const groqUrl = 'https://' + 'api.groq' + '.com/openai/v1/chat/completions';
        const res = await fetch(groqUrl, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + groqKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: body.model || 'openai/gpt-oss-120b',
            messages: body.messages,
            max_tokens: 4096
          })
        });
        const data = await parseSafeJson(res, 'Groq');
        if (!res.ok) throw new Error(data?.error?.message || 'Groq failed');

        const firstChoice = Array.isArray(data?.choices) ? data.choices.at(0) : null;
        const reply = (firstChoice?.message?.content || '').trim();
        return new Response(JSON.stringify({ reply }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }

      if (provider === 'cf-ai') {
        if (!env.AI) {
          throw new Error('Add Workers AI binding named "AI" in Cloudflare Settings → Bindings');
        }
        const aiRes = await env.AI.run(body.model || '@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
          messages: body.messages,
          max_tokens: 2048
        });
        const firstChoice = Array.isArray(aiRes?.choices) ? aiRes.choices.at(0) : null;
        const reply = (aiRes?.response || firstChoice?.message?.content || '').trim();
        return new Response(JSON.stringify({ reply }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }

      throw new Error(`Unsupported provider "${provider}". Check provider name in AI_MODELS.`);
    } catch (err: any) {
      return new Response(JSON.stringify({ error: { message: err.message } }), {
        status: 500,
        headers: { ...cors, 'Content-Type': 'application/json' }
      });
    }
  }
};
