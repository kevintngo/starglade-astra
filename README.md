# Starglade

[![Sola and Vesk clash above Aster Reach](./starglade.jpg)](https://kevintngo.github.io/starglade-astra/)

**[Play Starglade in your browser](https://kevintngo.github.io/starglade-astra/)**

Choose one of 200 Pilots and fight across three arenas. Push three lanes, take down the pylons and break the enemy orrery. Solo matches run on your device with four allied bots and five opponents.

## Play online

On a server with multiplayer enabled, choose **Play online**. You get a generated guest name for the match. There are no accounts, custom names or chat.

* **Public match** groups players by arena. Pick a Pilot and choose **Find match**. The queue normally starts after 20 seconds, sooner if all ten seats fill. At capacity, the next group waits for a match to finish.
* **Private room** lets the host choose the arena and bot difficulty. Select **Copy invite** or share the nine-character code. Players can change Pilots and switch sides before the host starts.
* One to ten people can play. Bots fill the remaining seats. Each Pilot can appear once per match. When two teammates request one position, the lobby shows the assigned positions.

Opening the menu leaves the game running. After a network drop, a bot takes over within a few seconds. Reconnect in the same tab within 90 seconds to reclaim your seat. Leaving from the menu releases the seat immediately.

To play locally, run `npm ci --ignore-scripts` and `npm start` with Node.js 22.14 or newer and open [the local game](http://127.0.0.1:3000/). See [the server guide](./server/README.md) for public hosting and the GitHub Pages connection.

## Solo play

Open **Play** to browse 200 Pilots. Each position has 40 specialists. Search by name or outfit, filter by position, or turn the page with the arrows. On touchscreens you can also swipe across the portraits. Select an ability to see its animation and read how it works.

Switch between **Aster Reach**, **Hotel Palma**, and **Jackpot City** at the top of the Pilot screen. The arena changes the scenery and every Pilot’s outfit while keeping the same routes, rules, and stats. Choose a position and bot difficulty, then select **Start match**. The game supports desktop, portrait and landscape layouts in browsers with WebGL 2.

You can also change the setting under **Pause → Change Pilot**. Previewing another theme leaves your paused match intact. Your choice takes effect when you start a new match.

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | Right-click the ground | Drag the left stick |
| Attack | Right-click a target | Tap or aim the attack button |
| Cast | Hold Q, W, E or R, aim and release | Drag a skill and release |
| Shop | Press P | Tap your gold |
| Pause | Press Esc | Tap pause |

This repository hosts the browser release built with Three.js. The game plays music and voice lines after you interact with it. For offline play, use **Save** in the game settings.

[Third-party notices](./third-party.txt) · [Source Sans 3 license](./art/deck/fonts/source-sans-3-OFL.txt) · [Spectral license](./art/deck/fonts/spectral-OFL.txt)
