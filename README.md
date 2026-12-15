# Mnemos

A black box recorder for AI agents that are allowed to act.

Every model call and tool call your agent makes becomes a receipt in a hash chain, bound to the prompt and memory the model saw. Payments above your limit wait for your passkey. Every period the receipts are sealed into a signed Merkle root and anchored on-chain. Any receipt can be verified, and any decision replayed with or without a suspect memory.

![landing](brand/preview.jpg)

## Quick start

Needs Node.js 23.6 or newer (TypeScript runs natively, no build step).

```bash
git clone https://github.com/mnemos-prtcl/mnemos-protocol.git
cd mnemos-protocol
npm install
npm start          # open http://localhost:5940  (use "localhost": passkeys need it)
npm run demo       # in a second terminal
```

The demo runs two invoices through the real proxy and MCP server:

1. Rp450.000 to the vendor's usual account: paid automatically.
2. Rp8.750.000 after a lookalike email says the vendor changed bank accounts: held as **critical**. Open the dashboard, register a passkey, and approve or reject it. On the receipt page, replay it without memory `m3` and watch the destination account change back.

## Tests

```bash
npm test                                         # engine
cd contracts && npm install && npx hardhat test  # SealAnchor
```

## Optional: on-chain anchoring on a local chain

```bash
cd contracts && npx hardhat node                 # terminal 1
npm run cli -- deploy-local                      # terminal 2, from the repo root
SEAL_PERIOD_SEC=60 npm start                     # seals every minute
```

## Use it with a real agent

- Model calls: point the agent's Anthropic base URL at `http://localhost:5940` and send `x-mnemos-session: <id>`.
- Tools: `claude mcp add mnemos -e MNEMOS_SESSION=<id> -- node /path/to/mnemos/src/mcp-server.ts`.

How it works, the invariants, and what is still missing: [ENGINE.md](ENGINE.md).

The bank in this version is a mock. Nothing here moves real money.

## Dashboard sign-in

The dashboard and its API need a passkey sign-in. On first start the server prints a one-time **setup code**
(also kept in `data/setup.code`). Open `/app/`, enter the code and create your passkey: it signs you in and
approves held actions. The code stops working once a passkey exists. Anyone can read `/seals/`: the public
list of seals, their on-chain transactions and a receipt verifier that shows checks only, never content.

## More tools than payments

Declare any tool under `tools:` in `policy.yaml` (see the commented example). The MCP server picks them up,
every call is recorded, rules decide the tier, and risky calls wait for your passkey. With
`execute: { webhook: URL }` the approved call is POSTed to your service, signed in `x-mnemos-signature`
(HMAC-SHA256 of the body with `data/webhook.secret`).

## Running on a server

Set `ORIGIN=https://your.domain`, `RP_ID=your.domain` and `MNEMOS_REQUIRE_TOKEN=1` (the model proxy then needs
the gateway token too), keep the engine on 127.0.0.1 and put a TLS reverse proxy in front of `/app/`, `/api/`,
`/v1/` and `/seals/`.

## License

MIT. See [LICENSE](LICENSE).
