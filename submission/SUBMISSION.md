# Haqdaar: Devpost submission draft

**Challenge:** Cognizant Open Agentic Web Challenge (deadline Mon 11 Jan 2027, 8:00am PT / 9:30pm IST)

- **Live site:** https://haqdaar.pages.dev
- **Repo:** https://github.com/pswapnajit/haqdaar
- **Video:** https://youtu.be/tVz6u07VPhU (SJ PATRA, public, 1:40, captions burned in, narrated by Swapnajit). The earlier AI-narrated uploads https://youtu.be/Un_1B3GKJc4 and https://youtu.be/au92uhGhz7E are now unlisted.
- **Devpost story:** see STORY.md (the text on Devpost, organised by the judging criteria).

## Project name
Haqdaar: what your family is entitled to

## Tagline (short description)
Describe your family once. Four government-scheme desks, each its own agentic website, check their published rules for you, and each one sees only the facts it needs.

## Inspiration
India runs hundreds of central welfare schemes: pensions for the elderly and widowed, ₹6,000 a year for farmers, free health cover for everyone over 70, ₹20 accident insurance. Their rules are public, yet millions of eligible families never claim them. The rules are scattered across departments and written in legal language, and every portal wants your whole life story before it says anything. I wanted to show what this could look like on an open agentic web. Each department publishes its rules as data and runs its own agent. A family's assistant asks all of them at once, and tells each one only what it needs to know.

## What it does
Haqdaar is five open agentic websites:

- **Four department desks:**
  - Social Pensions (NSAP old-age, widow and disability pensions);
  - PM-KISAN;
  - Health Cover (Ayushman Vay Vandana 70+, PM-JAY);
  - Jan Suraksha (Atal Pension, PMJJBY, PMSBY, Sukanya Samriddhi).

  Each desk has its own site, its own agent network and its published rules. Its no-AI check works on the page, and any agent website can call it through its action bridge.
- **The Haqdaar front door.** It has a family card, a board of the desks' answers, a privacy receipt and an assistant.

You tell the assistant about your family in plain words. Here is what happens:

1. It fills in the family card on the page, using relations only and never names.
2. For each desk, the page builds a request with only the facts that desk's rules read. The farmer desk never learns anyone's age, and the health desk never learns about widowhood or poverty status.
3. Before each desk is contacted, a consent card shows the exact request.
4. Each desk's own agent runs that desk's check on the desk's origin.
5. The front page re-runs each desk's published rules and verifies every verdict the agents report. An LLM never decides who is eligible.
6. You get what the family looks eligible for, with the benefit, documents, where to apply and the official source. You also get what needs one more fact, and what can only be confirmed on an official list.

It works without AI too: "Check all four desks" runs every desk's published rules in the browser.

## How we built it
- **Rules as data.** Each desk is one `desk.json` file. Every condition carries its plain-language reason and official source. A small engine (`kit/rules.js`) evaluates it with three-valued logic, so an unknown fact gives "need one more fact", never a guess.
- **Data minimisation in the protocol.** Each desk's `check_eligibility` input schema is generated from its rules, with `additionalProperties: false`. A caller cannot send a fact the rules do not read, and names are not even a field.
- **The desk kit** (`kit/make_desk.mjs`). One rules file becomes a complete, conforming agentic website, built and checked with the spec's own `build_network.mjs`. The site includes:
  - the page;
  - the Neuro SAN network (.hocon and .network.json);
  - agent-manifest.json and links.json;
  - the action bridge with shared reads;
  - the vendored browser runtime;
  - the `_headers` file for CORS and CSP.

  Adding a state scheme means writing one JSON file.
- **Multi-site networks.** The front agent's tools are the four desks' network URLs, with `link_labels`, `allowed_peers` and a closed peer policy. That is exactly the runtime's four-partner limit. All four desks pass `check_partner.mjs` from the live front.
- **Trust, but verify.** The front's `record_desk_answer` action re-runs each desk's live `desk.json` (fetched with CORS) and flags any mismatch.
- **Publisher-funded inference.** A Cloudflare Worker gives the sites a free default route, so visitors can try them without a key. It translates the runtime's OpenAI-style streaming calls to Claude Haiku 5.5 through the Anthropic SDK. It serves only the Haqdaar origins, with per-visitor and daily caps. Visitors can bring their own key instead.
- **Design.** A friendly, light design with hand-drawn illustrations made for Haqdaar: a family card, one icon per desk, step pictures and a mascot. All of it is SVG generated from code (`kit/art/draw.py`), so it stays small and crisp. Every page works on a phone, and each result card says plainly: eligible, need one more fact, or check on the official list.
- **Hosting.** Static hosting on Cloudflare Pages, with 21 tests across the rules engine, schemas, the front's minimisation and verification logic, and the router's translation.

## Challenges we ran into
- Turning scheme rules into data honestly. Some schemes, such as PM-JAY, depend on lists no website can see, so the desk says "check on the official list" with where to check, instead of guessing.
- Keeping each desk's request short enough to read on the consent card, while carrying every fact the desk needs.
- Translating streaming tool calls between the runtime's protocol and the Messages API, including repairing tool-call and result pairing.
- Matching the scheme names a desk's agent uses in its own words back to the published rules, for verification.

## Accomplishments that we're proud of
- A real chain across five origins. A family described once produces answers from three or four independent agent websites, and the page verifies every verdict against the published rules.
- Privacy you can see: the receipt shows what each desk was told and what it never saw.
- A reusable kit. Anyone can publish a new scheme desk from one rules file.

## What we learned
The agentic web works best when agents carry requests and rules carry decisions. Publishing rules as data lets a caller check an agent's answer, and publishing each site's inputs lets a caller send less.

## What's next for Haqdaar
- More desks: state schemes, scholarships, PMMVY maternity benefit.
- Hindi and regional-language answers.
- Inviting departments and NGOs to publish their own desk.json with the kit.

## Built with
javascript, html, css, neuro-san, agentic-web runtime (nsdeploy), cloudflare-pages, cloudflare-workers, durable-objects, anthropic-sdk, claude-haiku, json-schema

## Screenshots (in this folder)
0. `0-hero.png`: the front page (use as the thumbnail).
1. `1-family-card.png`: the family card with the sample family.
2. `2-desks-board.png`: the four desks' answers.
3. `3-privacy-receipt.png`: what each desk was told and never saw.
4. `4-pension-desk.png`: a desk's own agentic website.
5. `5-assistant.png`: the assistant.

---

# Video script: under 2 minutes, in your own voice

**Setup:**

- Use Chrome at https://haqdaar.pages.dev, about 110% zoom, in a fresh tab.
- Record with QuickTime (File, New Screen Recording, with the mic on), then upload to the SJ PATRA channel.
- Speak calmly; each part has a target time.

**[0:00–0:15] Show the top of haqdaar.pages.dev.**
"India has hundreds of welfare schemes, but millions of families who qualify never claim them. This is Haqdaar. You describe your family once, and four government-scheme desks check their rules for you. Each desk is its own agentic website."

**[0:15–0:45] Scroll to the dark "Tell the assistant about your family" band. Click the first example, "My mother is 64 and widowed, my father is 67, we are BPL and have 2 acres in my father's name. What can we get?" (it sends itself).**
"I just tell the assistant about my family. It fills in the family card on the page, with relations only and no names. Now it wants to contact the pension desk. This card shows exactly what will be sent: only the facts that desk's rules read. I allow it."
(Click **Allow** on each card as it appears.)
"The farmer desk gets only the land fact. It never learns anyone's age."

**[0:45–1:15] While it answers, scroll up to "What the desks say".**
"Each desk's own agent runs on its own site, with its own published rules. When an answer comes back, this page runs the same published rules again and checks every verdict. Here: all match. An AI never decides who is eligible; the rules do."
(Point at the eligible cards: old-age pension, widow pension, PM-KISAN.)

**[1:15–1:35] Scroll to the privacy receipt.**
"This privacy receipt shows what each desk was told, and, crossed out, what it never saw."

**[1:35–1:55] Click the "Social Pension Desk" link to open haqdaar-pension.pages.dev. Scroll to "Call this desk."**
"Every desk publishes its rules as data, and any agent site can call it. I built a kit that turns one rules file into a complete open agentic website, so a state or an NGO can add their own desk. Haqdaar: what your family is entitled to."

**Before you upload, check:**

- the video is under 2:00;
- there is no music;
- the visibility is Public;
- the channel is SJ PATRA.
