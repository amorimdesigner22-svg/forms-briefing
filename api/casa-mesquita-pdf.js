module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const endpoint = process.env.CASA_MESQUITA_PDF_URL;
  const token = process.env.CASA_MESQUITA_PDF_TOKEN;
  if (!endpoint || !token) return res.status(503).json({ status: "not_configured" });

  let data;
  try {
    data = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    return res.status(400).json({ error: "invalid" });
  }
  if (!data || !/^[a-z0-9]{10,32}$/.test(data.id) ||
      !Array.isArray(data.respostas) || data.respostas.length !== 11 ||
      !data.respostas.every(item => item && typeof item.pergunta === "string" &&
        item.pergunta.length <= 120 && typeof item.resposta === "string" &&
        item.resposta.length <= 8000)) {
    return res.status(400).json({ error: "invalid" });
  }

  try {
    const result = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        data: { id: data.id, enviadoEm: new Date().toISOString(), respostas: data.respostas }
      }),
      signal: AbortSignal.timeout(20000)
    });
    if (result.ok && (await result.json()).status === "ok") {
      return res.status(200).json({ status: "ok" });
    }
  } catch {
    return res.status(502).json({ status: "delivery_failed" });
  }
  return res.status(502).json({ status: "delivery_failed" });
};
