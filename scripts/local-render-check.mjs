import fs from "node:fs/promises";
import path from "node:path";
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
const outputPath = path.resolve(process.cwd(), "output", "local-check-output.docx");

async function main() {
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
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, outputBuffer);
  console.log(`Local render check complete: ${outputPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
