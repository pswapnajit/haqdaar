## Inspiration
India's welfare schemes are generous on paper, and the people they are meant for still miss them. When Ayushman Bharat was extended to everyone aged 70 and over, it covered 6 crore senior citizens whatever their income. Sixteen months later, 1.14 crore Ayushman Vay Vandana cards had been created ([PIB, 17 Mar 2026](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2241085)). That leaves most eligible seniors without the card for free hospital care they are already owed. Pensions show the same gap. A CAG audit of Kerala's social security pensions estimated that 15% of the eligible population may have been excluded, with old-age and widow pensions the worst hit ([CAG Report 6 of 2016](https://cag.gov.in/uploads/download_audit_report/2016/Kerala%20_Report%20_6%20_2016%20_PA%20_of%20_Social%20_Security%20_Pension%20_Schemes.pdf)).

The rules are public. The trouble is that they are scattered across departments and written in legal language. On top of that, every portal wants a family's whole life story before it says anything. I wanted to show what an open agentic web could do about that. Each department publishes its rules as data and runs its own agent. A family's assistant asks all of them at once, and tells each one only what it needs to know.

## What it does
Haqdaar is five open agentic websites:

- **Four department desks.** Each has its own site, its own agent network and its published rules:
  - [Social Pensions](https://haqdaar-pension.pages.dev): NSAP old-age, widow and disability pensions.
  - [PM-KISAN](https://haqdaar-kisan.pages.dev).
  - [Health Cover](https://haqdaar-health.pages.dev): Ayushman Vay Vandana 70+ and PM-JAY.
  - [Jan Suraksha](https://haqdaar-finance.pages.dev): Atal Pension, PMJJBY, PMSBY and Sukanya Samriddhi.
- **[The Haqdaar front door](https://haqdaar.pages.dev).** It has a family card, a board of the desks' answers, a privacy receipt and an assistant.

You tell the assistant about your family in plain words. Here is what happens:

1. It fills in the family card on the page, using relations only and never names.
2. For each desk, the page builds a request with only the facts that desk's rules read. The farmer desk never learns anyone's age. The health desk never learns about widowhood or poverty status.
3. Before any desk is contacted, a consent card shows the exact request. Nothing is sent until you allow it.
4. Each desk's own agent runs that desk's check, on the desk's own website and with the desk's own code.
5. The front page runs each desk's published rules again and verifies every verdict the agents report. An LLM never decides who is eligible.
6. You get three kinds of answer:
   - what the family looks eligible for, with the benefit, documents, where to apply and the official source;
   - what needs one more fact;
   - what can only be confirmed on an official list.

It also works without AI. "Check all four desks" runs every desk's published rules in the browser.

**Try it in 60 seconds.** Open https://haqdaar.pages.dev and press "Try a sample family". Then click the first "try saying" example in the dark assistant section, and allow each desk's card.

## How it follows the open agentic web specification
Every site was built and checked with the spec's own tools (cognizant-ai-labs/agentic-web, commit c670081).

- **A conforming JSON file that describes the agent network.** [haqdaar.network.json](https://haqdaar.pages.dev/haqdaar.network.json) is built from `haqdaar.hocon` by the spec's `build_network.mjs`. It is listed in [agent-manifest.json](https://haqdaar.pages.dev/agent-manifest.json), with [links.json](https://haqdaar.pages.dev/links.json). Each desk has its own, for example [nsap_pension_desk.network.json](https://haqdaar-pension.pages.dev/nsap_pension_desk.network.json).
- **A runtime file that runs the agent network in the browser.** It is the spec's browser runtime, vendored unchanged under `/runtime/` on every site.
- **An interface for users and agents.**
  - People use the assistant panel on each page.
  - Other agents use each site's action bridge (`/bridge/action-bridge.html`).
- **An interface to configure LLMs and keys.** The "AI model settings" panel offers a free publisher-funded route by default, or the visitor's own key.
- **The agent network interacts with the website.** The front's site actions (`site-actions.js`) let its agent work on the page:
  - `get_household` reads the family card;
  - `set_household` fills it in;
  - `record_desk_answer` posts each desk's answer to the board, where it is verified.
- **It works with other agentic websites.** The front agent's tools are the four desks' network URLs. It uses `link_labels`, `allowed_peers` and a closed `peer_policy`, which is exactly the runtime's four-partner limit. Every call shows a consent card first.
- **Other agentic websites can call it.** Each desk publishes its network and an action bridge that accepts any caller. The spec's `check_partner.mjs` passes for all four desks from https://haqdaar.pages.dev.

## Technological implementation
- **Rules as data.** Each desk is one `desk.json` file. Every condition carries its plain-language reason and its official source. A small engine (`kit/rules.js`) evaluates the rules with three-valued logic, so an unknown fact gives "need one more fact", never a guess.
- **Data minimisation built into the protocol.** Each desk's `check_eligibility` input schema is generated from its rules, with `additionalProperties: false`. A caller cannot send a fact the rules do not read, and the schema has no field for a name.
- **Trust, but verify.** The front's `record_desk_answer` action fetches each desk's live `desk.json` (over CORS), runs it again and flags any mismatch. In live runs, all 18 verdicts from the four desks matched.
- **Publisher-funded inference.** A Cloudflare Worker gives visitors a free route, so they can try the sites without a key. It translates the runtime's OpenAI-style streaming calls, tool calls included, to Claude Haiku through the Anthropic SDK. It serves only the Haqdaar origins, with per-visitor and daily caps.
- **Engineering hygiene.**
  - 21 automated tests cover the rules engine, the schemas, the front's minimisation and verification, and the router's translation.
  - Each site has a strict `_headers` file for CORS and the content security policy.
  - Each site is static, with no server-side storage of family data.

## Design
- **One complete experience:** a family card, a board of results, a privacy receipt and an assistant. Every result card says plainly: eligible, need one more fact, or check on the official list. It also gives the benefit in rupees, the documents and where to apply.
- **Original art.** Hand-drawn illustrations were made for Haqdaar: a family card, one icon per desk, step pictures and a mascot. All of it is SVG generated from code (`kit/art/draw.py`), so it stays small and crisp.
- **Phone-first details.** Every page works at 375 px wide. The receipt turns into stacked cards. There is no sign-up, and the card asks for relations, not names.

## Potential impact
- **Who it is for:** a family member or a village-level helper, such as a Common Service Centre operator, an ASHA worker or an NGO volunteer. They need one place to check the central schemes for three generations at once.
- **Why the evidence above matters.** Most eligible seniors still had no Vay Vandana card 16 months after launch, and audits found eligible people left out of pensions. Haqdaar points each family member to the right scheme, with the documents and the place to apply.
- **Privacy that people can trust:** relations only, the minimum facts per desk, consent before every request, and a receipt of what each desk saw.
- **The tools are shared, so the work can grow.** A state department or NGO can publish its own desk from one rules file, and every existing agent site can then ask it.

## Quality of the idea
Most agentic sites are a chatbot on a page. Haqdaar uses the open agentic web for what it is uniquely good at: **many independent sites, each answering for itself, coordinated by an agent that carries requests between them**. Two ideas make it trustworthy:

1. **Agents carry the questions; published rules make the decisions.** The front verifies every agent's verdict against the rules as data.
2. **Each site publishes its inputs**, so a caller can send less. The privacy guarantee comes from the protocol, not from a promise.

## Tools we built and shared with the community
- **The Haqdaar desk kit** ([kit/](https://github.com/pswapnajit/haqdaar/tree/main/kit), MIT licence). `node kit/make_desk.mjs desk.json --out site` turns one rules file into a complete, conforming open agentic website:
  - the page;
  - the agent network;
  - the manifest;
  - the action bridge;
  - the runtime;
  - the headers.

  All four live desks were built with it.
- **A three-valued rules engine** (`kit/rules.js`), whose answers can be eligible, not eligible, or need one more fact.
- **A publisher-funded LLM router** ([router/](https://github.com/pswapnajit/haqdaar/tree/main/router)). It is an OpenAI-compatible streaming endpoint backed by Claude, with origin allow-listing and caps, that any agentic site can reuse.

## Built during the submission period
All of Haqdaar's code, rules, art and sites were written from 4 December 2026, during the submission period ([commit history](https://github.com/pswapnajit/haqdaar/commits/main)). The only pre-existing code is the spec's own browser runtime and build tools, vendored unchanged under the Apache 2.0 licence.

## Known limits
- **These are demo rules.** They encode the central schemes' published rules as of 4 December 2026. They do not cover state top-ups or state-only schemes, and the department decides every application.
- **Some schemes depend on lists no website can see.** For example, PM-JAY under 70 depends on the SECC 2011 and state lists. For these, the desk says "check on the official list" and explains how, instead of guessing.
- **The desk agents speak in their own words, so answers can vary.** That is why the front verifies every verdict. Matching an agent's scheme name back to the rules uses word overlap, which could occasionally miss a match and flag it for review.
- **The free AI route is capped** at 120 calls per visitor and 1,500 a day. Visitors can bring their own key in AI model settings.
- **It is English only for now,** and the desks are demo sites built by Haqdaar, not run by the departments.

## Challenges we ran into
- **Turning scheme rules into data honestly.** "Not known" had to stay different from "no".
- **Keeping each desk's request short** enough to read on a 140-character consent card, while still carrying every fact the desk needs.
- **Translating streaming tool calls** between the runtime's protocol and the Messages API. That included repairing how tool calls pair with their results.

## Accomplishments that we're proud of
- **A real chain across five origins.** A family described once gets answers from four independent agent websites, and the page verifies every verdict.
- **Privacy you can see.** The receipt shows what each desk was told and what it never saw.
- **A reusable kit.** Anyone can publish a new scheme desk from one rules file.

## What we learned
The agentic web works best when agents carry requests and rules carry decisions. When a site publishes its rules as data, a caller can check the agent's answer. When it publishes its inputs, a caller can send less.

## What's next for Haqdaar
- More desks: state schemes, scholarships and the PMMVY maternity benefit.
- Hindi and regional-language answers.
- Inviting departments and NGOs to publish their own desk.json with the kit.

Demo only: not a government website.
