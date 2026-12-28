# Deploying to a VPS with Coolify

How to run the Finance CRM MVP on one VPS of your own, managed by [Coolify](https://coolify.io) v4: from a fresh server to a working CRM, with the Daily Extract pipeline loading into it. The local stack (`make setup` and the other targets in `docs/runbook.md`) is unchanged by any of this.

This guide is written for a **small VPS (2 GB of RAM)**: the VPS runs the CRM only, and the Airflow pipeline runs on an operator's machine and loads through the VPS's public facade. Section 2 says what a bigger VPS changes.

The files: `deploy/docker-compose.yml` (everything the VPS runs) and `deploy/.env.example` (every variable, and who sets it).

## 1. What runs where

One Coolify resource, built from `deploy/docker-compose.yml` in this repo, holds the CRM on one private Docker network:

| Service | What it is | Reachable from |
| --- | --- | --- |
| `server` | Twenty: UI and API for staff | **Public:** `https://crm.<server-ip>.sslip.io` |
| `facade` | The API facade, for outside systems | **Public:** `https://api.<server-ip>.sslip.io` |
| `worker` | Twenty's background jobs | private network only |
| `db`, `redis` | Twenty's PostgreSQL and Redis | private network only, **never public** |

The Daily Extract pipeline (Airflow) runs on an operator's machine, with `make pipeline-up-vps` (section 10):

```
 staff browsers ──https──► Coolify proxy ──► server (Twenty) ◄── worker
 web forms, service desk ──https──► Coolify proxy ──► facade ──► server
 operator's machine: Airflow ──https (etl key)──► Coolify proxy ──► facade
```

**Why the pipeline is not on the VPS.** Twenty's server and worker need about 1.8 GB of RAM between them and Airflow about 0.9 GB more; a 2 GB VPS has room for the CRM only. The pipeline only ever talks to the facade (ADR 0008), so it works the same from any machine that can reach `https://api.<server-ip>.sslip.io`. The price: the 05:00 scheduled run happens only while that machine is on; otherwise load a date by hand (section 10).

## 2. Size the VPS

Measured on the local stack, without limits: Twenty's server about 0.9 GB, its worker about 0.9 GB; PostgreSQL, Redis and the facade about 0.4 GB together. Coolify itself (its app, database, Redis, realtime and the Traefik proxy) needs about 0.5 to 1 GB more, and building the facade image briefly takes more.

| | This guide (CRM only) | Comfortable (CRM, and Airflow on the VPS) |
| --- | --- | --- |
| RAM | 2 GB **with 4 GB of swap** (required) | 8 GB |
| CPU | 2 vCPU | 4 vCPU |
| Disk | 25 GB free | 80 GB SSD |
| OS | Ubuntu LTS (24.04 is the safest for Coolify), amd64 or arm64 | |

**On 2 GB the stack runs, but tightly.** The compose file caps Node's heap (server 1024 MB, worker 768 MB: below that, both ran out of heap on start-up) and PostgreSQL's buffers (`TWENTY_SERVER_HEAP_MB`, `TWENTY_WORKER_HEAP_MB`, `PG_SHARED_BUFFERS`, `PG_MAX_CONNECTIONS` in section 6), and swap absorbs the rest. Expect slower pages than locally, and a first deploy that takes longer. If Twenty restarts by itself, or a pipeline run fails with the facade unavailable, check memory first (`free -h`, `docker stats`); if the server or worker logs "JavaScript heap out of memory" and keeps restarting, raise its heap cap by 256 MB; if the VPS is swapping hard, it needs more RAM. Twenty has been seen restarting under memory pressure even with more memory than this.

**On a bigger VPS (6 GB or more)**, raise or remove the caps. Airflow could then move onto the VPS too: that needs its services back in `deploy/docker-compose.yml` (see this file's history in git) and is not covered here.

## 3. Prepare the VPS and install Coolify

Do this on the VPS, as root (`ssh root@<server-ip>`).

1. Update it, and add **4 GB of swap** (required on a 2 GB VPS):

   ```bash
   apt update && apt upgrade -y
   fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
   echo '/swapfile none swap sw 0 0' >> /etc/fstab
   sysctl vm.swappiness=10 && echo 'vm.swappiness=10' > /etc/sysctl.d/99-swappiness.conf
   free -h   # Swap: 4.0Gi
   ```

2. Open the firewall: **22** (SSH), **80** and **443** (the Coolify proxy: HTTP for certificates, HTTPS for the CRM), and **8000** (Coolify's dashboard, until it has its own domain), plus 6001 and 6002 for its realtime features. Allow SSH before enabling the firewall, or you lock yourself out. If your provider also has a firewall in its panel, open the same ports there.

   ```bash
   ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 8000/tcp && ufw allow 6001:6002/tcp
   ufw --force enable && ufw status
   ```

   Do not open 5432, 6379 or any other port.

3. Install Coolify (the official script; it installs Docker too). If it stops because it does not support your Ubuntu release, reinstall the VPS with Ubuntu 24.04 LTS:

   ```bash
   curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
   ```

4. **Right away**, open `http://<server-ip>:8000` and create the admin account: the first person to open that page becomes Coolify's admin.

5. Optional but advised: in Coolify, **Settings → General**, set the instance's domain to `https://coolify.<server-ip>.sslip.io`, sign in there, then close port 8000 in the firewall.

## 4. The machine that runs the pipeline

The pipeline runs where Airflow fits: on your laptop (or any machine with Docker and this repo). Nothing to prepare on the VPS. You will need, on that machine:

- Docker, and this repo (the same as for local development: `docs/runbook.md`).
- The VPS workspace file that step 8 creates (`$HOME/.config/finance-crm/vps-workspace.env`), with two lines added in step 8: the facade's public address and its `etl` key.

Section 10 shows how to start it and drop an extract.

## 5. Add the server, the repo and the resource in Coolify

1. **Server.** When Coolify is installed on the VPS it manages, the server is already there as `localhost`. Under **Servers → localhost**, check that it is reachable and that the proxy (Traefik) is running; start it if not.
2. **Git source.** If your copy of the repo is private, connect it with a GitHub App: **Sources → + Add → GitHub App**, follow the steps, and install the App on the `finance-crm-harness` repository only.
3. **Project.** **Projects → + Add**, name it `Finance CRM`; it starts with an environment `production`.
4. **Resource.** In `production`: **+ New → Private Repository (with GitHub App)**, choose the repository and branch `main`, then:

   | Setting | Value |
   | --- | --- |
   | Build Pack | Docker Compose |
   | Base Directory | `/deploy` |
   | Docker Compose Location | `/docker-compose.yml` |

   Coolify reads the compose file and lists its services and variables. The build contexts (`../facade` and `..`) point back into the repo from `deploy/`, so they work with these settings. Name the resource `finance-crm`.

## 6. Set the domains and variables

**Domains.** In the resource, each service has a Domains field. Set exactly two; the number after the colon is the container port Coolify's proxy sends traffic to (the public address stays plain HTTPS on 443):

| Service | Domain |
| --- | --- |
| `server` | `https://crm.<server-ip>.sslip.io:3000` |
| `facade` | `https://api.<server-ip>.sslip.io:8080` |

Leave every other service's domain empty (clear it if Coolify filled one in). With `https://`, Coolify's proxy gets a Let's Encrypt certificate for each name on the first deploy. `<server-ip>` is the VPS's public IPv4, dots included, e.g. `crm.203.0.113.10.sslip.io`.

**Variables.** Under **Environment Variables** (see `deploy/.env.example` for all of them):

| Variable | Set it to |
| --- | --- |
| `SERVER_URL` | **Required.** `https://crm.<server-ip>.sslip.io`, the `server` domain without `:3000`. Twenty's server and worker both use it for links, sign-in and its API, so it must match the domain exactly |
| `TWENTY_INTEGRATION_API_KEY` | Leave empty for now. Filled in at step 8 |
| `TWENTY_SERVER_HEAP_MB`, `TWENTY_WORKER_HEAP_MB`, `PG_SHARED_BUFFERS`, `PG_MAX_CONNECTIONS` | Leave at their defaults on a 2 GB VPS (1024, 768, 64MB, 50); raise them on a bigger one (section 2) |
| `TAG` | Leave at its default |

**Generated secrets.** Coolify generates these itself on the first deploy and keeps them (they are Coolify "magic" variables: the same value goes to every service that names them). Don't type values for them; read them in the Environment Variables list when you need them:

| Variable | Used as |
| --- | --- |
| `SERVICE_PASSWORD_64_TWENTYDB` | Twenty's PostgreSQL password |
| `SERVICE_REALBASE64_32_TWENTYENCRYPTION`, `SERVICE_REALBASE64_32_TWENTYAPPSECRET` | Twenty's `ENCRYPTION_KEY` and `APP_SECRET`. **Never change them after the first deploy** |
| `SERVICE_HEX_32_FACADEWEBFORM`, `…FACADEETL`, `…FACADESERVICE`, `…FACADECRM` | The facade's caller keys (`FACADE_API_KEYS`); the `etl` one goes to the machine that runs the pipeline, and the `crm` one to the App itself (step 8) |

## 7. Deploy

Press **Deploy**. The first deploy takes 10 to 15 minutes on a small VPS: it pulls Twenty, PostgreSQL and Redis, builds the facade, and Twenty runs its database migrations on first start. Watch the deployment log; when it ends, every service should show running, and `server`, `db` and `redis` healthy. The facade is running but its `/health` answers 503 until step 8: that is expected.

Then open `https://crm.<server-ip>.sslip.io/healthz` in a browser: it should answer, over a valid certificate. Go on to step 8 straight away: until it runs, the instance has no admin and its sign-up page is open to anyone who finds the address.

## 8. First run: bootstrap and apply, from your laptop

Locally, `make bootstrap` and `make apply` run Node scripts on the host against Twenty. For the VPS, run the same scripts from your laptop against the public address. They talk to Twenty only over its public HTTPS API. Two environment variables point them at the VPS:

- `SERVER_URL`: the scripts call this Twenty instead of `localhost:3000`.
- `WORKSPACE_ENV_FILE`: where they keep the VPS workspace's credentials (admin password, API keys), **outside the repo**, so they never mix with the local stack's `compose/workspace.env`.

Run the scripts with `node`, **not** `make bootstrap` / `make apply`: the Makefile reads `SERVER_URL` from `compose/.env`, and `make apply` restarts the local facade.

You need the repo checked out (any branch with the same `twenty-app/` as the deployed one), Node 24.5 or later, and `corepack` (comes with Node).

```bash
cd finance-crm-harness
export SERVER_URL=https://crm.<server-ip>.sslip.io
export WORKSPACE_ENV_FILE=$HOME/.config/finance-crm/vps-workspace.env
mkdir -p "$(dirname "$WORKSPACE_ENV_FILE")" && chmod 700 "$(dirname "$WORKSPACE_ENV_FILE")"

# 1. the admin user, the FinCRM workspace and an Admin API key; removes Twenty's demo records
TWENTY_ADMIN_EMAIL=you@yourcompany.example node scripts/bootstrap-workspace.mjs

# 2. the App's own facade key: open the file in an editor and add the line
#    VPS_FACADE_CRM_KEY=<the SERVICE_HEX_32_FACADECRM value in Coolify>
#    `apply` stops without it: staff could not enter or refer Leads

# 3. the Twenty App (data model, roles, views), the standard settings, and the facade's Integration key
node scripts/apply.mjs

# 4. show the facade's key, to copy into Coolify
sed -n 's/^TWENTY_INTEGRATION_API_KEY=//p' "$WORKSPACE_ENV_FILE"
```

Then:

1. In Coolify, set `TWENTY_INTEGRATION_API_KEY` to that value and **Redeploy** the resource (a changed variable reaches the containers only on a deploy).
2. Sign in at `https://crm.<server-ip>.sslip.io` with the admin email and the password in `TWENTY_ADMIN_PASSWORD` of `$WORKSPACE_ENV_FILE`. Keep that file safe (a password manager is a good home for its values): it holds the Admin API key.
3. For the pipeline (section 10), add the facade's public address and its `etl` key (`SERVICE_HEX_32_FACADEETL` in Coolify) to the same file. Open it in an editor and add two lines, so the key never goes through your shell history:

   ```
   VPS_FACADE_URL=https://api.<server-ip>.sslip.io
   VPS_FACADE_ETL_KEY=<the SERVICE_HEX_32_FACADEETL value>
   ```

   The scripts keep these lines when they rewrite the file.

Notes:

- Both scripts are safe to re-run, as locally. If `bootstrap` fails part-way on a fresh instance, it cannot resume: in Coolify, stop the resource; on the VPS, find the CRM's database volume with `docker volume ls | grep db-data` and remove it with `docker volume rm` (this wipes the CRM); deploy again, delete `$WORKSPACE_ENV_FILE` and rerun.
- `apply.mjs` signs the Twenty CLI in under the profile name `finance-crm`, replacing the local one. Harmless: the local `make apply` signs in again every time it runs.
- **Changing the data model later:** after a change to `twenty-app/` is merged and deployed, run `make apply-vps` from main. A deploy does not apply the App by itself. It is step 3 with checks around it (`scripts/apply-vps.sh`):
  - it refuses unless this checkout is main, clean and the same as origin/main, and unless the last deploy succeeded and none is running;
  - it reads the VPS address from `TWENTY_URL` in the workspace file, waits until the CRM answers and asks before applying;
  - it retries once if the server was too slow to answer;
  - afterwards it says whether the facade's Integration key changed (it must then go into Coolify, with a Redeploy) and checks the facade answers.

  `--yes` skips the question; `ALLOW_ANY_CHECKOUT=1` applies the checked-out branch on purpose.

## 9. Check that it works

```bash
CRM=https://crm.<server-ip>.sslip.io
API=https://api.<server-ip>.sslip.io
curl -fsS $CRM/healthz && echo          # Twenty
curl -fsS $API/health && echo           # {"status":"ok"}: the facade reaches Twenty with its key
```

**A test Lead.** Take the `webform` key (`SERVICE_HEX_32_FACADEWEBFORM` in Coolify), then:

```bash
WEBFORM_KEY=...   # paste; it stays in this shell only
curl -sS -X POST $API/v1/leads \
  -H "Authorization: Bearer $WEBFORM_KEY" \
  -H "Idempotency-Key: deploy-check-0001" \
  -H "Content-Type: application/json" \
  -d '{"fullName":"Nguyen Van Kiem Tra","phone":"0912000001","productType":"LOAN","source":"WEB_FORM","note":"Deployment check: delete me"}'
```

Expect HTTP 201 with `personId`, `opportunityId` and `"match": "new"`; sending it again answers 200 with the same body. The Lead shows in the **Unassigned leads** view. Delete the Opportunity and the Person in Twenty afterwards if this instance is meant for real use.

**The staff.** `apply` creates the placeholder Teams, but no members and no Team leads: until they are added, new Leads and Cases stay unassigned. Add each person as in `docs/runbook.md`, "Users and roles" (the invite link works without a mail server), then create a Lead with no owner: it should get an owner and a **First contact due at** within seconds.

**The pipeline.** Section 10.

## 10. The Daily Extract, from your laptop

**Start the pipeline against the VPS.** On the machine with the VPS workspace file (step 8.3):

```bash
make pipeline-up-vps
```

It starts Airflow (http://localhost:3200, user `admin`, the password in `pipeline/.secrets/passwords.json`), pointed at the VPS's facade with its `etl` key. It is the same Airflow as `make pipeline-up`: one or the other, not both. `make pipeline-up` points it back at the local stack; `make pipeline-down` stops it. Another file than `$HOME/.config/finance-crm/vps-workspace.env`: `make pipeline-up-vps VPS_ENV_FILE=...`.

**Dropping an extract.** Copy the files into `pipeline/data/landing/YYYYMMDD/` (the business date) on that machine, `customers.csv` and `accounts.csv` first and `manifest.json` **last**. File formats: `docs/specs/etl-design.md` section 3.

**When it runs.** At 05:00 Vietnam time, for the day before, waiting for the manifest until 07:00, **as long as the machine is on and Airflow is running**. To load a date now, or one the schedule missed, trigger the `daily_extract` DAG in the Airflow UI for that logical date, or:

```bash
docker exec crm-pipeline-airflow-1 airflow dags test daily_extract 2026-12-06
```

**Reading the result.** `pipeline/data/out/YYYYMMDD/report.json` (counts) and `rejects.csv` (one line per rejected row, no personal data), and the records in Twenty. Everything else (a failed run, rerunning a date, source codes) is as in `docs/runbook.md`, "The Daily Extract pipeline".

**Later, for real daily loads,** the pipeline needs a machine that is always on: a bigger VPS (section 2), or any small always-on host with Docker that can reach the facade.

## 11. Test data (`make seed`): not against the VPS

`make seed` is not supported against the VPS, on purpose:

- It posts Leads and Cases with the local stack's caller keys and checks the local pipeline's report; it has no setting for a remote facade.
- It loads 1,000 generated People, 1,400 Financial Accounts, 300 Leads and 100 Cases that can't be told apart from real records by a glance, and the CRM has no bulk delete. **Never seed an instance that may hold real data or go to production.** On a 2 GB VPS it would also be slow.

To demo with test data, seed the local stack (`make setup && make seed`).

## 12. Redeploys and upgrades

- **A new version of the code** (facade, compose file): merge to `main`, then **Redeploy** in Coolify, or let CI/CD deploy it once the tests pass (section 15). Coolify pulls the branch, rebuilds the facade image, and recreates the containers. Expect a few minutes of downtime for Twenty's UI and the facade while the server restarts. Avoid deploying while a pipeline run is loading. Changes to `twenty-app/` also need `make apply-vps`. Changes to the pipeline need nothing on the VPS: `make pipeline-up-vps` on the pipeline's machine rebuilds it.
- **Upgrading Twenty:** the release is pinned in `deploy/docker-compose.yml` (`twentycrm/twenty:${TAG:-v2.65.0}`). Upgrade locally first, as `docs/runbook.md` says (TAG in `compose/.env.example`, the `twenty*` versions in `twenty-app/package.json`, the full test suite), change the default in `deploy/docker-compose.yml` to the same TAG in the same change, take a backup (section 13), merge, redeploy, then run `make apply-vps`. Never use `latest`. Don't set `TAG` in Coolify unless you are deliberately trying a release, and remove it afterwards, or it hides the default in git.
- **Changing a hostname** (for example, when you get your own domain): change the `server` and `facade` domains in Coolify, set `SERVER_URL` to the new `server` address, redeploy, then tell the outside systems the new facade address. Point the new names' DNS A records at the VPS first, so the certificates can be issued.
- **Wiping Twenty's data** (every record, user and API key; the Coolify settings, domains and generated secrets stay): on the VPS, remove the `server`, `worker`, `db` and `redis` containers (`docker rm -f`) and the resource's `db-data`, `server-local-data` and `redis-data` volumes (`docker volume ls`; check the resource's ID in each name), then **Redeploy**. Twenty starts empty: rerun section 8 at once, after moving `$WORKSPACE_ENV_FILE` aside (keep its two `VPS_FACADE_…` lines), and give the facade its new `TWENTY_INTEGRATION_API_KEY`. Take a backup first (section 13) unless the data is disposable.
- **Rotating a facade caller key:** in Coolify, edit the `SERVICE_HEX_32_FACADE…` value (any 64 hex characters, e.g. `openssl rand -hex 32`), redeploy, give the new key to that caller. For the `etl` key, update `VPS_FACADE_ETL_KEY` in the VPS workspace file and rerun `make pipeline-up-vps`. For the `crm` key, update `VPS_FACADE_CRM_KEY` there and run `make apply-vps`.
- **Upgrading a VPS set up before the `crm` key:** after the deploy, Coolify shows a new variable `SERVICE_HEX_32_FACADECRM`. If it is missing or empty, set it yourself (`openssl rand -hex 32`) and redeploy; until then the facade runs with that caller switched off, and says so in its log. Copy its value into the workspace file as `VPS_FACADE_CRM_KEY`, then run `make apply-vps`.

## 13. Backups

Every night `scripts/backup.sh` saves the CRM's database and uploaded files, keeps 14 days on the VPS and copies each backup to a private Cloudflare R2 bucket. At most one day of work is lost. It needs only Docker, and it adds no running service.

A backup is a folder named by its UTC time (`2027-01-04T193000Z`) with `db.dump`, `files.tar.gz`, `counts.txt` (records per table, from the same moment as the dump) and `SHA256SUMS`. The run fails, and uploads nothing, if `pg_restore` cannot read the whole dump. With the demo data one backup is about 50 MB, mostly the App's own built files, so 14 days need about 0.8 GB on the VPS and as much in the bucket.

**A backup does not hold the encryption keys.** Copy `SERVICE_REALBASE64_32_TWENTYENCRYPTION` and `SERVICE_REALBASE64_32_TWENTYAPPSECRET` from Coolify into a password manager now: if the VPS is lost without them, the secrets inside the backup cannot be read.

### 13.1 Set it up (owner, once)

1. **The bucket.** In Cloudflare → R2, create a private bucket (keep its public access off). In its settings add:
   - a lifecycle rule that deletes objects after 30 days (the script never deletes anything there)
   - a bucket lock rule of 14 days, so that nobody holding the VPS's key can delete recent backups
2. **The key.** Under R2 → Manage API tokens, create a token with **Object Read & Write**, limited to this bucket. Note the access key ID, the secret and the endpoint (`https://<account id>.r2.cloudflarestorage.com`).
3. **The monitor.** Create a check at a service such as healthchecks.io: period 1 day, grace 2 hours, alerts to your email. It writes to you when a run fails, and also when no run happens at all. It receives only "done" or "failed", no data.
4. **On the VPS**, from the laptop's checkout of `main`:

   ```bash
   scp scripts/backup.sh root@<server-ip>:/usr/local/bin/crm-backup
   scp deploy/crm-backup.env.example root@<server-ip>:/etc/crm-backup.env
   ssh root@<server-ip>
   chmod 755 /usr/local/bin/crm-backup && chmod 600 /etc/crm-backup.env
   nano /etc/crm-backup.env      # the bucket, the key and the monitor's address
   df -h /srv                    # at least 2 GB free
   crm-backup                    # the first backup, by hand: ends with "Done"
   ```

5. **The schedule**, on the VPS. This replaces the older job of the same name, which only dumped the database:

   ```bash
   cat > /etc/cron.d/crm-backup <<'EOF'
   PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
   30 2 * * * root crm-backup >>/var/log/crm-backup.log 2>&1
   EOF
   ```

   Dumps of the older job (`/srv/backups/crm-*.dump`) are not deleted by the script. Remove them by hand once a few new backups exist.

6. **Prove it** (acceptance C1). On the laptop, not the VPS (it needs memory for a second PostgreSQL), put the same bucket and key in `~/.config/finance-crm/backup.env` (mode 600; leave `BACKUP_PING_URL` empty) and run:

   ```bash
   BACKUP_ENV_FILE=~/.config/finance-crm/backup.env scripts/backup.sh check latest
   ```

   It downloads the newest backup, restores it into a throwaway PostgreSQL and compares the record count of every table. Repeat it every few months.

When `scripts/backup.sh` changes, copy it to the VPS again: a deploy does not.

### 13.2 When the monitor writes to you

Read `/var/log/crm-backup.log` on the VPS; the last lines say which step failed. Then run `crm-backup` by hand. A backup that could not be copied stays in `/srv/backups`, and nothing old is deleted until a copy succeeds.

### 13.3 Restore

This replaces the CRM's data with the backup's: everything entered since is lost from view, but the current database is kept beside it until you drop it. Tried on Dec 24, 2026 on the local stack, from a copy in S3-type storage: two minutes, with the same record counts.

On a **new server**, first do sections 3 to 7 with the two saved encryption keys, and create `/etc/crm-backup.env` as above. Then, as root on the server:

```bash
crm-backup list
crm-backup get latest /srv/restore        # or a name from the list; checks the checksums

one() { docker ps -aq --filter "label=com.docker.compose.service=$1"; }
DB=$(one db) SERVER=$(one server) WORKER=$(one worker) FACADE=$(one facade)
echo "$DB | $SERVER | $WORKER | $FACADE"  # exactly one ID each; if not, add a filter for the project

# 1. restore beside the live database; nothing is replaced yet
docker exec $DB createdb -U postgres restored
docker exec -i $DB pg_restore -U postgres -d restored --exit-on-error < /srv/restore/db.dump

# 2. stop what writes, swap the databases, put the files back
docker stop $FACADE $WORKER $SERVER
docker exec $DB psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -c 'alter database "default" rename to before_restore' -c 'alter database restored rename to "default"'
docker run --rm --volumes-from $SERVER -v /srv/restore:/backup:ro --entrypoint tar postgres:16 \
  -C /app/packages/twenty-server/.local-storage --numeric-owner -xzf /backup/files.tar.gz

# 3. start again: the server first, then empty its cache
docker start $SERVER
until [ "$(docker inspect -f '{{.State.Health.Status}}' $SERVER)" = healthy ]; do sleep 3; done
docker exec $SERVER node dist/command/command cache:flush
docker start $WORKER $FACADE
```

Then run `make apply-vps` from the laptop, sign in, and open a few records. If all is well, drop the old database: `docker exec $DB dropdb -U postgres before_restore`, and delete `/srv/restore`. To go back instead, stop the three again and swap the names the other way.

The pipeline's run history and reports live on its own machine (`pipeline/data/out`); keep them if they matter to you.

## 14. Troubleshooting

- **The deploy fails at "required variable"**: `SERVER_URL` is empty. Set it (section 6).
- **The browser shows a certificate warning, or `crm.…sslip.io` doesn't load:** port 80 or 443 is closed, the proxy is stopped (Servers → localhost → Proxy), or Let's Encrypt is rate-limiting `sslip.io` names (it is shared by many users; wait an hour, or move to your own domain). The proxy's logs say which.
- **Twenty loads but sign-in or links point at the wrong address:** `SERVER_URL` does not match the `server` domain. Fix it and redeploy.
- **The facade's `/health` is 503:** `TWENTY_INTEGRATION_API_KEY` is empty or stale (run `make apply-vps`, then copy the key into Coolify as in section 8), or Twenty is down or restarting.
- **`https://api.…` answers 404 or "no available server":** the `facade` domain is missing its `:8080` suffix, or the facade container is not running.
- **`bootstrap` says "workspace.env exists but its API key does not work":** `WORKSPACE_ENV_FILE` belongs to an instance that was wiped. Delete the file and rerun step 8.1.
- **A pipeline run fails with "the facade was unavailable" or HTTP 401:** on the pipeline's machine, `VPS_FACADE_URL` or `VPS_FACADE_ETL_KEY` in the VPS workspace file is wrong, or the VPS is down or out of memory. `curl $VPS_FACADE_URL/health` from that machine should answer `{"status":"ok"}`.
- **Pages are very slow, or the server restarts:** memory (section 2): `free -h` and `docker stats` on the VPS.
- **The admin password is lost:** it is `TWENTY_ADMIN_PASSWORD` in `$WORKSPACE_ENV_FILE` on the laptop that ran section 8. If that no longer works, use **Forgot password** on the sign-in page: with no mail server configured, Twenty writes the reset link to the `worker` service's log (Coolify's Logs tab, search `reset-password`). Put the new password back into `$WORKSPACE_ENV_FILE`.
- **Logs:** each service's Logs tab in Coolify, or `docker logs <container>` on the VPS.

## 15. CI/CD with GitHub Actions

`.github/workflows/ci.yml` tests every change. A second workflow can deploy `main` once its tests pass: to use it, set it up as below, then copy `deploy/github-deploy.example.yml` to `.github/workflows/deploy.yml`.

### What runs, and when

| When | Workflow | What it does |
| --- | --- | --- |
| Every pull request, and every push to `main` | `ci.yml` (CI) | Five separate jobs, so a red one tells you what broke: **facade** (`npm ci`, unit tests, `npx tsc --noEmit`), **seed** (`node --test 'scripts/seed/*.test.mjs'`), **twenty-app** (`corepack yarn install`, `corepack yarn typecheck`), **pipeline** (`make pipeline-test`: builds the pipeline's Airflow image and runs its pytest inside it, as on your laptop), **deploy-compose** (`docker compose … config` on `deploy/docker-compose.yml`, with the dummy values in `deploy/.env.example`) |
| CI passed on a push to `main` | `deploy.yml` (Deploy) | Asks Coolify to deploy, then waits for Twenty and the facade to answer healthy |
| You press **Run workflow** | `deploy.yml` (Deploy) | The same deploy, by hand |

A newer push to the same branch or pull request cancels the CI run it replaces. Deploys never overlap and are never cancelled half-way: a deploy started while another runs waits for it.

**Not in CI:** `make e2e`, `make pipeline-e2e` and `make seed`. They need the whole Twenty stack (Twenty, PostgreSQL, Redis, bootstrap and apply), which is too heavy for CI. Run them locally (`make e2e-fresh`, see `docs/runbook.md`) before merging a change to how the CRM behaves.

**Why a separate Deploy workflow** (started when CI finishes, `workflow_run`) rather than a deploy job inside CI: CI stays read-only and never sees the deploy secrets, pull requests can't reach the deploy at all, and you can rerun a deploy without rerunning every test. GitHub runs `workflow_run` workflows from the copy on `main`, so a change to `deploy.yml` takes effect once it is merged.

One Coolify resource holds the CRM, so there is one deploy to trigger and no order to manage: Coolify starts the services in `depends_on` order.

### Set it up (once)

1. **Turn on Coolify's API**, if it isn't: **Settings → Advanced → API access**. Without it the deploy call is refused.
2. **Create a token for CI:** in Coolify, **Keys & Tokens → API tokens**, with only the **`deploy`** permission (untick `read`). It can start deploys and nothing else. Coolify shows it once: copy it straight into GitHub (step 4).
3. **Create the `production` environment** in GitHub: the repository's **Settings → Environments → New environment**, name it `production`. Add the protection you want there, for example **Required reviewers** (each deploy then waits for someone to approve it) or **Deployment branches: `main` only**.
4. **Add two secrets** to the `production` environment (**Environment secrets → Add secret**):

   | Secret | Value, and where to find it in Coolify |
   | --- | --- |
   | `COOLIFY_DEPLOY_URL` | The resource's deploy webhook: open the `finance-crm` resource, **Webhooks** tab, copy **Deploy Webhook**. It looks like `https://<coolify-host>/api/v1/deploy?uuid=<resource-uuid>&force=false`; `<coolify-host>` is the dashboard's address (section 3.5). `force=true` would rebuild without the Docker cache |
   | `COOLIFY_API_TOKEN` | The token from step 2 |

5. **Add two variables** to the `production` environment (**Environment variables → Add variable**); they are not secret:

   | Variable | Value |
   | --- | --- |
   | `CRM_URL` | Twenty's public address, the `server` domain without `:3000`: `https://crm.<server-ip>.sslip.io` (the same as `SERVER_URL`) |
   | `FACADE_URL` | The facade's public address, the `facade` domain without `:8080`: `https://api.<server-ip>.sslip.io` |

6. **Turn off Coolify's own auto-deploy** for the resource: `finance-crm` → **Advanced** → **Deployment** → set the **Auto deploy** dropdown to **Manual deployments only**. **Deploy**, **Redeploy** and the deploy webhook CI calls keep working. Otherwise Coolify deploys every push to `main` by itself, before the tests have run, and each merge deploys twice.
7. **Check that the dashboard is reachable from the internet.** GitHub's runners call the webhook from outside: if port 8000 is closed and Coolify has no domain (section 3.5), the deploy can't reach it.

Never put any of these values in a file in the repo: they live only in GitHub and Coolify.

### What a deploy does

1. Sends `POST` to `COOLIFY_DEPLOY_URL` with the header `Authorization: Bearer <COOLIFY_API_TOKEN>`. Any answer but 2xx fails the job, with the HTTP status and Coolify's message; the token is never printed. Coolify queues the deploy and answers at once, listing it (`deployment_uuid`).
2. Waits 90 seconds, then checks `CRM_URL/healthz` and `FACADE_URL/health` every 15 seconds, for up to 15 minutes (Twenty runs its database migrations when it starts). Both must answer 200; otherwise the job fails and shows the last status of each.

Coolify deploys the head of `main`, not a given commit, and builds the facade image on the VPS, as a manual **Redeploy** does (section 12).

### What a deploy does not do

- **It does not apply `twenty-app/`.** When a change touches `twenty-app/`, run `make apply-vps` from your laptop after the deploy. It needs the Admin credentials file, which must never go into CI.
- **It does not set `TWENTY_INTEGRATION_API_KEY`.** On a new instance the facade answers 503 until step 8 has run, so a first deploy's health check would fail: do the first deploy by hand (sections 7 and 8), and let the workflow take over after that.
- **Its health check is a check, not a proof.** While Coolify builds, the old containers keep answering, so a check that passes early may have seen the previous version. When a deploy matters, also look at its log in Coolify.

### Re-run a deploy

- **Deploy again:** GitHub → **Actions → Deploy → Run workflow**, branch `main`. Only `main` can be deployed.
- **A deploy failed after CI passed:** open the failed Deploy run and press **Re-run jobs**, or use **Run workflow** as above.
- **Without GitHub:** press **Redeploy** in Coolify. The workflow is a shortcut, not the only way.
