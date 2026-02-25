# Vercel MoM API (Docx + S3)

This folder is a standalone Vercel API that:

1. Accepts table/scalar data in JSON
2. Renders `Client Check-In Call MoM for Automation.docx` with `docxtemplater`
3. Uploads the generated `.docx` to S3
4. Returns the public URL

## Required Environment Variables

Use these exact variable names:

- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`
- `S3_BUCKET_NAME`

You can copy `.env.example` and fill in values for local testing.

## Folder Setup

1. Place your Word template at:
   - `templates/Client Check-In Call MoM for Automation.docx`
2. Install dependencies:
   - `npm install`

## Local Render Check (No S3)

This verifies template rendering only:

- `npm run check:render`

Output file:

- `output/local-check-output.docx`

## Run Locally as API

- `npm run dev`

Endpoint:

- `POST /api/generate-mom`

## Request Body

See `sample-request.json` for a full payload. Shape:

```json
{
  "fileNamePrefix": "client-checkin-mom",
  "templateData": {
    "purpose": "Weekly Client Check-in",
    "date": "2026-02-25",
    "place": "Google Meet",
    "start": "9:00 AM",
    "end": "10:00 AM",
    "attendees": [
      { "name": "Ervin", "company": "GoTeam", "emailAddress": "ervin@goteam.com" }
    ],
    "agenda": [
      { "count": "1", "topic": "Status update", "owner": "Ervin" }
    ],
    "discussions": [
      { "count": "1", "topic": "Decision notes" }
    ],
    "actionItems": [
      { "count": "1", "action": "Finalize report", "owner": "Ervin", "dueDate": "2026-03-01" }
    ]
  }
}
```

## cURL Example

```bash
curl -X POST "http://localhost:3000/api/generate-mom" \
  -H "Content-Type: application/json" \
  -d @sample-request.json
```

Success response:

```json
{
  "success": true,
  "s3Key": "documents/goteam/mom/2026-02-25/client-checkin-mom-<uuid>.docx",
  "url": "https://<bucket>.s3.<region>.amazonaws.com/documents/goteam/mom/2026-02-25/client-checkin-mom-<uuid>.docx"
}
```

## Deploy to Vercel

Deploy this folder as the project root in Vercel and add the four environment variables in Project Settings.

The API uses:

- `ContentType`: DOCX mime type
- `ContentDisposition`: `inline`
- `ACL`: `public-read`
