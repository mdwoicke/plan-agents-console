# Project Plan Alerts: email flow build instructions

This flow sends the alert emails. The agent prepares them; the flow sends them when a project manager saves the agent's send-list file in a folder. Nothing goes out until a person does that, so the review step stays.

These steps were written from Microsoft's connector documentation and have not been built or run in your tenant. Names of buttons can differ slightly between the classic and the new flow designer. Build it in test mode first (step 3).

## How it works

1. A project manager runs the agent and reviews the pack.
2. They save `plan-alerts-<date>-send-list.json` in the **Send** folder.
3. The flow starts, reads the file, moves it to the **Sent** folder, and sends one email per workstream with the recipients, subject and formatted body from the file.
4. The flow emails its owner a short confirmation.

A workstream is skipped when it has no flagged tasks or when no email address is known for anyone in it.

## Before you start

| Need | Detail |
| --- | --- |
| Flow owner | A licensed Microsoft 365 user. Emails come from this person unless a shared mailbox is set in step 9. |
| Power Automate | The SharePoint and Office 365 Outlook connectors are standard connectors. Confirm with your admin that your licence covers them and that the data policy allows the two in one flow. |
| Two folders | In the document library that holds the Project Plan folder, create `Project Plan/Send` and `Project Plan/Sent`. |
| Roster | The agent only fills in addresses when it has the roster. Without it every message is skipped. |
| A sample file | `sample/plan-alerts-2026-12-16-send-list.json` in this kit. All names and addresses in it are made up. |

## Build steps

Go to Power Automate, choose **Create**, then **Automated cloud flow**. Name it `Project Plan Alerts - send emails`.

The expressions below refer to actions by name: `Get_file_content` and `Apply_to_each`. If your designer gives an action another name, for example `For_each`, use the name shown on your action (spaces become underscores).

### 1. Trigger

Choose the SharePoint trigger **When a file is created (properties only)**.

- Site Address: the site that holds the Project Plan folder
- Library Name: the document library
- Folder: `Project Plan/Send`

Do not use "When a file is created in a folder". Microsoft marks it as deprecated.

### 2. Only act on send-list files

Open the trigger's **Settings** and add this **Trigger condition**, so other files saved in the folder are ignored:

```
@endsWith(triggerOutputs()?['body/{FilenameWithExtension}'], 'send-list.json')
```

### 3. Test mode switches

Add two **Initialize variable** actions.

| Name | Type | Value |
| --- | --- | --- |
| `TestMode` | Boolean | `true` |
| `TestAddress` | String | the flow owner's own email address |

While `TestMode` is true every email goes to `TestAddress` only, with nobody copied. Set it to `false` when you are ready to go live.

Add a third **Initialize variable**: name `Notes`, type String, value empty. It collects one line per workstream for the confirmation email.

### 4. Read the file

Add the SharePoint action **Get file content**.

- Site Address: the same site
- File Identifier: **Identifier** from the trigger

### 5. Parse the file

Add the **Parse JSON** action (Data Operation).

- Content: **File Content** from step 4
- Schema: paste the schema at the end of this document

If a test run fails at this step with a message that the content is a string or has a `$content` property, replace Content with this expression:

```
json(base64ToString(body('Get_file_content')?['$content']))
```

### 6. Move the file to Sent

Add the SharePoint action **Move file**.

- Current Site Address: the same site
- File to Move: **Identifier** from the trigger
- Destination Site Address: the same site
- Destination Folder: `Project Plan/Sent`
- If another file is already there: **Fail this action**

This is the guard against sending twice. The file name carries the date, so a second copy of the same day's send list fails here and the flow stops before any email is sent. To resend on purpose, delete that day's file from the Sent folder first.

### 7. Loop over the messages

Add **Apply to each** and select **messages** from Parse JSON.

### 8. Decide whether to send

Inside the loop add a **Condition**: **can_send** is equal to `true` (type `true` as an expression).

### 9. Send the email (the "If yes" side)

Add the Office 365 Outlook action **Send an email (V2)**.

| Field | Value |
| --- | --- |
| To | expression: `if(variables('TestMode'), variables('TestAddress'), items('Apply_to_each')?['to'])` |
| Subject | **subject** from Parse JSON |
| Body | switch the body to code view with the `</>` button, then insert **body_html** |
| CC (under advanced options) | expression: `if(variables('TestMode'), '', items('Apply_to_each')?['cc'])` |
| Importance | Normal |

The To and CC values are already lists of addresses separated by semicolons.

After the email, add **Append to string variable**: name `Notes`, value **workstream**, then the text ` sent (no address for: `, then **no_address_for**, then `); `. This shows in the confirmation when some people in a workstream had no address.

To send from a shared mailbox instead of the owner, fill **From (Send as)** with the shared mailbox address. The owner needs Send As permission on it. Test this before relying on it.

### 10. Record skipped workstreams (the "If no" side)

Add a **Condition**: **send** is equal to `true`. On its "If yes" side add **Append to string variable**:

- Name: `Notes`
- Value: **workstream**, then the text ` NOT SENT (no address for: `, then **no_address_for**, then `); `

This records workstreams that needed a message but had no address.

### 11. Optional: post to Teams

Inside the "If yes" side of step 8, after the email, add the Microsoft Teams action **Post message in a chat or channel** and use **chat_message** as the message. Pick one channel per workstream with a **Switch** on **workstream**, or post all of them to one project channel. Leave this out until the email part works.

### 12. Confirm to the owner

After the loop, add another **Send an email (V2)**.

- To: the flow owner
- Subject: `Plan alerts sent for ` followed by **as_of**
- Body: `Messages in the file: ` **message_count** `. Result: ` the `Notes` variable `. Test mode: ` the `TestMode` variable

## Test it

1. Leave `TestMode` as `true` and save the flow.
2. Upload the sample send-list file from this kit to the Send folder.
3. Within a few minutes the owner should receive three alert emails and one confirmation. Check that the tables in the body look right in Outlook.
4. Upload the same file again. The flow should fail at the Move file step and send nothing.
5. Run the agent on a real export with the roster, upload its send-list file, and check the test emails against the plan.
6. Set `TestMode` to `false`.

## Things to know

- **An old send list sends old alerts.** The flow does not check the date in the file. To guard against it, add a Condition before the loop that **as_of** equals `formatDateTime(convertFromUtc(utcNow(), 'Eastern Standard Time'), 'yyyy-MM-dd')` (use your own time zone) and stop the flow when it does not.
- **A run that fails at the Parse step** has not moved the file. Fix the step, delete the file from Send and upload it again.
- **A run that fails part-way through the emails** has already moved the file to Sent. Check the run history to see which emails went out, and send the rest by hand from the messages file.
- **The trigger can take a few minutes** to notice a new file.
- **Addresses come only from the roster.** If someone gets no email, check the "No address for" column on the workbook's Send list sheet.
- **Replies** go to whoever the email came from. Reading replies is the job of the plan update intake agent, not this flow.
- **Fully scheduled sending** with no person starting it is a different build. This flow deliberately waits for a person to save the file.

## Parse JSON schema

```json
{
  "type": "object",
  "properties": {
    "as_of": { "type": "string" },
    "plan_export": { "type": "string" },
    "message_count": { "type": "integer" },
    "messages": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "workstream": { "type": "string" },
          "send": { "type": "boolean" },
          "can_send": { "type": "boolean" },
          "to": { "type": "string" },
          "cc": { "type": "string" },
          "to_names": { "type": "string" },
          "no_address_for": { "type": "string" },
          "subject": { "type": "string" },
          "overdue": { "type": "integer" },
          "in_progress": { "type": "integer" },
          "body_html": { "type": "string" },
          "body_text": { "type": "string" },
          "chat_message": { "type": "string" }
        }
      }
    }
  }
}
```
