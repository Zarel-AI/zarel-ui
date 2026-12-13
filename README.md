# zarel-ui

The browser packages of [Zarel](https://zarel.ai), a platform for building AI agents.
What the agent can do and who authorizes it is in a contract, and an engine checks each action against it before it runs: code, not AI.

| package | what it is |
|---|---|
| [`@zarel-ai/react`](packages/react) | Entity-driven React components. Pair it with `@zarel-ai/sdk` for data and supply your own visual primitives. |
| [`@zarel-ai/ui-kit`](packages/ui-kit) | The generic UI kit: components styled only through a CSS-variable contract, colour math and a Tailwind preset. It carries no brand. |
| [`@zarel-ai/web-auth`](packages/web-auth) | Authentication UI: drop-in `<Login>` and `<Register>` over `@zarel-ai/react`'s primitives. |

Each package's README shows how to use it.

## Building and testing

Each package builds and tests on its own, on Node 22.12 or later:

```bash
cd packages/ui-kit   # or packages/react, packages/web-auth
npm install
npm test
npm run build
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Every commit needs a `Signed-off-by:` line, under the
[Developer Certificate of Origin](DCO).

## License

MIT © 2026 Nicolas Moreno. See [LICENSE](LICENSE).
