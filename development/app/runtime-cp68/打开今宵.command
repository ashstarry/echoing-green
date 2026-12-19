#!/bin/zsh
# 双击打开本机的今宵新版（第 68 版）。关掉这个窗口就停止。
cd "${0:A:h}" || exit 1
for n in "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" "$(whence -p node)" /opt/homebrew/bin/node /usr/local/bin/node; do
 [[ -x "$n" ]] && exec "$n" server.mjs --open
done
echo "没有找到 Node，打不开。"; read -k1
