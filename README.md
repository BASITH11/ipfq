# IPFQ website

The new IPFQ website, with an admin panel for editing every text and image yourself.

Built with Next.js (the website program) and MariaDB/MySQL (the database that holds the content).
The original WordPress site is kept untouched in `../original-backup`.

**Contents**

1. [What is in this folder](#1-what-is-in-this-folder)
2. [Try it on your own computer](#2-try-it-on-your-own-computer)
3. [Put it on your server (VPS)](#3-put-it-on-your-server-vps)
4. [First login to the admin](#4-first-login-to-the-admin)
5. [Forgot the admin password?](#5-forgot-the-admin-password)
6. [Using the admin](#6-using-the-admin)
7. [Receiving contact form messages by email](#7-receiving-contact-form-messages-by-email)
8. [Backups](#8-backups)
9. [Restoring a backup](#9-restoring-a-backup)
10. [Updating the website program later](#10-updating-the-website-program-later)
11. [Checking that the original content is intact](#11-checking-that-the-original-content-is-intact)
12. [If something goes wrong](#12-if-something-goes-wrong)

---

## 1. What is in this folder

| Folder / file | What it is |
|---|---|
| `src/` | The website and admin panel program |
| `seed/` | The original site's text and images, ready to load into a new database |
| `uploads/` | Images used by the website (created automatically; **back this up**) |
| `scripts/` | Helper commands: loading content, admin password, backups |
| `.env` | Your private settings: database password and secret key (**never share this file**) |
| `.env.example` | A template for `.env` |

---

## 2. Try it on your own computer

You need **Node.js 20 or newer** (<https://nodejs.org>) and **MariaDB or MySQL** (for example XAMPP).

1. Create an empty database called `ipfq` (in phpMyAdmin: *New* → name `ipfq` → collation `utf8mb4_unicode_ci`).
2. In this folder, copy `.env.example` to `.env` and fill it in:
   ```
   DATABASE_URL=mysql://root:@localhost:3306/ipfq      (XAMPP: user root, no password)
   APP_SECRET=<a long random text, see below>
   SITE_URL=http://localhost:3000
   UPLOADS_DIR=./uploads
   ```
   To make a random `APP_SECRET`, run:
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
3. Open a terminal in this folder and run, one at a time:
   ```
   npm install
   npm run db:migrate          (creates the tables)
   npm run seed                (loads the original content and images)
   npm run admin:create        (creates the admin login)
   npm run dev
   ```
4. Open <http://localhost:3000> for the website and <http://localhost:3000/admin/> for the admin.

---

## 3. Put it on your server (VPS)

These steps are for an **Ubuntu 22.04 or 24.04** server. Replace `ipfq.qa` with your real domain
and `/var/www/ipfq` with wherever you want the site. Lines starting with `sudo` need an
administrator account on the server.

### 3.1 Install the programs (once)

```bash
# Node.js 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Database, web server, HTTPS certificates
sudo apt install -y mariadb-server nginx certbot python3-certbot-nginx

# PM2 keeps the website running and restarts it after a server reboot
sudo npm install -g pm2
```

### 3.2 Create the database

```bash
sudo mariadb
```
Then type (choose your own strong password instead of `CHOOSE_A_STRONG_PASSWORD`):
```sql
CREATE DATABASE ipfq CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ipfq_user'@'localhost' IDENTIFIED BY 'CHOOSE_A_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES, LOCK TABLES ON ipfq.* TO 'ipfq_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```
This user can only touch the `ipfq` database, nothing else on the server.
Use only letters and numbers in the password (other characters need special encoding in `.env`).

### 3.3 Copy the website to the server

Copy this whole folder to the server as `/var/www/ipfq/app`, **without** these folders/files:
`node_modules`, `.next`, `uploads`, `backups`, `.env`.
(For example with FileZilla/WinSCP, or `scp`/`rsync`.)

Then on the server:
```bash
cd /var/www/ipfq/app
cp .env.example .env
nano .env
```
Fill in:
```
DATABASE_URL=mysql://ipfq_user:CHOOSE_A_STRONG_PASSWORD@localhost:3306/ipfq
APP_SECRET=<new long random text – run the node command from step 2>
SITE_URL=https://ipfq.qa
UPLOADS_DIR=./uploads
```
Save (Ctrl+O, Enter, Ctrl+X) and protect the file: `chmod 600 .env`

> **Keep `APP_SECRET` the same forever** once the site is live. It locks the saved email password;
> if it changes, you just re-enter the email password under *Email settings*.

### 3.4 Install, load the content, start

```bash
cd /var/www/ipfq/app
npm ci
npm run db:migrate
npm run seed
npm run admin:create
npm run build
pm2 start npm --name ipfq -- start -- -p 3000
pm2 save
pm2 startup          # prints one command: copy and run it, so the site starts after a reboot
```

> **Moving content you already edited on your computer?** Instead of `npm run seed`, export the
> `ipfq` database on your computer (phpMyAdmin → Export), import it on the server
> (`gunzip`/`mariadb ipfq < file.sql`), and copy your computer's `uploads` folder to
> `/var/www/ipfq/app/uploads`. Then skip `npm run admin:create` (your admin login comes along).

### 3.5 Web server (nginx)

Create `/etc/nginx/sites-available/ipfq` with:

```nginx
server {
    listen 80;
    server_name ipfq.qa www.ipfq.qa;

    # Image uploads in the admin (10 MB images + form)
    client_max_body_size 12m;

    # Website images: served directly, cached by browsers for a year.
    # Only the "images" folder is public; "uploads/originals" is never served.
    location /uploads/images/ {
        alias /var/www/ipfq/app/uploads/images/;
        expires 1y;
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header X-Content-Type-Options nosniff;
        add_header Content-Security-Policy "default-src 'none'; style-src 'unsafe-inline'; sandbox";
        try_files $uri =404;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Turn it on, then add HTTPS (free certificate from Let's Encrypt):
```bash
sudo ln -s /etc/nginx/sites-available/ipfq /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d ipfq.qa -d www.ipfq.qa
```
Make sure your domain's DNS points to the server first. Certbot renews the certificate automatically.

Optional firewall: `sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`

nginx must be able to read the images: `sudo chmod o+x /var/www /var/www/ipfq /var/www/ipfq/app`
(and `uploads/images` is created readable by default).

---

## 4. First login to the admin

Go to **https://ipfq.qa/admin/** and log in with:

| | |
|---|---|
| Username | `admin` |
| Password | `ChangeMe-IPFQ-2026` |

> ⚠️ **Change this password right away.** The admin asks you to choose your own password the
> first time you log in, and the default password stops working once you do. Use at least
> 10 characters; a short sentence is easy to remember and hard to guess.

Safety built in: after 5 wrong passwords the login is locked for 15 minutes; you are logged out
automatically after 12 hours; the admin is hidden from search engines.

---

## 5. Forgot the admin password?

On the server, run:
```bash
cd /var/www/ipfq/app
npm run admin:reset-password
```
It prints a new **temporary password**. Log in with it; you will then be asked to choose a new
password. This also logs out every open admin session and lifts a login lock.

(Another username: `npm run admin:reset-password -- theusername`)

---

## 6. Using the admin

**The golden rule: Save draft → Preview → Publish.** Visitors never see your changes until you
press **Publish**, so you can edit safely.

- **Dashboard** – unread messages, pages with unpublished changes, and details marked
  *“Needs real info”*.
- **Pages** – choose a page to see its sections from top to bottom.
  - **Edit** a section to change its text and photos, then **Save draft**.
  - Arrows move a section up or down; **Hide/Show** removes it from the page without deleting it.
  - **Add a section** adds a new block at the bottom (as a draft).
  - **Preview draft** opens the page with your changes; a yellow bar shows you are previewing.
  - **Publish** makes the changes live. **Discard changes** throws them away and goes back to
    what is live.
  - *Page details* (title and Google description) are saved immediately.
- **Needs real info** – some details from the old website theme were sample text (for example a
  New York address or phone number). They show an amber badge. Replace them with IPFQ's real
  details, then press **Mark as checked**.
- **Contact page map** – open *Pages → Contact Agency → Locations*. For each office, paste the
  place into **Map location**: an address, coordinates (e.g. `25.2854, 51.5310`) or a Google
  Maps link (in Google Maps: *Share → Copy link*). The map below the field updates as you type.
  **Show map** turns the map on or off for that office. With several offices, visitors get one
  map with a button per office.
- **Site settings** – logo, menu, social media links and footer, shown on every page. They have
  their own **Publish site settings** button.
- **Image library** – all images.
  - **Upload image**: choose a file (up to 10 MB), optionally crop it, add a short description.
    Images are resized automatically so the site stays fast.
  - **Crop a copy** makes a new cropped version from the original file; the old one stays as it is.
  - An image that is still used somewhere can't be deleted (the library tells you where it is used).
- **Messages** – everything sent with the contact form. Opening a message marks it as read;
  **Reply by email** opens your email program.
- **News & Articles** – write articles and set them to *Draft* or *Published*. The news area
  (on the home page and at `/news/`) appears on the website only once at least one article is
  published.
- **Email settings** – see the next section.
- **My account** – change your password.

---

## 7. Receiving contact form messages by email

Contact form messages are **always saved** under *Messages*. To also get them by email, open
**Email settings** in the admin and fill in your email provider's *SMTP* details:

| Provider | Mail server | Port | Secure connection |
|---|---|---|---|
| Gmail / Google Workspace | `smtp.gmail.com` | 587 | off |
| Microsoft 365 / Outlook | `smtp.office365.com` | 587 | off |
| Most hosting email | as given by your host | 465 | on |

- **Username / Password**: your email login. Gmail requires an *App password*
  (Google Account → Security → 2-Step Verification → App passwords), not your normal password.
- **Send from**: usually the same address as the username, e.g. `IPFQ Website <info@ipfq.qa>`.
- **Send messages to**: where messages should arrive (several addresses: separate with commas).

Press **Save**, then **Send test email**. If a message couldn't be emailed, open it under
*Messages* and press **Send to my email again**.

---

## 8. Backups

`scripts/backup.sh` saves **the database and all images** (including your original uploaded
files) into `backups/<date-time>/`, and deletes backups older than 14 days.

Turn on the automatic daily backup (3:00 at night):
```bash
cd /var/www/ipfq/app
chmod +x scripts/backup.sh scripts/restore.sh
scripts/backup.sh                     # try it once; it prints "backup OK"
crontab -e
```
and add this line at the bottom:
```
0 3 * * * /var/www/ipfq/app/scripts/backup.sh >> /var/www/ipfq/app/backups/backup.log 2>&1
```

To keep backups longer, put e.g. `KEEP_DAYS=30 ` at the start of the command in that line.

> **Also keep copies somewhere else.** A backup on the same server doesn't help if the server
> itself is lost. Download the `backups` folder regularly (e.g. with WinSCP/FileZilla), or ask
> your hosting company for automatic server snapshots.

---

## 9. Restoring a backup

This **replaces** the current content and images with those from a backup.

```bash
cd /var/www/ipfq/app
scripts/restore.sh                    # lists the available backups
scripts/restore.sh backups/2026-12-09_0300
npm run build && pm2 restart ipfq
```
Type `YES` when asked. The images that were there before are kept aside in a folder named
`uploads.before-restore-<date>` (delete it once you are happy).

To restore on a **new** server: do section 3 up to `npm run db:migrate` (skip `seed` and
`admin:create`), copy the backup folder into `backups/`, run the restore, then continue with
`npm run build` and the `pm2` commands.

---

## 10. Updating the website program later

When you receive a new version of the program files (not needed for content changes – those are
done in the admin):
```bash
cd /var/www/ipfq/app
scripts/backup.sh                     # safety first
# copy the new files over the old ones (again without node_modules, .next, uploads, backups, .env)
npm ci
npm run db:migrate
npm run build
pm2 restart ipfq
```

---

## 11. Checking that the original content is intact

`npm run verify` compares every page of the original WordPress site (`../original-backup`) with
the running new site and writes `../verify-report.md`, listing any original text or image it
can't find. (Run it with the site running; for the server: `BASE=https://ipfq.qa npm run verify`.)

Known, expected differences: the theme's demo news articles, the slider numbers “01.”–“05.”
(the new slider uses dots), the old breadcrumb start word “ipfqatar” (now “Home”), and the
theme's own decoration images, loading screen and payment-card logos.

---

## 12. If something goes wrong

| Problem | What to do |
|---|---|
| Website doesn't load | `pm2 status` (should say *online*); `pm2 logs ipfq` shows errors; `pm2 restart ipfq` |
| “502 Bad Gateway” | The program isn't running: `pm2 restart ipfq` |
| Images missing | Check the `uploads/images` folder exists and nginx can read it (section 3.5) |
| Can't upload a large image | Images must be under 10 MB; check `client_max_body_size 12m` in nginx |
| Locked out of the admin | Wait 15 minutes, or run `npm run admin:reset-password` |
| Changes don't appear | Did you press **Publish**? Preview shows drafts; visitors see only published content |
| Emails don't arrive | Admin → Email settings → **Send test email** shows the error; check the spam folder |

Starting over with the original content (**deletes all pages, sections, settings and images**,
keeps admin login, messages and articles): `npm run seed -- --force`, then
`npm run build && pm2 restart ipfq`.
