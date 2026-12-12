# Research Career Portal

Independent static academic career workspace. Luka-inspired Morandi palette, Times New Roman/Songti typography, bilingual interface and light/dark mode. No runtime dependence on the personal website.

**Expected Pages URL:** https://finneasy.github.io/research-career-portal/

Public: Dashboard, Opportunities, Calendar, Activity. Private after Supabase setup: applications (Kanban + table), preferences, saved jobs, contacts, tasks, materials, private activity, cloud persistence and JSON backup/import. No demo records. Public data includes official listings and verification dates. Match score is a weighted preference match, not admission probability.

- [Setup and privacy guide](docs/setup.md)
- [ChatGPT integration and scheduled task prompt](docs/chatgpt-integration.md)
- [Database setup SQL](supabase/schema.sql)
- [Public data schema](data/jobs.schema.json)

Testing: python scripts/validate.py; node tests/core.test.cjs; node --check app.js. GitHub Actions checks and deploys static assets. Supabase provisioning and end-to-end private access tests require the owner's project and account. Gmail automation and direct private ChatGPT connector are not enabled; manual evidence entry is implemented. No paid API required. Never commit private records, tokens, credentials or materials.

Private reviewed patches and CI PostgreSQL RLS checks are included; live Supabase project authorization remains required.
