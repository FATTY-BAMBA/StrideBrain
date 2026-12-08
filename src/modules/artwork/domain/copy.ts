import type { Locale } from "@/modules/localization/config";
export function artworkCopy(locale: Locale) {
  return locale === "zh-TW"
    ? {
        title: "稿件版本",
        ticket: "生產票券",
        upload: "上傳檔案",
        link: "新增外部連結",
        name: "檔案名稱",
        url: "HTTPS 連結",
        pending: "待確認",
        view: "檢視／下載",
        unapprove: "取消確認",
        remove: "移除檔案",
        reason: "取消原因",
        cancel: "取消",
        resume: "繼續上傳",
        print: "列印",
        external: "外部連結：內容可能被修改",
        incomplete: "上傳尚未完成，尚未建立版本。",
        failed: "無法完成，請重試。",
        removed: "檔案已移除",
        removing: "檔案移除中",
        noFile: "尚未確認印刷檔案",
        artwork: "稿件",
        production: "生產",
        size: "每個檔案上限 {n} MB",
        confirm: "確認取消",
        close: "返回",
        productionWarning: "此訂單已在{stage}，取消後票券將顯示{blocked}",
        client: "客戶",
        approvedBy: "確認人",
        uploadedBy: "上傳人",
        empty: "尚無稿件版本",
        saved: "已儲存",
        choose: "選擇檔案",
      }
    : {
        title: "Artwork versions",
        ticket: "Production ticket",
        upload: "Upload file",
        link: "Add external link",
        name: "File name",
        url: "HTTPS link",
        pending: "Awaiting approval",
        view: "View / download",
        unapprove: "Remove approval",
        remove: "Remove file",
        reason: "Reason",
        cancel: "Cancel",
        resume: "Resume upload",
        print: "Print",
        external: "External link: contents may change",
        incomplete: "Upload incomplete. No version has been created.",
        failed: "Could not complete. Try again.",
        removed: "File removed",
        removing: "File removal pending",
        noFile: "No approved artwork",
        artwork: "Artwork",
        production: "Production",
        size: "Maximum {n} MB per file",
        confirm: "Confirm removal",
        close: "Back",
        productionWarning:
          "This order is already in {stage}. Removing approval will show {blocked} on the ticket.",
        client: "Client",
        approvedBy: "Approved by",
        uploadedBy: "Uploaded by",
        empty: "No artwork versions",
        saved: "Saved",
        choose: "Choose file",
      };
}

/** Explicit Taipei parts avoid Node/browser ICU whitespace differences during hydration. */
export function artworkDate(value: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}/${part("month")}/${part("day")} ${part("hour")}:${part("minute")}`;
}
