# Haqdaar · हक़दार

**Describe your family once. Four government-scheme desks check their published rules for you. Each desk is its own agentic website, and each one sees only the facts it needs.**

Live: **https://haqdaar.pages.dev**

Haqdaar ("the rightful claimant") helps an Indian family find the central-government welfare schemes it may be entitled to. Millions of eligible families miss these benefits. The rules are public, but they are spread across departments, written in legal language, and every portal asks for everything about you.

Haqdaar is built for the [Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) spec. It has five sites:

| Site | What it is | Network URL |
| --- | --- | --- |
| [haqdaar.pages.dev](https://haqdaar.pages.dev) | The front door: a family card, a board of the desks' answers, a privacy receipt and an assistant that asks every desk | `https://haqdaar.pages.dev/haqdaar` |
| [haqdaar-pension.pages.dev](https://haqdaar-pension.pages.dev) | Social Pension Desk: old-age, widow and disability pensions (NSAP: IGNOAPS, IGNWPS, IGNDPS) | `https://haqdaar-pension.pages.dev/nsap_pension_desk` |
| [haqdaar-kisan.pages.dev](https://haqdaar-kisan.pages.dev) | Farmer Income Support Desk: PM-KISAN | `https://haqdaar-kisan.pages.dev/pm_kisan_desk` |
| [haqdaar-health.pages.dev](https://haqdaar-health.pages.dev) | Health Cover Desk: Ayushman Vay Vandana (70+), PM-JAY | `https://haqdaar-health.pages.dev/pmjay_health_desk` |
| [haqdaar-finance.pages.dev](https://haqdaar-finance.pages.dev) | Jan Suraksha Desk: Atal Pension, PMJJBY, PMSBY, Sukanya Samriddhi | `https://haqdaar-finance.pages.dev/jan_suraksha_desk` |

These are demo desks built from the departments' published rules. They are not government websites, and every rule links to its official source.

## What happens when you ask

1. You tell the assistant about your family, for example "My mother is 64 and widowed, my father is 72, we are BPL." It puts the facts on the page's family card, using relations only and never names.
2. For each desk, the page works out the request to send: **only the facts that desk's published rules read.** The farmer desk never learns anyone's age. The health desk never learns about widowhood or poverty status.
3. Before each desk is contacted, the browser runtime shows a consent card with the exact request. You can decline.
4. Each desk's own agent runs the desk's own check through that desk's action bridge, on the desk's origin and with the desk's code.
5. The front page **verifies every verdict** the desk's agent reports. It runs the same published rules (`desk.json`, fetched live with CORS) and flags any mismatch. An LLM never decides eligibility.
6. The board shows what the family looks eligible for, what needs one more fact, and what can only be confirmed on an official list (such as PM-JAY's SECC lists). Each line has the benefit, the documents, where to apply and the official source.

There is also a no-AI path. Fill in the card and press **Check all four desks**, and the page runs every desk's published rules itself.

## What it shows about the agentic web

- **Multi-site agent networks.** The front's agent calls four partner networks on four origins (`tools`, `link_labels`, `allowed_peers`, closed `peer_policy`). That is the runtime's 4-partner limit, used exactly.
- **Data minimisation as a protocol feature.** Each desk's `check_eligibility` input schema is generated from its rules and has `additionalProperties: false`, so a caller cannot even send a fact the rules do not read. The privacy receipt on the front page shows, per desk, what it was told and what it never saw.
- **Rules as data, verified by the caller.** Every desk publishes `desk.json`, with conditions, reasons, benefits, documents and sources. Rules use three-valued logic: a fact you don't know gives "need one more fact", never a guess.
- **Shared reads through the action bridge.** Each desk shares `check_eligibility` and `get_desk_info` with any site (`callerOrigins: ["*"]`). They are pure functions of public rules and return nothing about any other visitor. The front shares nothing: the family card belongs to the visitor.
- **Publisher-funded inference.** `llm_router.publisher_funded` points at a small Cloudflare Worker ([router/](router/)). It speaks the runtime's chat/completions protocol and calls Claude Haiku 5.5 through the Anthropic SDK. It serves only the Haqdaar origins, with per-visitor and daily caps. Visitors can bring their own key instead (Otari or OpenRouter).

## The desk kit: build your own desk

The reusable part is the kit. One rules file becomes a complete, spec-conforming agentic website:

```bash
node kit/make_desk.mjs desks/pension/desk.json --out dist/pension --router https://your-router/v1
```

The output is a static site with these parts:

- a page listing the schemes, with a no-AI check form;
- the desk's assistant;
- `desk.json`;
- the agent network (`.hocon` source and built `.network.json`);
- `agent-manifest.json` and `links.json`;
- the action bridge;
- the vendored browser runtime;
- a `_headers` file with the CORS and CSP headers the spec asks for.

It lints the rules first and runs the spec's own `build_network.mjs` checks.

A desk file looks like this (abridged from [desks/pension/desk.json](desks/pension/desk.json)):

```json
{
  "id": "ignoaps",
  "short": "Old-age pension",
  "per": "person",
  "benefit": [{ "if": { "age": { ">=": 80 } }, "text": "₹500 a month (central share)" },
              { "text": "₹200 a month (central share) until 79, then ₹500" }],
  "requires": [
    { "test": { "age": { ">=": 60 } }, "fail": "The old-age pension starts at age 60." },
    { "test": { "bpl": true }, "fail": "The old-age pension is for households below the poverty line (BPL)." }
  ],
  "source": "https://www.myscheme.gov.in/schemes/nsap-ignoaps"
}
```

Facts come from one shared vocabulary ([kit/fields.js](kit/fields.js)). That is why one family card can serve every desk, and why a new desk, a state scheme for example, joins without changing the front page's code.

## Layout

- `desks/*/desk.json`: the four desks' rules, with sources.
- `kit/rules.js`: the rules engine (three-valued logic), input-schema generator and linter.
- `kit/fields.js`: the shared fact vocabulary.
- `kit/make_desk.mjs`, `kit/desk-site/`: the desk generator and the desk page.
- `kit/make_front.mjs`, `kit/front-site/`: the Haqdaar front page, its site actions and its network.
- `router/`: the publisher-funded LLM route (Cloudflare Worker and Anthropic SDK).
- `agentify/`: the spec's browser runtime, build scripts and templates, vendored from cognizant-ai-labs/agentic-web (Apache 2.0; commit in `agentify/UPSTREAM`).
- `tests/`: rules, schema and front-page tests (`npm test`).

## Run it locally

```bash
npm test
bash scripts/build.sh --local
node agentify/scripts/serve_site.mjs dist/front --port 8080      # and dist/pension on 8081,
node agentify/scripts/serve_site.mjs dist/pension --port 8081    # kisan 8082, health 8083, finance 8084
```

## Scheme sources

Rules as of 4 December 2026, from:

- myScheme (NSAP IGNOAPS, IGNWPS, IGNDPS; PM-KISAN; APY; PMJJBY; PMSBY);
- the NHA's Ayushman Vay Vandana FAQ;
- the beneficiary.nha.gov.in portal;
- the Sukanya Samriddhi rules.

Pension amounts are the central share; most states add a top-up. The department decides every application.

## License

MIT for Haqdaar's own code. The vendored runtime in `agentify/` stays under Apache 2.0.
