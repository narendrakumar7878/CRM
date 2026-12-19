# Dialer and Call Sheets — Implementation Plan

Status: Proposed feature. This document describes planned behavior; it does not claim that Dialer already exists.

## 1. Purpose

Add **Dialer** immediately after **Dashboard** in the CRM sidebar. Dialer is a workspace for creating named calling sheets from existing CRM records, opening those records in the current CRM detail experience, calling them, and updating their data.

A sheet is a saved calling queue, not an imported spreadsheet and not a copy of the customer database. Creating a sheet must not create duplicate Leads, Deals, Contacts, or Organizations.

## 2. User journey

1. Open **Dashboard → Dialer** in the sidebar.
2. Click **New Call Sheet**.
3. Enter a sheet name, for example **Today — Manufacturing Follow-ups**.
4. Choose sources: **Leads**, **Deals**, **Contacts**, and optionally **Organizations** with callable phone data.
5. Open **Segment**, name or select a segment, and configure its filters. Inspect the matching-record preview inside that segment.
6. Select records or choose **All matching records**. The UI must distinguish this from selecting only the current page.
7. Click **Create Sheet**. A named sheet appears on the Dialer home page.
8. Open the sheet to see its calling list.
9. Click a person or business to open the existing CRM detail experience inside the sheet context.
10. Click **Call**, complete the conversation, update the original record, and record a follow-up or outcome manually.
11. Click **Next** to continue. A successful Lead-to-Deal conversion automatically opens the next pending entry in this sheet.

## 3. Pages and navigation

| Page | Purpose | Main controls |
| --- | --- | --- |
| Dialer home | Show the user's available sheets | New Call Sheet, search, sheet status filter |
| New Call Sheet | Choose a segment and preview its matching data | Sheet name, Segment selector, selection, Create Sheet |
| Segment editor | Group source selection and all audience filters inside a named segment | Segment name, sources, filter rules, matching preview, Save Segment |
| Sheet list | Show calling entries and progress | Search, sort, outcome filter, Continue Calling |
| Sheet record | Show the existing Lead, Deal, Contact, or Organization details | Call, Previous, Next, Back to Sheet, existing record actions |

Sheet cards show name, creator, creation date, pending/completed/skipped counts, and last activity. Counts must include only entries the current viewer may access.

Suggested routes:

- `/crm/dialer`
- `/crm/dialer/:sheetId/list`
- `/crm/dialer/:sheetId/list/:sourceType/:recordId`

Example breadcrumb:

**Dialer / Today — Manufacturing Follow-ups / List / Acme Industries**

Use stable sheet and record IDs in URLs. Display the sheet name and the record's first/full name or organization name in breadcrumbs. Names are editable and may repeat, so they must not be the only identifiers. Source type prevents collisions between Lead, Deal, and Contact IDs.

A shared link or browser refresh must preserve sheet context and recheck access. Existing ordinary Lead and Deal URLs must keep working.

## 4. Segments and their filters

The creation flow is **New Call Sheet → Segment → Filters → Matching data → Create Sheet**. Segment is the parent audience configuration; stage, industry, follow-up, assignment, and all other selection filters live inside it, rather than appearing as unrelated top-level creation controls.

A user can create a named segment such as **Manufacturing — Follow-ups Today**, save its source selection and filter rules, and select that segment when creating a call sheet. Segment access follows existing permission rules; selecting a segment never grants source-record access. Preview results are evaluated against current CRM data and the current viewer's permissions.

A segment stores selection rules; a sheet stores the selected calling queue and its progress. Editing a segment updates future previews and newly created sheets. It does not silently reorder or replace entries in existing sheets. Existing sheet records still show current field values, regardless of whether those records continue matching the segment.

Use the existing CRM metadata-driven filter controls and list APIs where possible. Load actual configured statuses instead of hardcoding labels as database values.

| Filter | Proposed behavior |
| --- | --- |
| Source | Leads, Deals, Contacts; optional Organizations |
| Follow-ups Today | Records with an open linked follow-up task due today in the site's timezone |
| Overdue Follow-ups | Open linked follow-up tasks due before today |
| Sales stage | Qualification, Demo/Making, Proposal/Quotation, Negotiation, Ready to Close, Won, Lost, when configured for that source |
| Lead status | Actual configured Lead statuses, including New where applicable |
| Industry | Existing Industry field; optionally the linked Organization's industry where explicitly supported |
| Owner / Assigned to | Existing ownership and assignment fields, with permissions enforced |
| Territory / Organization | Existing fields and permitted linked records |
| Imported batch / new list | Exact import batch or saved CRM view, if the project actually stores that reference |
| Phone availability | Has phone, missing phone; default to callable records |
| Created / Modified date | Date range filters |
| Additional fields | Existing permitted source-specific/custom fields |

**Filter semantics:** Different filter categories combine with AND. Multiple selected values within one category combine with OR. Selected sources are unioned after each source's supported filters and permissions are applied.

Contacts do not automatically have a Deal stage. If a stage filter is selected, expose an explicit **Match linked Deals** option for Contacts; otherwise mark the stage filter unavailable for that source. Apply the same rule to Industry and Organization-derived values. Never silently treat a Contact as having a field it does not store.

The preview should show source badges, source-specific match counts, unsupported filter explanations, and a no-results state. Follow-up matching must deduplicate records with multiple open tasks. Generic Calendar events are not automatically follow-ups.

**Import filtering:** Do not infer an import batch from creation time alone. First inspect the existing import/saved-view metadata. If reliable batch metadata is absent, document that limitation and confirm the required tracking before introducing a new field.

## 5. Sheet contents and duplicate handling

Recommended first version: **fixed membership with live record values**.

- At creation, save references to selected matching records in a stable calling order.
- Later changes to phone, status, notes, or assignment appear from the original record.
- Records added to CRM later do not silently enter the sheet. An explicit **Refresh matches / Add records** action can be a later enhancement.
- Revisiting a sheet preserves its queue and progress across reloads and sessions.
- Enforce uniqueness of `(sheet, source doctype, source name)`.
- The same business can legitimately appear as a Lead, Deal, and Contact. Offer an optional **One entry per normalized phone number** preview setting to avoid repeated calls, while retaining related record links.
- Do not merge or delete CRM records based on matching names or phone numbers. Shared business numbers may represent multiple people.
- Different sheets may reference the same record without duplicating that CRM record.

Recommended list columns: display name, source, organization, phone, stage/status, industry, assigned user, next follow-up, website, Google Maps, sheet outcome, and last attempted time. Show an em dash for unavailable values; preserve existing website and Google Maps links.

### Live data consistency across every view

**Required behavior:** Updating a record from any sheet, the normal Leads/Deals/Contacts pages, or another authorized CRM entry point must show the saved values everywhere that same record or linked shared data is displayed. Sheets must not retain frozen copies of phone numbers, names, industry, website, Google Maps, or other customer fields.

- Save through the original record's existing API and validation. Render sheet entries by resolving their source references to current records.
- After a successful save, invalidate/refetch affected record, list, sheet, segment-preview, and related-record caches. Use the existing realtime update mechanism for other open tabs/sessions, with refetch on focus/reconnect as a fallback. Do not require users to recreate a sheet to see changes.
- Leads, Deals, and Contacts are separate documents. To make shared customer fields consistent across linked documents, define an explicit field-ownership and synchronization map during implementation: for example, canonical Contact phone/email and canonical Organization website/industry where appropriate. Reuse existing synchronization when available; fill confirmed gaps with a permission-checked, transactional update path and loop/conflict protection.
- A mere shared name or phone number is not a reliable relationship. Propagate shared fields only through verified record links. Lead status, Deal stage, sheet progress, and other source-specific fields remain attached to their own document; they must not overwrite unrelated fields.
- A failed save must not display an update as committed elsewhere. Concurrent edits require conflict handling; revoked access must remove stale details rather than broadcasting them to unauthorized viewers.
- Example: editing the canonical phone for a linked customer from a sheet updates the original Contact and every sheet or CRM view rendering that phone. If linked Lead/Deal documents store their own phone copies, the approved shared-field synchronization must update those copies too. Unlinked people with the same number remain unchanged.

This consistency requirement applies in both directions and across all sheets referencing the affected records. Fixed sheet membership does not mean fixed customer data.

## 6. Record detail and calling behavior

Reuse the current generic record page, record scripts, tabs, and permission checks. Do not build a second customer editor. Saving edits updates the source record, so those changes appear in ordinary CRM lists wherever the viewer has access.

Maintain existing actions such as Notes, Tasks, Emails, Attachments, Events, and manual Convert to Deal. Their existing permissions remain applicable.

The existing Call button uses a normalized `tel:` link, with mobile number preferred over phone number. It opens the operating system's default calling handler. Windows Phone Link/Bluetooth pairing remains an OS setup step; the CRM does not establish Bluetooth connections or guarantee that a physical phone's dialer opens.

A Call click is only a dialer launch, not proof that a call connected or finished. Do not automatically mark an entry completed or create a completed Call Log from that click. Let the user record an outcome, follow-up, and any actual Call Log through existing supported workflows.

Suggested queue states: **Pending**, **Attempted**, **Completed**, **Skipped**. Keep these separate from sales stages such as Won or Lost. Reopening completed work must remain possible.

## 7. Conversion and Next behavior

The current Lead implementation remembers a normal Leads-list context in tab memory. Dialer requires its own persistent sheet order and progress; it cannot depend only on that temporary list context.

For conversion inside a sheet:

1. Run the existing Lead-to-Deal conversion with its normal validation and permissions.
2. Preserve the sheet entry's original Lead reference and save the resulting Deal reference as its conversion result.
3. Mark that entry completed only after successful conversion.
4. Open the next pending accessible entry in the sheet's saved order, even when it belongs to a different supported source.
5. At the end, return to the sheet and show **Calling sheet completed**.

Do not append the newly created Deal as another pending call automatically. Outside Dialer, preserve the ordinary Leads-list successor behavior. Failed conversion stays on the current entry and does not advance. Repeated clicks must not create duplicate Deals or duplicate progress updates.

Previous/Next must skip deleted or no-longer-accessible records. At queue end, do not loop silently to the beginning.

## 8. Access and sales hierarchy

A sheet must never grant access to a source record. Every preview, count, list, detail request, update, and navigation step rechecks current source permissions.

- Admin: can manage sheets and records within existing administrative permissions.
- Manager: can access sheets explicitly available to them and only source records allowed by the current reporting hierarchy.
- Sales User: can access their own or explicitly shared sheets and only permitted source records.
- Reassignment or hierarchy changes take effect on the next fetch; stale sheet references must not expose cached record details.
- Sharing a sheet does not assign its Leads or Deals, change reporting lines, or share the underlying records.

Important existing limitation: Lead/Deal hierarchy restrictions do not imply equivalent restrictions on Contacts and Organizations. If those sources currently have broader visibility, Dialer inherits that visibility. Team-private Contacts require a separate, explicit permission change; a Dialer filter is not an authorization boundary.

Recommended initial sharing model: sheets are private to their creator, with explicit sharing through existing Frappe mechanisms where supported. Avoid introducing a second team-permission system.

## 9. Proposed persistence and implementation

First inspect whether existing saved views can represent sheet filters and whether a suitable queue entity exists. Saved views can supply filter presets, but filters alone do not represent fixed mixed-source membership and per-entry progress.

If no existing entity supports those needs, propose the minimum persistent model:

| Entity | Minimum purpose |
| --- | --- |
| Segment, if existing saved-view configuration cannot represent it | Name, creator, source selection, filter specification; references only, no copied customer data |
| Call Sheet | Name, creator, selected segment reference and creation-time selection specification, creation timestamp, sheet lifecycle |
| Call Sheet Entry | Parent sheet, stable order, source doctype/name reference, queue state, attempt timestamp, optional converted Deal reference |

Use a supported Dynamic Link/source-reference pattern. Decide between a child table and independently paginated entries after checking expected sheet sizes; avoid loading thousands of child rows merely to open a sheet. Per-viewer counts should be computed with permission checks, not trusted from a globally visible stored total.

Frontend integration points:

- Existing sidebar configuration/store and `AppSidebar.vue`: insert Dialer after Dashboard without bypassing customization behavior.
- `frontend/src/router.js`: add Dialer, sheet list, and sheet-context record routes.
- Existing GenericList/filter controls: reuse metadata, columns, sorting, preview behavior, and pagination.
- Existing generic record page and `crm/crm_pages/doctypes/crm_lead/record.js`: reuse detail rendering and conversion hooks.
- `frontend/src/composables/leadCalling.js` and `LeadCallAction.vue`: reuse phone normalization and calling behavior; introduce sheet-aware queue navigation through supported context mechanisms.

Backend rules:

- Prefer existing `crm.api.record`, list methods, and `frappe.client` where they provide the operation safely.
- New feature-specific whitelisted methods belong under an approved `crm/api/<package>/`, such as `crm/api/lists/` or `crm/api/activity/`, following repository conventions.
- Reads use GET; writes use POST; use typed arguments, bounded pagination, documented response keys, and contract/API-rule tests.
- Use permission-checked queries and server-side source allowlists. Never use `get_all` or `ignore_permissions=True` to assemble a user's call queue.
- Creation must be transactional and handle duplicate submissions safely. Large selections need an explicit maximum or a supported background-job workflow with progress.

## 10. Implementation phases

1. **Confirm field mappings:** inspect statuses, follow-up Task fields, industry links, imported-list metadata, source permissions, and expected sheet size.
2. **Segments and sheet creation:** sidebar entry, named segments containing sources and filters, segment preview, named sheets, fixed membership, uniqueness checks, and private access.
3. **Calling workspace:** sheet list, existing record detail reuse, Call, Previous/Next, outcome/progress persistence, and return navigation.
4. **Conversion integration:** successful conversion advances through the sheet without duplicating entries; failures stay in place.
5. **Validation and deployment:** meaningful automated checks, before/after screenshots, build, migration if new DocTypes are approved, and live verification.

## 11. Acceptance checks

- Dialer appears immediately after Dashboard.
- A user can create and reopen several uniquely identified named sheets.
- Filters return the same permitted records in preview and sheet creation.
- Today/overdue follow-ups respect timezone, task state, and record linking.
- Stage filters handle Leads, Deals, and linked Contacts explicitly.
- All matching records works beyond the first preview page.
- Sheet creation never creates duplicate CRM customer records.
- Clicking an entry opens the correct existing source detail experience with sheet breadcrumbs.
- Phone, website, and Google Maps display where available.
- Filters appear inside Segment; users can save/select named segments and preview current matches.
- Saving from Dialer changes the original record.
- Editing from any CRM page updates all sheets and related views displaying the affected data, including other open sessions through realtime/refetch.
- Verified linked Leads, Deals, Contacts, and Organizations synchronize approved shared fields; unrelated records and source-specific stages remain unchanged.
- Segment rule edits do not silently replace an existing sheet queue, while customer-field edits remain visible everywhere.
- Call opens a valid `tel:` URI; automated tests do not place real calls.
- Progress survives reload and another login session.
- Conversion opens the next pending sheet entry; failed conversion does not advance.
- Last entry returns to the sheet completion view.
- Two teams cannot gain source access through sheet sharing, guessed URLs, counters, or stale references.
- Revoked access, deleted records, duplicate phones, and concurrent updates are handled without exposing data or losing queue progress.

## 12. Flow diagrams

```mermaid
flowchart TD
    A[Sidebar: Dashboard then Dialer] --> B[Dialer: saved sheets]
    B --> C[New Call Sheet]
    C --> D[Sheet name and Segment selection]
    D --> SEG[Segment: source selection and audience rules]
    SEG --> E[Filters inside Segment: stage / follow-up / industry / assignment]
    E --> F[Permission-checked preview]
    F --> G[Select records or all matches]
    G --> H[Create fixed sheet references]
    H --> I[Sheet calling list]
    B --> I
    I --> J[Existing CRM record detail in sheet context]
    J --> K[Call via default tel handler]
    K --> L[User completes conversation]
    L --> M[Update original record / follow-up / outcome]
    M --> SYNC[Refresh all sheets and related CRM views; sync approved linked shared fields]
    SYNC --> N{Convert Lead?}
    N -->|No| O[Save and Next]
    N -->|Yes| P[Existing conversion workflow]
    P -->|Failure| J
    P -->|Success| Q[Store Deal reference and complete entry]
    Q --> R{Next permitted pending entry?}
    O --> R
    R -->|Yes| J
    R -->|No| S[Return to sheet: completed]
```

```mermaid
sequenceDiagram
    actor User
    participant UI as Dialer UI
    participant API as CRM APIs
    participant ACL as Source permissions
    participant DB as CRM records and sheet references
    User->>UI: Select Segment and configure its filters
    UI->>API: Preview matching records
    API->>ACL: Apply current user's permissions
    ACL-->>API: Allowed query scope
    API->>DB: Fetch bounded results
    API-->>UI: Permitted preview
    User->>UI: Create named sheet
    UI->>API: Create references to selected records
    API->>ACL: Recheck selected record access
    API->>DB: Save sheet and ordered entries transactionally
    User->>UI: Open entry and save changes
    UI->>API: Existing source-record update
    API->>ACL: Check write permission
    API->>DB: Update original record and approved linked shared fields
    API-->>UI: Invalidate caches and notify authorized views to refetch
    User->>UI: Next or successful conversion
    UI->>API: Save progress and request successor
    API->>ACL: Recheck successor visibility
    API-->>UI: Next entry or completion
```
