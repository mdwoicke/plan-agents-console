# Correspondence Finder: user guide

Reads every document in a folder you choose and lists each letter, notice or other document it mentions in an Excel inventory, with the source of every finding.  
For: Product owners, business analysts and project managers who need to know what correspondence a set of requirement and process documents calls for.  
AGT-01, issued 31 December 2026, version 1

## 1. What it does

The agent searches requirement, process flow and readiness documents for fulfillment and correspondence items, such as letters, notices, statements, ID cards and forms. You can also ask it to search for a different topic.

You give it a link to a SharePoint folder, or attach the files. It lists the files it found, shows you the standard search, asks what you want to change, and starts only after you agree.

You get back one Excel workbook. It groups the findings by capability area, quotes the source text for each one, and shows how much of every file was read. If you attach an earlier version of the inventory, the workbook also marks what is new, changed or no longer listed.

The workbook is a draft. The product owner for each capability area must check it before anyone relies on it.

**Use it when**

- You need a first inventory of the letters, notices and other documents described across a set of requirements and process flows.
- You want to see which findings match an item in your current fulfillment inventory and which do not.
- You want to check one capability area or one document only.
- You want to search the same documents for a different topic, such as reports and extracts.
- You have an earlier version of the inventory and want to see what is different now.
- You have two or more versions of the inventory and only want to know what changed between them.

**It is not for**

- It does not change your documents. It only reads them.
- It does not confirm requirements. The workbook is a draft for validation, not a confirmed requirement list.
- It does not count emails, standard reports, dashboards, data extracts or system-to-system files as fulfillment in the standard search. It lists them separately so you can check the decision.
- It does not add items from general knowledge. If no document mentions an item, it will not be in the inventory.
- It does not take on requests outside this job. It tells you what it does and stops.

## 2. Before you start

| You need | Detail |
|---|---|
| Access to the agent | An administrator sets the agent up in Microsoft 365 Copilot and shares it with you. The setup sheet explains how. |
| Access to the folder | The agent can only read locations that you already have access to. Open the SharePoint folder yourself first to check. |
| SharePoint and OneDrive access turned on | Your administrator must turn this on for the agent without limiting it to one site. Otherwise it cannot open the folder you paste. |
| File creation turned on | The agent needs the capability called code interpreter to create Excel files. If it says it cannot create files, ask your administrator to turn this on. |
| Process flows saved as .vsdx | The agent cannot read the old .vsd format. Avoid PDF copies of the flows, because they may have to be read page by page and pages can be missed. |
| The number of files in the folder | Count the files yourself, including those in subfolders. The agent will ask you to confirm that it found them all. |

## 3. What to give it

| Document | What it is used for | File types | Needed | Tips |
|---|---|---|---|---|
| Folder link or attached files | The place where your documents are. The agent has no built-in folder, so you give it one each time you start a new conversation. | SharePoint folder link, file links or files attached in the chat | Required | Subfolders are included. Every readable file in the location is searched, not only the ones listed below. |
| Requirements workbook | The requirements register. The agent uses one named worksheet in that workbook (your administrator can tell you which), with the capability area in column A and the requirement description in column D. It reads the other worksheets too. | Excel (.xlsx) | Required | Keep the word Requirements in the file name. If the worksheet is missing, the agent lists the worksheet names and asks which to use. If the whole workbook is missing, the agent tells you and asks whether to go ahead. |
| Future-state process flows | The process flow for each capability area. The agent reads every tab, shape, connector label and note, and looks for steps that create, print, mail or send a document. | Visio (.vsdx) is best. PDF and Word are also accepted. | Required | One Visio file can hold many flows, one on each tab. You do not need to split it. |
| Claims Readiness Validation document | A third place where correspondence or fulfillment may be described. The agent reads all of it. | Word (.docx), Excel (.xlsx) or PDF | Optional | Keep the words Claims Readiness in the file name so the agent recognises it. |
| Current fulfillment inventory | The list of correspondence items that exist today. It is used only to match findings to existing items. It is not searched for new findings. | Excel (.xlsx), Word (.docx) or PDF | Optional | Keep the words Fulfillment Inventory or Correspondence Inventory in the file name. Do not start the name with fulfillment-inventory, with a hyphen, because the agent uses that name for its own workbooks. |
| Earlier version of this inventory | A workbook this agent made before. It is used only for comparison and is never searched for findings. | Excel (.xlsx) | Optional | You can attach more than one. Say which is the oldest if the file names do not show it. |

## 4. How to run it, step by step

1. **Start and give the location.** Open the agent in Copilot and paste the folder link, or attach the files. If you do not give a location, the agent asks for one. If you also ask for the standard search in this message, the agent skips steps 3 and 4 and only checks the files and confirms with you.

Type this:

```text
Here is the folder to search: [paste the folder link]
```

2. **Check the list of files.** The agent shows a table of every file, its type and whether it could open it. It gives the total and asks if that is every file in the folder. Compare the total with your own count, and attach anything that is missing.

Type this:

```text
Yes, that is every file in the folder.
```

3. **Attach an earlier version if you have one.** The agent asks if you have an earlier version of the inventory to compare with. Attach it, or say that you do not have one. If you use the shortcut in step 1, attach the earlier version with that first message.

Type this:

```text
No, this is the first version.
```

4. **Agree what to search for.** The agent shows the standard search in a few lines and asks if you want to change it. You can keep it, add terms, change the topic or the exclusions, limit it to one capability area or document, or add columns.

Type this:

```text
Use the standard search.
```

5. **Confirm the settings.** The agent repeats the location, the number of files, the terms, the exclusions and the scope, then asks if it should run. Nothing is searched until you agree.

Type this:

```text
Yes, run it.
```

6. **Help it finish reading.** The agent may work through a large set in batches and tell you what is done and what remains. If it cannot load a file in full, it asks you to attach that file. For a file it cannot read by itself, such as some PDFs, it asks how many pages or tabs the file has.

Type this:

```text
Carry on until every file is read.
```

7. **Download the workbook.** The agent returns the Excel file with a short summary: files read, tabs, sheets or pages read, findings for each capability area, how many need validation and anything not read. Read that summary first, then download the file.

8. **Run another search if needed.** Stay in the same conversation. The agent keeps the folder and asks only about what has changed.

Type this:

```text
Now search the same folder for reports and extracts and leave out letters.
```

## 5. What you get back

### `fulfillment-inventory-draft.xlsx` (Excel)

The draft inventory from a search. If anything was not read, the file is named fulfillment-inventory-draft-INCOMPLETE.xlsx instead.

| Part | What it shows |
|---|---|
| Summary | The title, search topic, date, number of files in the location and number read in full, the search settings, any open questions, and a pointer to each of the other tabs. An incomplete search also shows a warning here listing what was not read. |
| Search scope | One row for each file: its type, its status, how many tabs, sheets or pages it has, how many were read, which were not read, how it was read and any note. |
| Findings | One row for each item in each place it was found: capability area, potential fulfillment item, brief description, recipient, source document, requirement or process step, source text, current inventory match and whether it needs validation. A Change column comes first when you gave an earlier version. |
| Needs validation | Findings a person must confirm, plus unclear mentions such as an email that might count. It gives the reason, the source and who should confirm. |
| Left out | Mentions that matched a search term but were left out, with the reason and the source, so you can check the decision. |
| Open questions | Only when the agent recorded a question. Questions raised where a source is missing, unreadable, unclear or disagrees with another. Each has a number, the section, the question and an owner if the documents name one. |
| Changes since last run | Only when you gave an earlier version. One row for each new, changed or no longer listed item, with the versions compared, what changed and the source text. |

### `inventory-changes.xlsx` (Excel)

The differences between two or more versions of the inventory, when you ask only what changed and no search is run.

| Part | What it shows |
|---|---|
| Summary | The versions compared, oldest to newest, the date, and the number of new, changed and no longer listed rows between each pair of versions. |
| Changes | One row for each difference: the type of change, the versions compared, capability area, item, source document, requirement or process step, what changed and the source text. |
| Latest findings | All the findings from the newest version, with a Change column that marks what is new or changed since the version just before it. |

## 6. How to read and review the output

- **Look for INCOMPLETE first.** If the file name or title contains INCOMPLETE, some of your documents were not read and items may be missing. The Summary tab lists what was missed. Get those parts read before you treat the inventory as a full list.
- **Check Search scope next.** Make sure every file in your folder has a row. The number under Read should equal the number under Tabs, sheets or pages in the file. The status is Searched, Used for matching only or Not read.
- **Trace each finding to its source.** Use Source document, Requirement or process step and Source text to find the exact place. For a process flow, the step includes the name of the tab.
- **Read the inventory match carefully.** An item name means a clear match. Possible: followed by a name means it may be the same item under another name, and a person must decide. None found means no match. Not applicable means no current inventory was read, or the topic is not fulfillment.
- **Work through Needs validation.** Every finding marked Yes in the Needs validation column also appears on this tab with the reason. Ask the person named under Who should confirm to decide.
- **Challenge what was left out.** Read the Left out tab and the reasons. If you think something should count, raise it with the product owner or run the search again with different exclusions.
- **Answer the open questions.** The agent does not guess when documents are silent or disagree. It writes a question instead. Someone who knows the subject needs to answer it.
- **Understand the change colours.** New rows are green, changed rows are amber and rows no longer listed are grey. A row that is no longer listed is not proof that the item has gone. A person must check why.

## 7. The rules it follows

| Rule | What the agent does |
|---|---|
| Asks before it searches | The agent never searches until you have given a location and confirmed the settings. |
| Reads everything | It aims to read every tab, worksheet and page of every file, including hidden worksheets. It does not rely on a keyword search of the folder. |
| Says what it did not read | It never claims to have read a file, tab, sheet or page that it did not read. An incomplete workbook is always marked. |
| Uses only your documents | It never makes up items, names, numbers or requirements. |
| Shows the source | Every finding names its source document and its location, and quotes the source text. Very long quotes are shortened. |
| Covers every capability area | The standard search looks at all capability areas, not only the one named fulfillment. |
| Matches by meaning, not name | It compares what an item is and who receives it, because the same item often has a different name in the current inventory. |
| Stays in the location you gave | If a folder or file cannot be opened, it tells you which one and asks for another copy. It does not look elsewhere on its own. |
| Leaves out personal details | It is told not to include personal or health information. |

## 8. Examples

**You are new to the agent and want to be guided.**

Type this:

```text
I want to search a set of documents. Walk me through what you need.
```

The agent asks for the folder link first, then takes you through the other questions one at a time. There is no search or file until you confirm.

**You own one capability area and want only that part.**

Type this:

```text
Run the fulfillment search for capability area 8.0 Service only.
```

The agent asks for the location if you have not given it and confirms the settings. The workbook covers that area only and says so in the search scope.

**You want to search for something other than correspondence.**

Type this:

```text
Search this SharePoint folder for every mention of reports and extracts and leave out letters: [paste the folder link]
```

After you confirm, you get the same workbook layout with your terms and exclusions recorded. The item column is named after your topic, and the inventory match shows Not applicable.

**The documents have been updated since the last inventory.**

Type this:

```text
Run the standard search again on the same folder and show what changed. I have attached the earlier inventory.
```

You get a new inventory with a Change column on the Findings tab and a Changes since last run tab with coloured rows.

**You have several versions and do not need a new search.**

Type this:

```text
Here are two versions of the inventory. Show me what changed.
```

The agent returns inventory-changes.xlsx and tells you how many rows are new, changed and no longer listed. It asks which version is the oldest if that is not clear.

**Options you can ask for**

- **Add search terms.** Your terms are added to the standard list.

  Type this:

  ```text
  Use the standard search and also look for brochure and leaflet.
  ```

- **Change the topic.** Your terms replace the standard list. The workbook layout stays the same.

  Type this:

  ```text
  Search for every mention of reports and extracts instead.
  ```

- **Change what is left out.** Your list is used in place of the standard exclusions.

  Type this:

  ```text
  Leave out ID cards and data extracts only.
  ```

- **Limit the search.** You can limit the search to one capability area or one document.

  Type this:

  ```text
  Search only the requirements workbook.
  ```

- **Add columns.** Extra columns go to the right of the Findings table. The source columns always stay.

  Type this:

  ```text
  Add a column to the findings for how the item is sent.
  ```

- **See the standard search.** Ask what the agent looks for before you begin.

  Type this:

  ```text
  What do I need to give you, and what does the standard search look for?
  ```

## 9. If something goes wrong

| What you see | Likely reason | What to do |
|---|---|---|
| The agent cannot open your folder. | You may not have access to it, or the agent may be limited to one site. | Check that you can open the folder yourself. If you can, ask your administrator to check the folder access section of the setup sheet, or attach the files in the chat. |
| The number of files is lower than your own count. | Some files did not load from the folder. | Tell the agent which files are missing and attach them before you agree to the search. |
| The file name contains INCOMPLETE. | At least one file, tab, sheet or page was not read, or you asked for the workbook before reading was finished. | Look at the Summary and Search scope tabs to see what was missed. Attach those files in the chat and ask the agent to finish reading and build the workbook again. |
| A file is shown as not read. | It may be in an old format, such as .vsd, .doc, .xls or .ppt, or it may be damaged, protected or a type the agent cannot read. | Save it in the current format, such as .vsdx, .docx, .xlsx or .pptx, and attach the new copy. |
| The agent asks how many pages a PDF has. | It could not read the PDF by itself, so it has to read it in batches of about 10 pages. | Give the page count and check that it reaches the last page. For a process flow, attach the .vsdx file instead. For a scan, give it the original or a PDF that contains text. |
| The agent says a tab or page has no text. | That part may be a picture. | Look at it yourself. Tell the agent whether it holds anything to search, and supply a version with text if it does. |
| Your current inventory was not used for matching. | The agent may not have recognised it, or may have taken it for one of its own earlier workbooks because the name starts with fulfillment-inventory. | Rename the file so that it contains the words Current Fulfillment Inventory, attach it and tell the agent to use it for matching. |
| The agent cannot compare your earlier version. | The file has no findings table with the Capability area, Source document and Source text columns. | Attach an Excel inventory that this agent made, with those column headings unchanged. |
| You get a web page or tables in the chat, not an Excel file. | The agent could not create an Excel file in your set-up. | Use what it gave you for now. Ask your administrator to check that the code interpreter capability is turned on, then try again. |

## 10. Limits to know about

- The inventory is only as complete as the documents you supply and the parts that were read.
- The agent cannot read old Office and Visio formats, and it may not be able to read a PDF by itself. Scanned pictures with no text cannot be searched as they are.
- The counts of what was read are partly the agent's own record, so check the Search scope tab against your folder.
- The comparison matches rows by source document and source text. A reworded item name or description is not reported as a change.
- A row counts as changed only when its capability area, recipient, source document, current inventory match or needs validation value is different.
- Comparing a full search with a search of one capability area will show the other areas as no longer listed, so compare versions with the same scope.
- The setup sheet lists test prompts for your administrator to run with real sample files. It does not record any test results, so check your first workbooks with extra care.

## 11. Review checklist

- [ ] The file name and title do not contain INCOMPLETE, or I know exactly what was missed.
- [ ] Every file in my folder has a row on the Search scope tab.
- [ ] The number read equals the number in the file for every searched file.
- [ ] The search terms, exclusions and scope are the ones I agreed.
- [ ] I have checked a sample of findings against the source documents.
- [ ] Every item on the Needs validation tab has someone to confirm it.
- [ ] I have read the Left out tab and agree with the reasons.
- [ ] Every open question and every row no longer listed has been followed up.

**What happens next**

- Send each product owner the findings for their capability area and ask them to confirm or correct them. The agent does not send anything for you.
- Get answers to the open questions and the items that need validation.
- If documents are missing or out of date, update the folder and run the search again.
- Keep a copy of each version of the workbook, so you can give it to the agent next time and see what changed.

## 12. Set-up and words used

This guide is for people who use the agent. The agent's kit is not part of this project, so the set-up files are not listed here. Ask your administrator for them. System names in this guide have been made general.

**Words used in the output**

- **Fulfillment:** Producing and sending letters, notices, forms and other documents to people.
- **Capability area:** A numbered business area used to group the requirements and process flows, for example 12.0 Fulfillment.
- **Potential fulfillment item:** A letter, notice or other document that your files mention and that a person has not yet confirmed.
- **Current inventory match:** The item in today's fulfillment inventory that appears to be the same as the finding.
- **Needs validation:** A flag that a person must confirm the finding before it is relied on.
- **Not stated:** The document did not show a capability area for the item.
- **Search scope:** The record of which files were searched and how much of each one was read.
- **No longer listed:** The row was in the earlier version but not in the later one. Someone needs to check why.

---

**Always review before use.** The agent prepares a draft for a person to check. It does not replace that check, and it does not change any plan, backlog, specification or system by itself.
