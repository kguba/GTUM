#!/bin/zsh
set -eu
cd -- "${0:A:h}"
python_bin=$(command -v python3 || true)
if [[ -z "${python_bin}" ]]; then
  printf 'Python 3 is required to serve the game. See README.md for the manual startup command.\n'
  exit 1
fi
exec "${python_bin}" launch.py
