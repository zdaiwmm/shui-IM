#!/usr/bin/env bash
# Called only with a private mktemp fixture and a disposable test image.
set -Eeuo pipefail
helper="$PWD/deploy/server/quiet-room-deploy"
cd "$FIXTURE"
BACKUP_DIR="$PWD/backup"
DATA_VOLUME="$PWD/data"
backup_path="$BACKUP_DIR/pre.tar.gz"
backup_ready=1
data_restore_required=1
stamp=test
short_sha=1234
failed_cutover_backup_path=''
previous_image="$TEST_IMAGE"
previous_compose="$PWD/old.yaml"
previous_compose_args=()

deploy_phase_start() { :; }
deploy_phase_finish() { :; }
stop_project_containers() { :; }
ensure_data_volume_quiescent() { :; }
wait_for_health() { :; }
wait_for_public_health() { :; }
probe_public_maintenance() { test -f maintenance; }
open_business_traffic() { rm maintenance; }

docker() {
  if [[ "$1" == compose ]]; then touch start-attempt; return 0; fi
  [[ "$1" == run ]] || return 99
  shift
  local args=()
  local mounts=(--network none)
  local restoring=0 arg
  for arg in "$@"; do
    case "$arg" in
      "$BACKUP_DIR:/backup") [[ "$MODE" != archive ]] || arg="$arg:ro";;
      "$DATA_VOLUME:/data")
        restoring=1; touch restore-attempt
        if [[ "$MODE" == residue ]]; then
          mounts+=(--volume "$DATA_VOLUME/.old-wal:/data/.old-wal:ro")
        elif [[ "$MODE" == extract ]]; then arg="$arg:ro"; fi;;
    esac
    args+=("$arg")
  done
  command docker run "${mounts[@]}" "${args[@]}" || return 1
  if [[ "$restoring" == 0 && ! -r "$BACKUP_DIR/failed-cutover-test-1234.tar.gz" ]]; then
    # Linux CI runs this harness as the runner user; the helper itself runs as root.
    command docker run --rm --network none --user 0 --volume "$BACKUP_DIR:/backup" "$TEST_IMAGE" \
      chown "$(id -u):$(id -g)" /backup/failed-cutover-test-1234.tar.gz || return 1
  fi
  if [[ "$MODE" == verify && "$restoring" == 0 ]]; then
    rm -- "$BACKUP_DIR/failed-cutover-test-1234.tar.gz"
    printf 'invalid archive' > "$BACKUP_DIR/failed-cutover-test-1234.tar.gz"
  fi
}

sed -n '/^validate_data_archive()/,/^prune_successful_deployments()/{ /^prune_successful_deployments()/!p; }' "$helper" > functions.sh
sed -n '/^rollback()/,/^}/p' "$helper" >> functions.sh
source ./functions.sh
rollback 1
