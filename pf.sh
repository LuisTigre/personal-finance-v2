#!/bin/bash

# Personal Finance Launcher (Linux)
echo "==================================================="
echo "  🚀 Starting Personal Finance v2 (Internal)"
echo "==================================================="
echo ""

# Helper to kill processes on a port
kill_port() {
    local port=$1
    echo "Checking port $port..."
    local pid=$(lsof -t -i:"$port")
    if [ -n "$pid" ]; then
        echo "Killing process on port $port (PID: $pid)..."
        kill -9 $pid
    else
        echo "Port $port is already free."
    fi
}

# Kill existing processes
kill_port 8081
kill_port 5174

echo ""
echo "[1/2] Starting Backend in background..."
cd apps/backend
if [ -f .env ]; then
    export $(grep -v '^#' .env | xargs)
fi
./mvnw spring-boot:run > backend.log 2>&1 &
BACKEND_PID=$!
cd ../..

echo "[2/2] Starting Frontend in background..."
cd apps/frontend
npm run dev > frontend.log 2>&1 &
FRONTEND_PID=$!
cd ../..

echo ""
echo "✅ Services are launching!"
echo "📝 Logs are being written to:"
echo "   - apps/backend/backend.log"
echo "   - apps/frontend/frontend.log"
echo ""
echo "💡 Tip: Use 'tail -f apps/backend/backend.log' to watch backend logs."
echo "   Use 'tail -f apps/frontend/frontend.log' to watch frontend logs."
echo ""
echo "To stop everything, run: kill $BACKEND_PID $FRONTEND_PID"
