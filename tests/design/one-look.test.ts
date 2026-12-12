// @vitest-environment jsdom
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/ui/page-header";
import { TabHeaderProvider } from "@/components/ui/page-header-slots";
import { Table, NameCell } from "@/components/ui/table";
import { RowList, RecordRow } from "@/components/ui/row-list";
import { FactsList } from "@/components/ui/facts-list";
import styles from "@/components/ui/ui.module.css";
const render = (node: Parameters<typeof renderToStaticMarkup>[0]) => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(node);
  return host;
};
it("keeps the record h1 outside the tab body and tab titles/actions inside it", () => {
  const host = render(
    h(
      "div",
      {},
      h(PageHeader, {
        context: h("a", { href: "/en/projects" }, "Orders"),
        title: "Business cards",
        actionRow: true,
        actions: h("button", {}, "Ask about this order"),
      }),
      h("nav", {}, "Order tabs"),
      h(TabHeaderProvider, {
        children: h(PageHeader, {
          context: "Old context",
          title: "Quote",
          actions: h("button", {}, "Save"),
        }),
      }),
    ),
  );
  expect(host.querySelectorAll("h1")).toHaveLength(1);
  expect(host.querySelector("h1")?.textContent).toBe("Business cards");
  expect(host.querySelector("h2")?.textContent).toBe("Quote");
  expect(host.querySelector("header button")?.textContent).toBe("Ask about this order");
  expect(host.querySelector("header + nav")?.textContent).toBe("Order tabs");
  expect(host.querySelector("header a")?.getAttribute("href")).toBe("/en/projects");
  expect(host.textContent).not.toContain("Old context");
  expect(host.querySelector("nav + header button")?.textContent).toBe("Save");
});
it("shares the flat sheet and preserves semantic table links and secondary controls", () => {
  const host = render(
    h(Panel, {
      children: h(Table, {
        caption: "Orders",
        headings: [{ label: "Order" }, { label: "Action" }],
        children: h(
          "tr",
          {},
          h(NameCell, { children: h("a", { href: "/en/projects/J" }, "Business cards") }),
          h("td", {}, h("button", {}, "Change stage")),
        ),
      }),
    }),
  );
  expect(host.querySelectorAll(`.${styles.panel}`)).toHaveLength(2);
  expect(host.querySelectorAll("tbody a")).toHaveLength(1);
  expect(host.querySelectorAll("tbody button")).toHaveLength(1);
  expect([...host.querySelectorAll("tbody a, tbody button")].map((n) => n.textContent)).toEqual([
    "Business cards",
    "Change stage",
  ]);
  const list = render(
    h(RowList, {
      children: h(RecordRow, {
        name: h("a", { href: "/en/projects/J" }, "Business cards"),
        children: "Ready",
      }),
    }),
  );
  expect(list.querySelector("ul")?.classList.contains(styles.panel!)).toBe(true);
});
it("keeps numeric and text facts in the same value column with tabular figures", () => {
  const host = render(
    h(FactsList, {
      rows: [
        { key: "place", label: "Location", value: "Taipei" },
        { key: "area", label: "Area", value: "641 m²", numeric: true },
      ],
    }),
  );
  expect([...host.querySelectorAll("dd")].map((n) => n.textContent)).toEqual(["Taipei", "641 m²"]);
  const css = readFileSync("src/components/ui/ui.module.css", "utf8");
  expect(css).toMatch(
    /\.facts \.numeric\s*\{[^}]*text-align: left;[^}]*font-variant-numeric: tabular-nums;/,
  );
  expect(css).toMatch(/\.nameCell a::after[\s\S]*?position: absolute;[\s\S]*?inset: 0;/);
});
