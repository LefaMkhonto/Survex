# Local Webhook Testing with ngrok

## Overview

TradeSafe webhooks are digitally signed and REQUIRE signature verification. For local development, you need to use ngrok to expose your local server to the internet so TradeSafe can send webhooks.

## Prerequisites

- **ngrok account** (free tier available at https://ngrok.com)
- **TRADESAFE_WEBHOOK_SECRET** from TradeSafe (ask TradeSafe support)
- **Next.js dev server** running locally on port 3000

## Step-by-Step Setup

### 1. Install ngrok

Download from https://ngrok.com/download and install globally:

```bash
brew install ngrok

# Windows (with Chocolatey)
choco install ngrok
```

# Or download directly and add to PATH

### 2. Authenticate ngrok
Get your authtoken from https://dashboard.ngrok.com/auth:

```bash
ngrok config add-authtoken YOUR_AUTH_TOKEN_HERE
```

### 3. Start ngrok Tunnel
In a terminal, run:

```bash
ngrok http 3000
```

You'll see output like:

```
Session Status    Online
Session Expires   8 hours, 59 minutes
Version           3.3.4
Region            us
Forwarding        https://abc123def456.ngrok.io -> http://localhost:3000
Connections       0 / 40
```

Copy the HTTPS forwarding URL (e.g., https://abc123def456.ngrok.io)

### 4. Set Environment Variables
In your .env.local:

```
TRADESAFE_WEBHOOK_SECRET=YOUR_SECRET_FROM_TRADESAFE
```

### 5. Update TradeSafe Webhook URL
In TradeSafe dashboard (or API):

Old webhook URL: (remove if it was http://localhost)
New webhook URL: https://YOUR_NGROK_URL/api/tradesafe/webhook
Example: https://abc123def456.ngrok.io/api/tradesafe/webhook

### 6. Start Next.js Dev Server
In another terminal:

```bash
npm run dev
```

### 7. Test Webhook
Trigger a test event in TradeSafe dashboard or create a real transaction. You should see logs in your Next.js console:

```
[TradeSafe Webhook] Authenticated event: {
  eventType: 'allocation.state_changed',
  allocationId: 'alloc_123...',
  state: 'INITIATED',
  timestamp: '2026-05-13T10:30:00Z'
}
```

## Troubleshooting

### Signature Verification Failed
Error: `[TradeSafe Webhook] Invalid signature`

Causes:
- TRADESAFE_WEBHOOK_SECRET is incorrect or missing
- TradeSafe is using a different secret than what you configured
- Webhook payload was modified in transit

Solution:
- Double-check the secret in TRADESAFE_WEBHOOK_SECRET
- Ask TradeSafe to confirm the correct webhook secret
- Check TradeSafe dashboard for webhook delivery logs

### ngrok Connection Refused
Error: `Connection refused at localhost:3000`

Causes:
- Next.js dev server is not running
- Port 3000 is in use by another process

Solution:
```bash
# Kill process on port 3000
lsof -i :3000
kill -9 <PID>

# Restart Next.js
npm run dev
```

### Webhook Not Being Delivered
Causes:
- Webhook URL not updated in TradeSafe dashboard
- ngrok session expired (URLs change periodically)
- TradeSafe API key doesn't have webhook permissions

Solution:
- Confirm webhook URL is correct in TradeSafe dashboard
- Restart ngrok and update URL if it changed
- Check TradeSafe API permissions

## Important Notes
- **ngrok URLs expire**: Each session generates a new URL. Update TradeSafe webhook URL if ngrok restarts.
- **Keep authtoken secret**: Don't commit your ngrok authtoken to git.
- **Use HTTPS only**: TradeSafe requires HTTPS for webhook security.
- **Production**: In production, use your actual domain (e.g., api.myapp.com) instead of ngrok.
