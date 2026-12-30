# Start here

Follow these in order. Nothing earlier is assumed.

---

## 1. Install two things (once)

1. **Node.js** — download the LTS version from https://nodejs.org and install it with all the default options.
2. **Git** — download from https://git-scm.com/downloads and install with all the default options.

Then open a terminal and check both work:

- **Windows:** press Start, type `cmd`, press Enter.
- **Mac:** press Cmd+Space, type `terminal`, press Enter.

Type these two lines, pressing Enter after each:

```
node --version
git --version
```

Each should print a version number. If either says "not recognised", restart
your computer and try again.

---

## 2. Put the project somewhere

1. Unzip `one-shot.zip`. You get a folder called `one-shot`.
2. Move that folder somewhere you will find it again, for example
   `C:\Users\<you>\Documents\one-shot` on Windows.

Now open a terminal **inside that folder**:

- **Windows:** open the `one-shot` folder in File Explorer, click the address
  bar at the top, type `cmd`, press Enter.
- **Mac:** right-click the `one-shot` folder, choose
  "New Terminal at Folder".

Check you are in the right place by typing:

```
dir
```

(On Mac use `ls`.) You should see `index.html`, `game.js`, `levels.js` and others.

---

## 3. Check the game is healthy

Run these three, one at a time:

```
node test-levels.js
node test-handmade.js
node security-audit.js
```

Expected:

- the first ends with `every generated level has a winning shot.`
- the second ends with `every hand-made level has at least one winning shot.`
- the third ends with `PASSED. Nothing to fix.`

If any of them fails, stop and fix that before going further.

---

## 4. Play it on your own machine

```
node build.js
npx serve dist
```

The terminal prints an address like `http://localhost:3000`. Open it in Chrome.

Press Ctrl+C in the terminal to stop the server when you are done.

**Also test it on your phone.** With `npx serve dist` still running, the
terminal also prints a second address starting with `http://192.168...`.
Open that one on your phone, on the same wifi. Hold the phone sideways.

---

## 5. Put it on GitHub

Create an empty repository named `one-shot` at https://github.com/new.
Do **not** tick "Add a README".

Then, in the terminal inside your `one-shot` folder:

```
git init
git add .
git commit -m "One-Shot: physics game, 20 levels plus endless"
git branch -M main
git remote add origin https://github.com/AryanSinghal143/one-shot.git
git push -u origin main
```

If it asks for a password: GitHub no longer accepts your account password.
Go to GitHub → Settings → Developer settings → Personal access tokens →
Tokens (classic) → Generate new token, tick `repo`, and paste that token
as the password.

---

## 6. Publish free on itch.io

1. Sign up at https://itch.io.
2. Go to https://itch.io/game/new.
3. Fill in the title and description.
4. **Kind of project:** `HTML`.
5. Upload `one-shot-itch.zip`. Tick **"This file will be played in the browser"**.
6. Set **Embed options → Manually set size**: width `960`, height `596`.
7. Tick **Fullscreen button** and **Mobile friendly**.
8. **Pricing:** `No payments` or `Donations`.
9. **Visibility:** Public. Click **Save & view page**.

Done. You now have a public link.

---

## 7. Submit to CrazyGames

**Do this first:** at https://developer.crazygames.com, create your account and
finish **payment onboarding**. There is a "hold payments" option if you do not
have bank details ready. You cannot submit until this is done.

Then:

1. Build the Basic Launch version:
   ```
   node build.js crazygames
   ```
   This creates a folder called `dist-crazygames`.
2. In the developer portal, click **Submit a game**.
3. Upload the **contents** of `dist-crazygames`. If the page refuses a zip,
   drag the files in directly.
4. Set orientation to **Landscape**.
5. Fill in the title, description and tags (see `LISTING.md`).
6. Submit.

**Important:** upload `dist-crazygames`, NOT `dist-crazygames-full`.
The full build has ads switched on, and ads are forbidden during Basic Launch.

---

## 8. After CrazyGames selects you for Full Launch

Only then:

```
node build.js crazygames-full
```

Upload `dist-crazygames-full`. That is the build that earns money.

---

## Day-to-day commands

| What you want | Command |
|---|---|
| Play locally | `node build.js` then `npx serve dist` |
| Check levels are beatable | `node test-handmade.js` |
| Check generated levels | `node test-levels.js` |
| Check security | `node security-audit.js` |
| Build for itch.io / your own site | `node build.js` |
| Build for CrazyGames Basic Launch | `node build.js crazygames` |
| Build for CrazyGames Full Launch | `node build.js crazygames-full` |
| Save your work | `git add .` then `git commit -m "what changed"` then `git push` |

Run `node test-handmade.js` and `node security-audit.js` before every upload.
