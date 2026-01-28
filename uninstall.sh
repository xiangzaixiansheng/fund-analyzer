#!/bin/bash

# Fund Analyzer 卸载脚本
# 用法: ./uninstall.sh

echo "=================================="
echo "  Fund Analyzer 卸载脚本"
echo "=================================="
echo ""

CLAUDE_DIR="$HOME/.claude"

read -p "确定要卸载 Fund Analyzer 吗? (y/n) " -n 1 -r
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "移除 Skill..."
    rm -rf "$CLAUDE_DIR/skills/fund-analysis"

    echo "移除命令..."
    rm -f "$CLAUDE_DIR/commands/fund.md"

    echo ""
    echo "✅ 卸载完成!"
else
    echo "取消卸载"
fi
