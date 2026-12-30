import { readFile, writeFile } from "node:fs/promises";
const html = await readFile(new URL("../main.html", import.meta.url), "utf8");
const line = html.split(/\r?\n/).find(s => s.startsWith("const R="));
if (!line) throw new Error("Notes not found in main.html");
const notes = JSON.parse(line.slice(8).split(".split(")[0]).split("|");
if (notes.length !== 55) throw new Error("Expected 55 notes");
const file = new URL("./worker.mjs", import.meta.url);
const source = await readFile(file, "utf8");
await writeFile(file, source.replace(/^const NOTES = .*;$/m, "const NOTES = " + JSON.stringify(notes) + ";"));

