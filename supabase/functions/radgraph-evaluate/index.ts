import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { generatedReport, groundTruth, targetLanguage = 'en' } = await req.json();

    if (!generatedReport || !groundTruth) {
      return new Response(
        JSON.stringify({ error: "Cần cung cấp báo cáo sinh ra và ground truth" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "API key not configured" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log("Starting RadGraph F1 evaluation...");

    // Step 1: Translate and extract RadGraph entities from both reports using AI
    const extractionPrompt = `You are a radiology NLP expert specializing in RadGraph entity and relation extraction.

Given two radiology reports (one may be in Vietnamese, one in English), you must:
1. First translate both reports to English if needed
2. Extract RadGraph entities from BOTH reports following the RadGraph schema:
   - Entity types: ANAT-DP (anatomy), OBS-DP (observation definitely present), OBS-DA (observation definitely absent), OBS-U (observation uncertain)
   - Relation types: located_at, suggestive_of, modify
3. Compute precision, recall, and F1 score by comparing entities and relations

For entity matching:
- Two entities match if they have the same normalized text (case-insensitive, ignoring minor variations) AND the same type
- Two relations match if their source entities match, target entities match, AND the relation type is the same

Return ONLY valid JSON with this exact structure:
{
  "translated_generated": "English version of generated report",
  "translated_ground_truth": "English version of ground truth",
  "generated_entities": [{"text": "...", "type": "ANAT-DP|OBS-DP|OBS-DA|OBS-U", "attribute": "present|absent|uncertain"}],
  "ground_truth_entities": [{"text": "...", "type": "ANAT-DP|OBS-DP|OBS-DA|OBS-U", "attribute": "present|absent|uncertain"}],
  "generated_relations": [{"source": "...", "target": "...", "type": "located_at|suggestive_of|modify"}],
  "ground_truth_relations": [{"source": "...", "target": "...", "type": "located_at|suggestive_of|modify"}],
  "entity_metrics": {
    "true_positives": 0,
    "false_positives": 0,
    "false_negatives": 0,
    "precision": 0.0,
    "recall": 0.0,
    "f1": 0.0
  },
  "relation_metrics": {
    "true_positives": 0,
    "false_positives": 0,
    "false_negatives": 0,
    "precision": 0.0,
    "recall": 0.0,
    "f1": 0.0
  },
  "overall_radgraph_f1": 0.0
}

The overall_radgraph_f1 should be the micro-averaged F1 across both entities and relations.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: extractionPrompt },
          {
            role: "user",
            content: `GENERATED REPORT (may be in Vietnamese):
${generatedReport}

GROUND TRUTH REPORT (in English):
${groundTruth}

Extract RadGraph entities from both, compare them, and compute F1 scores. Return JSON only.`
          }
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(
        JSON.stringify({ error: "Lỗi khi đánh giá RadGraph F1" }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    const aiResponse = data.choices?.[0]?.message?.content;

    let result;
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No JSON found in response");
      }
    } catch (parseError) {
      console.error("Parse error:", parseError);
      return new Response(
        JSON.stringify({ error: "Không thể phân tích kết quả đánh giá" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log("RadGraph F1 evaluation complete:", result.overall_radgraph_f1);

    return new Response(
      JSON.stringify({ success: true, ...result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("Error in radgraph-evaluate:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Lỗi không xác định" }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
