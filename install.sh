#!/bin/bash

# Fund Analyzer 安装脚本
# 用法: ./install.sh

set -e

echo "=================================="
echo "  Fund Analyzer 安装脚本"
echo "=================================="

# 获取脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
CLAUDE_DIR="$HOME/.claude"

echo ""
echo "📁 项目目录: $SCRIPT_DIR"
echo "📁 Claude 配置目录: $CLAUDE_DIR"
echo ""

# 创建 Claude 配置目录
echo "1. 创建 Claude 配置目录..."
mkdir -p "$CLAUDE_DIR/skills/fund-analysis"
mkdir -p "$CLAUDE_DIR/commands"

# 复制 Skill 文件
echo "2. 安装 fund-analysis Skill..."
cp "$SCRIPT_DIR/.claude/skills/fund-analysis/SKILL.md" "$CLAUDE_DIR/skills/fund-analysis/"

# 复制 Command 文件
echo "3. 安装 /fund 命令..."
cp "$SCRIPT_DIR/.claude/commands/fund.md" "$CLAUDE_DIR/commands/"

# 安装 Node.js 依赖（可选）
echo ""
read -p "4. 是否安装 Node.js 脚本依赖? (y/n) " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "   安装依赖中..."
    cd "$SCRIPT_DIR"
    if command -v yarn &> /dev/null; then
        yarn install --ignore-engines --silent
    elif command -v npm &> /dev/null; then
        npm install --silent
    else
        echo "   ⚠️ 未找到 yarn 或 npm，跳过依赖安装"
    fi
fi

echo ""
echo "=================================="
echo "  ✅ 安装完成!"
echo "=================================="
echo ""
echo "使用方法:"
echo ""
echo "  方式一: Claude Code Skill (推荐)"
echo "  ----------------------------------------"
echo "  claude"
echo "  /fund 017193 13881 12.09"
echo ""
echo "  方式二: Node.js 脚本"
echo "  ----------------------------------------"
echo "  cd $SCRIPT_DIR"
echo "  node index.js 017193 -a 13881 -p 12.09"
echo ""
echo "提示: 项目更新后需重新运行 ./install.sh"
echo ""
