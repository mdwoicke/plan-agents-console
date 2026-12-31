# Requirements to Jira Stories: user guide

Turns a requirements spreadsheet into a draft set of Jira stories, each one traced back to the requirement it came from.  
For: Product owners, business analysts, project managers and development leads who prepare stories for a grooming session.  
AGT-02, issued 31 December 2026, version 1

## 1. What it does

This agent reads your requirements spreadsheet and drafts a Jira hierarchy for one requirement area at a time. The hierarchy runs from the initiative, to the parent epic, to the epic, to the stories.

You give it a folder link or attached files, and the number or name of the requirement area. It shows you what it found, asks for anything missing, and shows you which spreadsheet columns it will use before it drafts.

You get back three files: an Excel workbook, a CSV upload file for Jira, and a Word review report. All three are built from the same set of stories, so they match each other when you receive them.

The result is a first draft. A product owner must review the stories, answer the open questions and confirm each proposed split before anything is loaded into Jira.

**Use it when**

- You have a requirements spreadsheet and need draft stories for one requirement area.
- You want a first draft ready before a grooming session.
- You need to show which requirement each story came from, and which requirements have no story.
- You want a file laid out for the Jira import screen.
- You already have stories written by hand and want them placed in the same hierarchy and upload layout.
- You want to see how one requirement could be broken into stories before you ask for any files.

**It is not for**

- It does not load anything into Jira, and it cannot read what is already in Jira.
- It does not replace the grooming session or the product owner's decisions.
- It does not draft stories without a requirements spreadsheet.
- It does not invent missing limits, dates, owners or systems. It raises an open question instead.
- It does not add QA or UAT subtasks.

## 2. Before you start

| You need | Detail |
|---|---|
| Access to the agent | Your administrator creates the agent in Microsoft 365 Copilot and shares it with you. The setup steps are in a separate setup sheet. |
| Code interpreter turned on | An administrator must turn this on for the agent. The agent needs it to read the spreadsheet and build the files. |
| SharePoint and OneDrive turned on | An administrator must turn this on so the agent can open your folder. It should not be limited to one site or folder, because the agent also looks elsewhere for missing documents and asks before it uses them. |
| Requirements spreadsheet | Have it ready as an Excel or CSV file, in a folder or as an attachment. This is the only document the agent cannot work without. |
| Requirement area | Know the number or name of the area you want, for example 2.1. If you are not sure, the agent can list the areas with their row counts. |
| Supporting documents | Put any hierarchy example, requirement trace, story template, Jira upload layout, process flows and existing stories in the same folder. Save a PDF copy of any Visio file. |

## 3. What to give it

| Document | What it is used for | File types | Needed | Tips |
|---|---|---|---|---|
| Requirements spreadsheet | The list of requirements, one row for each, with the requirement text and columns for the capability, area or number. | Excel (.xlsx) or CSV | Required | Filters and hidden columns can stay as they are. The agent reads every row and column. |
| Hierarchy example | A worked example of one requirement area that shows which spreadsheet column supplies each level. | Excel, Word or PDF | Optional | Without it, the agent proposes which columns to use and waits for you to confirm. |
| Requirement trace | The source, the reference and the original requirement for each row, and whether it is new or existing. | Excel | Optional | Without it, the trace columns for source, reference and new or existing are left empty. |
| Story template | The list of fields your team expects in a story. | Excel, CSV or Word | Optional | Extra fields in your template become extra columns on the Stories tab. |
| Jira upload layout | The column names and issue type names your Jira import expects. | Excel, CSV or Word | Optional | Without it, the upload file uses a default set of columns. |
| Process flows | The flow of steps between people and systems for the area. | Excel, Word, PDF or Visio | Optional | Save a PDF copy of any Visio file. Without a flow, stories are split from the requirement text alone. |
| Stories already written by hand | Existing stories, with a title and description, that you want carried over. | Excel, Word or PDF | Optional | The agent keeps the writer's own words and marks these stories as existing. |

## 4. How to run it, step by step

1. **Gather your documents.** Put the requirements spreadsheet and any supporting documents in one SharePoint or OneDrive folder, or have them ready to attach. You can add more files at any point.

2. **Ask for the stories.** Open the agent in Copilot, name one requirement area, and give the folder link or attach the files. If you leave out the area, the agent lists the areas it found with their row counts and asks which one you want.

Type this:

```text
Create Jira stories for 2.1 from the documents in this folder: [paste the folder link]
```

3. **Check the list of files.** The agent shows a table of each file, what it is, where it came from and whether it is used. If it finds a likely missing document elsewhere, it gives the name, location and date and waits for your yes, because it may be the wrong version.

Type this:

```text
Yes, use that file.
```

4. **Supply or skip missing documents.** The agent asks once, in one message, for everything still missing, and says what the draft loses without it. Add the file, attach it, or tell the agent to carry on. It cannot carry on without the requirements spreadsheet.

Type this:

```text
continue without
```

5. **Confirm the columns and rows.** The agent shows the sheet it will use, how many rows are in scope, and which column supplies each level. If it proposed the columns itself, it waits for you to confirm. Correct anything that is wrong now, because the whole draft depends on it.

Type this:

```text
The columns are correct. Please go ahead.
```

6. **Answer the subtasks question.** The agent asks once whether you want subtasks. The default is no. If you say yes, they are listed separately as proposals.

Type this:

```text
No subtasks.
```

7. **Download the three files.** The agent replies with a download link for each file and a short summary. The summary gives the counts, the documents that were missing, and whether the upload file uses the default columns. Save all three files.

8. **Send answers back.** When you have answers to the open questions, or another document, give them to the agent and it builds the files again. Story IDs and question IDs that already exist stay the same.

Type this:

```text
The answer to Q-01 is [your answer]. Please update the stories and build the files again.
```

## 5. What you get back

### `<short-name>-jira-stories.xlsx` (Excel)

The full working draft, with every story, its source requirement and what is still open.

| Part | What it shows |
|---|---|
| Summary | The scope, the sources, the draft status, and counts of epics, stories, proposed splits, rows with no story, open questions and missing documents. |
| Hierarchy | One row for each story, with its parent initiative, parent epic, epic, story ID and title. |
| Stories | Each story in full: description, acceptance criteria, exceptions, expected outcome, work type, origin, what it depends on, source rows, notes, and an empty Jira key column. Extra fields from your story template also appear here. |
| Requirement trace | One row for each story and source row, with the original requirement text, source, reference, a new or existing flag, the sheet row number and an empty Jira key column. |
| Coverage | Every requirement row in scope, the stories that cover it, a status of Covered or No story, and the reason when there is no story. |
| Jira upload | The same rows as the CSV upload file. |
| Proposed subtasks | Suggested subtasks for each story. This tab appears only when you asked for subtasks and some were proposed. |
| Open questions | Each question with its ID, what it affects, who can answer, and an empty Answer column. This tab appears only when there are open questions. |
| Documents | Each document, how it was used, its status, and the effect on the draft if it was missing or could not be read. |

### `<short-name>-jira-upload.csv` (CSV)

The file for the Jira import screen, to be used only after the review.

| Part | What it shows |
|---|---|
| Row order | One row for each issue: the initiative first, then each parent epic, each epic and each story. Each row has a running number and names its parent by that number. |
| Default columns | Issue ID, Issue Type, Summary, Description, Acceptance Criteria, Parent ID and Labels. If you supplied an upload layout, the file uses your columns instead. |

### `<short-name>-story-review.docx` (Word)

A readable report for the product owner to review the draft.

| Part | What it shows |
|---|---|
| Summary | What was read, the counts, and the review that is needed. |
| Hierarchy | A diagram from the initiative down to the epics. |
| Epic (one section for each epic) | The list of stories in the epic, then each story with its description, acceptance criteria, exceptions, expected outcome, work type, origin and source rows. The heading carries the epic number and name. |
| Proposed splits to confirm | Each story that came from dividing a requirement, with the reason. This section appears only when there are proposed splits. |
| Coverage | How many requirement rows have at least one story, and a list of any rows with none and why. |
| Open questions | Each question, what it affects, who can answer, and space for the answer. This section appears only when there are open questions. |
| Documents | The documents used, and the ones that were missing, with the effect on the draft. |
| Loading into Jira | Short steps for using the upload file after the review. |

## 6. How to read and review the output

- **Start with the counts.** Open the Word report or the Summary tab and look at the counts. Check that the number of requirement rows in scope matches what you expect from your spreadsheet.
- **Look at rows with no story.** On the Coverage tab, filter Status to No story and read the Reason. A row should have no story only because the spreadsheet marks it out of scope, deferred or owned elsewhere, or because it repeats another row. A person decides whether that reason is right.
- **Check the Origin of each story.** Stated means the row describes one piece of work and the story follows it. Proposed split means the agent divided a requirement or took the split from a process flow. Existing story means it was carried over from stories written by hand.
- **Decide on each proposed split.** Read the reason in the Notes column or in the Proposed splits to confirm section. The product owner decides whether to keep the stories separate.
- **Check the Work type.** Development means something must be built or changed. Configuration means set up within an existing product. Upstream means another team or system must deliver it. To be confirmed means the documents do not say, and an open question should be listed.
- **Work through the open questions.** Look for the words To be confirmed followed by an ID such as Q-01 in a story. Find the same ID in Open questions to see what is needed and which role can answer.
- **Compare stories with their source.** Use the Requirement trace tab to read each story next to the original requirement text. The Sheet row number takes you back to the exact row in your spreadsheet.
- **Read the Documents list.** Used means the document fed the draft. Example only means it was used as an example. Not found and Not read mean the draft was made without it, and the last column says what that changed.

## 7. The rules it follows

| Rule | What the agent does |
|---|---|
| Nothing invented | The agent uses only the folder documents, your attachments and files you confirmed. It never makes up requirements, systems, limits, dates, names or identifiers. |
| Exact copies | Requirement numbers, requirement text and source references are copied exactly as they appear. |
| Every row read | The agent reads every row of the sheet, including filtered rows and hidden columns. It never works from a sample. |
| Every row accounted for | Each requirement row in scope ends with at least one story, or with a stated reason why it has none. |
| Ask before using other files | The agent never uses a file from outside your folder or attachments until you say yes. |
| Gaps become questions | When the documents are silent or disagree, the agent records an open question. It does not fill the gap itself. |
| Existing stories are respected | Stories written by hand keep their own words. The agent may add the requirement number to the front of the title, but it never writes acceptance criteria for them. |
| Honest about unread files | The agent never claims to have read a file it could not open. It says so and asks for another copy. |
| No personal information | The agent leaves out personal or health information found in the documents. |
| No loading into Jira | The agent has no connection to Jira. A person does the import after the review. |

## 8. Examples

**Your documents are in a shared folder.**

Type this:

```text
Create Jira stories for 2.1 from the documents in this folder: [paste the folder link]
```

A list of files and the columns the agent will use, then the workbook, the upload file and the review report. Every story title starts with 2.1.

**You only have the spreadsheet to hand.**

Type this:

```text
Create Jira stories for 2.1 from the spreadsheet I have attached.
```

The agent looks for the missing supporting documents, asks once for the rest, then drafts from the spreadsheet if you tell it to continue without them.

**You want to see one requirement broken down first.**

Type this:

```text
Break requirement 2.1 into stories and show me the result before you build the files.
```

The stories appear as a table in the chat. No files are built until you ask.

**Your team has already written some stories.**

Type this:

```text
Put the stories we already wrote by hand into the same hierarchy and upload layout. They are in this folder: [paste the folder link]
```

Your stories come back in their own words, placed in the hierarchy and marked as Existing story, with an open question for any that have no acceptance criteria.

**You are not sure what to prepare.**

Type this:

```text
What documents do you need to create Jira stories from our requirements?
```

The agent explains which documents it needs and which ones help.

**Options you can ask for**

- **See the result first.** Ask to see the stories in the chat before any files are built.

  Type this:

  ```text
  Show me the stories for 2.1 in the chat first. Do not build the files yet.
  ```

- **Add subtasks.** Ask for proposed subtasks. They appear on their own tab in the workbook and are not in the upload file. QA and UAT subtasks are never included.

  Type this:

  ```text
  Yes, please propose subtasks for these stories.
  ```

- **Use your own upload columns.** Supply a file with the column names and issue type names your Jira expects. The upload file then follows that layout.

  Type this:

  ```text
  Use the attached Jira upload layout for the upload file.
  ```

- **Use your own story fields.** Supply your story template. Extra fields are added as columns on the Stories tab.

  Type this:

  ```text
  Use the attached story template for the story fields.
  ```

- **List the areas.** Ask which requirement areas are in the spreadsheet if you do not know the number.

  Type this:

  ```text
  Which requirement areas are in the attached spreadsheet, and how many rows does each have?
  ```

## 9. If something goes wrong

| What you see | Likely reason | What to do |
|---|---|---|
| The agent asks for a folder or a spreadsheet and produces nothing. | You gave no folder or attachment, the folder could not be opened, or there was no requirements spreadsheet in it. | Paste the folder link again, or attach the spreadsheet to the chat. |
| The agent asks which area you want. | Your message did not name a requirement area. The agent works on one area at a time. | Choose one from the list it shows and reply with its number or name. |
| The agent says it cannot open a file. | The file cannot be read in its current form. | For the requirements spreadsheet, supply an .xlsx or .csv copy. For other documents, supply a PDF or Excel copy. |
| The number of rows in scope looks wrong. | The agent may be using the wrong sheet, heading row or column. The count can also be higher than you see on screen, because filtered rows are included. | Tell the agent which sheet, heading row and column to use, and check the count again before it drafts. |
| The source, reference or new or existing columns are empty. | The agent did not find that information in the documents. | Supply the requirement trace and ask the agent to build the files again. |
| The upload file columns do not match your Jira. | No upload layout was supplied, so the default columns were used. | Match the columns in the Jira import screen, or supply your upload layout and ask the agent to build the files again. |
| You received a web page (HTML) file in place of the Excel or Word file. | The agent could not make that file type at the time, so it gave you the same content as a web page file. | Open the HTML file in a browser and use it for the review. The agent tells you why it was given. |
| The stories appear as tables in the chat and there are no files. | You asked to see the result first, or the agent could not build files. | Ask the agent to build the files. If it says it cannot, ask your administrator to check that Code interpreter is turned on. |
| Only some of the epics are in the files. | The area was too large for one reply, so the agent built the first epic and named the ones that remain. | Ask the agent to carry on with the epics it listed. |

## 10. Limits to know about

- The agent does not connect to Jira. It cannot load stories or read existing issues.
- The upload file has not been tested against your Jira site. You match the columns in the import screen, and you need to check how your Jira links the levels above epic.
- The agent works on one requirement area at a time, and a very large area may need more than one reply.
- The Story IDs, such as 2.1-S01, are placeholders. Jira gives each issue its own key when you import.
- The default upload columns do not include exceptions, expected outcome or work type. Those stay in the workbook and the review report.
- Changes you make by hand on the Stories tab do not change the separate upload file.

## 11. Review checklist

- [ ] The number of requirement rows in scope matches the spreadsheet.
- [ ] Every row marked No story has a reason you agree with.
- [ ] Each proposed split is confirmed or changed.
- [ ] Every open question is answered, or someone has been asked to answer it.
- [ ] No story you plan to upload still says To be confirmed without a reason.
- [ ] The acceptance criteria match the original requirement text and can be tested.
- [ ] The Documents list shows nothing missing that would change the stories.
- [ ] The upload file holds the final, corrected wording and its columns suit your Jira.

**What happens next**

- Share the Word report with the product owner and use it in the grooming session.
- Give the agent the answers and ask it to build the files again, so that all three files stay in step. If you correct the Stories tab by hand, make the same change in the upload file.
- When the product owner has approved the draft, a person imports the upload file into Jira and matches the columns in the import screen.
- After the import, enter the key Jira gave each story in the Jira key column of the Stories and Requirement trace tabs, so each story can still be traced to its requirement.

## 12. Set-up and words used

This guide is for people who use the agent. The agent's kit is not part of this project, so the set-up files are not listed here. Ask your administrator for them. System names in this guide have been made general.

**Words used in the output**

- **Initiative:** The top level of the hierarchy, which is the whole programme of work.
- **Parent epic:** The capability that a group of requirement areas belongs to, for example 2.0.
- **Epic (feature):** One requirement area, for example 2.1. It takes its number from the requirements spreadsheet.
- **Story:** One piece of work that a single team can deliver and that can be checked on its own.
- **Acceptance criteria:** Short statements that a tester can mark as met or not met.
- **Proposed split:** A story made by dividing a requirement into separate pieces of work, which a person needs to confirm.
- **Source rows:** The row numbers in your requirements spreadsheet that a story came from.
- **Jira key:** The identifier Jira gives an issue when it is imported. The column is empty until you fill it in.

---

**Always review before use.** The agent prepares a draft for a person to check. It does not replace that check, and it does not change any plan, backlog, specification or system by itself.
