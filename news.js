export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // CORS headers so your HTML page can call this
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
  });

  const prompt = `Today is ${today}. You are a trucking industry analyst. Generate 7 realistic, current-sounding trucking and freight industry news items for a US heavy haul and freight brokerage website (PakTek LLC, Anoka MN). The news should cover topics like: spot rates, load volumes, regulations (ELD, FMCSA, hours of service), fuel costs, driver shortage, heavy haul permits, flatbed market, van freight, infrastructure, border crossings, and industry trends.

Return ONLY a JSON array with exactly 7 objects. No markdown, no preamble, no backticks. Each object must have these exact keys:
- "headline": string, 8-15 words, punchy news headline
- "summary": string, 2-3 sentences, factual and informative
- "impact": string, 1-2 sentences about impact on shippers/carriers (only for index 0, set to "" for others)
- "category": one of exactly: "Freight Rates", "Regulations", "Heavy Haul", "Fuel & Economy", "Driver Market", "Industry Trends"
- "date": a realistic recent date string like "Jun 6, 2025"
- "source": a realistic source like "FreightWaves", "Transport Topics", "FMCSA", "DAT Freight", "TruckingInfo", "JOC", "Overdrive"

Make the first item the most important/featured story. Vary the categories. Make the content realistic and relevant to US trucking in 2025.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('Anthropic API error:', err);
      return res.status(500).json({ error: 'Failed to fetch news from AI' });
    }

    const data = await response.json();
    const text = data.content.map(b => b.text || '').join('');
    const clean = text.replace(/```json|```/g, '').trim();
    const articles = JSON.parse(clean);

    if (!Array.isArray(articles) || articles.length < 4) {
      return res.status(500).json({ error: 'Invalid response format' });
    }

    // Cache for 1 week via Vercel edge cache header
    res.setHeader('Cache-Control', 's-maxage=604800, stale-while-revalidate');
    return res.status(200).json(articles);

  } catch (err) {
    console.error('News handler error:', err);
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
}
