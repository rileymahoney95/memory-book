#!/bin/bash

# Build script for Lambda layer with ffmpeg binary
# This script downloads and packages ffmpeg for AWS Lambda (Amazon Linux 2023)
# Updated for 2025 best practices with latest FFmpeg 7.x

set -e  # Exit on any error

echo "Building Lambda layer with latest FFmpeg binary..."

# Clean up any existing builds
rm -rf ffmpeg-lambda-layer-2025
rm -f ffmpeg-release-amd64-static.tar.xz
rm -rf ffmpeg-*-amd64-static

# Create layer directory structure
mkdir -p ffmpeg-lambda-layer-2025/bin
mkdir -p ffmpeg-lambda-layer-2025/nodejs

# Copy existing Node.js dependencies
echo "Copying Node.js dependencies..."
cp -r nodejs/* ffmpeg-lambda-layer-2025/nodejs/

# Download latest FFmpeg static build from johnvansickle.com
echo "Downloading latest FFmpeg static build for Lambda..."
curl -L -o ffmpeg-release-amd64-static.tar.xz "https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz"

# Extract the archive
echo "Extracting FFmpeg archive..."
tar -xf ffmpeg-release-amd64-static.tar.xz

# Find the extracted directory (version may vary)
FFMPEG_DIR=$(find . -name "ffmpeg-*-amd64-static" -type d | head -1)

if [ -z "$FFMPEG_DIR" ]; then
    echo "Error: Could not find extracted FFmpeg directory"
    exit 1
fi

echo "Found FFmpeg directory: $FFMPEG_DIR"

# Copy binaries to layer structure
echo "Copying FFmpeg binaries to layer..."
cp "$FFMPEG_DIR/ffmpeg" ffmpeg-lambda-layer-2025/bin/
cp "$FFMPEG_DIR/ffprobe" ffmpeg-lambda-layer-2025/bin/

# Ensure binaries are executable
chmod +x ffmpeg-lambda-layer-2025/bin/ffmpeg
chmod +x ffmpeg-lambda-layer-2025/bin/ffprobe

# Verify layer structure
echo "Verifying layer structure..."
ls -la ffmpeg-lambda-layer-2025/bin/
echo "Binary sizes:"
du -h ffmpeg-lambda-layer-2025/bin/*

# Create the layer package
echo "Creating optimized layer package..."
cd ffmpeg-lambda-layer-2025
zip -r ../ffmpeg-lambda-layer-2025.zip . -x "*.DS_Store"
cd ..

# Get package size
PACKAGE_SIZE=$(du -h ffmpeg-lambda-layer-2025.zip | cut -f1)

echo ""
echo "✅ Layer package created successfully!"
echo "📦 Package: ffmpeg-lambda-layer-2025.zip"
echo "📏 Size: $PACKAGE_SIZE"
echo ""
echo "🚀 Upload this to AWS Lambda as a layer"
echo "💡 Use ARN in your Lambda function configuration"
echo ""
echo "Layer structure:"
echo "├── bin/"
echo "│   ├── ffmpeg"
echo "│   └── ffprobe"
echo "└── nodejs/"
echo "    ├── node_modules/"
echo "    ├── package.json"
echo "    └── package-lock.json" 