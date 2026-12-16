# Blog Automation

Every day this app writes new SEO blog posts with AI (Groq) and saves them as
**Drafts** for an admin to review. Nothing reaches the website until an admin
changes a draft's status to **Published** and saves it.

- [1. How it works](#1-how-it-works)
- [2. Daily admin workflow](#2-daily-admin-workflow)
- [3. Local setup](#3-local-setup)
- [4. Live setup (DigitalOcean Droplet)](#4-live-setup-digitalocean-droplet)
- [5. Configuration](#5-configuration)
- [6. Groq limits](#6-groq-limits)
- [7. Troubleshooting](#7-troubleshooting)
- [8. Reference](#8-reference)

---

## 1. How it works

```
 Admin adds topics            Every day 09:00 (Asia/Kolkata)          Next day, admin
 (Topic batches)              run_scheduler -> daily_generate          reviews drafts
 ┌──────────────┐  pending   ┌──────────────────────────────┐ Draft  ┌───────────────────┐
 │ Topic batch  │──topics──▶ │ keyword research (Google)    │──────▶ │ Generated blogs   │
 │ daily_limit  │            │ plan + write article (Groq)  │        │ status: Draft     │
 └──────────────┘            └──────────────────────────────┘        └─────────┬─────────┘
                                   ▲                                           │ status → Published
                                   │ "Generate next day's blogs"               │ + Save
                                   │  button (same command, run early)         ▼
                                                                     ┌───────────────────┐
                                                                     │ Blog (website)    │
                                                                     │ live on /blog     │
                                                                     └───────────────────┘
```

1. **Topics.** An admin pastes a month of topic titles into a *Topic batch*.
   Each batch has a **daily limit**: how many blogs it produces per day.
2. **Generation.** At 09:00 every day the scheduler runs `daily_generate`. For
   every active batch it takes up to *daily limit* pending topics. For each one it:
   - collects real search phrases from Google Autocomplete (Google Trends is used
     when it answers),
   - asks Groq for a plan: title, keywords, outline, FAQs, meta title and
     description,
   - asks Groq to write the article in two halves at the same time,
   - saves the result as a **Draft** in *Blog automation → Generated blogs*.

   Each draft gets a planned publish time of the next day at 09:00. That time
   is only used if the admin chooses *Scheduled*.
3. **Review.** The admin reads and edits the draft, then sets the status:

   | Status | What happens to the website Blog on Save |
   |---|---|
   | **Draft** | Nothing. If a Blog already exists, it is taken off the site. |
   | **Published** | Blog is created or updated and goes live immediately. |
   | **Scheduled** | Blog is created or updated and goes live at *Planned publish at*. A time in the past becomes 5 minutes from now. |
   | **Rejected** | Nothing. If a Blog already exists, it is taken off the site. |

   Every later save keeps the Blog in sync: edits to a published draft update
   the live post.

### Generating ahead of time

The **"Generate next day's blogs"** button at the top of *Generated blogs* runs
the same generation immediately, in the background. It fills the first day,
from tomorrow on, that still has room under the daily limit.

Example with a daily limit of 4:

| When | Fills |
|---|---|
| 3 Dec, 09:00 (automatic) | 4 drafts for 4 Dec |
| 3 Dec, admin clicks the button | 4 drafts for 5 Dec |
| 4 Dec, 09:00 (automatic) | nothing, because 5 Dec is already full |
| 5 Dec, 09:00 (automatic) | 4 drafts for 6 Dec |

The button only moves blogs earlier; it doesn't add extra ones. While a run is
in progress the button is disabled. Only one generation can run at a time,
whether automatic or manual (see [the lock file](#lock-file)).

### Files

| File | Purpose |
|---|---|
| `models.py` | `TopicBatch`, `Topic`, `GeneratedBlog` |
| `admin.py` | Admin screens, status sync on save, the generate button |
| `management/commands/daily_generate.py` | The generation command |
| `services/keywords.py` | Google Autocomplete / Trends research |
| `services/writer.py` | Prompts: plan and article |
| `services/llm.py` | Groq client, retries, model fallback |
| `services/publisher.py` | Copies a `GeneratedBlog` into the website `Blog` model |
| `services/slots.py` | Publish-day calculation and the run lock |
| `templates/admin/blog_automation/generatedblog/change_list.html` | The button |
| `ProjApp/management/commands/run_scheduler.py` | Long-running scheduler: 09:00 generation and 23:30 blog backup |

---

## 2. Daily admin workflow

Open **Admin → Blog automation**.

**Once a month: add topics**
1. *Topic batches → Add* (or open the current batch).
2. Give it a name, e.g. `January 2027`, and set the **Daily limit**.
3. Paste one topic per line into **Bulk topics** and save.
4. Untick **Is active** on old batches that you don't want used any more.

**Every day: review drafts**
1. *Generated blogs*. Filter by **Status = Draft**.
2. Open a draft. Check the facts: the AI can invent numbers and rules. Fix the
   text and add an image if wanted.
3. Set **Status → Published** and click **Save**. The message
   *"Blog #N is live on the website"* confirms it went live.
   - To publish later instead: pick **Scheduled**, set *Planned publish at*,
     then save.
   - To discard: pick **Rejected**.
4. Bulk actions on the list: *Publish selected now*, *Schedule selected*,
   *Reject selected*.

**Failed topics.** Under *Topics*, filter by **Status = Failed** to see each
error. Select the topics and run *Reset selected topics to pending* to try them
again. Failed topics are not retried automatically.

---

## 3. Local setup

Windows paths are shown below. On macOS/Linux use `venv/bin/python`.

```powershell
cd "C:\Users\DELL\Delemon Projects\Leaders-Fort"
python -m venv venv                   # first time only
venv\Scripts\activate
pip install -r requirements.txt       # see the note below
```

> `requirements.txt` currently lists only `APScheduler`. The app also needs
> Django, `django-ckeditor-5`, `openai`, `bleach`, `pytrends`, `requests`,
> `python-dotenv`, `django-import-export` and others. Generate a complete file
> from a working environment with `pip freeze > requirements.txt` and commit it.

**Environment.** Add the Groq key to `.env` in the project root:

```
GROQ_API_KEY=gsk_...
```

> `.env` holds secrets. Keep it out of git: add it to `.gitignore` and run
> `git rm --cached .env` if it is already tracked.

**Database and admin user**

```powershell
python manage.py migrate
python manage.py createsuperuser      # if you don't have one
python manage.py runserver
```

Open http://127.0.0.1:8000/admin/ and add a Topic batch with a few topics.

**Generate once, by hand**

```powershell
python manage.py daily_generate                  # fills tomorrow (up to the daily limit)
python manage.py daily_generate --next-free-day  # fills the next day that has room
```

Expect about 15 seconds per blog. The output lists each topic and the draft it
created.

**Run the scheduler locally** (optional; keep the terminal open):

```powershell
python manage.py run_scheduler                   # backup 23:30 Dubai, drafts 09:00 Kolkata
python manage.py run_scheduler --generate-now    # same, plus one generation immediately
```

Stop it with `Ctrl+C`. The button in the admin works without the scheduler
running: it starts its own background process.

---

## 4. Live setup (DigitalOcean Droplet)

The site uses SQLite (`sdb.sqlite3`), so the scheduler must run **on the same
machine as the website**, which means a Droplet.

> DigitalOcean **App Platform** is not suitable as things stand. A Worker
> component has its own filesystem: it can't see the web app's SQLite file, and
> the file is wiped on every redeploy. To use App Platform, move the database to
> Managed PostgreSQL first, then add `python manage.py run_scheduler` as a
> Worker.

Paths below assume the project is at `/var/www/Leaders-Fort` and runs as
`www-data`. Adjust them to your server.

### 4.1 First-time setup

```bash
cd /var/www/Leaders-Fort
git pull
source venv/bin/activate
pip install -r requirements.txt
nano .env                             # add GROQ_API_KEY=...
python manage.py migrate
python manage.py collectstatic --noinput
sudo mkdir -p logs && sudo chown www-data:www-data logs   # run log + lock file
sudo systemctl restart gunicorn       # or whatever serves the site
```

The web process needs write access to `logs/` because the admin button writes
its log there. Both the web user and the scheduler user also need write access
to `sdb.sqlite3` and its folder.

### 4.2 Run the scheduler as a service

Create `/etc/systemd/system/leadersfort-scheduler.service`:

```ini
[Unit]
Description=Leaders Fort scheduler (blog backup + daily 9 AM blog drafts)
After=network.target

[Service]
User=www-data
WorkingDirectory=/var/www/Leaders-Fort
ExecStart=/var/www/Leaders-Fort/venv/bin/python manage.py run_scheduler
Restart=always
RestartSec=10
Environment=PYTHONUNBUFFERED=1

[Install]
WantedBy=multi-user.target
```

Enable and start it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now leadersfort-scheduler
sudo systemctl status leadersfort-scheduler    # must show "active (running)"
```

The first log line confirms the schedule:

```
Scheduler started: backup daily at 23:30 (Asia/Dubai); blog drafts daily at 09:00 (Asia/Kolkata).
```

`Restart=always` restarts the service if it crashes, and `enable` starts it at
boot. If the server is down at 09:00 and comes back within 6 hours, that day's
run still happens late.

### 4.3 After every deploy

The scheduler loads the code once at startup, so restart it after pulling
changes:

```bash
git pull
source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
sudo systemctl restart gunicorn
sudo systemctl restart leadersfort-scheduler
```

### 4.4 Checking that it works

```bash
journalctl -u leadersfort-scheduler -f           # scheduler + 09:00 generation output
journalctl -u leadersfort-scheduler --since today
tail -f /var/www/Leaders-Fort/logs/blog_generate.log   # runs started by the admin button
```

To trigger a run now on the server without waiting for 09:00:

```bash
sudo -u www-data venv/bin/python manage.py daily_generate --next-free-day
```

### Alternative: cron instead of the service

If you'd rather not keep a process running, a cron job can run the generator.
Run `crontab -e` as `www-data`:

```
CRON_TZ=Asia/Kolkata
0 9 * * * cd /var/www/Leaders-Fort && venv/bin/python manage.py daily_generate >> logs/blog_generate.log 2>&1
```

With cron, the 23:30 blog backup won't run unless you add a cron line for
`backup_blogs` too. Don't use cron and the service together.

---

## 5. Configuration

In `Real_Estate/settings.py`:

| Setting | Default | Meaning |
|---|---|---|
| `GROQ_API_KEY` | from `.env` | Groq API key |
| `GROQ_WRITER_MODEL` | `openai/gpt-oss-120b` | Writes the article |
| `GROQ_FAST_MODEL` | `openai/gpt-oss-20b` | Plans the article; fallback writer |
| `BLOG_GENERATE_TIME` | `(9, 0)` | Daily generation time (hour, minute) |
| `BLOG_GENERATE_TIMEZONE` | `TIME_ZONE` (`Asia/Kolkata`) | Time zone for the line above. Use `"Asia/Dubai"` for Dubai time. |
| `BLOG_AUTHOR` | `"Admin"` | Author name on published Blogs |
| `BLOG_BACKUP_TIME` / `BLOG_BACKUP_TIMEZONE` | `(23, 30)` / `Asia/Dubai` | Nightly blog backup |

Per batch, in the admin: **Daily limit** and **Is active**.

Restart the scheduler after changing settings.

---

## 6. Groq limits

The free Groq tier allows, **per model**:

| Limit | Value |
|---|---|
| Tokens per minute | 8,000 |
| Tokens per day | 200,000 |
| Requests per day | 1,000 |

How the code handles them:
- **Per-minute limit hit:** waits exactly as long as Groq says (up to about a
  minute) and retries.
- **Daily limit hit:** stops using that model for the rest of the day and
  switches to the other one right away. If both are used up, the topic fails
  with *"Groq daily token limit reached for all models"*. Reset it the next day.

One blog uses roughly 5,000–8,000 tokens, so the free tier covers a few dozen
blogs per model per day. Many manual runs, or testing, use up the same quota.
For more volume, upgrade the Groq plan.

---

## 7. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| No drafts appeared at 09:00 | Scheduler not running: `systemctl status leadersfort-scheduler`. Check the log for "limit reached" (that day is already full, e.g. after using the button) or "no pending topics left" (add topics). |
| "No active topic batch found" | Tick **Is active** on a batch. |
| Topics in **Failed** | Read the error on the topic. Usually a Groq limit. Reset to pending once the quota is back. |
| "Another blog generation is already running; skipped." | A run is in progress. Wait. If a run crashed, the lock expires after 3 hours, or delete `logs/blog_generate.lock`. |
| Button says "Generating blogs…" for a long time | Same as above. Check `logs/blog_generate.log`. |
| Button does nothing / error on click | The web user can't write `logs/` or can't start Python. Check permissions and the log. |
| Generation very slow | Almost always Groq rate limits. The log shows waits. See [Groq limits](#6-groq-limits). |
| `ModuleNotFoundError: apscheduler` | `pip install -r requirements.txt` in the venv the service uses. |
| Code change not taking effect | `sudo systemctl restart leadersfort-scheduler` (and gunicorn). |
| Draft published but not on the site | Check *Website Blog* on the list: it must say *Published*, or *Scheduled* with a time in the past. |
| Keywords list empty in *Keyword data* | Google throttled the server's IP. The article is still written, with AI-chosen keywords. |

<a id="lock-file"></a>**Lock file.** `logs/blog_generate.lock` exists while a
generation is running. It stops the 09:00 run and the button from overlapping.
It is removed when the run ends, and ignored after 3 hours if a run crashed.

---

## 8. Reference

### Commands

| Command | What it does |
|---|---|
| `python manage.py daily_generate` | Fills tomorrow's 09:00 slot up to each batch's daily limit |
| `python manage.py daily_generate --next-free-day` | Fills the first day from tomorrow on that has room (used by the button) |
| `python manage.py run_scheduler` | Runs forever: generation daily at 09:00, blog backup at 23:30 |
| `python manage.py run_scheduler --generate-now` | Same, plus one generation immediately |
| `python manage.py run_scheduler --test` / `--every N` | Test mode for the **backup** job (every 10 s / every N minutes) |

### Statuses

`Topic`: `pending` → `processing` → `done` or `failed`.

`GeneratedBlog`: `draft`, `published`, `scheduled`, `rejected`. The linked
website `Blog` is kept in sync on every save (see the table in
[How it works](#1-how-it-works)).

### Admin URLs

- Generated blogs: `/admin/blog_automation/generatedblog/`
- Topic batches: `/admin/blog_automation/topicbatch/`
- Topics: `/admin/blog_automation/topic/`
- Website blogs: `/admin/ProjApp/blog/`
