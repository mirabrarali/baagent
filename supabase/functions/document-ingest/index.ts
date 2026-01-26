import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// AI Configuration
const AI_CONFIG = {
  gateway: "https://ai.gateway.lovable.dev/v1/chat/completions",
  model: "google/gemini-3-flash-preview",
  chunkSize: 1000,
  chunkOverlap: 200,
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

    const { projectId, documentId, content } = await req.json();
    
    if (!projectId || !documentId) {
      return new Response(JSON.stringify({ error: "projectId and documentId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    console.log(`[Ingest] Starting document ingestion for ${documentId}`);

    // Step 1: Extract and analyze content with AI
    const analysisPrompt = `Analyze this document and extract structured information:

DOCUMENT:
${content?.substring(0, 15000) || "No content provided"}

Extract and organize:
1. PROJECT GOALS: Main objectives and success criteria
2. USER REQUIREMENTS: Who uses this, what they need
3. TECHNICAL REQUIREMENTS: Technology, integrations, constraints
4. FEATURES: Specific features or capabilities mentioned
5. RISKS: Potential risks or challenges
6. METRICS: Success metrics or KPIs

Provide a comprehensive, well-organized summary.`;

    const analysisResponse = await fetch(AI_CONFIG.gateway, {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_CONFIG.model,
        messages: [
          { role: "system", content: "You are a document analysis expert. Extract key information for PRD generation." },
          { role: "user", content: analysisPrompt }
        ],
        temperature: 0.3,
      }),
    });

    if (!analysisResponse.ok) {
      const status = analysisResponse.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: corsHeaders });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "Usage limit reached" }), { status: 402, headers: corsHeaders });
      }
      throw new Error(`AI error: ${status}`);
    }

    const analysisData = await analysisResponse.json();
    const extractedText = analysisData.choices?.[0]?.message?.content || content;

    // Step 2: Update document with extracted text
    const { error: updateError } = await supabase
      .from("documents")
      .update({ extracted_text: extractedText })
      .eq("id", documentId);

    if (updateError) throw updateError;

    // Step 3: Chunk the content for RAG
    const chunks = chunkText(content || extractedText, AI_CONFIG.chunkSize, AI_CONFIG.chunkOverlap);
    
    console.log(`[Ingest] Created ${chunks.length} chunks`);

    // Step 4: Store chunks (embeddings would go here in production)
    const chunkRecords = chunks.map((chunk, index) => ({
      document_id: documentId,
      chunk_text: chunk,
      chunk_index: index,
      metadata: { source: "document_ingest", version: "1.0.0" },
    }));

    // Delete existing chunks for this document
    await supabase
      .from("knowledge_chunks")
      .delete()
      .eq("document_id", documentId);

    // Insert new chunks
    const { error: chunkError } = await supabase
      .from("knowledge_chunks")
      .insert(chunkRecords);

    if (chunkError) {
      console.error("[Ingest] Chunk insert error:", chunkError);
    }

    const tokenUsage = analysisData.usage;
    console.log(`[Ingest] Complete. Tokens: ${tokenUsage?.total_tokens || 'unknown'}`);

    return new Response(JSON.stringify({ 
      success: true, 
      documentId,
      extractedLength: extractedText?.length || 0,
      chunksCreated: chunks.length,
      tokenUsage,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("[Ingest] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function chunkText(text: string, chunkSize: number, overlap: number): string[] {
  if (!text || text.length <= chunkSize) return [text];
  
  const chunks: string[] = [];
  let start = 0;
  
  while (start < text.length) {
    let end = start + chunkSize;
    
    if (end < text.length) {
      const breakPoints = ['\n\n', '.\n', '. ', '\n'];
      for (const bp of breakPoints) {
        const idx = text.lastIndexOf(bp, end);
        if (idx > start + chunkSize * 0.5) {
          end = idx + bp.length;
          break;
        }
      }
    }
    
    chunks.push(text.slice(start, Math.min(end, text.length)));
    start = end - overlap;
    if (start >= text.length) break;
  }
  
  return chunks;
}
