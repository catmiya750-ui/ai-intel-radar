import { hasConfiguredAiKey } from './articleMarkdownFormatter';

function targetDateForDays(days) {
  return new Date(Date.now() + days * 24 * 3600 * 1000).toISOString().slice(0, 10);
}

export function buildRuleBasedRoadmap(topGapSkills = [], targetProfile = {}) {
  const role = targetProfile?.targetRole || 'your target role';
  const gaps = topGapSkills.length > 0
    ? topGapSkills
    : [
        { skillId: 'python', name: 'Python' },
        { skillId: 'rag', name: 'RAG Systems' },
        { skillId: 'ai-agents', name: 'AI Agents & Tool Use' },
        { skillId: 'docker', name: 'Docker' },
        { skillId: 'system-design', name: 'System Design' },
      ];

  const goals = [];
  const d30 = targetDateForDays(30);
  const d60 = targetDateForDays(60);
  const d90 = targetDateForDays(90);

  // Days 1–30: Core Foundations (top 1-2 skill gaps)
  gaps.slice(0, 2).forEach((g, idx) => {
    goals.push({
      id: `roadmap-30d-goal-${g.skillId}-${idx}`,
      skillId: g.skillId,
      title: `Core Foundations: Practice ${g.name} fundamentals & log 3 study sessions`,
      phase: '30d',
      completed: false,
      targetDate: d30,
    });
    goals.push({
      id: `roadmap-30d-proj-${g.skillId}-${idx}`,
      skillId: g.skillId,
      title: `Hands-on Mini-Project: Build a working ${g.name} prototype & attach GitHub proof`,
      phase: '30d',
      completed: false,
      targetDate: d30,
    });
  });

  // Days 31–60: Applied Build (next 2 skill gaps)
  gaps.slice(2, 4).forEach((g, idx) => {
    goals.push({
      id: `roadmap-60d-${g.skillId}-${idx}`,
      skillId: g.skillId,
      title: `Applied Build: Integrate ${g.name} into an end-to-end pipeline/app for ${role}`,
      phase: '60d',
      completed: false,
      targetDate: d60,
    });
  });

  // Days 61–90: Production & Portfolio (final gap + capstone)
  const finalGap = gaps[4] || gaps[0];
  goals.push({
    id: `roadmap-90d-${finalGap.skillId}`,
    skillId: finalGap.skillId,
    title: `Production & Testing: Harden ${finalGap.name} with evals, CI/CD, and monitoring`,
    phase: '90d',
    completed: false,
    targetDate: d90,
  });
  goals.push({
    id: `roadmap-90d-capstone`,
    skillId: gaps[0]?.skillId || null,
    title: `Capstone Portfolio: Ship & document full ${role} project with evidence link in My Skills`,
    phase: '90d',
    completed: false,
    targetDate: d90,
  });

  return goals;
}

export async function generateAutoRoadmap(
  topGapSkills = [],
  targetProfile = {},
  settings = {}
) {
  const fallback = buildRuleBasedRoadmap(topGapSkills, targetProfile);
  if (!hasConfiguredAiKey(settings) || topGapSkills.length === 0) {
    return { mode: 'free', goals: fallback };
  }

  const gapSummary = topGapSkills
    .slice(0, 5)
    .map(
      (g, i) =>
        `${i + 1}. ${g.name} (id: ${g.skillId}, demand: ${g.demand}%, level ${g.currentLevel}/${g.targetLevel})`
    )
    .join('\n');

  const prompt = `Create a practical 30/60/90-day learning roadmap for a ${
    targetProfile?.targetRole || 'AI / Tech'
  } candidate (${targetProfile?.experienceLevel || '2-5 yrs'}).
TOP SKILL GAPS:
${gapSummary}

Return ONLY a valid JSON array of 6-8 objects with keys:
{ "skillId": "<exact id from above or null>", "title": "<concise actionable milestone>", "phase": "30d" | "60d" | "90d" }`;

  try {
    let raw = '';
    if (settings.aiProvider === 'google' && settings.google?.apiKey?.trim()) {
      const model = settings.google?.model?.trim() || 'gemini-3.8-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(settings.google.apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      }
    } else if (settings.aiProvider === 'groq' && settings.groq?.apiKey?.trim()) {
      const model = settings.groq?.model?.trim() || 'llama-3.3-70b-versatile';
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.groq.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        raw = data?.choices?.[0]?.message?.content || '';
      }
    } else if (
      settings.aiProvider === 'openrouter' &&
      settings.openrouter?.apiKey?.trim()
    ) {
      const model = settings.openrouter?.model?.trim() || 'openrouter/free';
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.openrouter.apiKey.trim()}`,
          'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : '',
          'X-Title': 'Nous',
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        raw = data?.choices?.[0]?.message?.content || '';
      }
    }

    const cleaned = raw
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { mode: 'free', goals: fallback };
    }

    const goals = parsed
      .filter((g) => g && typeof g.title === 'string' && g.title.trim())
      .map((g, idx) => {
        const phase = ['30d', '60d', '90d'].includes(g.phase) ? g.phase : '30d';
        const days = phase === '30d' ? 30 : phase === '60d' ? 60 : 90;
        return {
          id: `roadmap-ai-${phase}-${idx}-${Date.now()}`,
          skillId: g.skillId || null,
          title: g.title.trim(),
          phase,
          completed: false,
          targetDate: targetDateForDays(days),
        };
      });

    return goals.length > 0
      ? { mode: settings.aiProvider, goals }
      : { mode: 'free', goals: fallback };
  } catch {
    return { mode: 'free', goals: fallback };
  }
}
