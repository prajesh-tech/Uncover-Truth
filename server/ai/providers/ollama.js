const DEFAULT_BASE_URL = "http://localhost:11434";

const ollamaProvider = {
  id: "ollama",
  label: "Ollama",
  defaultModel: "llama3.1",
  models: ["llama3.1", "mistral", "gemma2"],
  requiresKey: false,
  isLocal: true,

  /**
   * @param {{ baseUrl?: string; signal?: AbortSignal }} [options]
   */
  async checkAvailability({ baseUrl = DEFAULT_BASE_URL, signal } = {}) {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/tags`, { signal });
    return response.ok;
  },

  /**
   * @param {{ model: string; prompt: string; signal?: AbortSignal; baseUrl?: string; mode?: string; _mode?: string }} options
   */
  async generate({ model, prompt, signal, baseUrl = DEFAULT_BASE_URL, _mode }) {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        options: {
          temperature: 0.2
        }
      }),
      signal
    });

    if (!response.ok) {
      throw new Error(`Ollama request failed with status ${response.status}`);
    }

    const data = await response.json();
    return data.response || "";
  }
};

module.exports = ollamaProvider;
