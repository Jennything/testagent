# Teddy Arcade

Two party games on one projector, played from phones. Guests scan the QR code, enter a nickname and pick a game. One game runs at a time; the others wait in the waiting room.

## Last Bear Standing

Survival blackjack: up to four guests play each other from their phones, a projector shows the table. Bots fill empty seats, and guests who arrive mid-game wait in a waiting room for the next one.

- `/screen` is the projector view. It opens a table and shows the QR code. Guests scan it and enter a nickname.
- Everyone starts with 5 gold. Each round: pay in, pick two cards and show one, hit or stand in turn, bet after each lap. Closest to 21 takes the pot. No gold means K.O.; the last one standing wins the belt.
- Entry is always 1 gold. In round 1 a bet is one bar; from round 2 players bet any amount or go all in. An all-in player wins only what they matched; the rest is a side pot. After round 10 the most gold wins.

## Teddy Fist

A platform fighter for 2 to 4 people, no bots. The phone is the joystick, the projector shows the fight. Players dress up their bear first; looks change nothing else. Six maps in random order, 60-second rounds, first to two wins takes the belt.

- `public/fist-engine.js` is the fight (pure, tested), `fist-art.js` draws it, `arena.js` runs it on the projector, `pad.js` is the joystick.
- `public/link.js` connects phones and projector directly over WebRTC. The server only passes on the introductions (`server/fist.mjs`, `server/api.mjs`). Where the Wi-Fi blocks devices from each other, presses go through the server, which is slower. `?direct=0` on a phone forces that path for testing.
- If several projector pages are open, one runs the fight and the others say so.
- `public/sound.js` makes every sound effect in code. Browsers stay silent until the page is clicked once, so press the sound button on the projector.

## Code

The blackjack rules live in `server/engine.mjs`, the API in `server/api.mjs`. The server never sends a face-down card to anyone but its owner.

```bash
npm install
npm test
node dev.mjs 8130
```

It runs on Netlify: `public/` is the site, `netlify/functions/bj.mjs` the API, and Netlify Blobs hold the tables.
