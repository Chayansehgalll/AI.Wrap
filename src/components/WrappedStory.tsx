import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, Code2, Compass, Download, PenLine, RotateCcw, Share2, Sparkles, Wrench } from "lucide-react";
import { useRef, useState } from "react";
import UsageCounterBadge from "./UsageCounterBadge";
import type { WrappedStats } from "../lib/analyze";

type Props = {
  stats: WrappedStats;
  provider: string;
  onReset: () => void;
  usageCount: number | null;
  usageCounterError: boolean;
};

const providerTheme: Record<string, { accent: string; secondary: string; label: string }> = {
  ChatGPT: { accent: "#baff6b", secondary: "#b6ffbc", label: "CHATGPT WRAPPED" },
  Gemini: { accent: "#b5a3ff", secondary: "#64d9e8", label: "GEMINI WRAPPED" },
  Claude: { accent: "#ffc28b", secondary: "#ff906f", label: "CLAUDE WRAPPED" },
  "Coding AI": { accent: "#85e0ff", secondary: "#ad9dff", label: "CODING WRAPPED" },
  "General AI": { accent: "#fa85c7", secondary: "#ffb68f", label: "AI WRAPPED" },
};

const countLabel = (value: number | null) => value === null ? "—" : value.toLocaleString();

export default function WrappedStory({ stats, provider, onReset, usageCount, usageCounterError }: Props) {
  const [active, setActive] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);
  const theme = providerTheme[provider] ?? providerTheme["General AI"];
  const hasNarrative = Boolean(stats.archetype);
  const hasCodingInsights = stats.codingPercent !== null || stats.languages.length > 0 || stats.technologies.length > 0;
  const hasDetails = stats.longest !== null || stats.longestTitle !== null || stats.questionTypes.length > 0;
  const hasProjects = stats.projectHighlights.length > 0;
  const hasAwardStory = Boolean(stats.award || stats.roast);
  const slides = [
    { id: "cover", content: <Cover stats={stats} theme={theme} /> },
    { id: "year", content: <YearSlide stats={stats} theme={theme} /> },
    { id: "curiosity", content: <TopicsSlide stats={stats} theme={theme} /> },
    ...(hasNarrative ? [{ id: "narrative", content: <NarrativeSlide stats={stats} theme={theme} /> }] : []),
    ...(hasProjects ? [{ id: "projects", content: <ProjectsSlide stats={stats} theme={theme} /> }] : []),
    ...(hasCodingInsights ? [{ id: "maker", content: <CodingSlide stats={stats} theme={theme} /> }] : []),
    ...(hasDetails ? [{ id: "details", content: <DetailsSlide stats={stats} /> }] : []),
    ...(hasAwardStory ? [{ id: "award", content: <AwardSlide stats={stats} theme={theme} /> }] : []),
    { id: "end", content: <EndSlide stats={stats} theme={theme} /> },
  ];

  const saveSlide = async (index: number) => {
    const element = cardRef.current;
    if (!element) return;
    try {
      const { default: html2canvas } = await import("html2canvas");
      const scale = Math.max(2, 1080 / element.getBoundingClientRect().width);
      const canvas = await html2canvas(element, { scale, backgroundColor: null, useCORS: true });
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("The browser couldn't create a PNG image.");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `ai-wrapped-${stats.year}-${index + 1}.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setNotice(error instanceof Error ? `Couldn't export this slide: ${error.message}` : "Couldn't export this slide. Please try again.");
    }
  };

  const downloadAll = async () => {
    setExporting(true);
    try {
      const [{ default: html2canvas }, { default: JSZip }] = await Promise.all([import("html2canvas"), import("jszip")]);
      const zip = new JSZip();
      for (let index = 0; index < slides.length; index += 1) {
        setActive(index);
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        if (!cardRef.current) continue;
        const scale = Math.max(2, 1080 / cardRef.current.getBoundingClientRect().width);
        const canvas = await html2canvas(cardRef.current, { scale, backgroundColor: null, useCORS: true });
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (blob) zip.file(`ai-wrapped-${stats.year}-${index + 1}.png`, blob);
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ai-wrapped-${stats.year}-slides.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setNotice(error instanceof Error ? `Couldn't export your slides: ${error.message}` : "Couldn't export your slides. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const share = async () => {
    const text = stats.conversations === null || stats.messages === null
      ? `My ${provider} Wrapped is ready. See what my AI year looked like.`
      : `My ${provider} Wrapped: ${stats.conversations.toLocaleString()} conversations and ${stats.messages.toLocaleString()} messages. See your year with AI.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "My AI Wrapped", text });
      } else {
        await navigator.clipboard.writeText(text);
        setNotice("Share text copied");
        window.setTimeout(() => setNotice(""), 2200);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setNotice(error instanceof Error ? `Couldn't share your recap: ${error.message}` : "Couldn't share your recap. Please try again.");
    }
  };

  const move = (delta: number) => setActive((current) => Math.min(slides.length - 1, Math.max(0, current + delta)));

  return (
    <section className="story-section" aria-label="Your AI Wrapped story">
      <header className="story-topbar">
        <button className="wordmark wordmark-small" onClick={onReset}><span className="brand-mark">✳</span> ai wrapped</button>
        <UsageCounterBadge count={usageCount} error={usageCounterError} compact />
        <div className="topbar-actions">
          <button className="quiet-button" onClick={share}><Share2 size={16} /><span>Share</span></button>
          <button className="quiet-button" onClick={onReset}><RotateCcw size={16} /><span>Start over</span></button>
        </div>
      </header>
      <div className="story-layout">
        <aside className="story-sidebar">
          <span className="eyebrow">YOUR PRIVATE RECAP</span>
          <h2>This was your<br /><span className="serif-italic">AI era.</span></h2>
          <p>Your summary stays in this browser. Only a separate aggregate completion count is sent.</p>
          {stats.analysisSource === "ai-summary" && <p className="story-source-note">AI summary · your assistant reported {stats.coverage ?? "unknown"} history coverage. Unavailable details are left blank.</p>}
          <div className="side-progress">
            <div className="side-progress-label"><span>YOUR STORY</span><span>{String(active + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</span></div>
            <div className="progress-track"><div style={{ width: `${((active + 1) / slides.length) * 100}%` }} /></div>
          </div>
          <button className="download-all" onClick={downloadAll} disabled={exporting}>
            {exporting ? <span className="spinner small" /> : <Download size={17} />}
            {exporting ? "Making your slides..." : "Download all slides"}
          </button>
          <span className="download-note">PNG slides · bundled as a ZIP</span>
        </aside>
        <div className="story-viewer">
          <div className="story-controls">
            <button className="circle-control" onClick={() => move(-1)} disabled={active === 0} aria-label="Previous slide"><ArrowLeft size={18} /></button>
            <div className="dot-list">{slides.map((slide, index) => <button key={slide.id} className={`story-dot ${index === active ? "is-active" : ""}`} onClick={() => setActive(index)} aria-label={`Go to slide ${index + 1}`} />)}</div>
            <button className="circle-control" onClick={() => move(1)} disabled={active === slides.length - 1} aria-label="Next slide"><ArrowRight size={18} /></button>
          </div>
          <div className="slide-frame" ref={cardRef} style={{ ["--slide-accent" as string]: theme.accent }}>
            <AnimatePresence mode="wait">
              <motion.div key={slides[active].id} className="slide-content" initial={{ opacity: 0, y: 18, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12, scale: 0.99 }} transition={{ duration: 0.28 }}>
                {slides[active].content}
              </motion.div>
            </AnimatePresence>
            <div className="slide-footer"><span>✳ {theme.label}</span><span>{stats.year}</span></div>
          </div>
          <div className="viewer-bottom">
            <span className="tap-hint"><ArrowDown size={14} /> Keep going</span>
            <button className="export-one" onClick={() => saveSlide(active)}><Download size={15} /> Save this slide</button>
          </div>
        </div>
      </div>
      {notice && <div className="toast"><Sparkles size={14} />{notice}</div>}
    </section>
  );
}

function Cover({ stats, theme }: { stats: WrappedStats; theme: { accent: string; secondary: string; label: string } }) {
  return <div className="cover-slide">
    <div className="orb orb-one" style={{ background: theme.accent }} /><div className="orb orb-two" style={{ background: theme.secondary }} />
    <div className="cover-top"><span className="mini-brand">✳ AI WRAPPED</span><span>{stats.year}</span></div>
    <div className="cover-middle"><span className="cover-kicker">YOUR YEAR, IN PROMPTS</span><h2>Your mind<br />met its<br /><em>match.</em></h2><p>A little look at what you made, learned, and wondered about.</p></div>
    <div className="cover-bottom"><span>{theme.label}</span><span>SWIPE TO BEGIN →</span></div>
  </div>;
}

function StatSlide({ eyebrow, title, stat, label, detail, theme }: { eyebrow: string; title: string; stat: string; label: string; detail: string; theme: { accent: string } }) {
  return <div className="stat-slide"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><div className="big-stat" style={{ color: theme.accent }}>{stat}</div><span className="stat-label">{label}</span><p className="support-copy">{detail}</p><div className="stat-decoration">✳</div></div>;
}

function YearSlide({ stats, theme }: { stats: WrappedStats; theme: { accent: string } }) {
  if (stats.conversations !== null) {
    return <StatSlide eyebrow="A YEAR IN GOOD QUESTIONS" title="You and AI had a thing this year." stat={stats.conversations.toLocaleString()} label="conversations started" detail={stats.messages !== null ? `${stats.messages.toLocaleString()} messages later, here we are.` : "A real count from the conversations you shared."} theme={theme} />;
  }
  return <div className="year-story-slide">
    <div className="year-orbit year-orbit-one" /><div className="year-orbit year-orbit-two" />
    <span className="eyebrow">YOUR YEAR, IN WORDS</span>
    <strong className="year-stamp">{stats.year}</strong>
    <h2>More than<br /><em>just prompts.</em></h2>
    <p>{stats.yearSummary ?? "A handful of real themes, pulled from the history your assistant could access."}</p>
    {stats.topics.length > 0 && <div className="year-topic-pills">{stats.topics.slice(0, 3).map((topic) => <span key={topic.name}>{topic.name}</span>)}</div>}
    <span className="year-caption">A PERSONAL RECAP, NOT A SCOREBOARD</span>
  </div>;
}

function TopicsSlide({ stats, theme }: { stats: WrappedStats; theme: { accent: string } }) {
  const topics = stats.topics;
  const countsUnknown = topics.some((topic) => topic.count === null);
  return <div className="topics-slide"><div className="topic-spark" aria-hidden="true">✳</div><span className="eyebrow">THE CURIOSITY REPORT</span><h2>Your mind had<br />a few <em>tabs</em> open.</h2>{topics.length ? countsUnknown ? <div className="topic-tags">{topics.map((topic, index) => <span key={topic.name} style={{ ["--topic-index" as string]: index }}>{topic.name}</span>)}</div> : <div className="topic-list">{topics.slice(0, 5).map((topic, index) => <div className="topic-row" key={topic.name}><span className="topic-rank">0{index + 1}</span><div className="topic-track"><span style={{ width: `${Math.max(14, ((topic.count ?? 0) / (topics[0].count ?? 1)) * 100)}%`, background: theme.accent }} /></div><strong>{topic.name}</strong></div>)}</div> : <div className="empty-insight"><Sparkles size={20} /><span>Not enough conversation text to spot recurring themes yet.</span></div>}<p className="fine-print">{countsUnknown ? "Themes your assistant could identify; no ranking or counts were available." : "Themes detected from recurring words in your messages."}</p></div>;
}

function NarrativeSlide({ stats, theme }: { stats: WrappedStats; theme: { accent: string } }) {
  return <div className="archetype-slide">
    <div className="archetype-sunburst" aria-hidden="true"><span>✳</span><i /><b /></div>
    <span className="eyebrow">THE HUMAN BIT</span>
    <span className="archetype-intro">YOUR AI-ERA ALTER EGO</span>
    <h2>{stats.archetype}</h2>
    {stats.archetypeEvidence && <p className="archetype-evidence">{stats.archetypeEvidence}</p>}
    <div className="archetype-stamp" style={{ color: theme.accent }}>PLAYFUL READ · NOT A DIAGNOSIS</div>
  </div>;
}

function ProjectsSlide({ stats, theme }: { stats: WrappedStats; theme: { accent: string } }) {
  return <div className="projects-slide">
    <div className="project-orbit" aria-hidden="true">✳</div>
    <span className="eyebrow">THE WORKSHOP WALL</span>
    <h2>Ideas with<br /><em>their own names.</em></h2>
    <p className="projects-intro">Projects your assistant could actually identify in your history.</p>
    <div className="project-board">{stats.projectHighlights.map((project, index) => <article className="project-tile" key={project.name} style={{ ["--project-accent" as string]: index === 1 ? "#ffb36b" : theme.accent }}>
      <span className="project-number">{String(index + 1).padStart(2, "0")}</span>
      <div><h3>{project.name}</h3><p>{project.evidence}</p></div>
      <span className="project-spark" aria-hidden="true">↗</span>
    </article>)}</div>
    <p className="fine-print">Named projects and descriptions come from the summary you provided.</p>
  </div>;
}

function CodingSlide({ stats, theme }: { stats: WrappedStats; theme: { accent: string } }) {
  return <div className="coding-slide">
    <div className="code-sigil"><Code2 size={26} strokeWidth={1.4} /></div>
    <span className="eyebrow">THE BUILDER'S CUT</span>
    <h2>Your toolkit<br /><em>has range.</em></h2>
    {stats.codingPercent !== null && <div className="coding-share"><div className="coding-meter"><span style={{ width: `${stats.codingPercent}%`, background: theme.accent }} /></div><div className="coding-legend"><span>OF YOUR MESSAGES WERE CODE-ISH</span><strong>{stats.codingPercent}%</strong></div></div>}
    {stats.languages.length > 0 && <div className="language-section"><span className="eyebrow">PROGRAMMING LANGUAGES</span><div className="language-grid">{stats.languages.slice(0, 6).map((item, index) => <div className="language-tile" key={item.name}><span>0{index + 1}</span><strong>{item.name}</strong>{item.count !== null && <small>{item.count}</small>}</div>)}</div></div>}
    {stats.technologies.length > 0 && <div className="stack-section"><span className="eyebrow">THE STACK, AS NAMED</span><div className="tech-cloud">{stats.technologies.map((item) => <span key={item.name}>{item.name}</span>)}</div></div>}
    {stats.codingPercent === null && <p className="coding-note">No coding-share number was supplied.{stats.languages.length > 0 && stats.technologies.length > 0 ? " The programming languages and tools shown were named in your summary." : stats.languages.length > 0 ? " The programming languages shown were named in your summary." : stats.technologies.length > 0 ? " The tools shown were named in your summary." : ""}</p>}
  </div>;
}

function DetailsSlide({ stats }: { stats: WrappedStats }) {
  const hasLongest = stats.longest !== null || stats.longestTitle !== null;
  const styles = [
    { name: "Explain & learn", note: "Curiosity mode", Icon: BookOpen },
    { name: "Create & write", note: "Make it real", Icon: PenLine },
    { name: "Fix & debug", note: "Find the snag", Icon: Wrench },
    { name: "Plan & decide", note: "Map the next move", Icon: Compass },
  ];
  const questionCards = stats.questionTypes.map((item, index) => {
    const style = styles.find((candidate) => candidate.name === item.name);
    return { item, Icon: style?.Icon ?? Sparkles, note: style?.note ?? "A theme in your recap", index };
  });
  return <div className="details-slide">
    <div className="question-glow" aria-hidden="true" />
    <span className="eyebrow">THE WAY YOU USE AI</span>
    <h2>Your chat style<br /><em>has range.</em></h2>
    {questionCards.length > 0 && <div className="question-grid">{questionCards.slice(0, 4).map(({ item, Icon, note, index }) => <article className="question-tile" key={item.name}><span className="question-icon"><Icon size={18} /></span><span className="question-index">0{index + 1}</span><strong>{item.name}</strong><small>{item.count === null ? note : `${item.count} prompts`}</small></article>)}</div>}
    {hasLongest && <div className="longest-ribbon"><span>DEEP-DIVE BADGE</span><strong>{stats.longestTitle ?? `${countLabel(stats.longest)} messages in your longest chat`}</strong>{stats.longestTitle && stats.longest !== null && <small>{stats.longest} messages in the thread</small>}</div>}
    <p className="fine-print">{stats.analysisSource === "ai-summary" ? "Question styles are qualitative takeaways; exact counts weren’t available." : "Question styles are detected from your uploaded messages."}</p>
  </div>;
}

function AwardSlide({ stats, theme }: { stats: WrappedStats; theme: { accent: string } }) {
  return <div className="award-slide">
    <div className="award-halo" aria-hidden="true"><span>✦</span></div>
    <span className="eyebrow">THE YEAR'S ENCORE</span>
    {stats.award && <><span className="award-label">YOUR PERSONAL AI AWARD</span><h2 style={{ color: theme.accent }}>{stats.award}</h2>{stats.awardReason && <p className="award-reason">{stats.awardReason}</p>}</>}
    {stats.roast && <div className="award-roast"><span className="eyebrow">AND A TINY, AFFECTIONATE ROAST</span><p>{stats.roast}</p></div>}
    <span className="award-footnote">A playful take from the history your assistant could access.</span>
  </div>;
}

function EndSlide({ stats, theme }: { stats: WrappedStats; theme: { accent: string } }) {
  const hasExactStats = stats.conversations !== null || stats.averageMessages !== null || stats.longest !== null;
  return <div className="end-slide"><div className="end-spark">✳</div><span className="eyebrow">TO BE CONTINUED</span><h2>Still curious.<br /><em>Always becoming.</em></h2>{hasExactStats ? <div className="end-stats">{stats.conversations !== null && <div><strong>{stats.conversations.toLocaleString()}</strong><span>conversations</span></div>}{stats.averageMessages !== null && <div><strong>{stats.averageMessages}</strong><span>messages / chat</span></div>}{stats.longest !== null && stats.longest > 0 && <div><strong>{stats.longest}</strong><span>longest chat</span></div>}</div> : <div className="end-recap"><span className="eyebrow">YOUR YEAR, IN A FEW WORDS</span>{stats.topics.length > 0 ? <div className="end-topic-list">{stats.topics.slice(0, 3).map((topic) => <span key={topic.name}>{topic.name}</span>)}</div> : <p className="end-summary">{stats.yearSummary ?? "The exact counts weren’t available, so this story sticks to the takeaways your assistant could support."}</p>}{stats.archetype && <strong style={{ color: theme.accent }}>{stats.archetype}</strong>}</div>}<p className="end-signoff" style={{ color: theme.accent }}>YOUR YEAR WITH AI · {stats.year}</p></div>;
}
