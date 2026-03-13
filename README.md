# Kameari Koban Subnet Calculator

A small offline-friendly IPv4 subnet calculator web page.

## Features
- Input IPv4 + CIDR prefix (e.g. `192.168.1.10` + `24` or `/24`)
- Or input IPv4 + subnet mask (e.g. `255.255.255.0`)
- Outputs: subnet mask, CIDR, network/broadcast, network range, usable range
- Special handling for `/31` and `/32`

## Run
- Open `index.html` directly in a browser.

## Deploy (Vercel)
- Import the GitHub repo into Vercel as a static site (no build step).

