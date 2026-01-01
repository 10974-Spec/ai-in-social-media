#!/bin/bash

echo "Starting Social Simulation World Engine..."

# Check for required environment variables
if [ -z "$MONGODB_URI" ]; then
    echo "Error: MONGODB_URI environment variable is not set"
    exit 1
fi

if [ -z "$OPENAI_API_KEY" ]; then
    echo "Warning: OPENAI_API_KEY environment variable is not set"
    echo "Text generation will use fallback responses"
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "Error: Node.js version 18 or higher is required"
    exit 1
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
fi

# Initialize world if first run
if [ ! -f ".initialized" ]; then
    echo "First run detected. Initializing world..."
    npm run setup
    touch .initialized
fi

# Start the server
echo "Starting server..."
npm start