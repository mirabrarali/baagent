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

    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId");
    const query = url.searchParams.get("q") || "";
    const limit = parseInt(url.searchParams.get("limit") || "10");

    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    // Fetch all documents for the project
    const { data: documents, error: docError } = await supabase
      .from("documents")
      .select("id, file_name, extracted_text, created_at")
      .eq("project_id", projectId)
      .not("extracted_text", "is", null);

    if (docError) throw docError;

    // Simple text search - filter documents containing the query
    const queryLower = query.toLowerCase();
    const results = documents
      ?.filter(doc => 
        doc.extracted_text?.toLowerCase().includes(queryLower) ||
        doc.file_name?.toLowerCase().includes(queryLower)
      )
      .slice(0, limit)
      .map(doc => ({
        id: doc.id,
        fileName: doc.file_name,
        snippet: extractSnippet(doc.extracted_text || "", query, 200),
        createdAt: doc.created_at,
      })) || [];

    // Also search in project answers
    const { data: answers, error: ansError } = await supabase
      .from("project_answers")
      .select("id, answer, ai_generated_answer, question_id")
      .eq("project_id", projectId);

    const answerResults: Array<{ id: string; fileName: string; snippet: string; createdAt: string }> = [];
    if (!ansError && answers) {
      answers
        .filter(ans => 
          ans.answer?.toLowerCase().includes(queryLower) ||
          ans.ai_generated_answer?.toLowerCase().includes(queryLower)
        )
        .slice(0, 5)
        .forEach(ans => {
          answerResults.push({
            id: ans.id,
            fileName: `Answer (Q: ${ans.question_id})`,
            snippet: extractSnippet(ans.answer || ans.ai_generated_answer || "", query, 200),
            createdAt: new Date().toISOString(),
          });
        });
      
      results.push(...answerResults);
    }

    console.log(`Knowledge search: "${query}" in project ${projectId}, found ${results.length} results`);

    return new Response(JSON.stringify({ results, total: results.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Search error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function extractSnippet(text: string, query: string, maxLength: number): string {
  if (!query || !text) return text.substring(0, maxLength);
  
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const index = lowerText.indexOf(lowerQuery);
  
  if (index === -1) return text.substring(0, maxLength);
  
  const start = Math.max(0, index - 50);
  const end = Math.min(text.length, index + query.length + 150);
  
  let snippet = text.substring(start, end);
  if (start > 0) snippet = "..." + snippet;
  if (end < text.length) snippet = snippet + "...";
  
  return snippet;
}
