# Florida Wills & Estate Planning

Website for floridawillsandestateplanning.com, a flat fee estate planning practice of MRN Law.

- `public/` holds the pages (plain HTML and CSS). Edit `public/index.html` to change text, packages or prices.
- `server.js` serves the pages and receives the inquiry form at `/api/inquiry`, then emails it to `INQUIRY_TO`.
- `render.yaml` deploys it to Render as a Node web service. Pushing to `main` redeploys automatically.

## Inquiry email settings (Render > Environment)

| Variable | What it is |
|---|---|
| `INQUIRY_TO` | Address that receives inquiries |
| `SMTP_HOST`, `SMTP_PORT` | Mail server, e.g. smtp.gmail.com and 587 |
| `SMTP_USER`, `SMTP_PASS` | Mail account and app password |
| `MAIL_FROM` | Sender address (defaults to SMTP_USER) |

Every inquiry is also written to the Render log as a backup.

## Run locally

    npm install && npm start   # http://localhost:3000
