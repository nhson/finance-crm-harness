# Read TWENTY_PORT, SERVER_URL and FACADE_PORT from compose/.env when it exists, so the targets
# below follow a changed port.
-include compose/.env
export TWENTY_PORT SERVER_URL FACADE_PORT

# compose/workspace.env (written by bootstrap and apply) supplies the facade's Twenty key. It is
# checked when each command runs, not when make starts, because those targets create it.
COMPOSE = docker compose --project-directory compose -f compose/docker-compose.yml \
	--env-file compose/.env $$(test -f compose/workspace.env && echo --env-file compose/workspace.env)

FACADE_URL ?= http://localhost:$(or $(FACADE_PORT),3100)

.PHONY: help env up bootstrap apply setup down reset ps logs check users test e2e e2e-fresh \
        pipeline-env pipeline-up pipeline-up-vps apply-vps pipeline-down pipeline-test pipeline-e2e seed

help:           ## list targets
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | sed 's/:.*##/ -/'

env:            ## create compose/.env with fresh secrets, or add missing settings to it
	@scripts/init-env.sh

up: env         ## build and start the stack, and wait until every service is up
	$(COMPOSE) up -d --build
	@scripts/wait-healthy.sh 600

bootstrap:      ## first run: admin user, workspace and admin API key (writes compose/workspace.env)
	node scripts/bootstrap-workspace.mjs

apply: env     ## apply the Twenty App, and give it and the facade their API keys
	node scripts/apply.mjs
	$(COMPOSE) up -d facade

setup: up bootstrap apply   ## everything from a clean host: up, bootstrap, apply

down:           ## stop the stack, keep data
	$(COMPOSE) down

reset:          ## stop the stack and wipe its data volumes (asks nothing: test data only)
	$(COMPOSE) down --volumes
	rm -f compose/workspace.env

ps:             ## show service state
	$(COMPOSE) ps

logs:           ## follow logs
	$(COMPOSE) logs -f --tail=100

check:          ## fail unless the running stack, Twenty and the facade are healthy
	@scripts/wait-healthy.sh 5
	@curl -fsS $(SERVER_URL)/healthz && echo
	@curl -fsS $(FACADE_URL)/health && echo

users:          ## list the CRM's users and their roles (EMAIL=... for every field of one user)
	node scripts/users.mjs $(EMAIL)

facade/node_modules: facade/package-lock.json
	cd facade && npm ci
	@touch $@

test: facade/node_modules   ## unit tests (no stack needed)
	cd facade && npm test
	node --test 'scripts/seed/*.test.mjs' 'scripts/lib/*.test.mjs'
	cd twenty-app && node --test 'test/*.test.ts'

e2e: facade/node_modules    ## end-to-end tests against the running stack (run `make setup` first)
	cd facade && FACADE_URL=$(FACADE_URL) npm run test:e2e

e2e-fresh: reset setup e2e  ## wipe everything, rebuild from scratch, run the e2e suite

# The Daily Extract pipeline (ADR 0008): its own Compose project. The facade's etl key is read
# from compose/.env when a target runs, never copied.
PIPELINE = docker compose -p crm-pipeline -f pipeline/docker-compose.yml --env-file pipeline/.env
# A caller's facade key from compose/.env, read when the command runs and never echoed.
caller_key = $$(sed -n 's/^FACADE_API_KEYS=//p' compose/.env | tr ',' '\n' | sed -n 's/^$(1)://p')
ETL_KEY = $(call caller_key,etl)

pipeline-env:   ## create pipeline/.env and the Airflow admin password, if missing
	@scripts/init-pipeline-env.sh

pipeline-up: pipeline-env  ## build and start Airflow; UI at http://localhost:3200 (user admin)
	FACADE_API_KEY=$(ETL_KEY) $(PIPELINE) up -d --build --wait

# The pipeline on this machine, loading into the VPS's facade instead of the local one (the VPS is too
# small to run Airflow; docs/deployment.md section 10). The address and the etl key come from the
# VPS workspace file the first-run scripts write, never from the command line.
VPS_ENV_FILE ?= $(HOME)/.config/finance-crm/vps-workspace.env
vps_value = $$(sed -n 's/^$(1)=//p' $(VPS_ENV_FILE))

pipeline-up-vps: pipeline-env  ## run Airflow here against the VPS's facade (make pipeline-up switches back)
	@test -f $(VPS_ENV_FILE) || { echo "No $(VPS_ENV_FILE): see docs/deployment.md section 10"; exit 1; }
	@url=$(call vps_value,VPS_FACADE_URL); key=$(call vps_value,VPS_FACADE_ETL_KEY); \
	  test -n "$$url" -a -n "$$key" || { echo "Set VPS_FACADE_URL and VPS_FACADE_ETL_KEY in $(VPS_ENV_FILE)"; exit 1; }; \
	  FACADE_URL=$$url FACADE_API_KEY=$$key $(PIPELINE) up -d --build --wait

apply-vps:  ## apply twenty-app/ to the VPS after a deploy (checks main and the deploy first; asks before applying)
	scripts/apply-vps.sh

pipeline-down:  ## stop Airflow (keeps its run history)
	FACADE_API_KEY=unused $(PIPELINE) down

pipeline-test: pipeline-env  ## the pipeline's pytest unit tests (no stack needed)
	FACADE_API_KEY=unused $(PIPELINE) build airflow
	FACADE_API_KEY=unused $(PIPELINE) run --rm --no-deps airflow python -m pytest -q -p no:cacheprovider /opt/airflow/tests

# The pipeline itself reaches only the facade. The test also reads Twenty, to check the records:
# it joins the CRM's network for that, and leaves it afterwards.
# The admin key travels in the environment (-e NAME without a value), never on a command line.
# The DAG is paused during the test, so only the test's own runs use the joined network.
pipeline-e2e: pipeline-up  ## load a known extract end to end, twice, against the running CRM stack
	@docker network disconnect crm_default crm-pipeline-airflow-1 2>/dev/null || true
	@trap 'docker network disconnect crm_default crm-pipeline-airflow-1 2>/dev/null' EXIT INT TERM; \
	  docker network connect crm_default crm-pipeline-airflow-1 && \
	  FACADE_API_KEY=$(ETL_KEY) \
	  TWENTY_ADMIN_API_KEY=$$(sed -n 's/^TWENTY_ADMIN_API_KEY=//p' compose/workspace.env) \
	  $(PIPELINE) exec -e TWENTY_URL=http://server:3000 -e TWENTY_ADMIN_API_KEY \
	  airflow python -m pytest -q -p no:cacheprovider /opt/airflow/e2e

# Test data (spec section 6): a Daily Extract loaded by the pipeline, then Leads and Cases posted to
# the facade. Repeatable; a second run changes nothing. SEED_BUSINESS_DATE=YYYY-MM-DD picks the date.
seed: pipeline-up  ## load 9 staff users, ~1,000 People, ~1,400 Financial Accounts, 300 Leads, 100 Cases and 3 months of past records
	@WEBFORM_KEY=$(call caller_key,webform) SERVICE_KEY=$(call caller_key,service) FACADE_URL=$(FACADE_URL) \
	  node scripts/seed/seed.mjs
