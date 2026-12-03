export type Message = {
  role: string;
  text: string;
  date?: Date;
};

export type Conversation = {
  title: string;
  messages: Message[];
};

export type CountedInsight = {
  name: string;
  count: number | null;
};

export type ProjectHighlight = {
  name: string;
  evidence: string;
};

export type WrappedStats = {
  conversations: number | null;
  messages: number | null;
  userMessages: number | null;
  year: string;
  topics: CountedInsight[];
  months: CountedInsight[];
  activeMonth: string | null;
  activeTime: string | null;
  longest: number | null;
  languages: CountedInsight[];
  technologies: CountedInsight[];
  questionTypes: CountedInsight[];
  codingPercent: number | null;
  topPrompt: string | null;
  averageMessages: number | null;
  longestTitle: string | null;
  analysisSource: "local" | "ai-summary";
  coverage: "full" | "partial" | "unknown" | null;
  provider?: string;
  yearSummary: string | null;
  archetype: string | null;
  archetypeEvidence: string | null;
  award: string | null;
  awardReason: string | null;
  projectHighlights: ProjectHighlight[];
  roast: string | null;
};

const topicKeywords: Record<string, string[]> = {
  "Work & career": ["career", "resume", "interview", "job", "work", "salary"],
  "Writing & ideas": ["write", "writing", "story", "essay", "edit", "copy"],
  "Learning": ["explain", "learn", "teach", "study", "understand", "meaning"],
  "Food & cooking": ["recipe", "cook", "food", "dinner", "ingredient", "bake"],
  "Travel": ["travel", "trip", "flight", "hotel", "itinerary", "visit"],
  "Health & wellness": ["workout", "fitness", "health", "sleep", "exercise", "diet"],
  "Money": ["budget", "tax", "invest", "finance", "money", "expense"],
  "Everyday life": ["plan", "organize", "schedule", "recommend", "help me"],
};

const languages = ["TypeScript", "JavaScript", "Python", "Java", "C", "C++", "C#", "Go", "Rust", "PHP", "Ruby", "Swift", "Kotlin", "SQL", "Dart", "Scala", "R", "Lua", "Perl", "Haskell", "Elixir", "Clojure", "F#", "Objective-C", "Bash", "PowerShell", "Solidity", "Julia"];
const programmingLanguageNames = new Map(languages.map((language) => [language.toLowerCase(), language]));
const technologies = ["React", "Next.js", "Node.js", "Vue", "Angular", "Docker", "Kubernetes", "AWS", "Firebase", "PostgreSQL", "MongoDB", "Git", "Tailwind", "Vite"];
const codingWords = /\b(code|coding|program|debug|function|component|api|sql|typescript|javascript|python|html|css|react|error|bug|deploy|terminal|script)\b/i;
function normalizedText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(normalizedText).filter(Boolean).join(" ");
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.text === "string") return obj.text;
    if (typeof obj.content === "string") return obj.content;
    if (Array.isArray(obj.parts)) return normalizedText(obj.parts);
    if (Array.isArray(obj.content)) return normalizedText(obj.content);
    if (typeof obj.thinking === "string") return obj.thinking;
  }
  return "";
}

function validDate(value: unknown): Date | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const parsed = typeof value === "number"
    ? new Date(value < 10_000_000_000 ? value * 1000 : value)
    : new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function parseConversation(item: unknown): Conversation | null {
  if (!item || typeof item !== "object") return null;
  const obj = item as Record<string, unknown>;
  const title = typeof obj.title === "string" ? obj.title : "Untitled conversation";
  const messages: Message[] = [];

  if (obj.mapping && typeof obj.mapping === "object") {
    for (const node of Object.values(obj.mapping as Record<string, unknown>)) {
      if (!node || typeof node !== "object") continue;
      const message = (node as Record<string, unknown>).message as Record<string, unknown> | null;
      if (!message) continue;
      const author = message.author as Record<string, unknown> | undefined;
      const role = typeof author?.role === "string" ? author.role : "";
      const content = normalizedText(message.content);
      if (content.trim()) messages.push({ role, text: content, date: validDate(message.create_time) });
    }
  }

  const rawMessages = Array.isArray(obj.messages) ? obj.messages
    : Array.isArray(obj.chat_messages) ? obj.chat_messages
    : Array.isArray(obj.items) ? obj.items
    : [];
  for (const raw of rawMessages) {
    if (!raw || typeof raw !== "object") continue;
    const message = raw as Record<string, unknown>;
    const sender = typeof message.sender === "string" ? message.sender : undefined;
    const author = message.author && typeof message.author === "object"
      ? (message.author as Record<string, unknown>).role
      : undefined;
    const role = String(message.role ?? sender ?? author ?? "");
    const content = normalizedText(message.content ?? message.text ?? message.message);
    if (content.trim()) messages.push({
      role,
      text: content,
      date: validDate(message.create_time ?? message.created_at ?? message.timestamp ?? message.date),
    });
  }

  const uniqueMessages = messages.filter((message, index) =>
    messages.findIndex((other) => other.text === message.text && other.role === message.role && other.date?.getTime() === message.date?.getTime()) === index,
  );
  return uniqueMessages.length ? { title, messages: uniqueMessages } : null;
}

function collectConversations(value: unknown, depth = 0): Conversation[] {
  if (depth > 8 || !value || typeof value !== "object") return [];
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const parsed = parseConversation(item);
      return parsed ? [parsed] : collectConversations(item, depth + 1);
    });
  }
  const object = value as Record<string, unknown>;
  const direct = parseConversation(object);
  if (direct) return [direct];
  return Object.values(object).flatMap((child) => collectConversations(child, depth + 1));
}

export function parseJsonConversations(value: unknown): Conversation[] {
  return collectConversations(value);
}

export function parseHtmlConversation(html: string, filename: string): Conversation[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const title = doc.querySelector("title")?.textContent?.trim() || filename.replace(/\.[^.]+$/, "");
  const selectors = [
    "[data-message-author-role]", "[data-author]", "[class*='user-message']",
    "[class*='assistant-message']", "[class*='user-query']", "[class*='model-response']",
    "[class*='prompt']", "[class*='response']", "[class*='query']",
  ].join(", ");
  const messages: Message[] = [];
  for (const element of Array.from(doc.body.querySelectorAll(selectors))) {
    const node = element as HTMLElement;
    const roleHint = `${node.dataset.messageAuthorRole ?? ""} ${node.dataset.author ?? ""} ${node.className}`.toLowerCase();
    const role = /user|human|prompt|query/.test(roleHint) ? "user"
      : /assistant|model|response/.test(roleHint) ? "assistant"
      : "";
    const text = node.textContent?.trim() ?? "";
    if (role && text.length > 12) messages.push({ role, text });
  }
  const uniqueMessages = messages.filter((message, index) =>
    messages.findIndex((other) => other.role === message.role && other.text === message.text) === index,
  );
  if (uniqueMessages.length) return [{ title, messages: uniqueMessages }];
  const fallbackText = doc.body.textContent?.trim() ?? "";
  if (!fallbackText) return [];
  return [{ title, messages: [{ role: "unknown", text: fallbackText }] }];
}

export function parseTextConversation(text: string, filename: string): Conversation[] {
  const messages: Message[] = [];
  let current: Message | undefined;
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*(user|human|you|assistant|ai|claude|chatgpt|gemini)\s*:\s*(.*)$/i);
    if (match) {
      if (current) messages.push(current);
      current = { role: /^(user|human|you)$/i.test(match[1]) ? "user" : "assistant", text: match[2] };
    } else if (current && line.trim()) {
      current.text += `\n${line.trim()}`;
    }
  }
  if (current) messages.push(current);
  if (!messages.length && text.trim()) messages.push({ role: "unknown", text: text.trim() });
  const usable = messages.filter((message) => message.text.trim());
  return usable.length ? [{ title: filename.replace(/\.[^.]+$/, ""), messages: usable }] : [];
}

const questionPatterns: Array<{ name: string; pattern: RegExp }> = [
  { name: "Explain & learn", pattern: /\b(explain|teach me|what is|what are|how does|why does|help me understand)\b/i },
  { name: "Create & write", pattern: /\b(write|draft|create|generate|brainstorm|design)\b/i },
  { name: "Fix & debug", pattern: /\b(debug|fix|error|bug|broken|not working)\b/i },
  { name: "Plan & decide", pattern: /\b(plan|compare|should i|recommend|choose|itinerary)\b/i },
];

function termCounts(texts: string[], terms: string[]): Array<{ name: string; count: number }> {
  return terms.map((name) => {
    const expression = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
    const count = texts.reduce((total, text) => total + (text.match(expression)?.length ?? 0), 0);
    return { name, count };
  }).filter((item) => item.count > 0).sort((a, b) => b.count - a.count).slice(0, 5);
}

export function analyzeConversations(conversations: Conversation[]): WrappedStats {
  const allMessages = conversations.flatMap((conversation) => conversation.messages);
  const userMessages = allMessages.filter((message) => /user|human/i.test(message.role));
  const userTexts = userMessages.map((message) => message.text);
  const allText = allMessages.map((message) => message.text);
  const topicResults = Object.entries(topicKeywords)
    .map(([name, words]) => ({
      name,
      count: userTexts.reduce((total, text) => total + words.reduce((subtotal, word) => subtotal + ((text.toLowerCase().match(new RegExp(`\\b${word}\\b`, "g")) ?? []).length), 0), 0),
    }))
    .filter((topic) => topic.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const dates = userMessages.map((message) => message.date).filter((date): date is Date => date !== undefined);
  const monthCounts = new Map<number, number>();
  const hourCounts = new Map<number, number>();
  const yearCounts = new Map<number, number>();
  for (const date of dates) {
    monthCounts.set(date.getMonth(), (monthCounts.get(date.getMonth()) ?? 0) + 1);
    hourCounts.set(date.getHours(), (hourCounts.get(date.getHours()) ?? 0) + 1);
    yearCounts.set(date.getFullYear(), (yearCounts.get(date.getFullYear()) ?? 0) + 1);
  }
  const monthName = (month: number) => new Date(2000, month, 1).toLocaleString("en", { month: "long" });
  const sortedMonths = [...monthCounts.entries()].sort((a, b) => a[0] - b[0]);
  const busiestMonth = [...monthCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  const busiestHour = [...hourCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const topYear = [...yearCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const longestConversation = [...conversations].sort((a, b) => b.messages.length - a.messages.length)[0];
  const period = busiestHour === undefined ? null
    : busiestHour < 5 ? "Late night"
    : busiestHour < 12 ? "Morning"
    : busiestHour < 17 ? "Afternoon"
    : busiestHour < 21 ? "Evening"
    : "Late night";
  const codingCount = userTexts.filter((text) => codingWords.test(text)).length;
  const languagesFound = termCounts(allText, languages);
  const technologiesFound = termCounts(allText, technologies);
  const questionResults = questionPatterns.map(({ name, pattern }) => ({
    name,
    count: userTexts.filter((text) => pattern.test(text)).length,
  })).filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
  const prompt = [...userMessages]
    .filter((message) => message.text.length >= 35 && message.text.length <= 240)
    .sort((a, b) => b.text.length - a.text.length)[0]?.text;
  return {
    conversations: conversations.length,
    messages: allMessages.length,
    userMessages: userMessages.length,
    year: topYear ? String(topYear) : "Your AI era",
    topics: topicResults,
    months: sortedMonths.map(([month, count]) => ({ name: monthName(month), count })),
    activeMonth: busiestMonth ? monthName(busiestMonth[0]) : null,
    activeTime: period,
    longest: Math.max(0, ...conversations.map((conversation) => conversation.messages.length)),
    languages: languagesFound,
    technologies: technologiesFound,
    questionTypes: questionResults,
    codingPercent: userMessages.length ? Math.round((codingCount / userMessages.length) * 100) : null,
    topPrompt: prompt ?? null,
    averageMessages: conversations.length ? Math.round(allMessages.length / conversations.length) : 0,
    longestTitle: longestConversation && longestConversation.title !== "Untitled conversation" ? longestConversation.title : null,
    analysisSource: "local",
    coverage: null,
    yearSummary: null,
    archetype: null,
    archetypeEvidence: null,
    award: null,
    awardReason: null,
    projectHighlights: [],
    roast: null,
  };
}

function summaryRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function summaryCount(value: unknown, field: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`The AI summary has an invalid "${field}" value. Ask it to use a whole number or null.`);
  }
  return value;
}

function summaryText(value: unknown, field: string, limit: number): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.length > limit) {
    throw new Error(`The AI summary has an invalid "${field}" value. Ask it to use a short string or null.`);
  }
  return value;
}

function summaryItems(value: unknown, field: string): CountedInsight[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value) || value.length > 12) {
    throw new Error(`The AI summary has an invalid "${field}" list.`);
  }
  return value.map((item, index) => {
    if (!summaryRecord(item)) throw new Error(`The AI summary has an invalid item in "${field}".`);
    const name = summaryText(item.name, `${field}[${index}].name`, 80);
    if (!name?.trim()) throw new Error(`The AI summary is missing a name in "${field}".`);
    return { name, count: summaryCount(item.count, `${field}[${index}].count`) };
  });
}

function summaryProjects(value: unknown): ProjectHighlight[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value) || value.length > 3) {
    throw new Error('The AI summary has an invalid "projectHighlights" list.');
  }
  return value.map((item, index) => {
    if (!summaryRecord(item)) throw new Error("The AI summary has an invalid project highlight.");
    const name = summaryText(item.name, `projectHighlights[${index}].name`, 80);
    const evidence = summaryText(item.evidence, `projectHighlights[${index}].evidence`, 180);
    if (!name?.trim() || !evidence?.trim()) {
      throw new Error("Each project highlight needs a project name and evidence from a conversation.");
    }
    return { name, evidence };
  });
}

export function parseWrappedSummary(input: string): WrappedStats {
  const cleanInput = input.trim()
    .replace(/^\uFEFF/, "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let value: unknown;
  try {
    value = JSON.parse(cleanInput);
  } catch {
    throw new Error("That isn't valid JSON yet. Ask your assistant to return only the JSON object, without markdown fences.");
  }
  if (!summaryRecord(value) || value.format !== "ai-wrapped-summary-v1") {
    throw new Error("This response isn't an AI Wrapped summary. Copy the complete JSON object returned by the prompt.");
  }

  const codingPercent = value.codingPercent;
  if (codingPercent !== null && codingPercent !== undefined &&
      (typeof codingPercent !== "number" || !Number.isFinite(codingPercent) || codingPercent < 0 || codingPercent > 100)) {
    throw new Error('The AI summary has an invalid "codingPercent" value. Ask it to use a percentage from 0 to 100 or null.');
  }
  const activeTime = value.activeTime;
  if (activeTime !== null && activeTime !== undefined &&
      !["Morning", "Afternoon", "Evening", "Late night"].includes(String(activeTime))) {
    throw new Error('The AI summary has an invalid "activeTime" value. Ask it to use one of the values in the prompt or null.');
  }
  const coverage = value.coverage;
  if (coverage !== null && coverage !== undefined && !["full", "partial", "unknown"].includes(String(coverage))) {
    throw new Error('The AI summary has an invalid "coverage" value. Ask it to use "full", "partial", or "unknown".');
  }
  const provider = summaryText(value.provider, "provider", 40);
  const allowedProviders = ["ChatGPT", "Gemini", "Claude", "Coding AI", "General AI"];
  const parsedCoverage = coverage === "full" || coverage === "partial" || coverage === "unknown" ? coverage : "unknown";
  const summarizedLanguages = summaryItems(value.languages, "languages");
  const summarizedTechnologies = summaryItems(value.technologies, "technologies");
  const parsedLanguages = new Map<string, CountedInsight>();
  for (const item of [...summarizedLanguages, ...summarizedTechnologies]) {
    const language = programmingLanguageNames.get(item.name.trim().toLowerCase());
    if (language && !parsedLanguages.has(language)) parsedLanguages.set(language, { ...item, name: language });
  }
  return {
    conversations: summaryCount(value.conversations, "conversations"),
    messages: summaryCount(value.messages, "messages"),
    userMessages: summaryCount(value.userMessages, "userMessages"),
    year: summaryText(value.year, "year", 40) ?? "Your AI era",
    topics: summaryItems(value.topics, "topics"),
    months: summaryItems(value.months, "months"),
    activeMonth: summaryText(value.activeMonth, "activeMonth", 20),
    activeTime: typeof activeTime === "string" ? activeTime : null,
    longest: summaryCount(value.longest, "longest"),
    longestTitle: summaryText(value.longestTitle, "longestTitle", 160),
    languages: [...parsedLanguages.values()],
    technologies: summarizedTechnologies.filter((technology) =>
      !programmingLanguageNames.has(technology.name.trim().toLowerCase())),
    questionTypes: summaryItems(value.questionTypes, "questionTypes"),
    codingPercent: typeof codingPercent === "number" ? codingPercent : null,
    topPrompt: summaryText(value.topPrompt, "topPrompt", 280),
    averageMessages: summaryCount(value.averageMessages, "averageMessages"),
    analysisSource: "ai-summary",
    coverage: parsedCoverage,
    provider: provider && allowedProviders.includes(provider) ? provider : undefined,
    yearSummary: summaryText(value.yearSummary, "yearSummary", 360),
    archetype: summaryText(value.archetype, "archetype", 80),
    archetypeEvidence: summaryText(value.archetypeEvidence, "archetypeEvidence", 180),
    award: summaryText(value.award, "award", 80),
    awardReason: summaryText(value.awardReason, "awardReason", 180),
    projectHighlights: summaryProjects(value.projectHighlights),
    roast: summaryText(value.roast, "roast", 180),
  };
}

export function getTopicKeywordCount(text: string): number {
  return Object.values(topicKeywords).flat().filter((word) => new RegExp(`\\b${word}\\b`, "i").test(text)).length;
}
