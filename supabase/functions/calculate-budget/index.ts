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

    const { projectId, resourceRates } = await req.json();
    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId required" }), { 
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } 
      });
    }

    // Get estimates
    const { data: estimates, error: estError } = await supabase
      .from("estimates")
      .select("*")
      .eq("project_id", projectId);

    if (estError) throw estError;

    // Calculate budget breakdown
    const breakdown = {
      development: { hours: 0, cost: 0 },
      design: { hours: 0, cost: 0 },
      testing: { hours: 0, cost: 0 },
      projectManagement: { hours: 0, cost: 0 },
      contingency: { hours: 0, cost: 0 },
    };

    // Default rates
    const rates = {
      development: resourceRates?.development || 100,
      design: resourceRates?.design || 85,
      testing: resourceRates?.testing || 75,
      projectManagement: resourceRates?.projectManagement || 90,
    };

    // Distribute estimates across categories (simplified model)
    estimates?.forEach(est => {
      const hours = Number(est.effort_hours);
      const rate = Number(est.hourly_rate) || rates.development;
      
      // 60% dev, 15% design, 15% testing, 10% PM
      breakdown.development.hours += hours * 0.6;
      breakdown.development.cost += hours * 0.6 * rate;
      
      breakdown.design.hours += hours * 0.15;
      breakdown.design.cost += hours * 0.15 * rates.design;
      
      breakdown.testing.hours += hours * 0.15;
      breakdown.testing.cost += hours * 0.15 * rates.testing;
      
      breakdown.projectManagement.hours += hours * 0.1;
      breakdown.projectManagement.cost += hours * 0.1 * rates.projectManagement;
    });

    // Add 15% contingency
    const subtotal = breakdown.development.cost + breakdown.design.cost + 
                     breakdown.testing.cost + breakdown.projectManagement.cost;
    breakdown.contingency.cost = subtotal * 0.15;

    const totalHours = breakdown.development.hours + breakdown.design.hours + 
                       breakdown.testing.hours + breakdown.projectManagement.hours;
    const totalCost = subtotal + breakdown.contingency.cost;

    // Calculate timeline (assuming 40 hours/week, 2 developers)
    const weeksNeeded = Math.ceil(totalHours / (40 * 2));
    const estimatedDuration = `${weeksNeeded} weeks`;

    console.log(`Budget calculated for project ${projectId}: $${totalCost.toFixed(2)}`);

    return new Response(JSON.stringify({ 
      breakdown: {
        development: { hours: Math.round(breakdown.development.hours), cost: Math.round(breakdown.development.cost) },
        design: { hours: Math.round(breakdown.design.hours), cost: Math.round(breakdown.design.cost) },
        testing: { hours: Math.round(breakdown.testing.hours), cost: Math.round(breakdown.testing.cost) },
        projectManagement: { hours: Math.round(breakdown.projectManagement.hours), cost: Math.round(breakdown.projectManagement.cost) },
        contingency: { percentage: 15, cost: Math.round(breakdown.contingency.cost) },
      },
      summary: {
        totalHours: Math.round(totalHours),
        subtotal: Math.round(subtotal),
        contingency: Math.round(breakdown.contingency.cost),
        totalCost: Math.round(totalCost),
        estimatedDuration,
      },
      rates,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Budget error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
