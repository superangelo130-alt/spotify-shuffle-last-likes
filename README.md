# Shuffle Last Likes

A Spicetify extension to play a shuffled range (up to 300 tracks) from your **Liked Songs**, with a visual limiter line directly inside the playlist view.

## Features
- **Custom Range:** Choose any start and end track (max 300 tracks at a time).
- **Quick Presets:** One-click shuffle for the first 20, 50, 100, or 300 liked songs.
- **Visual Limiter Line:** Green divider line inside *Liked Songs* with a hover button (`Set limit here`) and a clickable `SHUFFLE X–Y` badge.
- **Persistent Settings:** Automatically saves your last used range in `localStorage`.

## Preview
![Preview](preview.png)

## Installation
Install directly from the **Spicetify Marketplace** by searching for **Shuffle Last Likes**, or manually place `likedLimitShuffle.js` in your Spicetify `Extensions` folder and run:

```bash
spicetify config extensions likedLimitShuffle.js
spicetify apply
```