import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const TEMPLATE_FILE_NAME = "Client Check-In Call MoM for Automation.docx";

function getRequiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getPublicS3Url({ bucket, region, key }) {
  return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
}

function getTemplatePath() {
  const preferred = path.resolve(process.cwd(), "templates", TEMPLATE_FILE_NAME);
  const fallback = path.resolve(process.cwd(), "..", TEMPLATE_FILE_NAME);
  return { preferred, fallback };
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    return JSON.parse(req.body);
  }
  return req.body;
}

function sanitizeTemplateData(value) {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(sanitizeTemplateData);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        sanitizeTemplateData(nestedValue),
      ])
    );
  }
  return value;
}

function buildS3Key(fileNamePrefix) {
  const dateFolder = new Date().toISOString().slice(0, 10);
  const safePrefix = String(fileNamePrefix || "client-checkin-mom")
    .trim()
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .replace(/-+/g, "-");
  return `documents/goteam/mom/${dateFolder}/${safePrefix}-${randomUUID()}.docx`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const AWS_ACCESS_KEY_ID = getRequiredEnv("AWS_ACCESS_KEY_ID");
    const AWS_SECRET_ACCESS_KEY = getRequiredEnv("AWS_SECRET_ACCESS_KEY");
    const AWS_REGION = getRequiredEnv("AWS_REGION");
    const S3_BUCKET_NAME = getRequiredEnv("S3_BUCKET_NAME");

    const body = parseBody(req);
    const rawTemplateData = body.templateData ?? {};
    const fileNamePrefix = body.fileNamePrefix ?? "client-checkin-mom";

    if (typeof rawTemplateData !== "object" || Array.isArray(rawTemplateData)) {
      return res.status(400).json({
        error: "Invalid request body. 'templateData' object is required.",
      });
    }
    const templateData = sanitizeTemplateData(rawTemplateData);

    const { preferred, fallback } = getTemplatePath();
    let templateBuffer;
    try {
      templateBuffer = await fs.readFile(preferred);
    } catch {
      templateBuffer = await fs.readFile(fallback);
    }

    const zip = new PizZip(templateBuffer.toString("binary"));
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter() {
        return "";
      },
    });

    try {
      doc.render(templateData);
    } catch (renderError) {
      return res.status(400).json({
        error: "Template rendering failed. Check placeholder names and loop data.",
        details: renderError.message,
      });
    }

    const outputBuffer = doc.getZip().generate({ type: "nodebuffer" });
    const s3Key = buildS3Key(fileNamePrefix);

    console.info(`Uploading to S3 - Bucket: ${S3_BUCKET_NAME}, Key: ${s3Key}`);

    const s3Client = new S3Client({
      region: AWS_REGION,
      credentials: {
        accessKeyId: AWS_ACCESS_KEY_ID,
        secretAccessKey: AWS_SECRET_ACCESS_KEY,
      },
    });

    await s3Client.send(
      new PutObjectCommand({
        Bucket: S3_BUCKET_NAME,
        Key: s3Key,
        Body: outputBuffer,
        ContentType: DOCX_MIME,
        ContentDisposition: "inline",
        ACL: "public-read",
      })
    );

    console.info(`File uploaded to S3 successfully: ${s3Key}`);

    const publicUrl = getPublicS3Url({
      bucket: S3_BUCKET_NAME,
      region: AWS_REGION,
      key: s3Key,
    });
    console.info(`Generated public URL: ${publicUrl}`);

    return res.status(200).json({
      success: true,
      s3Key,
      url: publicUrl,
    });
  } catch (error) {
    console.error("Failed to generate/upload MoM document", error);
    return res.status(500).json({
      error: "Failed to generate/upload MoM document",
      details: error.message,
    });
  }
}
