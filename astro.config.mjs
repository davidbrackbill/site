import { defineConfig } from "astro/config";

const wrapCodeLinesInSpans = (node) => {
  if (node.tagName === "code" && node.children?.length) {
    const lines = node.children
      .map((child) => child.value ?? "")
      .join("")
      .replace(/\n$/, "")
      .split("\n");
    node.children = lines.map((line) => ({
      type: "element",
      tagName: "span",
      properties: { className: ["line"] },
      children: [{ type: "text", value: line === "" ? "\n" : line }],
    }));
    return;
  }
  node.children?.forEach(wrapCodeLinesInSpans);
};

const rehypeCodeLines = () => wrapCodeLinesInSpans;

export default defineConfig({
  markdown: { syntaxHighlight: false, rehypePlugins: [rehypeCodeLines] },
  build: { format: "file", inlineStylesheets: "always" },
});
