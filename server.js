const jsonServer = require("json-server");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const { OpenAI } = require("openai");

const log = {
  header: (msg) => console.log(`\n${"".repeat(60)}`),
  footer: () => console.log(`${"".repeat(60)}\n`),
  user: (msg) => console.log(`\x1b[36mUSER:\x1b[0m \x1b[1m${msg}\x1b[0m`),
  ai: (msg) =>
    console.log(
      `\x1b[34mAI REPLY:\x1b[0m \x1b[1m${msg.substring(
        0,
        120
      )}...[TRUNCATED]\x1b[0m`
    ),
  success: (msg) => console.log(`\x1b[32m\x1b[1mSUCCESS: ${msg}\x1b[0m`),
  warn: (msg) => console.log(`\x1b[33mWARNING: ${msg}\x1b[0m`),
  error: (msg) => console.log(`\x1b[31mERROR: ${msg}\x1b[0m`),
  demo: () => console.log(`\x1b[33mDEMO MODE ACTIVE (No OpenAI Key)\x1b[0m`),
};

let openai = null;
if (
  process.env.OPENAI_API_KEY &&
  process.env.OPENAI_API_KEY.trim().startsWith("sk-")
) {
  try {
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY.trim(),
    });
    console.log("\nOPENAI CONNECTED → Using REAL GPT-4o (Smartest Model!) \n");
  } catch (err) {
    log.warn("OpenAI failed to load → Switching to Demo Mode");
  }
} else {
  log.warn(
    "No valid OPENAI_API_KEY found → Running in Demo Mode (Still Works!)"
  );
}

const server = jsonServer.create();
const router = jsonServer.router("db.json");
const middlewares = jsonServer.defaults();

server.use(middlewares);
server.use(jsonServer.bodyParser);
server.db = router.db;

const auth = require("json-server-auth");
server.use(auth);

server.post("/chat", async (req, res) => {
  const { message } = req.body;

  if (!message || typeof message !== "string" || message.trim() === "") {
    return res.status(400).json({ error: "Message is required" });
  }

  const userMessage = message.trim();

  log.header();
  console.log(`\x1b[1m\x1b[44m DESIGN INPUT GENERATION REQUEST \x1b[0m`);
  log.user(userMessage);
  log.footer();

  if (!openai) {
    log.demo();
    const demoOutput = `<h2>Design Input</h2>

<h3>Functional and Performance Requirements</h3>
<ul>
  <li><strong>Material of Construction:</strong> The device shall be manufactured using medical-grade stainless steel 316L or titanium Ti-6Al-4V ELI complying with ASTM F138/F139 or ASTM F136 respectively.</li>
  <li><strong>Component Design and Dimension:</strong> All critical dimensions shall be within ±0.02 mm tolerance unless otherwise specified on engineering drawings.</li>
  <li><strong>Tolerances:</strong> Surface finish Ra ≤ 0.8 µm for all patient-contacting surfaces per ISO 4287.</li>
  <li><strong>Mechanical Properties:</strong> The device shall withstand a minimum tensile strength of 800 MPa and elongation ≥12% per ASTM F899.</li>
</ul>

<h3>Biological and Safety Requirements</h3>
<ul>
  <li><strong>Biocompatibility:</strong> All patient-contacting materials shall be biocompatible per ISO 10993-1:2018 for permanent implant (>30 days) including cytotoxicity, sensitization, irritation, systemic toxicity, genotoxicity, implantation, and hemocompatibility testing.</li>
  <li><strong>Sterilization Tolerance:</strong> Materials shall withstand repeated EO sterilization cycles without degradation of mechanical or biological properties.</li>
</ul>

<h3>Sterilization Requirements</h3>
<ul>
  <li><strong>Sterilization Method:</strong> The device shall be sterilized using Ethylene Oxide (EO) gas per ISO 11135:2014 with SAL 10⁻⁶.</li>
  <li><strong>Validation:</strong> Sterilization validation shall include bioburden testing (ISO 11737-1), EO residuals below limits per ISO 10993-7, and sterility assurance per ISO 11135.</li>
</ul>

<!-- More sections continue in full version... -->
<p><em>Full detailed output available when connected to real GPT-4o!</em></p>`;

    return res.json({ reply: demoOutput });
  }

  // === REAL GPT-4o MODE — LONG, PROFESSIONAL, STRUCTURED OUTPUT ===
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a world-class medical device regulatory and quality engineering expert working for a top-tier manufacturer.

When the user asks to generate "Design Input", you MUST respond with a complete, highly detailed, professionally formatted HTML document using this EXACT structure:

<h2>Design Input</h2>

<h3>Functional and Performance Requirements</h3>
<ul>
  <li><strong>Material of Construction:</strong> The device shall be made from... [full shall statement with standards]</li>
  ...
</ul>

<h3>Biological and Safety Requirements</h3>
<ul>
  ...
</ul>

...and so on for all 8 sections.

Rules:
- Always use <h2>, <h3>, <ul>, <li>, <strong>
- Every bullet must be a complete "shall" requirement
- Include exact standards with year/edition and clause numbers
- Be extremely detailed, quantitative, and traceable
- Generate 6–12 bullet points per section minimum
- Cover India (CDSCO), EU (MDR), US (FDA) requirements
- NEVER use tables, markdown, or code blocks
- NEVER say "here is an example" — generate real, final content
- Output ONLY clean, valid HTML — nothing else

You are writing the final regulatory document. Be exhaustive and professional.`,
        },
        { role: "user", content: userMessage },
      ],
      temperature: 0.7,
      max_tokens: 4000,
      top_p: 1,
      frequency_penalty: 0,
      presence_penalty: 0.3,
    });

    let reply = completion.choices[0]?.message?.content?.trim() || "";

    // Clean up any accidental code blocks
    reply = reply
      .replace(/```html/g, "")
      .replace(/```/g, "")
      .trim();

    if (reply) {
      log.success("Long & Detailed Design Input Generated!");
      log.ai(reply);
      res.json({ reply });
    } else {
      throw new Error("Empty response from GPT-4o");
    }
  } catch (error) {
    log.error("GPT-4o Error: " + (error.message || error));

    res.json({
      reply: `<h2>Design Input Generation Failed</h2>
<p>Sorry! GPT-4o is temporarily unavailable.</p>
<p><strong>Possible causes:</strong></p>
<ul>
  <li>API key quota exceeded</li>
  <li>OpenAI servers down</li>
  <li>Network timeout</li>
</ul>
<p>Your floating AI button is still working — just try again in a minute!</p>`,
    });
  }
});

server.use(router);

server.listen(3000, () => {
  console.clear();
  console.log(
    "Test it → Send a message containing 'Design Input' or 'generate design inputs'\n"
  );
  log.success("SERVER STARTED — Ready for Design Input Generation! ");
});
