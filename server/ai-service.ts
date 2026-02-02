const GEMINI_BASE_URL = process.env.AI_INTEGRATIONS_GEMINI_BASE_URL || "";
const GEMINI_API_KEY = process.env.AI_INTEGRATIONS_GEMINI_API_KEY || "";

interface ExtractionSchema {
  requiredFields: Array<{
    name: string;
    type: string;
    label: string;
    description?: string;
    required: boolean;
  }>;
}

interface ExtractionResult {
  extractedData: Record<string, unknown>;
  missingFields: string[];
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

class AIService {
  private async callGemini(prompt: string, model: string = "gemini-2.5-flash"): Promise<string> {
    const url = `${GEMINI_BASE_URL}/v1beta/models/${model}:generateContent`;
    
    console.log("[AI] Calling Gemini:", url);
    
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GEMINI_API_KEY}`,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: 2048,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[AI] Gemini error:", response.status, errorText);
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json() as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return text;
  }

  private async callGeminiWithAudio(audioBase64: string, mimeType: string, prompt: string): Promise<string> {
    const url = `${GEMINI_BASE_URL}/v1beta/models/gemini-2.5-flash:generateContent`;
    
    console.log("[AI] Calling Gemini with audio:", url);
    
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GEMINI_API_KEY}`,
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inlineData: { mimeType, data: audioBase64 } },
            { text: prompt }
          ]
        }],
        generationConfig: {
          maxOutputTokens: 1024,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[AI] Gemini audio error:", response.status, errorText);
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json() as GeminiResponse;
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  async extractQuoteData(
    text: string,
    systemPrompt: string,
    schema: ExtractionSchema,
    knowledgeContext: string
  ): Promise<ExtractionResult> {
    const schemaDescription = schema.requiredFields
      .map(f => `- ${f.name} (${f.type}): ${f.label}${f.description ? ` - ${f.description}` : ""}${f.required ? " [REQUIRED]" : " [OPTIONAL]"}`)
      .join("\n");

    const prompt = `${systemPrompt}

KNOWLEDGE BASE CONTEXT:
${knowledgeContext || "No additional context available."}

EXTRACTION SCHEMA:
${schemaDescription}

USER REQUEST/MESSAGE:
${text}

INSTRUCTIONS:
1. Extract all relevant information from the user's message according to the schema above.
2. Return a JSON object with two keys:
   - "extractedData": an object containing all extracted fields
   - "missingFields": an array of field names that are required but could not be extracted from the message

Return ONLY valid JSON, no additional text.`;

    try {
      const content = await this.callGemini(prompt);
      
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in response");
      }

      const parsed = JSON.parse(jsonMatch[0]) as ExtractionResult;
      return {
        extractedData: parsed.extractedData || {},
        missingFields: parsed.missingFields || [],
      };
    } catch (error) {
      console.error("AI extraction error:", error);
      return {
        extractedData: {},
        missingFields: schema.requiredFields.filter(f => f.required).map(f => f.name),
      };
    }
  }

  async chat(
    message: string,
    systemPrompt: string,
    knowledgeContext: string
  ): Promise<string> {
    const prompt = `${systemPrompt}

KNOWLEDGE BASE CONTEXT:
${knowledgeContext || "No additional context available."}

You are a helpful assistant that helps customers with their inquiries. Be friendly, professional, and helpful. Answer questions based on the knowledge base context provided. If you don't have enough information, guide the customer to provide more details about their needs. Respond in Romanian language.

USER MESSAGE:
${message}`;

    try {
      return await this.callGemini(prompt);
    } catch (error) {
      console.error("AI chat error:", error);
      return "Îmi pare rău, dar am o problemă cu procesarea cererii tale. Te rog să încerci din nou sau să ne contactezi direct.";
    }
  }

  async transcribeAudio(audioBuffer: Buffer, mimeType: string): Promise<string> {
    try {
      const base64Audio = audioBuffer.toString("base64");
      const prompt = "Transcrie acest mesaj audio în text. Returnează DOAR transcrierea, nimic altceva. Dacă audio-ul nu este clar sau este gol, returnează 'AUDIO_NECLAR'.";
      
      const transcription = await this.callGeminiWithAudio(base64Audio, mimeType || "audio/webm", prompt);
      
      if (transcription.trim() === "AUDIO_NECLAR" || !transcription.trim()) {
        throw new Error("Audio unclear or empty");
      }
      return transcription.trim();
    } catch (error) {
      console.error("AI transcription error:", error);
      throw error;
    }
  }

  async generateMissingFieldsEmail(
    missingFields: string[],
    clientName: string,
    systemPrompt: string
  ): Promise<string> {
    const prompt = `${systemPrompt}

Generate a friendly, professional email to request the following missing information from the customer:
Customer Name: ${clientName}
Missing Fields: ${missingFields.join(", ")}

The email should:
1. Be polite and professional
2. Clearly explain what information is needed
3. Explain why this information is necessary for an accurate quote
4. Thank the customer for their interest

Return ONLY the email body text, no subject line.`;

    try {
      return await this.callGemini(prompt);
    } catch (error) {
      console.error("AI email generation error:", error);
      return `Dear ${clientName},\n\nThank you for your interest. To provide you with an accurate quote, we need the following additional information:\n\n${missingFields.map(f => `- ${f}`).join("\n")}\n\nPlease reply to this email with these details.\n\nBest regards`;
    }
  }
}

export const aiService = new AIService();
