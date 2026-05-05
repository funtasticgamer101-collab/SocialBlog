import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface ModerationResult {
  action: 'allow' | 'flag' | 'delete';
  reason?: string; // provided if flagged or deleted
}

export async function moderateContent(contentType: 'post' | 'comment', content: string, title?: string): Promise<ModerationResult> {
  const model = 'gemini-3.1-pro-preview'; // using the advanced model for reasoning
  
  const prompt = `You are an AI moderator for a professional social blog. 
Evaluate the following ${contentType}:
${title ? `Title: ${title}\n` : ''}Content: "${content}"

Your task is to determine if this content should be:
1. "allow": Normal, acceptable content.
2. "flag": Borderline content, potentially harmful, spammy, or toxic, but requires human admin review.
3. "delete": Strictly NSFW, highly illicit, illegal, severe hate speech, or dangerous content.

Return ONLY a valid JSON object in the exact format:
{
  "action": "allow" | "flag" | "delete",
  "reason": "Brief explanation if flagged or deleted, otherwise empty string"
}`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    const resultText = response.text || "{}";
    const result = JSON.parse(resultText);
    
    return {
      action: result.action === 'delete' || result.action === 'flag' ? result.action : 'allow',
      reason: result.reason || ''
    };
  } catch (error) {
    console.error("AI Moderation failed:", error);
    // Safe default fallback if AI is down
    return { action: 'flag', reason: 'Automated moderation failed. Queued for human review.' };
  }
}
