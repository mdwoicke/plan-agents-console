# What the four files contain

`scripts/build_alerts.py` builds all of them. Do not build or edit them by hand. Use this page to answer questions about the files.

## Workbook: `plan-alerts-<date>.xlsx`

| Sheet | Contents |
|---|---|
| Summary | The export used, the run date, total overdue and in-progress tasks, messages to send, rows to check, and the rules as applied |
| One per workstream | Bucket, Row, Task, Section, Owner, Start, End, Complete, Due. Overdue first, longest overdue at the top; then in progress, earliest end date first |
| Send list | For people to review. One row per workstream: whether a message is needed, addresses, names, people with no address, who is copied, subject, counts, the message text and the short chat text |
| Exceptions | Rows that could not be checked cleanly and how each was treated, and any workstream section that was not found in the plan |
| Other sections | Plan sections with overdue or in-progress tasks that belong to no workstream in this run. Present only when there are any |

## Messages: `plan-alerts-<date>-messages.html`

Opens in a browser. For each workstream: the subject, the recipients, who is copied, the message with an overdue table and an in-progress table, and a short version for a Teams chat. The user copies each message into an email. The tables are built to paste into an email as tables; if one does not, the Send list sheet holds the same message as plain text.

## Send list: `plan-alerts-<date>-send-list.json`

Read by whatever sends the emails (the email flow, or the agent where its instructions allow sending), not by people. One entry per workstream under `messages`: `workstream`, `send` (a message is needed), `can_send` (a message is needed and at least one address is known), `to` and `cc` (addresses separated by semicolons), `to_names`, `no_address_for`, `subject`, `overdue`, `in_progress`, `body_html` (the formatted email), `body_text` (the same message as plain text) and `chat_message`. Where the user's organisation has set up the email flow, saving this file in the send folder is what sends the emails. The agent sends nothing unless its instructions say it may, and then only as they describe.

## Summary: `plan-alerts-<date>-summary.docx`

For the project management team: counts by workstream, the overdue and in-progress tasks for each workstream (the first 25 of each), the rows to check in the plan, and sections outside the listed workstreams.
