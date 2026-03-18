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

## Local testing (no Vercel, no S3)

From the `vercel-mom-api` folder:

1. Put `Client Check-In Call MoM for Automation.docx` in `templates/`, **or** keep it in the parent project folder (fallback path).
2. Edit `sample-request.json` as needed.
3. Run:

```bash
npm install
npm run test:local
```

`test:local` renders `sample-request.json` into `output/local-check-output.docx` and checks that key fields (purpose, facilitator, next meeting, etc.) appear in the document.

Simpler render-only (no assertions):

- `npm run check:render`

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
    "date": "25 February, 2026",
    "place": "Google Meet",
    "start": "9:00 AM",
    "end": "10:00 AM",
    "facilitator": "Ervin Pelonio",
    "next_date": "4 March, 2026",
    "next_time": "9:00 AM – 10:00 AM",
    "next_loc": "Google Meet",
    "next_objective": "Review action items and March release readiness",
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
      { "count": "1", "action": "Finalize report", "owner": "Ervin", "dueDate": "1 March, 2026" }
    ]
  }
}
```

**Next meeting:** use `next_date`, `next_time`, `next_loc`, and optionally `next_objective` (Word: `{next_date}`, `{next_time}`, `{next_loc}`, `{next_objective}`). Keys must match your template tags exactly. Extra JSON keys are ignored if the tag is not in the doc; missing values for tags that exist will cause render errors.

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
