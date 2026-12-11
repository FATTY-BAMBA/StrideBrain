import type { Locale } from "@/modules/localization/config";

const en = {
  title: "StrideBrain controlled preview",
  description: "Explore everyday project work with a fictional company’s knowledge and experience.",
  invitation: "Invitation code",
  person: "Person",
  horizon: "Horizon Atelier",
  printShop: "Chengguang Digital Print",
  printOwner: "Lin Yating — Owner",
  printStaff: "Wu Zhihao — Project manager",
  owner: "Alex Chen — Owner",
  projectManager: "Mei Lin — Project manager",
  finance: "Iris Huang — Finance",
  viewer: "Kai Wu — Viewer",
  enter: "Enter StrideBrain",
  leave: "Leave demo",
  failure: "We couldn’t complete that request. Please try again shortly or contact your host.",
  unavailable: "This preview is not available right now. Please contact your host.",
  session: "Demo session",
  sessionDescription:
    "Leave the demo when you’re finished. You can return using your invitation code.",
};
const zhTW: typeof en = {
  title: "StrideBrain 受邀體驗",
  description: "透過虛構公司的知識與經驗，探索更輕鬆的日常專案工作方式。",
  invitation: "邀請碼",
  person: "體驗人員",
  horizon: "禾序空間設計",
  printShop: "澄光數位印刷",
  printOwner: "林雅婷 — 管理員",
  printStaff: "吳志豪 — 專案經理",
  owner: "陳柏宇 — 管理員",
  projectManager: "林美玲 — 專案經理",
  finance: "黃怡君 — 財務",
  viewer: "吳凱 — 檢視者",
  enter: "進入 StrideBrain",
  leave: "離開體驗",
  failure: "目前無法完成這項操作。請稍後再試，或聯絡邀請您的人。",
  unavailable: "目前無法進入體驗。請聯絡邀請您的人。",
  session: "體驗登入狀態",
  sessionDescription: "體驗結束後，請登出。您可以使用邀請碼再次進入。",
};
export function previewSessionCopy(locale: Locale) {
  return locale === "en" ? en : zhTW;
}
