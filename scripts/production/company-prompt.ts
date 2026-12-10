import { CompanyCreateError } from "../../src/modules/organizations/domain/company-refusal.ts";
import type { ReadStream, WriteStream } from "node:tty";
/** Raw input keeps email hidden; visible fields redraw safely, including Unicode/backspace. */
export function privatePrompt(
  input: ReadStream,
  output: WriteStream,
  label: string,
  max = 254,
  hidden = true,
): Promise<string> {
  if (!input.isTTY || !output.isTTY || !input.setRawMode)
    return Promise.reject(new CompanyCreateError("REFUSED_MODE"));
  return new Promise((resolve, reject) => {
    let value = "";
    const oldRaw = input.isRaw;
    const finish = (result?: string) => {
      input.off("data", data);
      input.off("end", end);
      input.off("error", end);
      input.setRawMode(oldRaw);
      input.pause();
      output.write("\n");
      if (result === undefined) reject(new CompanyCreateError("REFUSED_INPUT"));
      else resolve(result);
    };
    const end = () => finish();
    const redraw = () => {
      if (!hidden) output.write(`\r\x1b[2K${label}${value}`);
    };
    const data = (chunk: string) => {
      for (const c of chunk) {
        if (c === "\u0003" || c === "\u0004") return finish();
        if (c === "\r" || c === "\n") return finish(value);
        if (c === "\u007f" || c === "\b") {
          value = Array.from(value).slice(0, -1).join("");
          redraw();
          continue;
        }
        if (/[\x00-\x1f\x7f]/.test(c) || value.length + c.length > max) return finish();
        value += c;
        redraw();
      }
    };
    output.write(label);
    input.setEncoding("utf8");
    input.setRawMode(true);
    input.on("data", data);
    input.once("end", end);
    input.once("error", end);
    input.resume();
  });
}
