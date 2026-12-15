# Hosting Starglade

The game and its WebSocket server can share one HTTPS hostname. One Node process owns matchmaking and all live rooms. Start with a single host in a region near the players. The default allows two simultaneous matches of ten players each. Additional public groups wait for an opening. A private host can try again from the same room when capacity frees up.

## Local test

From the repository root with Node.js 22.14 or later, run the following commands.

```sh
npm ci --ignore-scripts
npm test
npm start
```

Visit [the local game](http://127.0.0.1:3000/). Create a room under **Play online**, copy the invite, and open it in a separate browser window or profile on the same computer. Each tab keeps its own reconnect token in session storage. Use a new tab for a second player, since duplicating an existing tab can also copy its seat token.

## Public host

Use a fixed-price Linux server with [Docker Engine and the Compose plugin](https://docs.docker.com/engine/install/). Point a DNS name such as `play.example.org` to it. Only set an IPv6 record if the server accepts IPv6 connections. Restrict administrative access to your SSH keys and trusted networks. For the game, allow inbound TCP 80 and 443. Keep the Node port private.

From a copy of this repository on the server, substitute the actual hostname in the first command.

```sh
printf '%s\n' 'ARENA_HOST=play.example.org' 'MAX_MATCHES=2' > .env
docker compose config --quiet
docker compose up --build --detach
docker compose ps
curl --fail https://play.example.org/healthz
```

Expect `Ready` at the health endpoint. [Caddy handles HTTPS](https://caddyserver.com/docs/automatic-https) and proxies WebSocket connections to the private service. Allow time for a certificate to be issued. If startup fails, check `docker compose logs --tail 80 caddy arena` and DNS. Keep the certificate volume across restarts.

Open the HTTPS URL on two different networks. Test an invite and a public queue, then refresh one player mid-game to check recovery. The first launch can use just this hostname.

### Connect the GitHub Pages game

By default the GitHub Pages release stays solo until an external match server is configured. On a development checkout, run `npm run configure -- https://play.example.org` with the live origin. Review and publish the updated `assets/region.js`, `sw.js` and `site-index.json` together. The browser will open `wss://play.example.org/live` and continue to get its game files from Pages. To disconnect Pages use `npm run configure -- local` and publish those files again. An invite cannot change the server origin.

When Pages handles all game downloads, set `SERVE_GAME=0` in the server's `.env` to disable static downloads from that server. Visitors should then use the Pages URL. Keep the server and browser simulation on the same release. For incompatible rule or packet changes, increment `protocol` in `assets/replica.js` and refresh both offline indexes with `npm run configure`. New assets must also be added to the asset table in `sw.js` before rebuilding the indexes.

## Operating limits

* Rooms, queues, reconnect tokens and match state live in memory. A restart ends current matches. Drain games before deploying an update. Keep a single replica while rooms are local to the process.
* Set `MAX_MATCHES` to a whole number from 1 through 16. Increase it only after measuring CPU, memory, network use and game latency on the actual server. Use `docker stats` for a first look. The configuration has no autoscaling or paid API calls.
* The default admits up to 64 sockets and 10 rooms. It allows 14 connections per source address group. It caps new connections, room creation, control actions, commands, payloads, outgoing buffers, idle lobbies and match lifetime. Busy or invalid clients can be disconnected. These limits can affect players sharing a network.
* The server accepts only known pilot IDs, maps, commands and positions. The server runs the rules and bots at 60 ticks per second. Browsers replay ordered commands from the server, with checkpoints on reconnect or drift. A client receives game state and can inspect it. This is casual play with no competitive anti-cheat or account bans.
* Use `TRUST_PROXY=1` only with a private upstream behind the configured [Caddy reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#defaults). The service uses the forwarded address for limits. If you add another proxy, review that trust boundary first. Origins are checked for browser connections. A custom client can forge an origin.
* Use a host with network-level attack protection, predictable traffic billing and billing alerts. Application limits cannot prevent every flood, outage or unexpected bill. Keep the host and container images patched. The example limits container memory and log growth and publishes only the proxy ports. [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/) explains external reachability.
* To stop the service, run `docker compose down`. Billing for the server itself continues until you end the plan with the provider.
