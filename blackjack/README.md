# Last Bear Standing

Survival blackjack for a party: up to four guests play each other from their phones, a projector shows the table. Bots fill empty seats, and guests who arrive mid-game wait in a waiting room for the next one.

- `/screen` is the projector view. It opens a table and shows the QR code. Guests scan it and enter a nickname.
- Everyone starts with 5 gold. Each round: pay in, pick two cards and show one, hit or stand in turn, bet after each lap. Closest to 21 takes the pot. No gold means K.O.; the last one standing wins the belt.
- Entry is always 1 gold. In round 1 a bet is one bar; from round 2 players bet any amount or go all in. An all-in player wins only what they matched; the rest is a side pot. After round 10 the most gold wins.

The rules live in `server/engine.mjs`, the API in `server/api.mjs`. The server never sends a face-down card to anyone but its owner.

```bash
npm install
npm test
node dev.mjs 8130
```

It runs on Netlify: `public/` is the site, `netlify/functions/bj.mjs` the API, and Netlify Blobs hold the tables.
