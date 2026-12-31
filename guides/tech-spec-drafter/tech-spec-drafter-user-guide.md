# Tech Spec Drafter: user guide

Drafts a new-system technical specification from the documents you give it, and lists the open questions that block the work.  
For: Developers on the team who draft and review technical specifications.  
AGT-03, issued 31 December 2026, version 1

## 1. What it does

The agent helps the development team turn an existing specification into a first draft for the new system. It reads the documents in one SharePoint or OneDrive folder, the files you attach in the chat, or both.

You give it the current-system technical specification, the new-system file layout and the requirements for the same interface. You can add a finished new-system specification as an example of the depth and wording you want.

You get back two Word files. The first is the draft specification, in the same section order as the current-system one. The second lists only the questions that stop a developer from building or testing, with an empty Answer column to fill in. You also get an editable copy of each flow diagram.

Both files are drafts. A developer must review them before anything is sent out.

**Use it when**

- You have a current-system specification for an interface and need the new-system version of it.
- You have a new file layout or a set of requirements and want to see what they change in the existing specification.
- You need a list of blocking questions to send to the people who can answer them.
- You want each rule and change traced back to a requirement number and a source document.
- You have received new or corrected documents and want both drafts brought up to date.

**It is not for**

- It does not approve a specification or send it to anyone. A developer reviews both files first.
- It does not draft several interfaces at once. It writes one specification per run.
- It does not fill gaps with guesses. Where the documents are silent, it raises a question instead.
- It cannot edit or create Visio files. It draws each diagram new, as a picture and as a separate file that opens in Visio.
- It does not take on requests outside this job. It says what it does and stops.

## 2. Before you start

| You need | Detail |
|---|---|
| The agent in Copilot | An administrator sets up the agent and shares it with you. The steps are in the setup sheet named at the end of this guide. |
| Document creation turned on | Your administrator must turn on the setting called Code interpreter. Without it the agent cannot build the Word files. |
| SharePoint and OneDrive turned on | Your administrator must add SharePoint and OneDrive as a knowledge source, not limited to one site. This lets the agent open the folder you name. |
| Access to the folder | The agent only reaches folders you already have access to. Check that you can open the folder yourself, or attach the files instead. |
| One folder for one interface | Put the documents for one interface together. If the folder holds specifications for more than one interface, the agent asks which one you want. |
| PDF copies of flows | Save a PDF copy of each Visio flow in the folder. The agent may not be able to read Visio files. |

## 3. What to give it

| Document | What it is used for | File types | Needed | Tips |
|---|---|---|---|---|
| Current-system technical specification | The existing specification for the same interface or process. Its sections and their order become the template for the new document. | Word or PDF | Required | If you do not have one, the agent stops and asks. You can then add it, attach it, or tell the agent to go ahead with the standard section order. |
| new-system file layout | The record layout for the new-system file, or a workbook that compares current and new-system fields. The agent relies on it for field names, types and lengths. | Excel, Word or PDF | One of these | You need the layout or the requirements, and both is better. With neither, the agent stops because it has nothing to update the specification with. |
| Requirements | The business or functional requirements for the same area. The agent relies on them for rules and behaviour. | Word, Excel or PDF | One of these | Use a version that shows requirement numbers, such as 2.1. The agent uses the numbers to link rules, changes and the trace table. |
| Finished example | A new-system specification already written by hand. The agent uses it for depth and wording only, never for facts. | Word or PDF | Optional | Check that the table of files shows it as the example, because the agent takes no facts from it. |
| Supporting documents | Flows, sample files, meeting notes and readiness documents. The agent reads them as supporting sources. | Files the agent can read. Give flows as PDF. | Optional | A point left undecided in meeting notes becomes an open question. Values from real records in sample files are not copied into the draft. |

## 4. How to run it, step by step

1. **Gather the documents.** Put the current-system specification, the new-system layout and the requirements for one interface in a SharePoint or OneDrive folder. Add a finished example and PDF copies of any flows if you have them. You can attach files in the chat instead, or use a folder and attachments together.

2. **Ask for the draft.** Open the agent in Copilot, type your request and paste the folder link in place of the words in brackets. If you give no folder and no files, the agent asks for them and waits.

Type this:

```text
Draft the new-system technical specification from the documents in this folder: <paste the folder link or path>
```

3. **Check the list of files.** The agent shows a short table of each file, where it came from and what it will be used as. It then carries on without waiting for you to confirm. Read the table to see that each file is being used as you expect.

4. **Answer any question it asks.** The agent stops and asks if the current-system specification is missing, or if the folder covers more than one interface. It also stops if there is no layout and no requirements. If it cannot read one file, it asks for a PDF copy and carries on with the rest.

Type this:

```text
Go ahead with the standard section order.
```

5. **Download the files.** The agent gives a download link for the draft specification, the blocking questions and each diagram copy. It adds a short summary with the files used, the sections waiting on an answer, the number of open questions and the three most important road blockers.

6. **Review the draft.** Read the draft against the source documents. Start with the yellow boxes and Appendix A. The reading section of this guide explains what each mark means.

7. **Collect the answers.** After your review, send the blocking questions file to the people named in the Who can answer column. They write in the Answer column, or reply with the question ID and the answer.

8. **Update both drafts.** Attach the answered file and any new documents in the same chat. The agent reads them, says what each will be used as, and builds both files again. Question IDs stay the same, and questions that the new files answer are closed.

Type this:

```text
I have attached the answered blocking questions file. Please read it and update both documents.
```

## 5. What you get back

### `<short-name>-tech-spec-draft.docx` (Word)

The draft new-system specification, in the section order of the current-system specification.

| Part | What it shows |
|---|---|
| Title block | The interface or process, source folder, files it was prepared from, template, version, status, reviewer and date. |
| Sections from the current-system specification | Every section of your current-system specification, in the same order and rewritten for the new system. The section names depend on your document. Typical ones are Purpose and scope, Definitions, File flow, File details, File layout, Business rules and Error handling. |
| Added sections | Extra sections, only where the documents cover a topic and your current-system specification has no section for it. |
| Appendix A: Changes from the current-system specification | One row per change: the section, what current-system says, what new-system needs, the requirement number and the source. |
| Appendix B: Layout comparison | One row per field in either layout, with the the current system and new-system details and whether it is New, Removed, Changed or Same. It is left out when there is no layout to compare. |
| Appendix C: Requirements trace | One row per requirement for this interface, with a summary, the section that covers it and a status. |
| Appendix D: Effects on current-system processing | Any effect on current-system processing that the documents state. If they state none, it says so and raises a question. |
| Open questions | Every open question in one table, with its section, the question and the owner. |
| Sources | Every file, marked used, example only or not read. |

### `<short-name>-blocking-questions.docx` (Word)

The open questions that block the work, written to be sent to the people who can answer them.

| Part | What it shows |
|---|---|
| Title block | The interface or process, the name of the draft specification, the source folder, the number of blocking questions, the number of other open questions and the date. |
| Summary | What the specification covers, how many questions block it and which sections cannot be finished. It says so when there are no road blockers. |
| Blocking questions | One row per road blocker: ID, question, why it blocks the work, source, who can answer, and an empty Answer column. It is left out when there are none. |
| Missing or unreadable documents | Each document that was absent or could not be read, why it is needed and the sections affected. It is left out when there are none, or when there are no blocking questions. |
| How to answer | Short directions for the people who fill in the answers. |
| Sources | The files used, and any that were not read. |

### `<short-name>-tech-spec-draft-flow-1.svg` (SVG)

An editable copy of a flow diagram from the draft, which opens in Visio.

| Part | What it shows |
|---|---|
| Flow diagram | The same boxes and arrows as the picture in the Word file. There is one file per diagram, numbered flow-1, flow-2 and so on. |

## 6. How to read and review the output

- **Start with the chat summary.** It tells you which files were used, which sections are waiting on an answer and how many questions are road blockers. Check that the counts agree with the two Word files.
- **Look for yellow boxes.** A yellow box marks an open question in the section it affects. Every open question also appears in the table near the end of the draft.
- **Look for [BLOCKER].** A question marked [BLOCKER] stops a developer from building or testing that part, or means a section cannot be written. The same question appears in both files with the same ID. If the agent is unsure, it treats the question as a road blocker, so a person may decide that some are less urgent.
- **Follow To be confirmed.** Where a value is unknown, the draft says To be confirmed and gives the question ID, such as Q-01. Find that ID in the Open questions table to see what is needed.
- **Check Appendix A next.** This lists what changed from the current system. The main sections describe the new system only and do not mark changes. Not stated in the Requirement column means the documents give no requirement number for that change.
- **Compare the layout field by field.** Check each row of the layout section and Appendix B against your layout document. Pay most attention to fields marked New, Removed or Changed.
- **Read the trace statuses.** Covered means the requirement is met in the section named. Partly covered and Not covered need a person to decide what is still to be written or asked.
- **Check the Sources list.** Files marked example only gave wording and depth, not facts. Files marked not read could not be opened, so nothing in the draft comes from them. Provide a readable copy if one of them matters.

## 7. The rules it follows

| Rule | What the agent does |
|---|---|
| Your documents only | The agent uses only the documents in the folder and the files you attach. It never invents field names, lengths, values, file names, dates, system names, rules or requirement numbers. |
| Exact copying | Field names, types, lengths and codes are copied exactly as the layout gives them. |
| Sources named | Every rule and change names the file it came from, with the section, sheet, row or page. |
| Requirements come first | When the requirements contradict the current-system specification, the agent follows the requirements and lists the change. |
| No choosing between new-system sources | When two new-system documents contradict each other, the agent does not choose. It raises a road blocker for a person to settle. |
| No dropped sections | Every section of the current-system specification is kept. If the documents say nothing new for it, the agent says what is missing and raises a question. |
| Unread files are declared | The agent never says it read a file that it could not open. It lists the file as not read. |
| Personal information stays out | The agent does not copy personal or health information from sample files or records. It describes the format, or uses made-up values and says they are made up. |
| Attached files win | If an attached file and a folder file are versions of the same document, the agent uses the attached one and says so. |

## 8. Examples

**Your documents are in a shared folder and you want the full draft.**

Type this:

```text
Draft the new-system technical specification from the documents in this folder: <paste the folder link or path>
```

A table of the files found and what each is used as, then the draft specification, the blocking questions file and a copy of each diagram.

**You have the files on your computer and not in a shared folder.**

Type this:

```text
Draft the new-system technical specification from the files I have attached.
```

The same set of files, built from your attachments. Source references show (attached) after the name of each file you attached.

**You only want to know what is different.**

Type this:

```text
Compare the current-system spec with the new-system layout and requirements in this folder and list every change: <paste the folder link or path>
```

A table of changes in the chat, with the section, the current system, the new system, requirement and source. No files are made.

**You need to chase answers before the draft is written.**

Type this:

```text
Read the documents in this folder and give me only the blocking questions file: <paste the folder link or path>
```

The blocking questions Word file only.

**You are not sure what to put in the folder.**

Type this:

```text
What documents do you need in the folder to draft a technical specification?
```

A short answer that lists the current-system specification, the new-system file layout, the requirements and, if you have one, a finished example.

**Options you can ask for**

- **Changes only.** Ask for the changes alone and the agent answers in the chat with a table and makes no files.

  Type this:

  ```text
  List every change between the current-system spec and the new-system layout and requirements in this folder: <paste the folder link or path>
  ```

- **Blocking questions only.** Ask for the questions alone and the agent builds only that Word file.

  Type this:

  ```text
  Give me only the blocking questions file for the documents in this folder: <paste the folder link or path>
  ```

- **Standard section order.** If you have no current-system specification, the agent can use its own section order. It runs from Purpose and scope to Assumptions.

  Type this:

  ```text
  There is no current-system specification. Go ahead with the standard section order.
  ```

- **Version and reviewer.** The draft says Draft 1 and To be assigned unless you give a different version or name a reviewer.

  Type this:

  ```text
  Set the version to Draft 2 and the reviewer to the development lead.
  ```

## 9. If something goes wrong

| What you see | Likely reason | What to do |
|---|---|---|
| The agent asks for a folder and produces nothing. | Your message had no folder link and no attached files. | Paste the folder link or attach the files, then send your request again. |
| The agent says it cannot open the folder. | The folder may not be shared with you, or SharePoint and OneDrive may not be turned on for the agent. | Check that you can open the folder yourself, or attach the files in the chat. If you can open it and the agent still cannot, ask your administrator to check the setting. |
| The agent says the current-system specification is missing. | It did not find one in the folder or in your attachments. | Add it to the folder or attach it. If there is none, tell the agent to go ahead with the standard section order. |
| The agent stops and says there is nothing to update the specification with. | It found no new-system layout and no requirements. | Provide at least one of them. Both give a fuller draft. |
| A file is listed as not read. | It may be a Visio flow or a scanned image that the agent cannot read. | Attach a readable PDF copy and ask the agent to update both documents. |
| No Word files come back and the content appears in the chat. | The agent could not build files. Code interpreter may be turned off. | Use the chat content for now, and ask your administrator to check that Code interpreter is turned on. |
| You receive an HTML file instead of a Word file. | The Word building feature was not available, so the agent made a styled web page with the same content. | Open the file in a browser and review it there. Ask your administrator to look into it if you need Word. |
| Only the blocking questions file comes back at first. | The documents were too long to finish in one reply. The agent gives this file first and says which sections are still to do. | Tell the agent to continue with the remaining sections. |
| A flow appears as a list and not as a picture. | The picture could not be drawn. | Use the separate diagram file that the agent still gives you. It opens in Visio. |

## 10. Limits to know about

- The draft is only as complete as the documents you provide. Gaps in them become open questions.
- The agent writes one specification per run.
- It cannot edit or create Visio files and may not be able to read them. Its diagrams are drawn new, so compare them with your originals.
- Very long documents may take more than one reply to finish.
- The setup material includes a sample pair of documents built from made-up data, and test requests for the administrator to run with real sample files.
- The setup material does not record any results from testing with real documents.

## 11. Review checklist

- [ ] The list of files used is right, and no important file is marked not read.
- [ ] Every section of the current-system specification is present and in the same order.
- [ ] Every field name, type and length matches the new-system layout.
- [ ] Each change in Appendix A is correct and its source can be found.
- [ ] Requirements marked Partly covered or Not covered have been looked at.
- [ ] Every [BLOCKER] question appears in both files with the same ID.
- [ ] Each flow diagram matches the numbered steps and the source documents.
- [ ] No personal or health information appears in either file.

**What happens next**

- A developer reviews both files and corrects the draft where needed.
- Send the blocking questions file to the people who can answer, and ask them to return it to the developer who owns the specification.
- When answers or new documents arrive, attach them in the chat and ask the agent to update both files.
- Appendix A is a review aid. You can remove it before the specification is circulated.
- Complete any revision history or approvals table by hand at review, because the agent does not fill these in.

## 12. Set-up and words used

This guide is for people who use the agent. The agent's kit is not part of this project, so the set-up files are not listed here. Ask your administrator for them. System names in this guide have been made general.

**Words used in the output**

- **The current system:** The interface or process as it is specified today.
- **the new system:** The new version of the interface or process that the draft describes.
- **Open question:** Something the documents leave out, leave unclear, leave undecided or disagree on. Each has an ID such as Q-01.
- **Road blocker:** An open question that must be answered before a developer can build or test that part, or before a section can be written. It is marked [BLOCKER] in the draft.
- **File layout:** The list of fields in a file, in order, with the type, length and allowed values of each.
- **Full file or changes only:** Whether each file holds every record, or only the records that changed.
- **Requirements trace:** A table that shows which section of the specification covers each requirement.
- **Hand-off:** A point in the flow where a file or record passes from one system to another.

---

**Always review before use.** The agent prepares a draft for a person to check. It does not replace that check, and it does not change any plan, backlog, specification or system by itself.
