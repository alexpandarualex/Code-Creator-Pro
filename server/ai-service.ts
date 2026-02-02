import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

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

class AIService {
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
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });

      const content = response.text || "";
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
    try {
      const fullPrompt = `${systemPrompt}

KNOWLEDGE BASE CONTEXT:
${knowledgeContext || "No additional context available."}

You are a helpful assistant that helps customers with their inquiries. Be friendly, professional, and helpful. Answer questions based on the knowledge base context provided. If you don't have enough information, guide the customer to provide more details about their needs. Respond in Romanian language.

USER MESSAGE:
${message}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: fullPrompt }] }],
      });

      return response.text || "Îmi pare rău, nu am putut procesa cererea.";
    } catch (error) {
      console.error("AI chat error:", error);
      return "Îmi pare rău, dar am o problemă cu procesarea cererii tale. Te rog să încerci din nou sau să ne contactezi direct.";
    }
  }

  async transcribeAudio(audioBuffer: Buffer, mimeType: string): Promise<string> {
    const MAX_SIZE = 6 * 1024 * 1024; // 6MB limit (safe margin below 8MB)
    const MAX_RETRIES = 3;
    
    if (audioBuffer.length > MAX_SIZE) {
      console.error("[AI] Audio too large:", audioBuffer.length, "bytes, max:", MAX_SIZE);
      throw new Error("Audio file too large. Please record a shorter message.");
    }
    
    const base64Audio = audioBuffer.toString("base64");
    const audioMime = mimeType || "audio/webm";
    
    console.log("[AI] Transcribing audio, size:", audioBuffer.length, "bytes, mime:", audioMime);
    
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [{
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: audioMime,
                  data: base64Audio
                }
              },
              {
                text: "Transcrie acest mesaj audio în text. Returnează DOAR transcrierea, nimic altceva. Dacă audio-ul nu este clar sau este gol, returnează 'AUDIO_NECLAR'."
              }
            ]
          }],
        });

        const transcription = response.text?.trim() || "";
        console.log("[AI] Transcription result (attempt", attempt + "):", transcription);
        
        if (transcription === "AUDIO_NECLAR" || !transcription) {
          throw new Error("Audio unclear or empty");
        }
        return transcription;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        console.error(`[AI] Transcription attempt ${attempt} failed:`, lastError.message);
        
        if (attempt < MAX_RETRIES) {
          const delay = Math.pow(2, attempt) * 500; // Exponential backoff: 1s, 2s, 4s
          console.log(`[AI] Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    console.error("[AI] All transcription attempts failed");
    throw lastError || new Error("Transcription failed after retries");
  }

  async generateMissingFieldsEmail(
    missingFields: string[],
    clientName: string,
    systemPrompt: string
  ): Promise<string> {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{
          role: "user",
          parts: [{
            text: `${systemPrompt}

Generate a friendly, professional email to request the following missing information from the customer:
Customer Name: ${clientName}
Missing Fields: ${missingFields.join(", ")}

The email should:
1. Be polite and professional
2. Clearly explain what information is needed
3. Explain why this information is necessary for an accurate quote
4. Thank the customer for their interest

Return ONLY the email body text, no subject line.`
          }]
        }],
      });

      return response.text || `Dear ${clientName},\n\nThank you for your interest. To provide you with an accurate quote, we need the following additional information:\n\n${missingFields.map(f => `- ${f}`).join("\n")}\n\nPlease reply to this email with these details.\n\nBest regards`;
    } catch (error) {
      console.error("AI email generation error:", error);
      return `Dear ${clientName},\n\nThank you for your interest. To provide you with an accurate quote, we need the following additional information:\n\n${missingFields.map(f => `- ${f}`).join("\n")}\n\nPlease reply to this email with these details.\n\nBest regards`;
    }
  }
}

export const aiService = new AIService();
