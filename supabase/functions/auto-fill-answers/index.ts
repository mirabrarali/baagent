import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: authError } = await supabase.auth.getClaims(token);
    if (authError || !claims?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const { projectId } = await req.json();
    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    // Get project details
    const { data: project, error: projError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    if (projError) throw projError;

    // Get all documents for context
    const { data: documents } = await supabase
      .from("documents")
      .select("file_name, extracted_text")
      .eq("project_id", projectId);

    // Get all questions
    const { data: questions, error: qError } = await supabase
      .from("questions")
      .select("id, question_text, category_id, description")
      .order("display_order");

    if (qError) throw qError;

    // Build context from project and documents
    const projectContext = `
Project: ${project.name}
Domain: ${project.domain || "Not specified"}
Description: ${project.description || "Not provided"}
Problem Statement: ${project.problem_statement || "Not provided"}
Target Users: ${project.target_users || "Not specified"}
Constraints: ${project.constraints || "None specified"}
Timeline: ${project.timeline_goal || "Not specified"}

Document Knowledge:
${documents?.map(d => `[${d.file_name}]: ${d.extracted_text?.substring(0, 2000) || "No text extracted"}`).join("\n\n") || "No documents uploaded"}
`;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    // Generate answers for all questions
    const prompt = `Based on the following project context, answer these questions for a PRD.
For each question, provide:
1. A clear, specific answer based on the available information
2. A confidence level (high/medium/low) based on how much evidence supports the answer

PROJECT CONTEXT:
${projectContext}

QUESTIONS:
${questions?.map((q, i) => `${i + 1}. ${q.question_text}`).join("\n")}

Respond in JSON format:
{
  "answers": [
    {"questionId": "id", "answer": "your answer", "confidence": "high|medium|low"}
  ]
}

If information is not available, provide a reasonable placeholder answer with "low" confidence.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) throw new Error(`AI error: ${response.status}`);

    const data = await response.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{"answers":[]}');

    // Upsert answers to database
    const answersToUpsert = questions?.map((q, i) => ({
      project_id: projectId,
      question_id: q.id,
      ai_generated_answer: parsed.answers[i]?.answer || null,
      confidence: parsed.answers[i]?.confidence || "low",
    })) || [];

    for (const answer of answersToUpsert) {
      await supabase
        .from("project_answers")
        .upsert(answer, { onConflict: "project_id,question_id" });
    }

    console.log(`Auto-filled ${answersToUpsert.length} answers for project ${projectId}`);

    return new Response(JSON.stringify({ 
      success: true, 
      answersGenerated: answersToUpsert.length 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Auto-fill error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
