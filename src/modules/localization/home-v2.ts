import type { Locale } from "./config";
const en = {
  attention: "Needs attention",
  placeholderQuote: "Ask about jobs, quotes or past prices",
  placeholderProgress: "Ask about job progress and stages",
  turnIntoJob: "Turn into a new job",
  try: "Try:",
  examples: "Example questions",
  clear: "Clear conversation",
  stage: "Which jobs are in the {stage} stage?",
  finding: "How does the quote for {job} differ from past jobs?",
  awaiting: "Which quotes are still awaiting the client?",
  lessons: "Were actual costs above or below the quotes on closed jobs?",
};
const zh: typeof en = {
  attention: "需要留意",
  placeholderQuote: "問問專案、報價，或以前的價格",
  placeholderProgress: "問問專案的進度與階段",
  turnIntoJob: "轉成新專案",
  try: "試試看：",
  examples: "範例問題",
  clear: "清除對話",
  stage: "哪些專案在{stage}階段？",
  finding: "{job} 的報價和過往專案差在哪裡？",
  awaiting: "哪些報價還在等客戶回覆？",
  lessons: "結案專案的實際成本比報價高還是低？",
};
export const homeV2Copy = (locale: Locale) => (locale === "zh-TW" ? zh : en);
export function homeItemCount(count: number, locale: Locale): string {
  return locale === "zh-TW" ? `${count} 項` : `${count} ${count === 1 ? "item" : "items"}`;
}
export function homeContext(today: string, count: number, locale: Locale): string {
  const value = new Date(`${today}T00:00:00Z`);
  const parts = new Intl.DateTimeFormat(locale === "zh-TW" ? "zh-TW" : "en-GB", {
    timeZone: "UTC",
    month: locale === "zh-TW" ? "numeric" : "long",
    day: "numeric",
    weekday: locale === "zh-TW" ? "short" : "long",
  }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value;
  const date =
    locale === "zh-TW"
      ? `${part("month")} 月 ${part("day")} 日 ${part("weekday")}`
      : `${part("weekday")} ${part("day")} ${part("month")}`;
  return !count
    ? date
    : `${date} · ${locale === "zh-TW" ? `${count} 件事等您決定` : `${count} ${count === 1 ? "thing needs" : "things need"} your decision`}`;
}
