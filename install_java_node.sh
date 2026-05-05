#!/bin/bash
set -e

echo "=== Starting Java and Node.js Installation ==="

# 1. Update package list
echo "Updating package list..."
sudo apt update

# 2. Install Java 21
echo "Installing OpenJDK 21..."
sudo apt install -y openjdk-21-jdk

# 3. Install NVM (Node Version Manager)
echo "Installing NVM..."
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash

# Load NVM for the current session
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
[ -s "$NVM_DIR/bash_completion" ] && \. "$NVM_DIR/bash_completion"

# 4. Install Node.js 22
echo "Installing Node.js 22..."
nvm install 22
nvm use 22
nvm alias default 22

echo "=== Installation Complete ==="
echo "Java Version:"
java -version
echo "Node Version:"
node -v
echo "NPM Version:"
npm -v

echo ""
echo "IMPORTANT: Please restart your terminal or run 'source ~/.bashrc' to use 'node' and 'npm' in new sessions."
