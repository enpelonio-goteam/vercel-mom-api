/**
 * Local test: render MoM from sample-request.json (no Vercel, no S3).
 * Run: npm run test:local
 */
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import sampleRequest from "../sample-request.json" with { type: "json" };

const preferredTemplatePath = path.resolve(
  process.cwd(),
  "templates",
  "Client Check-In Call MoM for Automation.docx"
);
const fallbackTemplatePath = path.resolve(
  process.cwd(),
  "..",
  "Client Check-In Call MoM for Automation.docx"
);
const outputDir = path.resolve(process.cwd(), "output");
const stableOutputPath = path.join(outputDir, "local-check-output.docx");

let templateBuffer;
try {
  templateBuffer = await fs.readFile(preferredTemplatePath);
} catch {
  templateBuffer = await fs.readFile(fallbackTemplatePath);
}

const zip = new PizZip(templateBuffer.toString("binary"));
const doc = new Docxtemplater(zip, {
  paragraphLoop: true,
  linebreaks: true,
});

doc.render(sampleRequest.templateData);

const outputBuffer = doc.getZip().generate({ type: "nodebuffer" });
await fs.mkdir(outputDir, { recursive: true });

let outputPath = stableOutputPath;
try {
  await fs.writeFile(stableOutputPath, outputBuffer);
} catch (err) {
  if (err?.code === "EBUSY") {
    outputPath = path.join(
      outputDir,
      `local-check-${Date.now()}-${process.pid}.docx`
    );
    await fs.writeFile(outputPath, outputBuffer);
    console.log(
      "Note: local-check-output.docx is open elsewhere — wrote to a new file instead."
    );
  } else {
    throw err;
  }
}

const stat = await fs.stat(outputPath);
assert.ok(stat.size > 1000, "Output .docx should be non-trivial size");

const outXml = new PizZip(outputBuffer.toString("binary"))
  .file("word/document.xml")
  ?.asText();
assert.ok(outXml, "document.xml present");

const d = sampleRequest.templateData;
assert.match(outXml, new RegExp(escapeRegex(d.purpose)));
assert.match(outXml, new RegExp(escapeRegex(d.next_date)));
assert.match(outXml, new RegExp(escapeRegex(d.next_loc)));
assert.match(outXml, new RegExp(escapeRegex(d.facilitator)));

console.log("Local test OK:", outputPath);
console.log("  Open the file in Word to visually confirm tables and Next Meeting.");

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
