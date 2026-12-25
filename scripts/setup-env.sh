#!/bin/bash

# ============================================================
# MopLX Environment Setup Helper Script
# ============================================================
# This script helps you set up your .env.local file
# Run with: bash scripts/setup-env.sh
# ============================================================

set -e  # Exit on error

echo "🚀 MopLX Environment Setup"
echo "=========================="
echo ""

# Check if .env.local already exists
if [ -f ".env.local" ]; then
    echo "⚠️  .env.local already exists!"
    read -p "Do you want to overwrite it? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Setup cancelled."
        exit 0
    fi
fi

# Copy from example
if [ -f ".env.example" ]; then
    cp .env.example .env.local
    echo "✅ Created .env.local from template"
else
    echo "❌ .env.example not found!"
    exit 1
fi

echo ""
echo "📝 Let's configure your environment variables..."
echo ""

# Function to update env variable
update_env() {
    local key=$1
    local prompt=$2
    local current_value=$3
    
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "Setting: $key"
    echo "$prompt"
    if [ -n "$current_value" ]; then
        echo "Current: $current_value"
    fi
    read -p "Enter value (or press Enter to skip): " value
    
    if [ -n "$value" ]; then
        # Escape special characters for sed
        escaped_value=$(echo "$value" | sed 's/[&/\]/\\&/g')
        if [[ "$OSTYPE" == "darwin"* ]]; then
            # macOS
            sed -i '' "s|^${key}=.*|${key}=${escaped_value}|" .env.local
        else
            # Linux
            sed -i "s|^${key}=.*|${key}=${escaped_value}|" .env.local
        fi
        echo "✅ Updated $key"
    else
        echo "⏭️  Skipped $key (you can update it manually later)"
    fi
    echo ""
}

# Supabase Configuration
echo "🗄️  SUPABASE CONFIGURATION"
echo "Get these from: Supabase Dashboard → Project Settings → API"
echo ""

update_env "NEXT_PUBLIC_SUPABASE_URL" \
    "Your Supabase project URL (e.g., https://xxxxx.supabase.co)" \
    "https://your-project.supabase.co"

update_env "NEXT_PUBLIC_SUPABASE_ANON_KEY" \
    "Your Supabase anon/public key (long string)" \
    "your-anon-key-here"

update_env "SUPABASE_SERVICE_ROLE_KEY" \
    "Your Supabase service_role key (click 'Reveal' in dashboard)" \
    "your-service-role-key-here"

# App URL
echo "🌐 APP URL"
echo ""

update_env "NEXT_PUBLIC_APP_URL" \
    "For local dev, use: http://localhost:3000" \
    "http://localhost:3000"

# Optional: Email Service
echo "📧 EMAIL SERVICE (Optional)"
echo "Sign up at https://resend.com if you want email functionality"
echo ""

read -p "Do you want to configure email service now? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    update_env "RESEND_API_KEY" \
        "Your Resend API key (starts with 're_')" \
        ""
    
    update_env "EMAIL_FROM" \
        "Sender email address (e.g., MopLX <noreply@yourdomain.com>)" \
        ""
fi

# Protects the scheduled-send endpoint
if command -v openssl &> /dev/null; then
    secret=$(openssl rand -hex 32)
    sed -i.bak "s|^CRON_SECRET=.*|CRON_SECRET=${secret}|" .env.local && rm -f .env.local.bak
    echo "✅ Generated CRON_SECRET"
else
    echo "⚠️  openssl not found. Set CRON_SECRET to a long random value."
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✨ Setup Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📁 Configuration saved to: .env.local"
echo ""
echo "Next: follow the Setup section in README.md"
echo ""
echo "🚀 Happy coding!"
