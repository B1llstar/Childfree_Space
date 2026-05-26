#!/bin/bash
set -e

echo "▶ Building Childfree Space..."
npm run build

echo "▶ Deploying to Firebase Hosting (childfree-space)..."
firebase deploy --only hosting:childfree-space

echo "✓ Deployed to childfree.space"
