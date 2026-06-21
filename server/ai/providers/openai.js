const openaiProvider = {
  id: "openai",
  label: "OpenAI",
  defaultModel: "gpt-4o-mini",
  models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"],
  requiresKey: true,
  isLocal: false,

  /**
   * @param {{ baseUrl?: string; signal?: AbortSignal }} [_options]
   */
  async checkAvailability(_options = {}) {
    return true;
  },

  /**
   * @param {{ model: string; apiKey: string; prompt: string; signal?: AbortSignal; mode?: string; _mode?: string }} options
   */
  async generate({ model, apiKey, prompt, signal, _mode }) {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: "You are a concise logic puzzle assistant. Give helpful reasoning without fabricating facts."
          },
          { role: "user", content: prompt }
        ],
        temperature: 0.2,
        max_tokens: 220
      }),
      signal
    });

    if (!response.ok) {
      throw new Error(`OpenAI request failed with status ${response.status}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || "";
  }
};

module.exports = openaiProvider;
