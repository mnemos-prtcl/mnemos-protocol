# Mnemos

A black box recorder for AI agents that are allowed to act.

Every model call and tool call your agent makes becomes a receipt in a hash chain, bound to the prompt and memory the model saw. Payments above your limit wait for your passkey. Every period the receipts are sealed into a signed Merkle root and anchored on-chain. Any receipt can be verified, and any decision replayed with or without a suspect memory.

![landing](brand/preview.jpg)

## Install from npm

```bash
mkdir my-agent && cd my-agent
npm install mnemos-protocol
npx mnemos-server      # dashboard at http://localhost:5940/app/
npx mnemos-demo        # in a second terminal
npx mnemos chain       # verify the hash chain
```

Receipts, keys and `policy.yaml` live in the folder you run it from (`data/` is created on first start). `npx mnemos-mcp` is the MCP server for Claude or any MCP client. `npx mnemos deploy` puts the seal anchor on Robinhood Chain (dry run unless `--yes`).

Live anchor on Robinhood Chain mainnet: `SealAnchor` at `0xff85ad652779af98e9e6e162c31d915fc9e5cff7`.

## Quick start (from source)

Needs Node.js 23.6 or newer (TypeScript runs natively, no build step).

```bash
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

## License

MIT. See [LICENSE](LICENSE).
