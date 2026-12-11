# ICP Kit

The ICP (Individualized Curriculum Plan) feature from IncluMV, packaged so it can drop into another web app.

What's included:

- **The full 12-part ICP form**: student details, medical and background history, learning profile, present levels, skills and strengths, goals, team participants with signatures, and the rest.
- **An indicator picker** with the Maldives curriculum built in: English, Dhivehi, Maths and Science, KG to Grade 6, 533 outcomes and 2,452 indicators. Grades above the student's grade are locked. Teachers can add their own outcomes.
- **Auto-fill**: picking indicators writes part 7 for you (strand, outcome, lettered indicators, success criteria and procedures).
- **Preview, PDF, Word (.docx, the official layout) and print**, in Dhivehi and English with the Faruma font included.
- **Class teacher sharing** (optional). The class teacher needs no account, just a code and a PIN, and sees only their own goals and subject. Everything they send waits for approval.

## Files

| File | What it is | Needed? |
|---|---|---|
| `icp-curriculum.js` | the curriculum data (about 500 KB) | yes |
| `icp-thaana-font.js` | the Faruma font for Dhivehi in previews and PDFs | yes |
| `icp-word-template.js` | the Word template | only for Word export |
| `icp-kit.js` | the ICP form, picker, auto-fill and export | yes |
| `icp-share.js` | class teacher sharing (the inclusive teacher's panel and the class teacher page) | only for sharing |
| `icp-share.sql` | the database part of sharing, for Supabase | only for sharing |
| `demo.html` | a working demo that saves in the browser | example |
| `class-teacher.html` | the page class teachers open | only for sharing |

Load the files in this order:

```html
<script src="icp-curriculum.js"></script>
<script src="icp-thaana-font.js"></script>
<script src="icp-word-template.js"></script>
<script src="icp-kit.js"></script>
<script src="icp-share.js"></script>   <!-- only for sharing -->
```

## 1. Show an ICP

```js
const editor = IcpKit.mount('#icp', {
  icp: savedIcp,                                  // leave out to start a new ICP
  student: { name: 'Ahmed Rayyan', grade: 'Grade 2' },
  school: { name: 'Sunrise Primary School', logo: 'data:image/png;base64,...' }, // the logo is optional
  teacher: { name: 'Aminath Shiuna', role: 'Inclusive education teacher' },
  onChange: icp => saveDraft(icp),                // called about 0.4 s after each edit
  onSave: icp => saveToServer(icp)                // called by the Save button
});
```

`editor` gives you `get()`, `set(icp)`, `update(fn)`, `addIndicators(keys, person)`, `openPicker()`, `preview()`, `refresh()`, `toast(text)` and `destroy()`.

These work without showing the form:

- `IcpKit.create(student)`: a new, empty ICP.
- `IcpKit.addIndicators(icp, ['E2-LSC201#0'], { person })`, then `IcpKit.autoFill(icp)`.
- `IcpKit.toWord(icp, { school })` returns a Blob. `IcpKit.toPdf(icp, { school })` returns a Blob. `IcpKit.print(icp, opts)` prints.
- `IcpKit.download(blob, IcpKit.fileName(icp, 'pdf'))` saves a file.
- `IcpKit.curriculum()`, `IcpKit.indicator(key)` and `IcpKit.addCurriculum(list)` let you read the curriculum or add your own.

**The ICP is a plain JSON object.** Save it however you like: in your own database, in Supabase, or in localStorage. The picked indicators are kept in `icp.goals`, as keys like `'E2-LSC201#0'` (outcome id and indicator number). The person responsible for each goal is in `icp.goalPerson`.

## 2. Class teacher sharing (optional)

1. In Supabase, go to **SQL Editor**, paste all of `icp-share.sql`, and press **Run**. Your inclusive teachers must sign in with **Supabase Auth**.
2. To make sharing a paid feature, edit `icpkit_private.can_share()` in the SQL. By default it lets every signed-in teacher share.
3. Add the panel to the editor:

```js
IcpKit.mount('#icp', {
  ...options,
  share: IcpShare.teacherPanel({
    url: 'https://YOUR-PROJECT.supabase.co',
    key: 'YOUR-PUBLISHABLE-KEY',
    getToken: async () => (await supabase.auth.getSession()).data.session.access_token,
    studentId: student.id,                      // your own id for the student
    classTeacherPage: 'https://your.site/class-teacher.html'
  })
});
```

4. Upload `class-teacher.html` and the `.js` files to your site, and put your project URL and key in it.

### How it works

- **Sharing a code.** The inclusive teacher types the class teacher's name and subject, then taps **Make code and PIN**. The code and PIN appear only once. Send them separately.
- **What the class teacher can do.** They open the page, type the code and PIN, and see:
  - the ICP, showing only their own goals
  - **My goals**: pick indicators (grades above the student's are locked) or write their own
  - **Fill & sign**: the "According to the Mainstream teacher" part of the medical history, the present level for their subject, optional skills, and their signature
  - **Send a note**
  - **Sent**: what they've sent and its status
- **Approving.** Everything the class teacher sends shows up under **From class teachers**. **Approve** adds it to the ICP. Signatures go straight into ICP team participants.
- **Safety.**
  - Codes are random and stored only as SHA-256 hashes, and PINs only as bcrypt hashes.
  - Codes run out on the date you choose.
  - Five wrong PINs lock a code for 15 minutes, and there's also a limit per IP address.
  - **Remove access** works immediately.
  - Every action is written to the log.
  - Row Level Security is on, and no table can be read with the public key.

## Notes

- Needs a modern browser. Works on phones and laptops.
- PDF and Word files are made in the browser, so no server is needed for those.
- The class teacher's name typed on the code must match the "person responsible" on a goal for them to see that goal.
