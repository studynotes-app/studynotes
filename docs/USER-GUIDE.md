# StudyNotes – user guide

## Install

1. Run `StudyNotes-Setup-<version>.exe`. Updating from an older version: just install over it, your notes stay where they are.
2. Windows SmartScreen may say "Windows protected your PC", because the app isn't code-signed. Click **More info → Run anyway**.
3. No installer wanted? Unzip `StudyNotes-<version>-win-x64.zip` anywhere and start `StudyNotes.exe`.

### Graphics tablet (Wacom, XP-Pen, Huion)

Pen pressure only works when the driver sends Windows Ink:

- **Wacom:** Wacom Tablet Properties → Mapping → tick **Use Windows Ink**
- **XP-Pen / Huion:** driver settings → enable **Windows Ink**

Pen buttons: the eraser end of the pen and the side (barrel) button both erase while you hold them; let go and you write again.

## First start

A **Welcome to StudyNotes** window says in short what happens to your data. It links to the terms of use and the privacy
policy, which open inside the app. Click **Continue** to accept them. To read them again, open **Settings → About →
Terms and privacy**.

## The guide inside the app

**Settings → Guide** shows a short clip and a few lines for each function, only for the functions your device has. On a
phone the clips are filmed on a phone. If your computer or phone asks for less motion, a clip waits until you tap it.

![The library with folders and notebooks](guide/library.webp)

## Your notes and sync

- Notes are saved automatically, as you write.
- They are stored as plain folders. The default location is `Documents\StudyNotes`.
- To sync between PCs: use the built-in **Google Drive sync**, or open **Settings → Library & backups → Change…** and pick a folder inside OneDrive or Dropbox.
- Don't edit the same notebook on two PCs at the same time. If the sync client creates conflict copies, StudyNotes leaves them alone.
- On Windows, deleted notebooks and folders go to the Recycle Bin. In a library on a drive without one
  (a USB stick, a network drive), in the web app and on Android, iPhone and iPad they go
  to **Trash** in the library (on a phone under **More**). After 30 days there an item is deleted for good.

Folder layout, one folder per notebook:

```
<Library>\<Folder>\<Notebook>\notebook.json   page list, title, last position
                               source.pdf      your imported PDF (never modified)
                               pages\*.json    ink and text per page
                               text.json       PDF text for search
                               cover.png
```

## Settings, stickers and AI keys on all your devices

Signed in to Google Drive, StudyNotes brings along the Pro icon, pens and favourites, colours,
paper and notes style, PDF size, reading and writing options, the AI provider and model with your own instructions, and your
Telegram sticker packs. Changes apply without a restart, also while a notebook is open. What belongs to one device stays
there: interface language, light or dark theme and design, window, folders, paired devices, microphone, tablet buttons, shortcuts, finger or mouse drawing, licence and sign-in.

- A device that had its own settings takes over those of the account.
- **Settings → Cloud sync → Sync settings and stickers** switches it off for this device.
- **Sync AI keys (encrypted)** is asked once for your account; your other devices then take the keys by themselves (a phone may
  want one tap on **Sign in** first). The keys are stored encrypted in your Google Drive (this needs Google Drive;
  with Nextcloud or WebDAV only settings and stickers travel). Switching it off keeps the keys on the device.

## Recordings from the phone to the PC

Lectures recorded on the phone go to your PC, which turns them into text. Phone and PC find each other by themselves:

1. Sign in to Google Drive with the same account in StudyNotes on the phone and on the PC.
2. Leave StudyNotes open on the PC, with **Lecture recordings** on in Settings › Phone and computer (it is on by default).
3. Record a lecture, or open the PC connection on the phone. Connecting can take 15 minutes.

- Without Google Drive, or to connect at once: on the PC open Settings › Phone and computer, press **Pair a phone** and scan
  the code with the phone, in the same section of its settings.
- The same section says what goes through the computer: lecture recordings, dictation and the AI assistant (the last two with
  Pro). Each has its own switch. With **Lecture recordings** off, nothing is lost: recordings wait on the phone, or
  in your Google Drive if the phone is signed in there, and come to the computer when it is on again. Switches do not disconnect anything; only **Remove** (PC) and **Disconnect** (phone) do.
- A phone connected this way cannot use the AI of the PC until you select **Allow** in the list of phones.
- A phone or PC you remove does not come back by itself. Scan the code to connect it again.
- **Connect through my Google account** switches this off, on the phone and on the PC.
- When the PC cannot be reached, recordings go through your Google Drive over Wi-Fi: after 30 minutes, or after 5 when the
  PC has not answered in the last 12 hours.

## StudyNotes Pro on several devices

Link your key to your Google account (Settings → StudyNotes Pro) and you never type it again: signing in to Google Drive
in StudyNotes with that account switches Pro on. A linked key works on 10 devices, a key without Google on 3; a browser
counts as a device.

## Features

- **Library:**
  - Folders and notebooks with covers: **New → Notebook** lets you try covers and papers before you create it
  - Choose several items (Ctrl + click; on a phone hold one, then tap the others) and move them with **To folder**
  - Rename, duplicate, move (also by drag & drop onto a folder), delete
  - Text notes (**New → Text note**): Markdown with formulas, tables, checklists and images
  - Drag PDFs from Explorer into the window to import them
- **PDF:**
  - Only visible pages are rendered; the rest load on demand, so huge PDFs stay fast
  - Pages get a quick preview while you scroll fast, then turn sharp
  - Zoom up to 600% with Ctrl + mouse wheel or a touchpad pinch
- **Writing:**
  - Scribble back and forth over handwriting to erase it
  - **Handwriting becomes text** (Pro, on Windows; Ctrl + Space): write, pause, and the words turn into typed text. On lined paper they go on the lines, in a PDF they stay where you wrote them
  - **Formula…** in the insert menu builds a formula from signs, or from LaTeX
  - Paste formatted text, Markdown or LaTeX
- **Paper notebooks:**
  - Blank, lined, narrow ruled, grid or dotted paper
  - A4, A5, Letter or A4 landscape
  - You can insert paper pages anywhere in a PDF too
- **Tools:**
  - Pen (ballpoint or fountain, with pressure) and highlighter (straight-line mode)
  - Pencil: hold it flat to shade with a wide line (Apple Pencil, S Pen and other pens that report their tilt)
  - Eraser: partial or whole stroke, optionally highlighter only. With an opacity below 100 % it makes ink paler instead of removing it
  - Lasso: select, then move, resize, recolor, cut, copy, paste, duplicate or delete
  - Shapes: line, arrow, rectangle, ellipse, triangle
  - **Draw & hold:** keep the pen still at the end of a stroke to snap it into a clean line, rectangle, triangle or circle (switch: three dots of the shapes tool)
  - Width and opacity: the three dots of a tool, or Alt + mouse wheel over the page for the width
  - Text boxes (Unicode, so Cyrillic and umlauts work)
- **Pages:**
  - Thumbnail sidebar
  - Insert, duplicate, delete, reorder by drag & drop, go to page
- **Search:**
  - Ctrl+F searches the PDF text and your typed notes, then highlights the hit on the page
  - The library search box searches across all notebooks
  - On the computer, scanned PDFs get a text layer when you open them, so you can search them too
- **Export:**
  - Whole notebook, current page or a page range, to PDF
  - Ink stays vector, so it's sharp at any zoom, and the original PDF pages are kept intact
  - **File size** in the export and send menus: *Balanced* (default) gives photos the sharpness their size on the page needs, *Small file* goes further, *Original quality* puts them in as stored. The notebook itself is never changed.
  - **Export as StudyNotes file…** (menu of a notebook or folder, export menu of the open notebook) writes a `.studynotes` file for somebody else in which everything stays editable; open it with a double click, by dropping it on the library or with *Import notes…*. Chats with the assistant, links to lecture recordings and your progress with the study cards are not in it. Pages you deleted from a PDF and the cropped-away part of a picture can still be inside the file; to share only what is visible, export a PDF.
- **Undo / redo** for everything, including page changes.
- **Tabs** for several open notebooks.
- **Setting up the AI assistant** (Pro): StudyNotes has no AI of its own. **Settings › AI assistant** shows a short tour the
  first time; **How it works** opens it again. There are two ways:
  - **API key** of Google, OpenAI or Anthropic: works everywhere, the service bills the requests.
  - **Your subscription on the computer** (Claude, ChatGPT or a Google account): press **Connect**. If the helper program of the
    maker is missing, StudyNotes for Windows asks and then installs it with the maker's own installer, from `claude.ai`,
    `chatgpt.com` or `antigravity.google`. You can close the settings meanwhile; opened again, they show how far it is, or
    **Sign in** when it is done. The sign-in opens in your browser. A phone can use it through the computer:
    **Settings › Phone and computer**.
- **Assistant updates** (desktop, Pro): once a day StudyNotes checks whether Claude Code, Codex or Antigravity has a newer
  version, only for the assistants you use in StudyNotes. A click on the small notice next to the library title
  installs it; its cross hides that version. Settings › AI assistant has **Update** on each assistant and **Update all**. For
  installs StudyNotes cannot update itself (Homebrew, winget, Chocolatey) use the program they were installed with. The check asks
  `registry.npmjs.org` (Claude Code, Codex) or Google's Antigravity update server for the newest version number and sends
  nothing about you or your notes. Switch it off with **Check for assistant updates** in Settings › AI assistant.

![Handwriting and a drawing on a lined page](guide/write.webp)

![Highlighter, ink and a margin note on a PDF page](guide/pdf.webp)

![Building a formula](guide/formula.webp)

## Study cards

Switch on **Study cards** under **Settings → Add-ons**. Make decks for a notebook or a text note, or import Anki decks.
Click or tap a card to see the answer, then grade it with **Again**, **Hard**, **Good** or **Easy**: it comes back when it
is due.

The automatic backups keep every deck too. **Restore from backup…** in the menu of a deck or of the cards of a folder adds
an earlier copy as a new deck; the cards of a notebook come back with the notebook.

![A study card with its answer](guide/cards.webp)

## Lectures and recordings

- Record lectures in the phone app. On the computer they appear under **Lectures** in the library with their transcript.
- Select words in a transcript and choose **To note** to put them into a note with a link back.
- On the phone, open a recording to play it; a transcript made on your computer appears there too.

![Lecture transcripts on the computer](guide/lectures.webp)

## Study session and screen recording

Both are free add-ons for the computer (Screen recording: Windows only).

- **Study session:** **More → Study session** in a notebook. It collects text and pictures from other programs while you
  study: copy, hold Alt and drag an area, or speak a remark with the microphone in the bar. **Finish** opens the review:
  **Lay out without AI** puts everything on the page, or Claude writes the notes (Pro).
- **Screen recording:** **Record the screen** in the library. Choose **Only StudyNotes** or the whole screen, then
  **Start recording**; **Stop and save** keeps the video on this computer.

## Light and dark

The moon button in the library turns the window dark. Settings offers Light, Dark and Black themes; more designs come with
StudyNotes Pro. On a phone, **Appearance** also has **Glass** and the items of the **Bottom bar**.

![The library in the dark theme](guide/library-dark.webp)

## On a phone

- The bar at the bottom leads to the library, the Guide, Settings and, when switched on, Recordings and Cards.
- **+** creates something new in the library; in a notebook it adds a photo, a sticker or a page.
- Tap a favourite pen to switch to it.
- Hold an item in the library to select it.

## One folder per subject

- Keep the notebooks, PDFs and text notes of a subject in one folder.
- A finished lecture transcript of that subject shows in the folder as a card. Select it to open the transcript.
- To move a lecture that has a study note to another subject, choose **Move to…** in the menu of its card.

## Search inside a text note

**Ctrl+F** opens a small search bar over the note; on a phone choose **Search** in the note's ⋯ menu. All matches are marked,
without regard to case and accents, also in tables, code and the LaTeX of formulas. **Enter** or **F3** goes to the next one,
**Shift** goes back, **Esc** closes and leaves the cursor at the match.

## Source links in text notes

A phrase in a text note can lead to the place where it comes from: a note, a notebook page or a moment in a lecture.

- Select some words and choose **Link to source**, or type `/` and choose **Link to source**.
- Select the linked phrase to open the source. **Back to note** returns you to the same place.
- **Source links** in **Note options** switches the links of one note off and on. Off, the phrases are plain text; nothing
  is deleted.
- Exported files keep the phrases without the source links.

## To note and To page

- **Lasso** selection → **To note**, then **As text** or **As picture**. Text selected on a PDF page, or in a lecture
  transcript, has **To note** too.
- Pick a text note or **New note**. A link in the note leads back to the source.
- **To a text note…** in the menu of a notebook or PDF makes a new note from the pages you choose. **Fast, on this
  computer** or, with the AI assistant (Pro), **More exact, with AI**. The source is not changed.
- The other way round: select text in a text note and choose **To page** to put it on a notebook page.

## Assistant in text notes

Answers in the chat (here and everywhere else) show formulas, tables, code, lists, quotes and links as text notes do.
Links open in your browser; **Copy** still gives the Markdown text.

On the computer, with StudyNotes Pro. Open the assistant in a text note that is in a subject folder.

- **Read from the folder** lists the notebooks, PDFs and lectures it may read. Untick one and the assistant cannot read it.
- Ask about the subject, or tell the assistant what to write into the note.
- It links phrases to their source only when the app finds the quoted words there.

## PDF tools

Open **PDF tools** in the library (on a phone under **More**).

| Tool | What it does |
|---|---|
| **Merge** | Several PDFs into one |
| **Split** | By pages, ranges or bookmarks |
| **Compress** | Makes the file smaller: **Gentle**, **Moderate** or **Strong** |
| **Pictures to PDF** | Photos and scans in one document |
| **PDF to pictures** | Every page as its own file (PNG or JPEG) |
| **Fill & sign** | Fill in a form and sign it (computer only) |

The original files are never changed. Choose **Save to this device**, or **Add to library** for a new PDF. A signed PDF
loses its signature in the new file.

## Shortcuts

In **Settings → Keyboard shortcuts**, click a key and press the new combination. **Esc** cancels, and **Reset to default** restores the original key. The **StudyNotes** badge marks handwriting-to-text, the PDF window, and the study session. The table below shows defaults.

| Keys | Action |
|---|---|
| V | Select tool |
| P / H / E | Pen / Highlighter / Eraser |
| L / S / T | Lasso / Shapes / Text |
| K | Laser pointer |
| Space + drag, middle mouse | Pan |
| Ctrl + wheel, Ctrl + / − | Zoom |
| Ctrl + wheel, Ctrl + / − / 0 in Settings | Size of the whole interface (also Settings → General → Interface size) |
| Ctrl + 0 | Fit width |
| Ctrl + Z / Ctrl + Y | Undo / Redo |
| Ctrl + C / X / V, Ctrl + Shift + D, Del | Copy / Cut / Paste / Duplicate / Delete selection |
| Ctrl + Space | Toggle live handwriting to text |
| Ctrl + D | Open a PDF in the reference reader |
| Ctrl + E | Start or finish a study session, even in another app |
| Ctrl + J | Toggle the AI assistant |
| Ctrl + F | Search in notebook |
| Ctrl + Shift + B | Show / hide page thumbnails |
| PgUp / PgDn | Previous / next page |
| Ctrl + W, Ctrl + Tab | Close tab, next tab |
| Alt + wheel | Resize the selection, or the size of the current tool |
| Ctrl + G / Ctrl + Shift + G | Group / ungroup |
| Pen side button (hold) | Erase, then back to the pen |

By default the mouse draws too. If you'd rather scroll with the mouse and only write with the pen, turn off **Settings → Mouse can draw**.
