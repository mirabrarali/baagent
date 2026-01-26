import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { projectContext, projectName } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const prompt = `Generate a comprehensive PRD based on this context for "${projectName}".

${projectContext}

Return JSON with these sections:
{
  "overview": "Executive summary",
  "objectives": "Key objectives and goals",
  "personas": "User personas with details",
  "userJourneys": "Main user flows",
  "functionalRequirements": "Feature requirements",
  "nonFunctionalRequirements": "Performance, security, etc.",
  "assumptions": "Key assumptions",
  "risks": "Risks and mitigations",
  "outOfScope": "What's excluded",
  "successMetrics": "KPIs and success criteria"
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limit" }), { status: 429, headers: corsHeaders });
      throw new Error(`AI error: ${response.status}`);
    }

    const data = await response.json();
    const prd = JSON.parse(data.choices?.[0]?.message?.content || "{}");

    return new Response(JSON.stringify({ prd }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
