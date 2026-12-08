import { artworkDate } from "@/modules/artwork/domain/copy";
import { expect, it } from "vitest";
import { fileMetadata, httpsLink, safeFileName } from "@/modules/artwork/domain/policy";
it("bounds file metadata without excluding print formats and accepts HTTPS links only", () => {
  for (const extension of ["pdf", "ai", "psd", "tif", "jpg", "zip"])
    expect(
      fileMetadata({ fileName: `synthetic.${extension}`, sizeBytes: 40 * 1048576 }, 50 * 1048576),
    ).not.toBeNull();
  expect(fileMetadata({ fileName: "big.pdf", sizeBytes: 51 * 1048576 }, 50 * 1048576)).toBeNull();
  expect(fileMetadata({ fileName: "Synthetic (v2).pdf", sizeBytes: 100 }, 1000)?.fileName).toBe(
    "Synthetic (v2).pdf",
  );
  expect(safeFileName("../../synthetic.pdf")).not.toContain("/");
  for (const url of [
    "http://example.invalid",
    "javascript:alert(1)",
    "https://user:pass@example.invalid",
  ])
    expect(httpsLink(url)).toBeNull();
  expect(httpsLink("https://example.invalid/artwork")).toBe("https://example.invalid/artwork");
});

it("renders stable Taipei dates across midnight", () =>
  expect(artworkDate("2026-12-07T17:02:00Z")).toBe("2026/12/08 01:02"));
