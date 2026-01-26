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

    const prompt = `Generate delivery artifacts for "${projectName}".

${projectContext}

Return JSON array of artifacts:
{
  "artifacts": [
    {"type": "epic", "title": "Epic name", "description": "Description", "content": {"priority": "high|medium|low"}},
    {"type": "user_story", "title": "As a user, I want...", "description": "So that...", "content": {"acceptanceCriteria": ["AC1", "AC2"], "edgeCases": ["Edge1"], "priority": "medium", "storyPoints": 5}},
    {"type": "test_case", "title": "Test name", "description": "What to test", "content": {"testSteps": ["Step1", "Step2"], "expectedResult": "Expected outcome"}}
  ]
}

Generate 3-5 epics, 8-12 user stories, and 5-8 test cases.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) throw new Error(`AI error: ${response.status}`);

    const data = await response.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{"artifacts":[]}');

    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
