import { motion } from "framer-motion";
import { ArrowDown, ArrowRight, ClipboardCheck, Code2, Copy, Fingerprint, LockKeyhole, Sparkles, X } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import UsageCounterBadge from "./components/UsageCounterBadge";
import { parseWrappedSummary, type WrappedStats } from "./lib/analyze";
import { getWrappedCount, recordWrappedCount, usageCounterConfigured } from "./lib/usageCounter";

const WrappedStory = lazy(() => import("./components/WrappedStory"));

const supportedAssistants = [
  { name: "ChatGPT", kind: "chatgpt" },
  { name: "Gemini", kind: "gemini" },
  { name: "Claude", kind: "claude" },
  { name: "Coding AI", kind: "coding" },
];

function buildWrappedPrompt() {
  return `Review the AI conversation history you can actually access and make a personal AI Wrapped. Analyze only earlier conversations and dates you can see. Do not treat this prompt or the current request as a past-year conversation. Do not claim to have searched chats or account history you cannot see. If you can only see this conversation or a partial history, set "coverage" to "partial" or "unknown".

Be strict about evidence:
- Never invent, estimate, or infer counts, dates, titles, technologies, or quotes. Use null when you cannot verify a value.
- Set "provider" to the platform whose history is being summarized if you know it; otherwise use "General AI".
- Do not set every field to null just because exact counts are unavailable. Counts can be null while evidence-based qualitative observations are still useful.
- Count distinct chats as "conversations"; count user and assistant turns as "messages"; count only user turns as "userMessages". Exclude system messages.
- For "topics", count user messages that match each theme. "languages" means programming languages only (such as Python, JavaScript, or TypeScript), never human languages such as English or Hindi. Include only languages explicitly used for coding; use [] if none. "technologies" is for tools, frameworks, and platforms; keep programming languages out of that list. For these lists, count observed mentions or use null.
- Choose the most recent calendar year you can actually inspect; use "Your AI era" if dates do not identify a year.
- Use only these question type names: "Explain & learn", "Create & write", "Fix & debug", "Plan & decide".
- "codingPercent" is the exact percentage of user messages that mention programming or code, or null if you cannot calculate it.
- "longest" is the message count of the longest accessible chat. "averageMessages" is messages per conversation rounded to the nearest whole number. Use null if you cannot calculate either exactly.
- "yearSummary" is one or two concise sentences about observed themes. "archetype" and "archetypeEvidence" are a playful, non-diagnostic pattern and its evidence; use null if unsupported.
- "award" and "awardReason" are a light, evidence-based award and why it fits. "projectHighlights" contains up to 3 explicitly named projects with short evidence. Do not infer project names.
- "roast" is one gentle, non-sensitive joke about a clearly repeated pattern, or null. Never invent a repeated habit.

Return ONLY one valid JSON object, with no markdown fences or explanation, using this exact format:
{
  "format": "ai-wrapped-summary-v1",
  "provider": "General AI",
  "year": "Your AI era",
  "coverage": "unknown",
  "conversations": null,
  "messages": null,
  "userMessages": null,
  "topics": [{"name": "Observed topic", "count": null}],
  "longest": null,
  "longestTitle": null,
  "languages": [{"name": "Python", "count": null}],
  "technologies": [{"name": "Observed technology", "count": null}],
  "questionTypes": [{"name": "Explain & learn", "count": null}],
  "codingPercent": null,
  "averageMessages": null,
  "yearSummary": null,
  "archetype": null,
  "archetypeEvidence": null,
  "award": null,
  "awardReason": null,
  "projectHighlights": [],
  "roast": null
}

Replace example values with evidence from earlier conversations I actually had. Prefer concise, concrete observations over a long list. Use empty arrays when no items are supported. If no earlier history is accessible, say so in "yearSummary", leave unsupported fields null, and do not manufacture a recap.`;
}

function AssistantMark({ kind }: { kind: string }) {
  if (kind === "coding") return <Code2 size={20} strokeWidth={1.7} aria-hidden="true" />;
  if (kind === "gemini") return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 1.5c2.4 8.1 6.4 12.1 14.5 14.5C22.4 18.4 18.4 22.4 16 30.5 13.6 22.4 9.6 18.4 1.5 16 9.6 13.6 13.6 9.6 16 1.5Z" /></svg>;
  if (kind === "claude") return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3v26M3 16h26M6.8 6.8l18.4 18.4M25.2 6.8 6.8 25.2M11 4.7l10 22.6M27.3 11 4.7 21M21 4.7 11 27.3M4.7 11l22.6 10" /></svg>;
  return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.5c3.5 0 6 2.4 6 5.8 3.4-1.6 7.1.5 7.1 4.3 0 1.5-.6 2.8-1.7 3.8 2.1 2.7.7 6.7-2.8 7.7-1.4.4-2.8.2-4-.6-1.6 3.4-6.2 4.2-8.8 1.5-2.6.7-5.2-1.1-5.6-3.7-3.2-1.2-4.1-5.4-1.7-7.8-.9-3.5 2-6.6 5.4-6 1-3 3.4-5 6.1-5Z" /><path d="M12 11.5 8.5 16 12 20.5M20 11.5l3.5 4.5-3.5 4.5M18 10l-4 12" /></svg>;
}

export default function App() {
  const [provider, setProvider] = useState("General AI");
  const [stats, setStats] = useState<WrappedStats | null>(null);
  const [summaryInput, setSummaryInput] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [promptCopied, setPromptCopied] = useState(false);
  const [usageCount, setUsageCount] = useState<number | null>(null);
  const [usageCounterError, setUsageCounterError] = useState(false);
  const flowRef = useRef<HTMLDivElement>(null);
  const counterRequestVersion = useRef(0);

  useEffect(() => {
    if (!usageCounterConfigured) return;
    let active = true;
    const requestVersion = counterRequestVersion.current;
    void getWrappedCount().then((count) => {
      if (active && requestVersion === counterRequestVersion.current) {
        setUsageCount(count);
        setUsageCounterError(false);
      }
    }).catch(() => {
      if (active && requestVersion === counterRequestVersion.current) setUsageCounterError(true);
    });
    return () => { active = false; };
  }, []);

  const start = () => flowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  const reset = () => {
    setStats(null);
    setSummaryInput("");
    setSummaryError("");
    setPromptCopied(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const copyWrappedPrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildWrappedPrompt());
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 2200);
    } catch (reason) {
      setSummaryError(reason instanceof Error ? `Couldn't copy the prompt: ${reason.message}. Select the prompt text and copy it manually.` : "Couldn't copy the prompt. Select the text and copy it manually.");
    }
  };

  const analyzePastedSummary = () => {
    setSummaryError("");
    try {
      const result = parseWrappedSummary(summaryInput);
      setProvider(result.provider ?? "General AI");
      setStats(result);
      setSummaryInput("");
      if (usageCounterConfigured) {
        const requestVersion = ++counterRequestVersion.current;
        void recordWrappedCount().then((count) => {
          setUsageCount((current) => current === null ? count : Math.max(current, count));
          if (requestVersion === counterRequestVersion.current) setUsageCounterError(false);
        }).catch(() => {
          if (requestVersion === counterRequestVersion.current) setUsageCounterError(true);
        });
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (reason) {
      setSummaryError(reason instanceof Error ? reason.message : "Couldn't read that summary. Please check the JSON and try again.");
    }
  };

  if (stats) return <Suspense fallback={<div className="story-loading"><span className="spinner" />Building your story...</div>}><WrappedStory stats={stats} provider={provider} onReset={reset} usageCount={usageCount} usageCounterError={usageCounterError} /></Suspense>;

  return <main className="landing">
    <nav className="nav-shell">
      <a className="wordmark" href="#" aria-label="AI Wrapped home"><span className="brand-mark">✳</span> ai wrapped</a>
      <UsageCounterBadge count={usageCount} error={usageCounterError} compact />
      <div className="nav-links"><a href="#how">How it works</a><a href="#privacy">Privacy first</a></div>
      <button className="nav-cta" onClick={start}>Make my Wrapped <ArrowRight size={15} /></button>
    </nav>

    <section className="hero">
      <div className="hero-copy">
        <motion.div className="eyebrow hero-label" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5 }}>
          <span className="eyebrow-line" /> AI WRAPPED FOR CODERS
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .08 }}>
          Your coding<br />year, <span className="hero-highlight">wrapped.</span>
        </motion.h1>
        <motion.p className="hero-description" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5, delay: .2 }}>
          Every debugging session, ambitious side project, and question that moved your code forward.
          <strong> See your year of coding with AI, told by your conversations.</strong>
        </motion.p>
        <motion.div className="hero-actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .35 }}>
          <button className="primary-button" onClick={start}>Make my Wrapped <ArrowRight size={17} /></button>
          <a className="secondary-link" href="#how"><span className="play-icon">↓</span> See how it works</a>
        </motion.div>
        <motion.div className="privacy-caption" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .5 }}>
          <LockKeyhole size={14} /> Private by design. Your conversation summary stays on this device.
        </motion.div>
      </div>
      <div className="hero-art" aria-label="Abstract AI Wrapped cover art">
        <div className="art-glow" />
        <div className="art-orbit orbit-a" /><div className="art-orbit orbit-b" />
        <div className="art-disc"><span>✳</span><i /></div>
        <div className="art-card art-card-back"><span>YOUR YEAR</span><b>in<br />prompts</b><small>✦ YOUR STORY, REVEALED.</small></div>
        <div className="art-card art-card-front"><span>✳ THE CURIOSITY REPORT</span><b>you asked<br />beautifully<br /><em>big things.</em></b><small>01 — YOUR STORY</small></div>
        <div className="art-sticker"><Sparkles size={16} /><span>MADE OF<br />YOUR WORDS</span></div>
        <div className="art-note">NO ALGORITHMS<br />JUST YOUR CURIOSITY</div>
      </div>
      <a className="scroll-cue" href="#choose"><span>SCROLL TO YOUR STORY</span><ArrowDown size={14} /></a>
    </section>

    <section className="make-section" id="choose" ref={flowRef}>
      <div className="section-heading">
        <span className="eyebrow"><span className="section-number">01</span> YOUR CODING YEAR, IN AI</span>
        <h2>Your coding year.<br /><em>One personal recap.</em></h2>
        <p>See the programming languages, tools, projects, and debugging questions in your AI chats. Ask your assistant for a summary, then paste its reply here.</p>
      </div>
      <div className="prompt-flow-panel">
        <div className="assistant-compatibility" aria-label="Compatible AI assistants">
          <span className="eyebrow">FOR CODERS · WORKS WITH YOUR AI</span>
          <div className="assistant-logo-list">
            {supportedAssistants.map((assistant) => <div className={`assistant-logo assistant-${assistant.kind}`} key={assistant.name}>
              <span className="assistant-mark"><AssistantMark kind={assistant.kind} /></span><strong>{assistant.name}</strong>
            </div>)}
          </div>
          <p>Make an AI coding recap from ChatGPT, Gemini, Claude, or a coding assistant that can access your conversation history.</p>
        </div>
        <div className="prompt-help" id="prompt-help" role="region" aria-label="Copy prompt and paste your AI summary">
          <div className="prompt-help-heading"><span className="eyebrow">THE SIMPLE WAY</span><h3>Ask your AI for your Wrapped.</h3><p>Copy this same prompt into an assistant that can access your history, then paste its JSON reply below. Your summary stays here; only a separate completion count is sent.</p></div>
          <ol className="prompt-steps"><li>Copy the prompt.</li><li>Ask ChatGPT, Gemini, Claude, or your coding assistant in a chat that can access your history.</li><li>Paste its reply here.</li></ol>
          <pre className="prompt-text">{buildWrappedPrompt()}</pre>
          <button type="button" className="copy-prompt" onClick={() => void copyWrappedPrompt()}>{promptCopied ? <ClipboardCheck size={15} /> : <Copy size={15} />}{promptCopied ? "Prompt copied" : "Copy prompt"}</button>
          <label className="summary-label" htmlFor="summary-response">Paste your AI's complete JSON reply</label>
          <textarea id="summary-response" className="summary-textarea" value={summaryInput} onChange={(event) => { setSummaryInput(event.target.value); setSummaryError(""); }} placeholder={'{"format":"ai-wrapped-summary-v1", ...}'} spellCheck={false} />
          {summaryError && <div className="error-message summary-error" role="alert"><X size={15} />{summaryError}</div>}
          <button type="button" className="primary-button summary-submit" onClick={analyzePastedSummary} disabled={!summaryInput.trim()}>Build my Wrapped <ArrowRight size={16} /></button>
          <p className="summary-privacy">The AI you choose may process the prompt and any history it can access. Review its reply before pasting; this recap is built on your device.</p>
        </div>
      </div>
      <div className="supported-note"><span className="support-check">✓</span> No export needed <i /> No API key <i /> Summary stays on this device <i /> Free to use</div>
    </section>

    <section className="preview-section">
      <div className="preview-copy"><span className="eyebrow"><span className="section-number">02</span> YOUR AI CODING RECAP</span><h2>From first prompt<br /><em>to shipped project.</em></h2><p>Turn your AI coding chats into a personal recap of the languages you used, bugs you tackled, and ideas you explored—beautifully made slides you can share.</p><div className="preview-tag"><span>✳</span> YOUR PERSONAL RECAP, NOT A GENERIC REPORT</div></div>
      <div className="preview-stack">
        <div className="preview-slide preview-back"><span>THE BUILDER'S CUT</span><b>Ideas in.<br />Things shipped.</b><div className="preview-bars"><i /><i /><i /><i /><i /><i /></div></div>
        <div className="preview-slide preview-mid"><span>THE CURIOSITY REPORT</span><b>Your brain had<br />a few <em>tabs</em> open.</b><div className="preview-pills"><i>Learning</i><i>Big ideas</i><i>That project</i></div></div>
        <div className="preview-slide preview-front"><span>YOUR YEAR, IN PROMPTS</span><b>Your mind<br />met its<br /><em>match.</em></b><small>✳ AI WRAPPED · YOUR STORY</small></div>
        <div className="preview-spark">✦</div>
      </div>
    </section>

    <section className="how-section" id="how">
      <div className="how-intro"><span className="eyebrow">YOUR AI CODING WRAPPED, SIMPLY MADE</span><h2>Three steps.<br /><em>One very you story.</em></h2></div>
      <div className="how-grid">
        <article className="how-card"><span className="how-index">01</span><div className="how-icon"><Copy size={20} /></div><h3>Copy the prompt</h3><p>Use one universal prompt with ChatGPT, Gemini, Claude, or your coding assistant.</p><span className="how-detail">ONE CLICK · NO EXPORT</span></article>
        <article className="how-card"><span className="how-index">02</span><div className="how-icon"><Fingerprint size={20} /></div><h3>Ask about your year</h3><p>Paste it into a chat that can access your history, then copy the JSON reply.</p><span className="how-detail">YOU CHOOSE WHAT TO SHARE</span></article>
        <article className="how-card"><span className="how-index">03</span><div className="how-icon"><Sparkles size={20} /></div><h3>Paste & reveal</h3><p>Build your recap right here. The summary is processed in your browser.</p><span className="how-detail">LOCAL RECAP · NO API COST</span></article>
      </div>
    </section>

    <section className="privacy-section" id="privacy">
      <div className="privacy-emblem"><LockKeyhole size={27} /></div>
      <div><span className="eyebrow">A PRIVATE LITTLE CORNER OF THE INTERNET</span><h2>Your conversations stay <em>yours.</em></h2><p>The prompt is only shared with the AI service when you choose to paste it there. Your summary is processed locally and never sent to AI Wrapped. After a successful recap, a separate request updates one aggregate counter without your summary or a user ID; Cloudflare may process standard network metadata to serve that request.</p></div>
      <div className="privacy-stamp"><span>NO SUMMARY UPLOADS</span><span>NO USER IDS</span><span>AGGREGATE COUNT ONLY</span></div>
    </section>

    <footer className="footer"><a className="wordmark" href="#"><span className="brand-mark">✳</span> ai wrapped</a><span>Made for the curious ones.</span><button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>BACK TO TOP ↑</button></footer>
  </main>;
}
