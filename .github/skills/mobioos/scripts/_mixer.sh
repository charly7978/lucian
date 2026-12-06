# Resolve MIXER at the nearest Git worktree root; keep the caller's cwd.
# Sourced by sibling scripts. Defines run_mixer.
# shellcheck shell=sh

run_mixer() {
  mixer_work_root=${PWD}
  if command -v git >/dev/null 2>&1; then
    if mixer_git_root=$(git -C "$PWD" rev-parse --show-toplevel 2>/dev/null); then
      mixer_work_root=$mixer_git_root
    fi
  fi
  if [ -x "${mixer_work_root}/.venv/bin/mobioos-mixer" ]; then
    "${mixer_work_root}/.venv/bin/mobioos-mixer" "$@"
  elif command -v uv >/dev/null 2>&1 && [ -f "${mixer_work_root}/pyproject.toml" ]; then
    uv run --project "$mixer_work_root" mobioos-mixer "$@"
  else
    command mobioos-mixer "$@"
  fi
}
