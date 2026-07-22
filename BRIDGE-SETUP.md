# Setting up the WhatsApp bridge on the office computer

The app itself lives on Vercel and needs no computer of yours. The **bridge**
is the one piece that must run on a machine you own: it holds the WhatsApp
login and forwards every incoming text to the app.

Pick a computer that is always on and always online. When it sleeps, reboots,
or loses internet, WhatsApp messages stop being recorded until it is back.

---

## 1. Install Node.js

Download the **LTS** version from <https://nodejs.org> and install it with the
default options. To confirm it worked, open PowerShell and run:

```powershell
node -v
```

Anything starting with `v20` or higher is fine.

---

## 2. Get the project onto the machine

```powershell
cd $HOME\Desktop
git clone https://github.com/chipoagere/OMNI-EXPRESS.git OMNI
cd OMNI
npm install
```

`npm install` takes a few minutes — it downloads the browser the bridge uses to
talk to WhatsApp.

---

## 3. Create the config file

The bridge reads a file called `.env.local` sitting next to it. It is **not** in
GitHub (it holds secrets), so you create it here by hand.

In the `OMNI` folder, make a new file named exactly `.env.local` containing:

```
OMNI_URL=https://omni-express-omega.vercel.app
BRIDGE_SECRET=<the same value that is set in Vercel>
WHATSAPP_ACCEPT_ALL=true
```

Two things matter:

- **`OMNI_URL`** must be the live Vercel address, with `https://` and no
  trailing slash. This is what points the bridge at the live app instead of a
  local one.
- **`BRIDGE_SECRET`** must be character-for-character identical to the value in
  the Vercel dashboard (Settings → Environment Variables). If it differs, the
  bridge cannot read the branch phone list and logs a `403`.

`WHATSAPP_ACCEPT_ALL=true` means **any** phone number can text in a
transaction. That is fine while piloting. Before real customer money, set it to
`WHATSAPP_ACCEPT_ALL=` (empty) and set `WHATSAPP_ENFORCE_ALLOWLIST=true`, so
only the branch phones registered on the Branches screen are accepted.

---

## 4. Start it

```powershell
node whatsapp-bridge.mjs
```

The first time, it prints a QR code in the window. On the phone holding the
OMNI number: **WhatsApp → Settings → Linked Devices → Link a device**, and scan
it. The session is saved to `.wwebjs_auth`, so you only ever scan once on this
machine.

You are looking for:

```
OMNI WhatsApp bridge is LIVE. Forwarding texts -> https://omni-express-omega.vercel.app/api/webhook/whatsapp
[sync] Branch phones from the app: 263785844240, 263784015494
```

That second line is the proof the secret matches and the bridge is talking to
the live app. If instead you see `Cannot reach the app at ...`, the `OMNI_URL`
is wrong or the machine is offline.

---

## 5. Test it end to end

Text the OMNI number something like:

```
Pomona received 500 from John Doe
```

It should appear on the dashboard within a few seconds, marked unverified and
waiting for someone to confirm it. If it does, you are done.

---

## 6. Keep it running after a reboot

Left as-is, the bridge stops the moment that PowerShell window closes or the
machine restarts. To start it automatically:

1. Open **Task Scheduler** → **Create Task** (not "Basic Task")
2. **General:** name it `OMNI WhatsApp Bridge`. Tick **Run whether user is
   logged on or not**.
3. **Triggers:** New → Begin the task **At startup**
4. **Actions:** New → Start a program
   - Program: `node`
   - Arguments: `whatsapp-bridge.mjs`
   - Start in: `C:\Users\<you>\Desktop\OMNI`
5. **Settings:** tick **If the task fails, restart every 1 minute**

Also set the machine to never sleep: **Settings → System → Power → Screen and
sleep → Sleep: Never**.

---

## Moving the existing session instead of re-scanning

Optional. If you would rather not scan the QR again, copy the `.wwebjs_auth`
folder from the old machine into the new `OMNI` folder before step 4.

Treat that folder like a password: it grants full access to the WhatsApp
account. Move it on a USB stick, not through email or a cloud drive, and delete
it from the old machine afterwards so only one computer holds the session.

---

## When something is wrong

Look at the window the bridge is running in — it explains itself.

| What it says | What it means |
| --- | --- |
| `Cannot reach the app at ...` | `OMNI_URL` is wrong, or this machine is offline |
| `403` on the branch phone sync | `BRIDGE_SECRET` does not match Vercel |
| Nothing at all when you text | The bridge is not running, or the phone lost its link |
| `[recorded] ...` | Working correctly |

For anything on the app side (a transaction that arrives but errors), the real
error is in the Vercel dashboard under the **Logs** tab.
