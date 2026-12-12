"""Content for the ReWear SRS (Wiegers / IEEE template structure)."""


# --------------------------------------------------------------------------
# Front matter
# --------------------------------------------------------------------------
def front_matter(S):
    S.title("Software Requirements", size=28, space_before=90, space_after=0)
    S.title("Specification", size=28, space_after=18)
    S.title("for", size=12, bold=False, color=FOREST_MUTED, space_after=10)
    S.title("ReWear", size=22, space_after=2)
    S.title("An AI-Assisted Circular Fashion Platform", size=13, bold=False,
            color=FOREST_MUTED, space_after=26)
    S.title("Version 1.0 approved", size=11, bold=False, space_after=40)
    S.title("Prepared by", size=11, bold=False, color=FOREST_MUTED, space_after=6)
    S.title("Kanta Roy  (2231209042)", size=12, bold=True, space_after=2)
    S.title("Simanta Dev Nath  (2233500042)", size=12, bold=True, space_after=18)
    S.title("North South University", size=11, bold=False, space_after=4)
    S.title("CSE 327 \u2014 Software Engineering  \u00b7  Section 8", size=11, bold=False,
            space_after=4)
    S.title("5 November 2026", size=11, bold=False, space_after=52)
    S.title("Copyright (c) 2026. Prepared for academic submission.", size=8,
            bold=False, color=FOREST_MUTED)
    S.pagebreak()

    # ---------------------------------------------------------------- TOC
    S.h1("Table of Contents")
    toc = [
        ("1. Introduction", 0),
        ("1.1 Purpose", 1), ("1.2 Document Conventions", 1),
        ("1.3 Intended Audience and Reading Suggestions", 1),
        ("1.4 Product Scope", 1), ("1.5 References", 1),
        ("2. Overall Description", 0),
        ("2.1 Product Perspective", 1), ("2.2 Product Functions", 1),
        ("2.3 User Classes and Characteristics", 1),
        ("2.4 Operating Environment", 1),
        ("2.5 Design and Implementation Constraints", 1),
        ("2.6 User Documentation", 1), ("2.7 Assumptions and Dependencies", 1),
        ("3. External Interface Requirements", 0),
        ("3.1 User Interfaces", 1), ("3.2 Hardware Interfaces", 1),
        ("3.3 Software Interfaces", 1), ("3.4 Communications Interfaces", 1),
        ("4. System Features", 0),
        ("4.1 Account Registration, Authentication and Sessions", 1),
        ("4.2 Profile and Fashion Preferences", 1),
        ("4.3 Digital Wardrobe Management", 1),
        ("4.4 AI Clothing Analysis", 1),
        ("4.5 AI Outfit Recommendation", 1),
        ("4.6 Circular Marketplace", 1),
        ("4.7 Sustainability Dashboard and Activity Score", 1),
        ("4.8 Notifications", 1),
        ("4.9 Image Upload and Storage", 1),
        ("4.10 Demo Mode and Labelled Fallback", 1),
        ("5. Other Nonfunctional Requirements", 0),
        ("5.1 Performance Requirements", 1), ("5.2 Safety Requirements", 1),
        ("5.3 Security Requirements", 1), ("5.4 Software Quality Attributes", 1),
        ("5.5 Business Rules", 1),
        ("6. Other Requirements", 0),
        ("6.1 Database Requirements", 1), ("6.2 Deployment and Operational Requirements", 1),
        ("6.3 Internationalisation and Localisation", 1),
        ("6.4 Legal, Privacy and Ethical Requirements", 1),
        ("6.5 Known Limitations of Version 1.0", 1),
        ("Appendix A: Glossary", 0), ("Appendix B: Analysis Models", 0),
        ("B.1 Entity model", 1), ("B.2 State models", 1),
        ("B.3 Data flow: garment analysis", 1),
        ("B.4 Data flow: outfit recommendation", 1),
        ("B.5 Authentication and session model", 1),
        ("Appendix C: To Be Determined List", 0),
    ]
    for entry, level in toc:
        para = S.doc.add_paragraph()
        para.paragraph_format.space_after = S_PT0
        para.paragraph_format.left_indent = S_CM_L1 if level else S_CM_L0
        run = para.add_run(entry)
        run.font.size = SIZE_TOC
        run.bold = level == 0
    S.pagebreak()

    S.h1("Revision History")
    S.table(
        ["Version", "Name", "Date", "Reason for changes"],
                [
            ["1.0", "Kanta Roy (2231209042)", "5 November 2026",
             "Initial approved baseline. Specifies ReWear v1.0, including password and Google sign-in, "
             "the AI features and their labelled fallback, the circular marketplace, and the "
             "sustainability activity score."],
            ["1.0", "Simanta Dev Nath (2233500042)", "5 November 2026",
             "Initial approved baseline. Co-authored with the first reviewer; same scope as above."],
        ],
        widths=[2.0, 3.4, 3.0, 8.0],
    )


# --------------------------------------------------------------------------
# 1 Introduction
# --------------------------------------------------------------------------
def section1(S):
    S.pagebreak()
    S.h1("1. Introduction")

    S.h2("1.1 Purpose")
    S.p(
        "This document specifies the software requirements for ReWear, a web application that helps "
        "individuals get more use out of the clothes they already own and, when a garment has reached "
        "the end of its life with them, routes it into a circular path: resale, exchange, donation, "
        "repair, upcycling or recycling."
    )
    S.p(
        "The specification covers the complete released product, version 1.0: a React single-page "
        "application, an Express and PostgreSQL API, two AI-assisted features (garment analysis and "
        "outfit recommendation), a peer-to-peer marketplace, and a sustainability activity dashboard. "
        "It does not cover operational runbooks, marketing material or the academic report that "
        "accompanies the submission."
    )
    S.p(
        "Requirements are written so that each one is verifiable by inspection, demonstration or test. "
        "Where the delivered product deliberately falls short of a requirement class that a reader "
        "might expect (for example, email delivery of password resets, or an administrative console), "
        "the limitation is stated openly in Section 6 and Appendix C rather than being left implied."
    )

    S.h2("1.2 Document Conventions")
    S.bullets([
        ("Shall / should / may. ", "\u201cShall\u201d marks a mandatory requirement, \u201cshould\u201d a "
         "recommended one that may be traded against another quality, and \u201cmay\u201d a permitted "
         "option. Requirements are the only normative statements in this document; narrative "
         "paragraphs are explanatory."),
        ("Identifiers. ", "Every requirement carries a unique tag made of a prefix, an area code and a "
         "two-digit sequence: functional requirements read FR followed by the area, as in FR-AUTH-07; "
         "non-functional requirements read NFR followed by the class, as in NFR-SEC-03; business rules "
         "read BR and a sequence, as in BR-11. Tags are stable and are referenced by the automated test "
         "suite where a test exists."),
        ("Priority. ", "Each functional requirement is tagged [High], [Medium] or [Low]. High means "
         "the product is not acceptable without it; Medium means it materially affects usability; Low "
         "means it is desirable and deferrable. Priorities are per requirement and are not inherited "
         "from the containing feature."),
        ("Feature ratings. ", "Section 4.1-style feature blocks rate benefit, penalty, cost and risk "
         "on the relative 1\u20139 scale used in the source template."),
        ("Undecided items. ", "\u201cTBD\u201d marks a genuine open question. Every TBD is collected in "
         "Appendix C so it can be tracked to closure."),
        ("Data notation. ", "Dates and timestamps are ISO 8601 (\u201c2026-11-05T09:15:00Z\u201d). "
         "Monetary values, where they appear, are Bangladeshi taka (BDT) and are advisory only \u2014 "
         "ReWear does not process payments."),
        ("Screens. ", "Screen names are written as they appear in the application, for example "
         "\u201cMy Wardrobe\u201d or \u201cClothing Analyzer\u201d, and their routes are given in "
         "Section 3.1."),
    ])

    S.h2("1.3 Intended Audience and Reading Suggestions")
    S.table(
        ["Reader", "What they need from this document", "Suggested reading order"],
        [
            ["Course assessor / examiner",
             "Evidence that requirements are complete, unambiguous, verifiable and traceable to the "
             "delivered product",
             "1, 2, 4, 5, Appendices A and B"],
            ["Developer maintaining the code",
             "The exact behaviour each module must implement, and the error conditions it must handle",
             "2.5, 3.3, 4 (all), 5.3"],
            ["Tester",
             "Verifiable statements and their identifiers, plus the expected responses to invalid input",
             "4.4\u20134.10 (functional requirements), 5.1, 5.3, 5.5"],
            ["Project supervisor / stakeholder",
             "Scope, user classes, priorities and known limitations",
             "1.4, 2.2, 2.3, 5.4, 6, Appendix C"],
            ["Operator deploying the system",
             "Environment, configuration and dependencies",
             "2.4, 2.7, 3.3, 3.4, 5.1"],
        ],
        widths=[3.6, 7.4, 5.4],
    )
    S.p("Readers unfamiliar with the domain should start with Appendix A (Glossary) before Section 4.")

    S.h2("1.4 Product Scope")
    S.p(
        "ReWear addresses a simple problem with a measurable cost: garments are discarded while still "
        "wearable, because the owner has lost track of what they own, has run out of ideas for wearing "
        "it, or has no convenient way to pass it on. The product is therefore organised around three "
        "questions a user actually asks \u2014 what do I own, what can I wear, and what should I do "
        "with the pieces I no longer wear \u2014 plus a record of the circular actions taken."
    )
    S.p("The principal objectives of version 1.0 are:")
    S.bullets([
        "Let a user catalogue their wardrobe with photographs and structured attributes, so the "
        "inventory is searchable and reusable rather than a photo album.",
        "Use a vision model to read a garment photograph and propose an end-of-life action (re-wear, "
        "repair, upcycle, resell, exchange, donate, recycle), with per-field confidence and visible "
        "observations so the user can judge the result.",
        "Generate outfit combinations from garments the user already owns, honouring occasion, weather, "
        "colour and comfort preferences, and deliberately surfacing under-used pieces.",
        "Provide a marketplace in which owners can list, give away, exchange or sell items, and manage "
        "the resulting requests and hand-over transactions.",
        "Record circular actions in a ledger and derive a transparent, reproducible activity score with "
        "progression levels, so progress is visible without overstating environmental impact.",
        "State plainly when output is generated by a sample engine rather than a live model, and when a "
        "figure is an activity score rather than an environmental measurement.",
    ])
    S.p(
        "The product is aligned with United Nations Sustainable Development Goal 12 (Responsible "
        "Consumption and Production), specifically target 12.5 on waste prevention through reuse and "
        "repair. That alignment is contextual: ReWear measures user activity, not material flows."
    )
    S.table(
        ["In scope for version 1.0", "Out of scope for version 1.0"],
        [
            ["Single-user wardrobe management with images and attributes",
             "Multi-tenant or organisational accounts"],
            ["AI-assisted garment analysis and outfit recommendation",
             "Automated garment authentication or valuation"],
            ["Peer-to-peer marketplace with requests and hand-over transactions",
             "In-app payments, escrow, or shipping integration"],
            ["Activity score, levels, charts and history snapshots",
             "Carbon, water or waste accounting (see 5.2 and Appendix C)"],
            ["Password and Google sign-in with server-side sessions",
             "Role-based administration console, moderation queue"],
            ["Responsive web client, WCAG 2.1 AA-oriented",
             "Native mobile applications"],
        ],
        widths=[8.2, 8.2],
    )

    S.h2("1.5 References")
    S.table(
        ["Ref", "Document", "Use in this SRS"],
        [
            ["[R1]", "ReWear project README.md, version 1.0 (repository root)",
             "Architecture, domain model, API surface, verification record"],
            ["[R2]", "docs/RUNNING-LOCALLY.md",
             "Installation and operating environment (Section 2.4)"],
            ["[R3]", "docs/GOOGLE-SIGN-IN.md",
             "OAuth flow, linking rules, security rationale (Section 4.1, 5.3)"],
            ["[R4]", "docs/DEPLOYMENT.md, docs/GITHUB-WORKFLOW.md",
             "Deployment shapes and continuous integration"],
            ["[R5]", "docs/COMMUNICATION-DIAGRAM-OUTFITS.pdf",
             "Analysis model for the recommendation chain (Appendix B)"],
            ["[R6]", "K. E. Wiegers, Software Requirements, 2nd ed. (template source)",
             "Document structure and conventions"],
            ["[R7]", "ISO/IEC 25010:2011, Systems and software Quality Requirements and Evaluation",
             "Quality attribute vocabulary in Section 5.4"],
            ["[R8]", "W3C, Web Content Accessibility Guidelines (WCAG) 2.1, level AA",
             "Accessibility requirements in Section 3.1"],
            ["[R9]", "OWASP Application Security Verification Standard 4.0",
             "Security control selection in Section 5.3"],
            ["[R10]", "United Nations, Transforming our world: the 2030 Agenda, Goal 12",
             "Scope alignment in Section 1.4"],
            ["[R11]", "Google Identity, OAuth 2.0 for Web Server Applications; PKCE (RFC 7636)",
             "Section 4.1, 3.3"],
            ["[R12]", "OpenAI Chat Completions API and compatible provider documentation",
             "Section 4.4, 4.5, 3.3"],
        ],
        widths=[1.3, 7.6, 7.5],
    )


# --------------------------------------------------------------------------
# 2 Overall description
# --------------------------------------------------------------------------
def section2(S):
    S.pagebreak()
    S.h1("2. Overall Description")

    S.h2("2.1 Product Perspective")
    S.p(
        "ReWear is a new, self-contained product rather than a replacement or a member of an existing "
        "product family. It is a conventional three-tier web application: a browser client, a stateless "
        "HTTP API, and a relational database. Two external services are optional integrations rather "
        "than architectural dependencies, so the system is fully demonstrable with neither of them "
        "configured."
    )
    S.p("The major subsystems and their responsibilities are:")
    S.table(
        ["Subsystem", "Technology", "Responsibility"],
        [
            ["Web client", "React 18, TypeScript, Vite, Tailwind, TanStack Query",
             "Renders all screens, holds no secrets, calls the API over the same origin"],
            ["HTTP API", "Node.js 20, Express 4, Zod validation",
             "Authentication, authorisation, business rules, orchestration, serialisation"],
            ["Domain services", "TypeScript modules",
             "Wardrobe, marketplace, sustainability scoring, notifications, token and session handling"],
            ["AI integration", "OpenAI-compatible chat completions client",
             "Vision analysis and outfit recommendation, with a labelled deterministic fallback"],
            ["Persistence", "PostgreSQL 15+, Prisma ORM",
             "17 entities, 20 enumerations, migrations under version control"],
            ["Media storage", "Local disk by default; Cloudinary when configured",
             "Stores garment, avatar and listing images and returns a server-recorded URL"],
            ["Identity provider", "Google OAuth 2.0 (optional)",
             "Third-party sign-in, mapped onto the same server-side session model"],
            ["Single-file installer", "Node.js script with an embedded archive",
             "Unpacks, configures, builds and starts the product on a clean machine"],
        ],
        widths=[3.2, 5.0, 8.2],
    )
    S.p(
        "Two deployment shapes are supported and are behaviourally identical from the user's point of "
        "view. In the recommended shape the API also serves the built client, so the application and "
        "the API share one origin; the session cookie is then first-party and no cross-origin policy "
        "is required. In the alternative shape the client is served separately and reaches the API "
        "through a development proxy or a configured CORS allow-list."
    )
    S.p(
        "ReWear has no upstream business system to integrate with. Where a reader might expect one "
        "\u2014 payments, courier tracking, garment authentication \u2014 the absence is deliberate and "
        "is recorded in Section 1.4 and Appendix C."
    )

    S.h2("2.2 Product Functions")
    S.p("The product must let a user do the following. Detail follows in Section 4.")
    S.bullets([
        ("Create and secure an account. ", "Register with an email address and password, or sign in "
         "with Google; maintain a session across reloads; change or reset a password; sign out "
         "everywhere."),
        ("Describe themselves. ", "Set a display name, location, short biography and avatar, and record "
         "fashion interests, preferred categories and styles, sustainability interests, climate and "
         "notification choices."),
        ("Catalogue a wardrobe. ", "Add garments with a photograph and structured attributes (category, "
         "colour family, pattern, style, material, condition, size, brand, purchase year); edit, "
         "archive and delete items; log each time an item is worn."),
        ("Analyse a garment photograph. ", "Receive a structured reading of the garment \u2014 category, "
         "colour, pattern, material, condition, visible defects \u2014 together with a recommended "
         "end-of-life action, its explanation, alternative actions and per-field confidence; correct "
         "anything wrong before saving."),
        ("Generate outfits. ", "Ask for one to three outfit combinations from selected wardrobe items "
         "under stated preferences (occasion, style, weather, colour, comfort, use under-worn pieces) "
         "and save the ones worth keeping."),
        ("Trade circularly. ", "Publish listings (resale, free, exchange); browse and filter the "
         "marketplace; send, accept, decline or cancel requests; progress a hand-over to completion; "
         "record donations and repairs."),
        ("See progress. ", "View an activity score, its level, a per-action breakdown, monthly history "
         "and charts, and the published scoring rules behind the number."),
        ("Be notified. ", "Receive in-application notifications for request activity, listing events and "
         "sustainability milestones; mark one or all as read."),
        ("Try without committing. ", "Use the product in demo mode, with sample data held in the "
         "browser, clearly labelled as demonstration rather than real authentication."),
    ])

    S.h2("2.3 User Classes and Characteristics")
    S.table(
        ["User class", "Description and characteristics", "Frequency", "Privilege level"],
        [
            ["Visitor", "Unauthenticated reader of the public pages (home, features, how it works, "
             "sustainability, marketplace preview). May not see any personal data.",
             "Once, before registering", "Anonymous; read-only public content"],
            ["Wardrobe owner (primary class)", "An individual who wants to use their existing clothes "
             "better. Comfortable with a smartphone camera and a web form; not necessarily technical. "
             "Uses wardrobe, analysis, recommendation, sustainability.",
             "Several times a week; peaks when planning outfits or a clear-out",
             "Full control of their own records; no visibility of others' private data"],
            ["Marketplace participant", "A wardrobe owner who also lists and requests items. Cares about "
             "photograph quality, condition honesty and clear hand-over arrangements.",
             "Weekly, in bursts", "As above, plus request and transaction actions on records they are "
             "party to"],
            ["Developer / operator", "Runs and maintains the deployment: configures environment "
             "variables, applies migrations, monitors /api/health, rotates keys.",
             "During setup, then ad hoc", "No special in-product role; control is at the "
             "infrastructure level"],
            ["Assessor / examiner", "Evaluates the delivered artefact as coursework. May run the "
             "single-file installer in demo mode.",
             "Once", "As visitor or demo user"],
        ],
        widths=[3.2, 6.8, 3.0, 3.4],
    )
    S.p(
        "The wardrobe owner is the class the product is designed for; every requirement not marked "
        "otherwise exists to serve them. There is deliberately no administrator class in version 1.0: "
        "no role can read another user's wardrobe, listings drafts, requests or notifications, and "
        "moderation is a stated limitation (Appendix C) rather than a missing privilege."
    )

    S.h2("2.4 Operating Environment")
    S.table(
        ["Aspect", "Requirement"],
        [
            ["Client hardware", "Any device with a browser and a pointing device or touch screen; a "
             "camera or photo library is needed to add images by photograph."],
            ["Client software", "Current evergreen browsers: Chrome or Edge 110+, Firefox 110+, Safari "
             "16+. JavaScript and cookies must be enabled. No plug-in, applet or native client is "
             "required."],
            ["Client display", "Responsive from 360 px to 2560 px wide; layouts are designed for "
             "1440 x 900 and remain usable at 1280 x 720."],
            ["Server runtime", "Node.js 20 or newer (the API refuses to start on older versions)."],
            ["Database", "PostgreSQL 15 or newer; 17 is the tested version. Local or managed, single "
             "instance, no cluster or replication requirement."],
            ["Server resources", "A single small instance suffices: 1 vCPU and 512 MB RAM can build and "
             "serve the product; 2 GB is comfortable for a production build."],
            ["Server operating system", "Windows 10/11, macOS 13+, or a Linux distribution with glibc; "
             "containerised Linux is supported."],
            ["Persistent storage", "Disk for locally stored uploads, unless Cloudinary is configured. On "
             "hosts with an ephemeral filesystem a volume must be attached (Section 6)."],
            ["Network", "Outbound HTTPS is required only for the optional AI provider and Google "
             "sign-in. The product runs fully offline otherwise."],
        ],
        widths=[3.4, 13.0],
    )

    S.h2("2.5 Design and Implementation Constraints")
    S.bullets([
        ("Mandated stack. ", "The client is React 18 with TypeScript and Vite; the API is Express 4 on "
         "Node 20 with Prisma 5 over PostgreSQL. This follows the course brief and is not negotiable "
         "within version 1.0."),
        ("Single-origin preference. ", "Because the session is an httpOnly cookie, the client and API "
         "should share an origin. Split deployments must therefore use a proxy or an explicit CORS "
         "allow-list, and must set the cookie's SameSite and Secure attributes accordingly."),
        ("No secrets in the browser. ", "API keys, the AI provider endpoint and all prompts live on the "
         "server. The client never receives a provider key, and no requirement may be implemented in a "
         "way that changes this."),
        ("Provider-agnostic AI. ", "The AI integration targets the OpenAI chat-completions shape but "
         "must work against any compatible endpoint, selected by configuration. Features must not "
         "depend on OpenAI-proprietary parameters, and must degrade to the labelled fallback when the "
         "provider is absent, refuses, or times out."),
        ("Vision capability required. ", "Garment analysis sends an image. A configured model without "
         "image input cannot satisfy FR-ANLZ-01; this must be visible to the operator rather than "
         "failing silently."),
        ("Bounded AI latency. ", "Provider calls are time-boxed at 45 seconds on the server and the "
         "client abandons a request after 20 seconds. Requirements must not assume a fast model."),
        ("Free-tier economics. ", "The product must be fully usable at zero cost: the AI provider may "
         "be a free tier with per-minute quotas, and image storage must default to local disk. Features "
         "must therefore tolerate rate limiting without data loss."),
        ("Honest labelling. ", "Any output produced without a live model must be identified as such in "
         "the response payload and in the interface. This is an implementation constraint, not merely "
         "copy: the API must carry a machine-readable source indicator."),
        ("Single-instance assumptions. ", "Rate limiting and session storage assume one API process. "
         "Horizontal scaling would require a shared limiter store, which is out of scope."),
        ("Accessibility and performance budget. ", "WCAG 2.1 AA-oriented markup and a client bundle "
         "that loads on a 3G-class connection within the targets in Section 5.1."),
    ])

    S.h2("2.6 User Documentation")
    S.table(
        ["Document", "Audience", "Content", "Format"],
        [
            ["README.md", "Developers, assessors", "Architecture, domain model, API surface, design "
             "decisions, verification record", "Markdown in repository"],
            ["docs/RUNNING-LOCALLY.md", "Anyone setting up", "Prerequisites, database creation, "
             "configuration, build and run, troubleshooting matrix", "Markdown"],
            ["docs/GOOGLE-SIGN-IN.md", "Operator", "OAuth client creation, redirect URI, linking rules, "
             "failure diagnosis", "Markdown"],
            ["docs/READ-ME-FIRST.txt", "Non-technical end user", "Two-track setup (demo and full), "
             "sign-in accounts, common errors", "Plain text"],
            ["Single-file installer --help", "End user", "All command-line options and defaults",
             "Terminal output"],
            ["In-application guidance", "All users", "Empty states, field hints, demo banners, "
             "explanatory copy for scores and AI results", "Within the product"],
            ["GET /api/health, /api/docs", "Operator, developer", "Runtime status and the generated "
             "OpenAPI description", "JSON over HTTP"],
        ],
        widths=[3.4, 2.9, 7.4, 2.7],
    )

    S.h2("2.7 Assumptions and Dependencies")
    S.table(
        ["#", "Assumption or dependency", "Consequence if it does not hold"],
        [
            ["A1", "Users have a browser with cookies enabled and an HTTPS-capable host in production.",
             "Sessions cannot be maintained; the product is unusable."],
            ["A2", "A PostgreSQL instance is reachable with credentials supplied at configuration time.",
             "The API refuses to start; demo mode remains available as a degraded substitute."],
            ["A3", "Users upload photographs they have taken or may lawfully use.",
             "Copyright exposure; mitigated by guidance, not enforced technically."],
            ["A4", "An AI provider may be unavailable, rate limited or absent entirely.",
             "Handled by design: the labelled sample engine answers, and the interface says so."],
            ["A5", "Free-tier quotas are small (single-digit requests per minute on some providers).",
             "Some requests fall back to the sample engine; no data is lost."],
            ["A6", "Google OAuth remains available with a client created by the operator.",
             "The Google button is hidden and password sign-in continues to work."],
            ["A7", "Email delivery is not configured in version 1.0.",
             "Password reset is completed from the app in development; see Section 6 and Appendix C."],
            ["A8", "Cloudinary is optional; when absent, uploads stay on the server filesystem.",
             "On hosts with ephemeral storage, uploads do not survive a redeploy (Section 6)."],
            ["A9", "The deployment runs a single API process.",
             "Rate limits and in-memory assumptions hold; a multi-process deployment would need "
             "shared state (constraint in 2.5)."],
            ["A10", "The system clock is broadly correct on both client and server.",
             "Session expiry and 'relative time' displays drift."],
            ["D1", "Third-party libraries: React, Express, Prisma, Zod, TanStack Query, Recharts, "
             "Multer, Helmet, bcryptjs, the OpenAI SDK.", "Security advisories require upgrades between "
             "releases."],
            ["D2", "External services: Google Identity (OAuth 2.0) and an OpenAI-compatible chat "
             "completions endpoint.", "Both are optional integrations, not hard dependencies."],
        ],
        widths=[1.1, 8.4, 6.9],
    )


# --------------------------------------------------------------------------
# 3 External interfaces
# --------------------------------------------------------------------------
def section3(S):
    S.pagebreak()
    S.h1("3. External Interface Requirements")

    S.h2("3.1 User Interfaces")
    S.p(
        "The client is a single-page application with three shells. The public shell carries the "
        "marketing pages and the marketplace preview. The authentication shell presents a centred form "
        "beside an editorial photograph, and is used for sign-in, sign-up and onboarding. The "
        "application shell consists of a collapsible left navigation column, a top bar with search, "
        "notifications and the account menu, and a scrolling content column with a breadcrumb trail."
    )
    S.p("The screens that must exist, with their routes, are:")
    S.table(
        ["Route", "Screen", "Purpose"],
        [
            ["/", "Home", "Product positioning, feature summaries, call to action"],
            ["/features, /how-it-works, /sustainability", "Public explainers",
             "How the four features work; sustainability rationale"],
            ["/marketplace-preview", "Public marketplace preview", "Browse listings without an account"],
            ["/login, /signup", "Sign in / Create account",
             "Password form, Google button when configured, demo entry"],
            ["/onboarding", "Onboarding", "First-run preferences capture"],
            ["/app", "Overview", "Dashboard: wardrobe summary, recent activity, score"],
            ["/app/wardrobe, /app/wardrobe/add, /app/wardrobe/:itemId", "My Wardrobe",
             "Grid and filters; add item; item detail with wear log and history"],
            ["/app/analyzer, /app/analyzer/result", "Clothing Analyzer",
             "Upload or select a photograph; review and correct the analysis before saving"],
            ["/app/outfits, /app/outfits/:outfitId, /app/saved-outfits", "Outfit Recommender / Saved Outfits",
             "Preference controls, generated combinations, saved looks"],
            ["/app/marketplace, /app/marketplace/new, /app/marketplace/:listingId", "Marketplace",
             "Browse and filter; create or edit a listing; listing detail with request action"],
            ["/app/requests", "My Requests", "Sent and received requests with status actions"],
            ["/app/transactions", "Transactions", "Hand-over records and their status progression"],
            ["/app/sustainability", "Sustainability", "Score, level, breakdown, monthly charts, rules"],
            ["/app/notifications", "Notifications", "List, mark read, delete"],
            ["/app/settings", "Profile & Settings", "Personal details, preferences, notification toggles, "
             "password, avatar"],
            ["*", "Not found", "Recovery route back into the product"],
        ],
        widths=[5.0, 4.4, 7.0],
    )
    S.p(
        "Presentation follows one design system, implemented as Tailwind tokens: a cream canvas, a "
        "forest-green primary, a peach accent, serif display type for headings and a humanist sans for "
        "body text. Errors are shown both inline next to the offending field and, for request-level "
        "failures, as an assertive alert block or a dismissible toast; every failed request displays "
        "text written for a person, never a status code. Loading uses skeleton placeholders rather than "
        "a modal spinner, and empty states explain what to do next rather than merely reporting "
        "emptiness."
    )
    S.p("Interface requirements that apply to every screen:")
    S.req("UI-01", "Every interactive control shall be reachable and operable by keyboard alone, and "
                   "shall display a visible focus indicator.", "High")
    S.req("UI-02", "Every image shall carry alternative text that describes its content, and decorative "
                   "imagery shall be hidden from assistive technology.", "High")
    S.req("UI-03", "Every form control shall be associated with a visible label; validation messages "
                   "shall be programmatically linked to the field they describe.", "High")
    S.req("UI-04", "Colour shall never be the sole carrier of meaning: status is conveyed by text or "
                   "iconography as well as colour.", "High")
    S.req("UI-05", "Layouts shall remain usable without horizontal scrolling from 360 px to 1920 px, "
                   "and the left navigation shall collapse below 1024 px.", "High")
    S.req("UI-06", "Where a live AI model was not used, the screen shall display the label supplied by "
                   "the API and shall not describe the result as a live model output.", "High")
    S.req("UI-07", "The interface shall respect the user's reduced-motion preference for non-essential "
                   "animation.", "Medium")

    S.h2("3.2 Hardware Interfaces")
    S.p(
        "ReWear has no direct hardware interface and requires no device driver. The only device "
        "interaction is indirect: the browser's native file chooser or camera capture supplies image "
        "bytes to the client, which then posts them to the API. Consequently there is no protocol to "
        "specify here beyond HTTP, and no hardware timing constraint. Printer output, barcode readers, "
        "smart tags and wearable integrations are out of scope (Appendix C)."
    )

    S.h2("3.3 Software Interfaces")
    S.table(
        ["System", "Version / protocol", "Direction", "Data exchanged", "Purpose"],
        [
            ["PostgreSQL", "15+ via Prisma 5.22 (TCP 5432)",
             "API \u2194 database",
             "17 entities and 20 enumerations; parameterised SQL",
             "All durable state: users, wardrobe, marketplace, ledger"],
            ["AI provider (OpenAI-compatible)", "HTTPS, chat completions with JSON response format",
             "API \u2192 provider",
             "System and user prompt plus an image (data or https URL); a JSON object in reply",
             "Garment analysis and outfit recommendation"],
            ["Google Identity", "OAuth 2.0 authorisation code with PKCE (RFC 7636); HTTPS",
             "Browser \u2194 Google; API \u2192 Google",
             "Client id, redirect URI, state, code verifier; access token; subject, email, name, picture",
             "Optional third-party sign-in"],
            ["Cloudinary", "HTTPS REST (unsigned upload via server SDK)",
             "API \u2192 Cloudinary",
             "Image bytes; secure URL and public id",
             "Optional off-host image storage"],
            ["Server filesystem", "Node fs",
             "API \u2192 disk",
             "Image files under the uploads root; removal on delete",
             "Default image storage when Cloudinary is absent"],
            ["Browser platform APIs", "fetch, FileReader, canvas, localStorage, History",
             "Client \u2194 platform",
             "HTTP requests; image data URLs; a local session record",
             "API access, client-side image downscaling, demo-mode persistence"],
            ["Single-file installer", "Node.js 20+ CLI",
             "Operator \u2192 system",
             "Embedded archive; environment answers",
             "First-run setup on a clean machine"],
        ],
        widths=[2.6, 3.3, 2.5, 4.2, 3.8],
    )
    S.p(
        "The AI integration is deliberately written against the OpenAI request shape rather than a "
        "specific vendor: the base URL and model are configuration values (FR-ANLZ-09), so a compatible "
        "free or local provider may be substituted without code change. Provider responses are treated "
        "as untrusted input and validated against a schema before use."
    )
    S.p(
        "There is no interface to a mail transport in version 1.0. Password reset therefore completes "
        "in-product in development, and the endpoint deliberately never confirms whether an address is "
        "registered (Section 6, Appendix C)."
    )

    S.h2("3.4 Communications Interfaces")
    S.bullets([
        ("Protocol. ", "HTTP/1.1 or HTTP/2 over TLS 1.2+ in any non-local deployment; plain HTTP is "
         "permitted only on the loopback interface during development. TLS termination occurs at the "
         "host or reverse proxy."),
        ("Request and response format. ", "Requests carry JSON bodies with Content-Type "
         "application/json, except image upload which uses multipart/form-data. Responses use a single "
         "envelope: {\"success\": true, \"data\": ..., \"message\": \"...\"} on success and "
         "{\"success\": false, \"code\": \"<MACHINE_CODE>\", \"message\": \"...\"} on failure, with "
         "machine-readable codes such as VALIDATION_ERROR, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT, "
         "RATE_LIMITED, AI_UNAVAILABLE, AI_QUOTA_EXHAUSTED and AI_INVALID_RESPONSE."),
        ("Status codes. ", "2xx indicate success; 400 validation, 401 unauthenticated, 403 not the "
         "owner, 404 missing, 409 conflict (duplicate email, invalid state transition), 413 payload too "
         "large, 415 unsupported media type, 429 rate limited, 502 provider returned an unusable "
         "answer, 503 provider unavailable."),
        ("Session transport. ", "An opaque bearer token, delivered as an httpOnly cookie named "
         "rewear_session by default (SameSite=Lax locally, SameSite=None with Secure in production). An "
         "Authorization: Bearer header alternative exists for scripted clients, selected by "
         "configuration."),
        ("Rate limiting. ", "Requests are counted per client and per user, with separate budgets for "
         "the API as a whole, for credential endpoints, and for AI endpoints. Exceeding a budget "
         "returns 429 with a human-readable message."),
        ("Headers and policy. ", "Responses set a strict Content-Security-Policy, HSTS in production, "
         "and X-Content-Type-Options, X-Frame-Options, Referrer-Policy and Permissions-Policy. The "
         "content policy for HTML documents additionally allows the product to be embedded by the "
         "configured preview origins only."),
        ("Caching. ", "Uploaded and seeded images are served with a long cache lifetime and hashed "
         "asset filenames from the build; API responses are not cached by intermediaries."),
        ("Push and streaming. ", "None in version 1.0. Notifications are collected by polling; there "
         "are no WebSocket, Server-Sent Events or push-notification interfaces."),
    ])


FOREST_MUTED = None  # replaced at import time by build.py
SIZE_TOC = 9.5
S_PT0 = 0
S_CM_L0 = 0
S_CM_L1 = 0.5
S_PT12 = 0
S_PT4 = 0
S_PT11_SIZE = 0


def build(S):
    """Entry point called by build.py."""
    global FOREST_MUTED, S_PT0, S_CM_L0, S_CM_L1, S_PT12, S_PT4, S_PT11_SIZE
    from docx.shared import Pt, Cm, RGBColor
    FOREST_MUTED = RGBColor(0x5A, 0x6A, 0x63)
    S_PT0 = Pt(0)
    S_CM_L0 = Cm(0)
    S_CM_L1 = Cm(0.5)
    S_PT12 = Pt(12)
    S_PT4 = Pt(4)
    S_PT11_SIZE = Pt(11.5)

    front_matter(S)
    section1(S)
    section2(S)
    section3(S)
    section4_intro(S)
    feature_auth(S)
    feature_profile(S)
    feature_wardrobe(S)
    feature_analysis(S)
    feature_outfits(S)
    feature_marketplace(S)
    feature_sustainability(S)
    feature_notifications(S)
    feature_uploads(S)
    feature_demo(S)
    section5(S)
    section6(S)
    appendices(S)


# --------------------------------------------------------------------------
# 4 System features
# --------------------------------------------------------------------------
def section4_intro(S):
    S.pagebreak()
    S.h1("4. System Features")
    S.p(
        "Functional requirements are organised by the service a user is trying to complete, following "
        "the grouping used in the source template. Ten features are specified. Each carries a priority "
        "rating, the sequences of user actions and system responses that exercise it, and itemised "
        "requirements with stable identifiers."
    )
    S.p(
        "Feature ratings use the template's relative 1\u20139 scale: benefit to the user, penalty if "
        "absent, cost to build, and technical risk. Ratings compare features with one another rather "
        "than carrying absolute meaning."
    )


def feature_auth(S):
    S.h2("4.1 Account Registration, Authentication and Sessions")
    S.h3("4.1.1 Description and Priority")
    S.p(
        "Everything else in the product is personal, so identity comes first. A visitor becomes a user "
        "either by registering with an email address and password or, when the operator has configured "
        "it, by signing in with Google. Both paths converge on the same server-side session so that no "
        "other feature needs to know how the user authenticated. Sessions are revocable opaque tokens: "
        "the token is random, only its hash is stored, and logout or a password change invalidates it "
        "server-side."
    )
    S.kv_table([
        ("Priority", "High. Without it no personal feature is reachable."),
        ("Benefit / Penalty / Cost / Risk", "9 / 9 / 5 / 6"),
        ("Rationale", "The cost is moderate because the flow is conventional; the risk is elevated "
                      "because authentication errors are both user-visible and security-relevant."),
    ])

    S.h3("4.1.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "Opens /signup, enters name, email, password, confirms the password and accepts terms",
             "Validates each field on blur; submits; creates the account; issues a session and opens "
             "onboarding"],
            ["2", "Enters an email address that already exists",
             "Rejects with 409 and the message that an account already exists, inviting sign-in; no "
             "second account is created"],
            ["3", "Opens /login and submits an email and password",
             "On success issues a session and returns the user to the page originally requested; on "
             "failure returns one identical message whether or not the address exists"],
            ["4", "Clicks \u201cContinue with Google\u201d",
             "Navigates to Google, returns to the callback, verifies state and PKCE, then issues a "
             "session and redirects to onboarding or the dashboard"],
            ["5", "Reloads the browser, or returns after a Google redirect",
             "Restores the user from the session cookie without asking again for credentials"],
            ["6", "Chooses Sign out from the account menu",
             "Revokes the session server-side, clears the cookie and returns to the public site"],
            ["7", "Uses \u201cForgot password\u201d",
             "Always reports that a reset link was created, without revealing whether the address is "
             "registered"],
            ["8", "Changes the password in Settings",
             "Re-authenticates with the current password, stores the new hash and revokes every other "
             "session"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.1.3 Functional Requirements")
    S.req("FR-AUTH-01", "The system shall allow registration with a display name, email address and "
                        "password, and shall normalise the email address to lower case before storing it.")
    S.req("FR-AUTH-02", "The system shall reject a password shorter than 8 characters or one that "
                        "contains neither a letter nor a digit, with a message naming the rule broken.",
          "High")
    S.req("FR-AUTH-03", "The system shall store passwords only as a salted adaptive hash (bcrypt, cost "
                        "12) and shall never return a hash in any response body or log line.")
    S.req("FR-AUTH-04", "The system shall reject a registration whose email address already exists with "
                        "status 409 and a message distinguishing this case from a validation failure.",
          "High")
    S.req("FR-AUTH-05", "The system shall authenticate with email and password, returning one identical "
                        "failure message and comparable response time whether the address is unknown or "
                        "the password is wrong, so the endpoint cannot be used to enumerate accounts.",
          "High")
    S.req("FR-AUTH-06", "On successful registration or sign-in the system shall issue an opaque random "
                        "session token, store only its SHA-256 hash with an expiry, and deliver the token "
                        "in an httpOnly cookie (or a bearer token when so configured).", "High")
    S.req("FR-AUTH-07", "The system shall expire sessions after a configurable lifetime, default 168 "
                        "hours, and shall reject expired, revoked or unknown tokens as unauthenticated.",
          "High")
    S.req("FR-AUTH-08", "The system shall revoke the current session on sign-out and return the client "
                        "to the public site.", "High")
    S.req("FR-AUTH-09", "The system shall revoke all other sessions when a password is changed, and "
                        "shall reject a new password identical to the current one.", "High")
    S.req("FR-AUTH-10", "The system shall accept a password reset only from a single-use token with a "
                        "45-minute lifetime, and shall mark the token used on redemption.", "Medium")
    S.req("FR-AUTH-11", "The system shall report a successful reset request for any well-formed address "
                        "without revealing whether an account exists.", "Medium")
    S.req("FR-AUTH-12", "Where Google sign-in is configured, the system shall complete an OAuth 2.0 "
                        "authorisation-code flow with PKCE, verify a signed state value, and accept the "
                        "profile only when the email address is verified.", "High")
    S.req("FR-AUTH-13", "Where Google sign-in is configured, the system shall create an account without a "
                        "password on first use, attach Google to an existing account with the same "
                        "verified address, and refuse to re-point an account already linked to a "
                        "different Google identity.", "High")
    S.req("FR-AUTH-14", "The system shall advertise the sign-in methods it offers and shall hide the "
                        "Google control when that method is not configured.", "Medium")
    S.req("FR-AUTH-15", "The system shall reject a password sign-in attempt against an account that has "
                        "no password, naming Google sign-in as the correct method rather than reporting a "
                        "wrong password.", "Medium")
    S.req("FR-AUTH-16", "The system shall limit credential endpoint attempts per client and per window, "
                        "returning 429 with a retry message once the budget is exhausted.", "High")
    S.req("FR-AUTH-17", "The system shall rate-limit, log and refuse callbacks whose state value does not "
                        "match the value it issued, and shall not disclose which check failed to the "
                        "browser.", "High")
    S.req("FR-AUTH-18", "The system shall recover an existing session on application load even when the "
                        "client holds no local session record, by asking the server who the caller is.",
          "High")


def feature_profile(S):
    S.h2("4.2 Profile and Fashion Preferences")
    S.h3("4.2.1 Description and Priority")
    S.p(
        "Recommendations and the sustainability view both depend on knowing something about the person: "
        "which categories they wear, which styles they prefer, their climate and their notification "
        "choices. The same screen carries the avatar, display name, location and biography. Preferences "
        "are optional and never block the use of any feature."
    )
    S.kv_table([
        ("Priority", "High for the avatar and preferences that the recommender consumes; Medium for the "
                     "remainder."),
        ("Benefit / Penalty / Cost / Risk", "7 / 5 / 3 / 2"),
        ("Rationale", "Cheap to build and no security surface beyond ownership, but the recommender's "
                      "output quality depends on it."),
    ])

    S.h3("4.2.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "Completes onboarding after registration",
             "Saves the chosen preferences with the account and marks onboarding complete"],
            ["2", "Edits name, location or biography and saves",
             "Validates lengths, persists the change and refreshes the displayed profile"],
            ["3", "Uploads or replaces an avatar",
             "Validates type and size, stores the image, updates the avatar URL"],
            ["4", "Clears a preference and saves",
             "Persists the empty selection; dependent features fall back to defaults"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.2.3 Functional Requirements")
    S.req("FR-PROF-01", "The system shall store a display name, optional location, optional biography "
                        "and optional avatar for each user, and shall expose them only to that user.")
    S.req("FR-PROF-02", "The system shall store fashion interests, preferred categories, preferred "
                        "styles, sustainability interests and climate as structured, enumerated values "
                        "rather than free text.", "High")
    S.req("FR-PROF-03", "The system shall record whether onboarding is complete and shall route a user "
                        "who has not completed it to onboarding after sign-in.", "Medium")
    S.req("FR-PROF-04", "The system shall reject a name, location or biography that exceeds the "
                        "documented maximum length, with a message naming the field.", "Medium")
    S.req("FR-PROF-05", "The system shall accept only image types and sizes permitted in FR-UPLD-02 for "
                        "an avatar, and shall reject anything else without altering the existing "
                        "avatar.", "Medium")
    S.req("FR-PROF-06", "The system shall permit a user to read and update only their own profile and "
                        "preferences, refusing access to another user's record with 403.", "High")
    S.req("FR-PROF-07", "The system shall leave all other features operable when preferences are empty.",
          "Medium")


def feature_wardrobe(S):
    S.h2("4.3 Digital Wardrobe Management")
    S.h3("4.3.1 Description and Priority")
    S.p(
        "The wardrobe is the inventory the rest of the product reasons over. Each garment is one record "
        "with a photograph and structured attributes, so it can be filtered, counted, analysed and fed "
        "to the recommender. Wear logging turns the wardrobe from a static list into a usage record: it "
        "is what makes \u201cwear what you already own\u201d measurable and what lets the recommender "
        "surface neglected pieces."
    )
    S.kv_table([
        ("Priority", "High. The analysis, recommendation and sustainability features all read from it."),
        ("Benefit / Penalty / Cost / Risk", "9 / 9 / 6 / 3"),
        ("Rationale", "Large but conventional CRUD surface; the risk is low because the rules are "
                      "ownership and validation rather than concurrency."),
    ])

    S.h3("4.3.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "Opens My Wardrobe",
             "Lists the user's items with counts, photographs and filters for category and colour"],
            ["2", "Adds an item with a photograph and attributes",
             "Validates required attributes, stores the image, creates the item and returns it to the "
             "grid"],
            ["3", "Filters or searches the wardrobe",
             "Narrows the list client-side and server-side by the selected facets without a full reload"],
            ["4", "Opens an item",
             "Shows attributes, wear count, last worn date, analysis history and marketplace status"],
            ["5", "Logs a wear",
             "Creates a wear event, increments the wear count, updates last-worn and records the "
             "sustainability activity"],
            ["6", "Edits then saves an item",
             "Validates and persists the change, preserving wear history"],
            ["7", "Deletes an item",
             "Asks for confirmation, removes the record and its dependent rows, and leaves any listing "
             "history consistent"],
            ["8", "Attempts to open an item belonging to someone else",
             "Returns 403 and does not reveal whether the record exists"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.3.3 Functional Requirements")
    S.req("FR-WARD-01", "The system shall create a clothing item holding at least a name, category, "
                        "colour family, pattern, style, material, condition and image URL.")
    S.req("FR-WARD-02", "The system shall validate every enumerated attribute against the domain "
                        "vocabulary and reject unknown values with a field-level message.", "High")
    S.req("FR-WARD-03", "The system shall list, filter and count only the authenticated user's items.",
          "High")
    S.req("FR-WARD-04", "The system shall record one wear event per logged wear, incrementing the item's "
                        "wear count and updating its last-worn timestamp.", "High")
    S.req("FR-WARD-05", "The system shall permit editing of any attribute without discarding existing "
                        "wear or analysis history.", "Medium")
    S.req("FR-WARD-06", "The system shall delete an item and its dependent records on request, after "
                        "explicit confirmation in the interface.", "Medium")
    S.req("FR-WARD-07", "The system shall refuse to read, modify or delete another user's item with 403, "
                        "independently of whether the identifier exists.", "High")
    S.req("FR-WARD-08", "The system shall accept an image URL for an item only when that URL was "
                        "recorded by this server as the result of an upload, so a client cannot attach an "
                        "arbitrary external or spoofed URL.", "High")
    S.req("FR-WARD-09", "The system shall expose aggregate counts (total items, by category, most worn, "
                        "least worn) for the dashboard and the recommender.", "Medium")
    S.req("FR-WARD-10", "The system shall require at least two items in the wardrobe before outfit "
                        "recommendation is offered, and shall explain why when it is not.", "Medium")
    S.req("FR-WARD-11", "The system shall preserve a user's wardrobe when a session expires; only the "
                        "session is discarded.", "High")


def feature_analysis(S):
    S.h2("4.4 AI Clothing Analysis")
    S.h3("4.4.1 Description and Priority")
    S.p(
        "The analyzer turns one photograph into a structured reading of a garment and a recommendation "
        "for what to do with it next. The value is not only the classification: it is the reasoning the "
        "user can check. Each field carries a confidence value, each observation describes something "
        "visible in the image, and the recommendation is accompanied by an explanation and alternative "
        "actions. The user reviews and may correct every field before anything is saved \u2014 the "
        "model proposes, the user decides."
    )
    S.p(
        "Analysis is honest about its limits. Observations describe what is visible; hidden fabric "
        "composition, exact age and structural damage inside seams cannot be inferred from a photograph, "
        "and the interface says so. When no live model answers, a deterministic sample engine returns "
        "the same shape of result, labelled as such."
    )
    S.kv_table([
        ("Priority", "High. It is one of the two headline AI features."),
        ("Benefit / Penalty / Cost / Risk", "8 / 6 / 7 / 8"),
        ("Rationale", "Costly because prompt design and schema validation are substantial; the risk is "
                      "the highest in the product because output comes from a third-party model that "
                      "may be unavailable, slow, rate limited or wrong."),
    ])

    S.h3("4.4.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "Opens Clothing Analyzer and selects or drags in a photograph",
             "Validates type and size, uploads the image, and shows the staged progress panel"],
            ["2", "Optionally adds a short description, then generates",
             "Sends the image reference to the API; the API calls the vision model with a strict "
             "schema and returns a structured analysis"],
            ["3", "Analysis succeeds",
             "Displays category, colour, pattern, material, condition, observations, recommendation, "
             "explanation, alternatives and per-field confidence"],
            ["4", "Analysis falls back to the sample engine",
             "Displays the same review screen with the label that no live model was called and the "
             "reason why"],
            ["5", "Corrects a field and saves",
             "Persists the reviewed analysis against the item and records an analysis activity"],
            ["6", "Submits a large or unsupported file",
             "Rejects locally with the size or type rule, without contacting the API"],
            ["7", "Submits an image the server does not know about",
             "Rejects with 400; only images uploaded through this server may be analysed"],
            ["8", "Provider is out of credit",
             "Returns 503 with a code distinguishing exhausted credit from a rate limit, and the "
             "interface says the live model is unavailable rather than blaming the network"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.4.3 Functional Requirements")
    S.req("FR-ANLZ-01", "The system shall accept one garment photograph and return a structured analysis "
                        "containing category, colour name, colour family, pattern, style, material, "
                        "condition, observations, recommended lifecycle action, explanation, alternative "
                        "actions and per-field confidence.")
    S.req("FR-ANLZ-02", "The system shall request a JSON object from the model and shall validate the "
                        "reply against a schema before returning it; a reply that fails validation shall "
                        "return 502 AI_INVALID_RESPONSE rather than being shown to the user.", "High")
    S.req("FR-ANLZ-03", "The system shall treat the model's text as untrusted input: enumerated fields "
                        "are constrained to the domain vocabulary and free-text fields are length "
                        "limited.", "High")
    S.req("FR-ANLZ-04", "The system shall include, for each analysis, a machine-readable indicator of "
                        "whether a live model produced it, and the reason when it did not.", "High")
    S.req("FR-ANLZ-05", "When no model is configured, the system shall answer from a deterministic "
                        "sample engine that returns the same response shape, and shall label the result "
                        "as demonstration output.", "High")
    S.req("FR-ANLZ-06", "When a configured model is unreachable, rate limited, out of credit or slower "
                        "than the configured timeout, the system shall either answer with the labelled "
                        "fallback or return a 503 whose code distinguishes the cause; it shall never "
                        "return an unhandled error.", "High")
    S.req("FR-ANLZ-07", "The system shall time-box each provider call and shall not hold a request open "
                        "indefinitely.", "High")
    S.req("FR-ANLZ-08", "The system shall require the user to review and confirm the analysis before it "
                        "is stored, and shall allow every field to be corrected first.", "High")
    S.req("FR-ANLZ-09", "The system shall select the AI provider endpoint and model from configuration so "
                        "that any OpenAI-compatible provider may be used without code change, and shall "
                        "omit provider-specific parameters when a custom endpoint is configured.",
          "Medium")
    S.req("FR-ANLZ-10", "The system shall state, in the interface, that observations describe only what "
                        "is visible in the photograph and that hidden composition, age and internal "
                        "damage cannot be verified from an image.", "Medium")
    S.req("FR-ANLZ-11", "The system shall accept for analysis only images that this server recorded as "
                        "uploaded by the requesting user, refusing any other reference with 400.", "High")
    S.req("FR-ANLZ-12", "The system shall limit AI requests per user and window and shall return 429 "
                        "with a retry message when the budget is exhausted, without discarding the "
                        "user's input.", "High")
    S.req("FR-ANLZ-13", "The system shall persist a saved analysis so the item's history shows what was "
                        "recommended and when, and shall record the analysis as a sustainability "
                        "activity.", "Medium")


def feature_outfits(S):
    S.h2("4.5 AI Outfit Recommendation")
    S.h3("4.5.1 Description and Priority")
    S.p(
        "The recommender answers the second question a user actually has: what can I wear today? It "
        "builds one to three combinations strictly from garments the user already owns and has selected, "
        "under stated preferences for occasion, style, weather, colour and comfort. A deliberate design "
        "choice is the \u201cuse less frequently worn items\u201d option, which biases combinations "
        "towards pieces with low wear counts \u2014 the mechanism by which a wardrobe stops being "
        "aspirational and starts being used."
    )
    S.p(
        "Every suggested combination is validated against the real wardrobe before it is shown: items "
        "that are not owned or not selected are removed, and identifiers the model invents are rejected. "
        "The user can save a combination as a outfit."
    )
    S.kv_table([
        ("Priority", "High. It is the feature that most directly serves the product's purpose."),
        ("Benefit / Penalty / Cost / Risk", "9 / 7 / 6 / 7"),
        ("Rationale", "Prompt engineering and validation are non-trivial, and the model can return "
                      "unusable or invented item references that the server must catch."),
    ])

    S.h3("4.5.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "Opens the recommender with fewer than two wardrobe items",
             "Explains that at least two items are needed and does not call the API"],
            ["2", "Sets occasion, style, weather, colour and the comfort and under-used toggles",
             "Keeps the preferences in the browser and enables generation"],
            ["3", "Selects or deselects wardrobe items",
             "Updates the candidate set; \u201cselect all eligible\u201d applies a single command"],
            ["4", "Generates outfits",
             "Calls the API with the selected items and preferences; returns one to three combinations "
             "with titles, rationale and item references"],
            ["5", "Result contains an item the user does not own or did not select",
             "The server removes it and reports it as rejected; the interface shows only valid combinations"],
            ["6", "No live model is available",
             "Returns combinations built by the sample engine from the real wardrobe, labelled as such"],
            ["7", "Saves an outfit",
             "Persists the outfit with its items and records a sustainability activity"],
            ["8", "Opens Saved Outfits",
             "Lists saved looks with their items; allows opening and deleting one"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.5.3 Functional Requirements")
    S.req("FR-OUTF-01", "The system shall generate between one and three outfit combinations from the "
                        "items the user owns and has selected, honouring occasion, style, weather, colour "
                        "and comfort preferences.")
    S.req("FR-OUTF-02", "The system shall require the user to own the items it is given and shall refuse "
                        "to consider an item that is not owned by the requesting user.", "High")
    S.req("FR-OUTF-03", "The system shall exclude from any returned combination every item identifier "
                        "the user does not own or did not select, and shall report which identifiers were "
                        "rejected.", "High")
    S.req("FR-OUTF-04", "The system shall support an option that biases combinations towards items with "
                        "low wear counts.", "High")
    S.req("FR-OUTF-05", "The system shall support an option that biases combinations towards comfort, "
                        "expressed as relaxed fabrics and simpler silhouettes.", "Medium")
    S.req("FR-OUTF-06", "The system shall return, for each combination, a short title, a rationale "
                        "explaining the choice, and the list of contributing items.", "High")
    S.req("FR-OUTF-07", "Where the configured preferences cannot be satisfied from the selected items, "
                        "the system shall return the closest valid combinations rather than an error, and "
                        "shall explain the compromise.", "Medium")
    S.req("FR-OUTF-08", "When no live model is available, the system shall produce combinations from the "
                        "real wardrobe using the sample engine and shall label the result accordingly.",
          "High")
    S.req("FR-OUTF-09", "The system shall let the user save a combination as an outfit and shall list, "
                        "open and delete saved outfits.", "Medium")
    S.req("FR-OUTF-10", "The system shall record a saved outfit as a sustainability activity and count it "
                        "towards the score using the published cap.", "Medium")
    S.req("FR-OUTF-11", "The system shall limit recommendation requests per user and window, returning "
                        "429 with a retry message when exhausted.", "High")


def feature_marketplace(S):
    S.h2("4.6 Circular Marketplace")
    S.h3("4.6.1 Description and Priority")
    S.p(
        "The marketplace is where a garment leaves one wardrobe and enters another. It has three layers: "
        "a listing (what is offered, under which terms), a request (another user expressing interest), "
        "and a transaction (the agreed hand-over, with a status that both parties can follow). Requests "
        "and transactions are state machines, not free-form records, so that the same combination of "
        "actions always produces the same outcome and an invalid transition is refused rather than "
        "silently accepted."
    )
    S.p(
        "ReWear does not process payments. A listing may be priced, but settlement happens between the "
        "parties outside the product; the application's responsibility is discovery, agreement and an "
        "accurate record of the circular action. Responses to requests, not money, are the scarce "
        "resource."
    )
    S.kv_table([
        ("Priority", "High for listing and requesting; Medium for the full transaction lifecycle."),
        ("Benefit / Penalty / Cost / Risk", "8 / 7 / 8 / 6"),
        ("Rationale", "The widest surface in the product, with several state machines and two-sided "
                      "authorisation; the risk is concentrated in transition rules."),
    ])

    S.h3("4.6.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "Browses the marketplace",
             "Lists active listings from other users with photographs, price or exchange terms and "
             "location; supports search and category filters"],
            ["2", "Opens a listing",
             "Shows full detail, the owner, condition, and the request action where eligible"],
            ["3", "Creates a listing from a wardrobe item",
             "Validates required fields, publishes it with the chosen type (resale, free, exchange) and "
             "records a listing activity"],
            ["4", "Requests another user's listing",
             "Creates a pending request, notifies the owner, and prevents a duplicate open request for "
             "the same listing by the same user"],
            ["5", "Views My Requests",
             "Shows sent and received requests with status, counterparty and available actions"],
            ["6", "Accepts or declines a received request",
             "Applies the transition, notifies the requester, and closes competing requests where the "
             "rules require it"],
            ["7", "Cancels a sent request",
             "Marks it cancelled and notifies the owner"],
            ["8", "Progresses a transaction to handed over and completed",
             "Applies the permitted transitions only, records the circular action for both parties and "
             "updates the score"],
            ["9", "Attempts an action on someone else's listing or a request they are not party to",
             "Refuses with 403"],
            ["10", "Attempts an invalid status transition",
             "Refuses with 409 and states the transition that is not permitted"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.6.3 Functional Requirements")
    S.req("FR-MKT-01", "The system shall let a user publish a listing derived from one of their own "
                        "wardrobe items, with a type of resale, free or exchange, a title, description "
                        "and images.")
    S.req("FR-MKT-02", "The system shall list only active listings in the public marketplace and shall "
                        "exclude withdrawn, reserved or completed listings from browsing.", "High")
    S.req("FR-MKT-03", "The system shall support keyword search and filtering by category, size, "
                        "condition and location in the marketplace.", "Medium")
    S.req("FR-MKT-04", "The system shall let a user view and filter their own listings regardless of "
                        "status, and edit or withdraw them.", "High")
    S.req("FR-MKT-05", "The system shall create a request against another user's listing, notify the "
                        "owner, and refuse a second open request by the same user for the same listing "
                        "with 409.", "High")
    S.req("FR-MKT-06", "The system shall display requests both as sent and as received, with the "
                        "counterparty, related listing and current status.", "High")
    S.req("FR-MKT-07", "The system shall enforce the permitted status transitions for requests "
                        "(pending, accepted, declined, cancelled, completed) and refuse any other "
                        "transition with 409 and an explanatory message.", "High")
    S.req("FR-MKT-08", "The system shall permit accepting or declining only the recipient of a request "
                        "and cancelling only its sender, refusing other actors with 403.", "High")
    S.req("FR-MKT-09", "The system shall create a circular transaction when a request is accepted, and "
                        "shall track its status through agreed, handed over and completed.", "Medium")
    S.req("FR-MKT-10", "The system shall make a transaction visible to both parties and to nobody else.",
          "High")
    S.req("FR-MKT-11", "On completion the system shall record the corresponding circular action for the "
                        "participants and recalculate the affected scores.", "Medium")
    S.req("FR-MKT-12", "The system shall support recording a donation and a repair as distinct "
                        "activities, each with its own status vocabulary.", "Medium")
    S.req("FR-MKT-13", "The system shall notify the counterparty of every state change that requires "
                        "their attention.", "Medium")
    S.req("FR-MKT-14", "The system shall refuse to let a user request or transact against their own "
                        "listing with a clear message.", "Medium")
    S.req("FR-MKT-15", "The system shall not require or process payment details at any point, and shall "
                        "state in the interface that settlement occurs between the parties.", "High")
    S.req("FR-MKT-16", "The system shall limit request and listing creation per user and window to "
                        "prevent flooding.", "Medium")


def feature_sustainability(S):
    S.h2("4.7 Sustainability Dashboard and Activity Score")
    S.h3("4.7.1 Description and Priority")
    S.p(
        "The dashboard makes circular behaviour visible. It presents an activity score derived from a "
        "ledger of completed actions, a progression level, a per-action breakdown, monthly history and "
        "charts, and it publishes the scoring rules so the number can be explained rather than merely "
        "asserted. The score is deterministic: the same ledger always produces the same value, which is "
        "what makes it testable and defensible."
    )
    S.p(
        "Per-action caps are essential to the design. Without them, repeatedly logging the cheapest "
        "action would out-score genuine repair and exchange activity; with them, variety is rewarded. "
        "Tests cover the caps explicitly."
    )
    S.kv_table([
        ("Priority", "High for the score and dashboard; Medium for historical snapshots."),
        ("Benefit / Penalty / Cost / Risk", "7 / 5 / 5 / 4"),
        ("Rationale", "Deterministic computation is cheap and testable; the risk is presenting a "
                      "derived number as an environmental measurement, which is handled by explicit "
                      "labelling (FR-SUST-09)."),
    ])
    S.p("The scoring rules in force for version 1.0 are:")
    S.table(
        ["Action", "Points", "Cap", "Level", "Threshold"],
        [
            ["Clothing repaired", "12", "48", "Seedling", "0"],
            ["Exchange completed", "15", "45", "Sprout", "40"],
            ["Clothing donated", "10", "30", "Cultivator", "90"],
            ["Clothing upcycled", "14", "28", "Steward", "150"],
            ["Resale completed", "8", "24", "Guardian", "200"],
            ["Clothing recycled", "6", "18", "\u2014", "\u2014"],
            ["Clothing reused (re-wear logged)", "2", "20", "\u2014", "\u2014"],
            ["Outfit saved", "2", "10", "\u2014", "\u2014"],
            ["Clothing analysed", "1", "5", "\u2014", "\u2014"],
        ],
        widths=[5.6, 1.8, 1.6, 4.3, 3.1],
    )
    S.p(
        "The maximum attainable score with every cap saturated is 228 points; the level thresholds are "
        "spaced so that Guardian is reachable only through a genuinely varied record. The disclaimer "
        "returned with every score is fixed text:"
    )
    S.quote(
        "\u201cThis is an application activity score based on actions you completed in ReWear. It is not "
        "an official sustainability rating, and it does not measure carbon, water or waste.\u201d"
    )

    S.h3("4.7.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "Opens Sustainability",
             "Shows current score, level, progress to the next level, per-action breakdown and the "
             "published rules"],
            ["2", "Views monthly history",
             "Returns the series for the last twelve months and renders it as charts"],
            ["3", "Records a circular action",
             "Appends it to the ledger, recalculates the score and updates the dashboard"],
            ["4", "Has no recorded actions",
             "Shows a zero score with an explanation of how points are earned, not an error"],
            ["5", "Requests a snapshot",
             "Stores the current score with the calculation version so history stays interpretable"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.7.3 Functional Requirements")
    S.req("FR-SUST-01", "The system shall compute the activity score deterministically from recorded "
                        "activities using the published points and per-action caps.")
    S.req("FR-SUST-02", "The system shall apply a cap per action type so that a single action cannot be "
                        "repeated indefinitely to inflate the score.", "High")
    S.req("FR-SUST-03", "The system shall expose the score together with its per-action breakdown, the "
                        "rules applied and a calculation version.", "High")
    S.req("FR-SUST-04", "The system shall derive a progression level from the score using published "
                        "thresholds and shall show progress toward the next level.", "Medium")
    S.req("FR-SUST-05", "The system shall return a monthly series of activity for charting.", "Medium")
    S.req("FR-SUST-06", "The system shall allow a user to record a circular activity with a type, date "
                        "and optional note, and shall validate the type against the vocabulary.", "High")
    S.req("FR-SUST-07", "The system shall keep the score and every derived figure scoped to the "
                        "requesting user, never aggregating across users.", "High")
    S.req("FR-SUST-08", "The system shall store dated snapshots of the score with the calculation version "
                        "so that historical values remain interpretable if the rules change.", "Medium")
    S.req("FR-SUST-09", "The system shall present the score as an application activity score and shall "
                        "state explicitly, in text returned with the value, that it is not an "
                        "environmental rating and does not measure carbon, water or waste.", "High")
    S.req("FR-SUST-10", "The system shall display an empty state, not an error, when a user has no "
                        "recorded activity.", "Low")


def feature_notifications(S):
    S.h2("4.8 Notifications")
    S.h3("4.8.1 Description and Priority")
    S.p(
        "Requests and listings are two-sided, so each party needs to learn when the other acts. "
        "Notifications are in-application records with a type, a title, a body, a read state and an "
        "optional link to the record that caused them. Users control which categories they receive."
    )
    S.kv_table([
        ("Priority", "Medium. The product is usable without them, but two-sided flows are poor without "
                     "them."),
        ("Benefit / Penalty / Cost / Risk", "6 / 4 / 3 / 2"),
        ("Rationale", "Small, well-understood surface; risk is limited to scoping errors, which tests "
                      "cover."),
    ])

    S.h3("4.8.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "A request is created, accepted or declined",
             "A notification is created for the counterparty, respecting their preference for that "
             "category"],
            ["2", "The user opens Notifications",
             "Lists notifications newest first, with unread state and links to the related record"],
            ["3", "The user marks one notification read",
             "Updates its read state and the unread badge"],
            ["4", "The user marks all read",
             "Marks every unread notification of that user as read in one action"],
            ["5", "The user deletes a notification",
             "Removes it; the badge recalculates"],
            ["6", "The user opens another user's notification by identifier",
             "Returns 404 without disclosing its existence"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.8.3 Functional Requirements")
    S.req("FR-NOTF-01", "The system shall create a notification for the counterparty when a request is "
                        "created, accepted, declined, cancelled or completed.")
    S.req("FR-NOTF-02", "The system shall create a notification when a listing belonging to the user is "
                        "requested, and for sustainability milestones when enabled.", "Medium")
    S.req("FR-NOTF-03", "The system shall list a user's notifications newest first with read state and "
                        "an optional deep link to the causing record.", "High")
    S.req("FR-NOTF-04", "The system shall expose an unread count and shall update the interface badge when "
                        "it changes.", "Medium")
    S.req("FR-NOTF-05", "The system shall let a user mark one or all notifications read, and delete a "
                        "notification.", "Medium")
    S.req("FR-NOTF-06", "The system shall honour a user's per-category notification preferences when "
                        "creating notifications, without affecting the underlying business action.",
          "Medium")
    S.req("FR-NOTF-07", "The system shall never expose one user's notifications to another, returning 404 "
                        "for a foreign identifier rather than 403.", "High")


def feature_uploads(S):
    S.h2("4.9 Image Upload and Storage")
    S.h3("4.9.1 Description and Priority")
    S.p(
        "Photographs are the primary input to both AI features and the main content of a marketplace "
        "listing, so upload is a first-class capability rather than an incidental one. The design keeps "
        "the storage backend replaceable: local disk by default, a managed image service when "
        "configured, with no change to the features that consume the resulting URL."
    )
    S.p(
        "Because the API later accepts an image URL for analysis and for wardrobe items, uploads must be "
        "recorded server-side. That registry is what prevents a client from attaching an arbitrary "
        "external image \u2014 or another user's \u2014 to its own records."
    )
    S.kv_table([
        ("Priority", "High. Both AI features and listing creation depend on it."),
        ("Benefit / Penalty / Cost / Risk", "8 / 7 / 4 / 4"),
        ("Rationale", "Mechanically simple; the risk is abuse (oversized or spoofed content) and, on "
                      "ephemeral hosts, accidental data loss."),
    ])

    S.h3("4.9.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "Selects a photograph for a garment, listing or avatar",
             "Validates type and size in the browser, then posts it as multipart form data"],
            ["2", "Upload succeeds",
             "Stores the image, records an upload asset against the user and returns a URL the client "
             "may now use"],
            ["3", "Uploads a file that is too large or of the wrong type",
             "Rejects with 413 or 415 naming the limit, before any storage write"],
            ["4", "Uses the returned URL when creating an item or a listing",
             "Accepts the URL because the server recorded it; rejects any URL it did not issue"],
            ["5", "Deletes an item that had images",
             "Removes the stored object and the upload record"],
            ["6", "The storage service is unavailable",
             "Returns 502 UPLOAD_FAILED with a message the user can act on; nothing is half-written"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.9.3 Functional Requirements")
    S.req("FR-UPLD-01", "The system shall accept a single image per upload request for the purposes of "
                        "wardrobe item, listing, avatar and analysis.")
    S.req("FR-UPLD-02", "The system shall accept only JPEG, PNG, WebP and AVIF images and shall reject "
                        "other types with 415.", "High")
    S.req("FR-UPLD-03", "The system shall reject any image larger than the configured limit, default "
                        "6 MB, with 413 and a message stating the limit.", "High")
    S.req("FR-UPLD-04", "The system shall record every stored image as an upload asset belonging to the "
                        "uploading user, and shall accept a stored URL only from that registry when a "
                        "record references an image.", "High")
    S.req("FR-UPLD-05", "The system shall store images in a managed image service when credentials are "
                        "configured and on local disk otherwise, without changing the URL contract "
                        "exposed to the client.", "Medium")
    S.req("FR-UPLD-06", "The system shall return an origin-relative URL by default so that the client "
                        "resolves it against whichever origin it reached the API on.", "Medium")
    S.req("FR-UPLD-07", "The system shall delete the stored object when the owning record is deleted, and "
                        "shall not fail the deletion if the object is already absent.", "Medium")
    S.req("FR-UPLD-08", "The system shall downscale oversized images in the browser before upload where "
                        "the flow allows it, to keep request size and latency low.", "Low")
    S.req("FR-UPLD-09", "The system shall serve stored images with a long cache lifetime and shall not "
                        "allow directory listing.", "Medium")


def feature_demo(S):
    S.h2("4.10 Demo Mode and Labelled Fallback")
    S.h3("4.10.1 Description and Priority")
    S.p(
        "Two mechanisms keep the product honest and demonstrable. Demo mode runs the entire interface "
        "with sample data held in the browser and no API at all, which makes the product evaluable "
        "without a database or an API key. The labelled fallback lets the AI features answer when no "
        "model is available, using a deterministic sample engine."
    )
    S.p(
        "In both cases the response carries a machine-readable indicator of its provenance, and the "
        "interface states it. This is treated as a requirement rather than a nicety: a demonstration "
        "that silently passes off sample output as model output would misrepresent the system, and the "
        "distinction is exactly what an assessor needs to check."
    )
    S.kv_table([
        ("Priority", "High for honesty of output; Medium for demo mode as a delivery convenience."),
        ("Benefit / Penalty / Cost / Risk", "7 / 6 / 4 / 3"),
        ("Rationale", "Cheap to build once the response shapes exist, and it removes both the "
                      "database and the API key from the critical path of an examination."),
    ])

    S.h3("4.10.2 Stimulus/Response Sequences")
    S.table(
        ["#", "User action", "System response"],
        [
            ["1", "Ships without an API key",
             "The interface still starts; AI features answer from the sample engine and label the "
             "result"],
            ["2", "Starts the product in demo mode",
             "Serves the interface with a browser-local store; sign-in is labelled as demonstration and "
             "no credentials are verified"],
            ["3", "Uses demo mode and later connects a real API",
             "The interface uses the API; demo data remains local and separate"],
            ["4", "Configures a provider that later fails",
             "The response states that the live model was unavailable, with the reason, and marks the "
             "payload as sample output"],
        ],
        widths=[0.9, 7.3, 8.2],
    )

    S.h3("4.10.3 Functional Requirements")
    S.req("FR-DEMO-01", "The system shall mark every AI response with its provenance (live model or "
                        "sample engine) in a machine-readable field.")
    S.req("FR-DEMO-02", "The interface shall display that provenance wherever the result is shown, and "
                        "shall not describe sample output as a live model result.", "High")
    S.req("FR-DEMO-03", "The system shall operate with sample data in the browser, without an API or a "
                        "database, when demo mode is selected.", "Medium")
    S.req("FR-DEMO-04", "While in demo mode the interface shall label the session as demonstration and "
                        "shall not imply that credentials were verified.", "High")
    S.req("FR-DEMO-05", "The sample engine shall return the same response shape as the live path, so "
                        "the interface needs no special case beyond the label.", "Medium")
    S.req("FR-DEMO-06", "The system shall state in each sample-engine response whether it was used "
                        "because no provider is configured or because a configured provider failed, and "
                        "in the latter case the reason.", "Medium")
    S.req("FR-DEMO-07", "The system shall not mix demo-mode data with server data; switching between the "
                        "two shall not lose either.", "Medium")


# --------------------------------------------------------------------------
# 5 Non-functional requirements
# --------------------------------------------------------------------------
def section5(S):
    S.pagebreak()
    S.h1("5. Other Nonfunctional Requirements")

    S.h2("5.1 Performance Requirements")
    S.p(
        "Targets assume the single-instance deployment described in 2.4, a database on the same host or "
        "LAN, and a client on a standard home broadband connection. They are chosen so that the product "
        "feels immediate for everything except the two AI features, where the dominant latency is a "
        "third-party model that the system does not control."
    )
    S.table(
        ["#", "Metric", "Target", "Rationale"],
        [
            ["P1", "API response, ordinary reads and writes (excluding AI)", "p95 under 300 ms; p99 under 800 ms",
             "Interactive forms must not feel blocked"],
            ["P2", "Initial application load, cached assets", "Interactive under 2 s on broadband",
             "Perceived quality; the bundle is split so charts load only on the dashboard"],
            ["P3", "Initial application load, cold, 3G-class", "Meaningful content under 5 s",
             "The product is aimed at modest devices and connections"],
            ["P4", "Garment analysis, end to end", "Live model: 2\u201315 s typical, hard ceiling 45 s server side",
             "Vision inference dominates; the ceiling prevents a hung request"],
            ["P5", "Outfit recommendation, end to end", "Live model: 3\u201320 s typical, same ceiling",
             "Text-only, so faster than analysis"],
            ["P6", "Client patience for an AI request", "20 s, after which the request is abandoned with an "
             "explanatory message", "Bounds the wait a person will accept; see the note below"],
            ["P7", "Image upload, 6 MB file on broadband", "Under 5 s",
             "Uploads precede both AI flows and listing creation"],
            ["P8", "Concurrent users, single instance", "20 simultaneous interactive users",
             "Course demonstration and small-scale deployment"],
            ["P9", "Rate-limit budgets", "600 requests per 15 min per client; 20 credential attempts; 20 AI "
             "calls per user", "Protects the API and the provider's free quota"],
            ["P10", "Database query cost for a full wardrobe", "Single-digit milliseconds for 500 items",
             "Pagination is unnecessary at this scale, but indexes must exist"],
        ],
        widths=[1.0, 5.4, 5.4, 4.6],
    )
    S.p(
        "Note on P4\u2013P6: the client timeout is deliberately shorter than the server timeout, so a slow "
        "model produces a prompt, explainable failure at the user rather than an indefinite spinner. "
        "Operators who prefer larger models must either accept occasional client-side timeouts or raise "
        "the client budget; the recommended configuration uses a low-latency model for this reason."
    )
    S.req("NFR-PERF-01", "The system shall respond to non-AI API requests within the targets in P1 under "
                         "the stated load, measured at the 95th percentile.", "High")
    S.req("NFR-PERF-02", "The system shall bound every external AI call with a timeout and shall return a "
                         "controlled error or a labelled fallback rather than waiting indefinitely.",
          "High")
    S.req("NFR-PERF-03", "The client shall abandon an AI request that exceeds its configured budget and "
                         "shall tell the user what happened and what to try next.", "High")
    S.req("NFR-PERF-04", "The system shall enforce the rate-limit budgets in P9 and shall return 429 with "
                         "a message indicating that the user should wait.", "High")
    S.req("NFR-PERF-05", "The client shall not load charting or other heavy libraries until the screen "
                         "that needs them is opened.", "Medium")
    S.req("NFR-PERF-06", "The system shall keep the database cost of the wardrobe and dashboard queries "
                         "proportional to the number of rows the user owns, using indexes on the "
                         "ownership columns.", "Medium")

    S.h2("5.2 Safety Requirements")
    S.p(
        "ReWear presents no physical hazard: it controls no machinery, dispenses nothing and stores no "
        "health data. The safety concerns that do apply are informational and data-related, and are "
        "treated as requirements because the product makes claims about garments and about "
        "sustainability."
    )
    S.req("NFR-SAFE-01", "The system shall not present a garment recommendation as an inspection or a "
                         "guarantee of condition, and shall state that observations describe only what "
                         "is visible in the photograph.", "High")
    S.req("NFR-SAFE-02", "The system shall not present the activity score as an environmental "
                         "measurement, and shall return the disclaimer text with every score value.",
          "High")
    S.req("NFR-SAFE-03", "The system shall not permanently destroy user-authored records without an "
                         "explicit confirmation step initiated by that user.", "High")
    S.req("NFR-SAFE-04", "The system shall not leave a partially written record visible after a failed "
                         "multi-step operation; writes that must be atomic shall be performed in a "
                         "transaction.", "High")
    S.req("NFR-SAFE-05", "The system shall preserve user data across application upgrades by applying "
                         "forward-only schema migrations rather than recreating the schema.", "High")
    S.req("NFR-SAFE-06", "The system shall warn, in its operator documentation, that uploads stored on an "
                         "ephemeral filesystem are lost on redeploy, and shall support a managed store to "
                         "avoid that loss.", "Medium")
    S.req("NFR-SAFE-07", "The system shall not include any feature that transmits user data to a third "
                         "party other than the configured AI provider and, where enabled, the identity "
                         "and image-storage services named in 3.3.", "High")

    S.h2("5.3 Security Requirements")
    S.p(
        "Controls are selected against OWASP ASVS level 1, with level 2 items where they are inexpensive. "
        "The product holds personal data but no payment instrument, so effort concentrates on session "
        "integrity, authorisation and the safe handling of model output."
    )
    S.table(
        ["Area", "Control implemented"],
        [
            ["Passwords", "bcrypt with cost 12; no maximum length below 200 characters; identical failure "
             "message and comparable timing for unknown address and wrong password"],
            ["Sessions", "48-byte random opaque token; only a SHA-256 hash stored; server-side revocation; "
             "7-day default lifetime; httpOnly cookie, SameSite=Lax locally and None+Secure in production"],
            ["Session recovery", "The server is asked who the caller is on load, so a valid cookie is never "
             "discarded merely because the client holds no local record"],
            ["Third-party sign-in", "Authorisation code with PKCE; HMAC-signed state verified on return; "
             "email_verified checked explicitly; account chooser forced; one Google identity per account"],
            ["Authorisation", "Ownership is resolved server-side from the session, never from a request "
             "body or query parameter; foreign resources return 403, or 404 where existence itself is "
             "sensitive"],
            ["Input handling", "Zod schemas on every body, query and parameter; enumerated values "
             "constrained to the domain vocabulary; parameterised SQL only"],
            ["Model output", "Treated as untrusted: parsed, schema-validated and length-limited before use "
             "or display; never executed and never used to construct SQL"],
            ["Uploads", "Type and size validated; stored under a server-controlled path; local filenames "
             "not derived from user input; uploads registry consulted before a URL is accepted"],
            ["Transport and headers", "TLS in production; Helmet sets CSP, HSTS, nosniff, frame options, "
             "referrer policy and permissions policy; the content policy for HTML documents restricts "
             "embedding to configured origins"],
            ["Cross-origin", "CORS restricted to a configured allow-list; the recommended deployment is "
             "same-origin so no cross-origin request is needed"],
            ["Abuse resistance", "Separate rate-limit budgets for the API, credentials and AI calls; "
             "account enumeration avoided in registration, sign-in and password reset responses"],
            ["Secrets", "All keys read from server-side configuration; no key, provider URL or prompt is "
             "ever shipped to the browser; configuration is validated at boot and the process refuses to "
             "start when a required value is missing"],
            ["Logging", "Structured logs with password hashes, tokens and secrets redacted; no request body "
             "containing credentials is logged"],
        ],
        widths=[3.3, 13.1],
    )
    for req_id, text, prio in [
        ("NFR-SEC-01", "The system shall hash passwords with an adaptive algorithm and shall never "
                       "transmit or log a password or its hash.", "High"),
        ("NFR-SEC-02", "The system shall store session tokens only as hashes and shall revoke them "
                       "server-side on sign-out and on password change.", "High"),
        ("NFR-SEC-03", "The system shall enforce authorisation on the server for every resource, deriving "
                       "the acting user from the session alone.", "High"),
        ("NFR-SEC-04", "The system shall validate and constrain all input with a schema before use, and "
                       "shall reject unknown enumerated values.", "High"),
        ("NFR-SEC-05", "The system shall validate AI provider output against a schema and shall treat it "
                       "as untrusted content.", "High"),
        ("NFR-SEC-06", "The system shall apply the HTTP security headers listed in 5.3 to every response "
                       "and a restrictive content security policy to HTML documents.", "High"),
        ("NFR-SEC-07", "The system shall refuse to start when required configuration is missing or "
                       "malformed, and shall name the offending value.", "High"),
        ("NFR-SEC-08", "The system shall not disclose, through message or status code, whether an account "
                       "exists when that disclosure is not required by the flow.", "High"),
        ("NFR-SEC-09", "The system shall verify the integrity of the OAuth state value and shall complete "
                       "the code exchange only with the PKCE verifier it issued.", "High"),
        ("NFR-SEC-10", "The system shall limit request rates per client and per user, and shall return 429 "
                       "on exhaustion.", "High"),
        ("NFR-SEC-11", "The system shall store no secret in the client bundle and shall expose no provider "
                       "key to the browser.", "High"),
        ("NFR-SEC-12", "The system shall delete a stored image when the owning record is deleted, and shall "
                       "not allow a user to reference another user's upload.", "Medium"),
    ]:
        S.req(req_id, text, prio)

    S.h2("5.4 Software Quality Attributes")
    S.table(
        ["Attribute", "Requirement", "How it is verified"],
        [
            ["Correctness", "Scoring, ownership rules and status transitions produce identical results for "
             "identical input", "84 automated backend tests including cap and transition cases"],
            ["Testability", "Business logic callable without a browser; external services substitutable",
             "Vitest suites; provider failure simulated by mock"],
            ["Maintainability", "One module per concern; one schema per boundary; no duplicated rules",
             "TypeScript strict mode; shared Zod schemas; serialisers at the API edge"],
            ["Portability", "Runs on Windows, macOS and Linux from one source tree",
             "Verified on Windows 11 and Linux; single-file installer unpacks on both"],
            ["Usability", "A first-time user reaches a saved outfit without documentation",
             "Onboarding, empty states and inline hints; usability walkthrough"],
            ["Accessibility", "WCAG 2.1 AA-oriented: keyboard reachable, labelled, contrast-checked",
             "Manual keyboard pass, landmark and label audit, focus-visible styles"],
            ["Reliability", "A failing AI provider never breaks the product",
             "Labelled fallback; provider-failure tests"],
            ["Recoverability", "Data survives restarts and upgrades",
             "Forward-only migrations; no destructive startup routine"],
            ["Interoperability", "Any OpenAI-compatible provider; standard OAuth 2.0; standard PostgreSQL",
             "Configuration-only provider swap; standard endpoints"],
            ["Observability", "Operators can see health and the cause of failures",
             "/api/health reports database and AI status; structured logs name the cause"],
            ["Reusability", "Domain vocabulary shared between client, server and database",
             "Enumerations mirrored across the three layers"],
            ["Localisability", "All user-facing copy in one place per surface",
             "Copy externalised in components; date and number formatting centralised (see 6.3)"],
        ],
        widths=[2.7, 7.2, 6.5],
    )
    S.req("NFR-QUA-01", "The system shall keep the automated test suite green, with all tests runnable by "
                        "a single command and no reliance on manual setup beyond a test database.", "High")
    S.req("NFR-QUA-02", "The system shall type-check without error under TypeScript strict settings in "
                        "both the client and the API.", "High")
    S.req("NFR-QUA-03", "The system shall present empty, loading and error states for every data-driven "
                        "screen, and shall never show a blank panel in place of an explanation.", "Medium")
    S.req("NFR-QUA-04", "The system shall meet the accessibility items UI-01 to UI-05, verified manually "
                        "before each release.", "High")
    S.req("NFR-QUA-05", "The system shall remain functional, with labelled sample output, when every "
                        "optional external service is unavailable.", "High")
    S.req("NFR-QUA-06", "The system shall be installable on a clean machine from a single artefact, with "
                        "no manual file copying beyond providing a database connection string.", "Medium")

    S.h2("5.5 Business Rules")
    S.p(
        "These operating principles are not themselves software capabilities, but each implies the "
        "functional requirements that enforce it."
    )
    S.table(
        ["#", "Rule", "Enforced by"],
        [
            ["BR-01", "A user may see and change only their own wardrobe, preferences, requests as a "
             "party, transactions as a party, notifications and score.", "FR-WARD-03, FR-WARD-07, "
             "FR-PROF-06, FR-MKT-10, FR-NOTF-07, FR-SUST-07"],
            ["BR-02", "One email address belongs to one account, whether the account was created with a "
             "password or with Google.", "FR-AUTH-04, FR-AUTH-13"],
            ["BR-03", "A listing may be requested by others but never by its own owner.", "FR-MKT-14"],
            ["BR-04", "Only the recipient of a request may accept or decline it; only its sender may "
             "cancel it.", "FR-MKT-08"],
            ["BR-05", "Status transitions follow a fixed vocabulary; anything else is an error, not a "
             "no-op.", "FR-MKT-07"],
            ["BR-06", "A request may only be created against an active listing.", "FR-MKT-05"],
            ["BR-07", "ReWear does not hold, move or guarantee money; settlement is between the parties.",
             "FR-MKT-15"],
            ["BR-08", "Each action type contributes to the score only up to its cap, regardless of how "
             "often it is performed.", "FR-SUST-02"],
            ["BR-09", "The score is an application activity score, never an environmental measurement.",
             "FR-SUST-09, NFR-SAFE-02"],
            ["BR-10", "Output not produced by a live model must be labelled as such wherever it appears.",
             "FR-DEMO-01, FR-DEMO-02, UI-06"],
            ["BR-11", "An image may be attached to a record only if this server issued its URL to the "
             "requesting user.", "FR-WARD-08, FR-ANLZ-11, FR-UPLD-04"],
            ["BR-12", "Demo mode is a demonstration: it verifies no credentials and is labelled as such.",
             "FR-DEMO-04"],
            ["BR-13", "Failure of an optional external service degrades the affected feature only, and "
             "never blocks sign-in, the wardrobe or the marketplace.", "NFR-QUA-05, FR-ANLZ-06"],
            ["BR-14", "Deleting a record removes the personal data attached to it, including its images.",
             "FR-UPLD-07, FR-WARD-06"],
        ],
        widths=[1.4, 9.6, 5.4],
    )


# --------------------------------------------------------------------------
# 6 Other requirements
# --------------------------------------------------------------------------
def section6(S):
    S.pagebreak()
    S.h1("6. Other Requirements")

    S.h2("6.1 Database Requirements")
    S.bullets([
        "PostgreSQL 15 or newer; the delivered schema is normalised to third normal form with 17 entities "
        "and 20 enumerations.",
        "Referential integrity is enforced by the database, with cascading deletes only where a child "
        "record has no meaning without its parent (an item's wear events, for example).",
        "Schema changes are applied as forward-only migrations committed to version control; the "
        "application never creates or alters tables at start-up.",
        "Indexes exist on every foreign key used for ownership resolution, plus the unique constraints "
        "that implement BR-02 and the one-open-request-per-user-per-listing rule.",
        "Seed data is reproducible and idempotent: a documented command loads 15 wardrobe items, 5 "
        "marketplace listings, a history of circular actions and three demonstration accounts.",
        "Timestamps are stored in UTC and rendered in the user's locale by the client.",
    ])

    S.h2("6.2 Deployment and Operational Requirements")
    S.bullets([
        "The product must run from a single artefact: an installer script containing the whole project, a "
        "container image, or a source checkout with a documented command sequence.",
        "Configuration is supplied entirely through environment variables, validated at start-up, with "
        "safe defaults for everything except the database URL and the session secret.",
        "A health endpoint must report, without authentication, whether the process is up, whether the "
        "database answers, and which AI model (if any) is configured.",
        "The API must serve the built client when a build is present, so that the recommended deployment "
        "is a single origin.",
        "Logs are structured and machine-parseable, with secrets redacted.",
        "Uploads require persistent storage: a mounted volume or a managed image service (NFR-SAFE-06).",
    ])

    S.h2("6.3 Internationalisation and Localisation")
    S.p(
        "Version 1.0 ships in English only. All user-facing strings are nevertheless held in components "
        "rather than in database content, dates and numbers are formatted through shared helpers, and no "
        "layout depends on English word lengths. Introducing a second language is therefore a matter of "
        "extracting the strings to a message catalogue, not of reworking screens. Right-to-left support "
        "is explicitly out of scope and appears in Appendix C."
    )
    S.req("NFR-I18N-01", "The system shall format dates, times and numbers through shared helpers rather "
                         "than inline strings, so that a locale can be introduced without touching "
                         "business logic.", "Low")
    S.req("NFR-I18N-02", "The system shall store user-entered text as UTF-8 without lossy transformation.",
          "Medium")

    S.h2("6.4 Legal, Privacy and Ethical Requirements")
    S.bullets([
        "Only the data needed for the stated purpose is collected: an email address, a display name, "
        "optional location and biography, photographs, wardrobe and marketplace records. No advertising "
        "identifier, contact list or device fingerprint is collected.",
        "Personal data is not sold, shared or transferred to a third party other than the configured AI, "
        "identity and image-storage providers named in 3.3 \u2014 which is why the AI provider is "
        "operator-configurable.",
        "Uploaded photographs are sent to the AI provider only when the user explicitly requests an "
        "analysis; nothing is analysed in the background.",
        "A user may delete any record they own, including its images (BR-14). A self-service account "
        "deletion flow is not included in version 1.0 and is recorded in Appendix C.",
        "The product states plainly that its score is not an environmental certification, avoiding green "
        "claims that the underlying data could not support.",
        "Third-party software is used under its respective open-source licence; the combined work is "
        "distributed for academic purposes.",
    ])

    S.h2("6.5 Known Limitations of Version 1.0")
    S.p(
        "The following gaps are deliberate, documented and visible in the product rather than hidden. "
        "They are listed here so that a reader does not mistake an absence for an oversight."
    )
    S.table(
        ["Limitation", "Effect", "Mitigation in place"],
        [
            ["No mail transport", "Password reset cannot be completed by email",
             "Reset endpoint never confirms account existence; the token is surfaced only in development"],
            ["No administrative console or moderation", "Inappropriate listings cannot be removed by an "
             "operator", "Owners can withdraw their own listings; scope recorded in Appendix C"],
            ["No payments or shipping", "A priced listing is settled between the parties",
             "Stated in the interface (FR-MKT-15)"],
            ["Uploads on ephemeral hosts", "Images are lost on redeploy if stored on local disk",
             "Persistent volume or Cloudinary supported; warned in operator documentation"],
            ["Single API process", "Rate limits and sessions assume one process",
             "Documented as a constraint in 2.5"],
            ["Score is not environmental", "Cannot be used as a carbon or water metric",
             "Disclaimer returned with every score (FR-SUST-09)"],
            ["English only", "No second language or RTL layout", "Strings externalised (6.3)"],
            ["No automated accessibility conformance certificate", "AA is a design target, verified "
             "manually", "Checklist in section 5.4; recorded in Appendix C"],
        ],
        widths=[4.0, 6.2, 6.2],
    )


# --------------------------------------------------------------------------
# Appendices
# --------------------------------------------------------------------------
def appendices(S):
    S.pagebreak()
    S.h1("Appendix A: Glossary")
    S.table(
        ["Term", "Definition"],
        [
            ["Activity score", "A deterministic number derived from circular actions a user has recorded "
             "in ReWear, subject to per-action caps. Not an environmental measurement."],
            ["Analysis", "A structured reading of a garment photograph: category, colour, pattern, "
             "material, condition, observations, and a recommended lifecycle action with confidence "
             "values."],
            ["Circular action", "A recorded action that keeps a garment in use: re-wear, repair, upcycle, "
             "resale, exchange, donate, recycle."],
            ["Clothing item", "One garment or accessory in a user's wardrobe, with attributes, images and "
             "wear history."],
            ["Demo mode", "A browser-local execution of the interface with sample data, verifying no "
             "credentials, clearly labelled as a demonstration."],
            ["Fallback / sample engine", "The deterministic local engine that answers an AI request when "
             "no live model is available, returning the same response shape, labelled as sample output."],
            ["Listing", "An offer of an item to other users, of type resale, free or exchange."],
            ["Lifecycle action", "The recommended next step for a garment: rewear, repair, upcycle, "
             "resell, exchange, donate, recycle."],
            ["Live model", "A third-party AI model actually invoked over the network for this response."],
            ["Outfit", "A named combination of two or more wardrobe items, either generated and saved or "
             "assembled manually."],
            ["Preference", "A stated inclination (occasion, style, weather, colour, comfort) used to bias "
             "recommendations."],
            ["Request", "An expression of interest by one user in another user's listing, with a "
             "lifecycle of pending, accepted, declined, cancelled or completed."],
            ["Score snapshot", "A dated record of the activity score together with the version of the "
             "calculation used to produce it."],
            ["Session", "A server-side record that maps an opaque token hash to a user and an expiry; "
             "revocable at any time."],
            ["Transaction", "The agreed hand-over that follows an accepted request, with status agreed, "
             "handed over or completed."],
            ["Under-used item", "An item whose wear count is low relative to the rest of the wardrobe; the "
             "recommender can deliberately favour such items."],
            ["Upload asset", "A record proving that this server stored a particular image for a particular "
             "user; prerequisite for referencing that image elsewhere."],
            ["Wear event", "A single logged occasion on which an item was worn; the basis of wear counts."],
            ["ACL", "Access control list. Not used: ReWear resolves ownership from the session."],
            ["CSP", "Content Security Policy, an HTTP response header restricting what a document may "
             "load or embed."],
            ["JWT", "JSON Web Token. Not used for sessions; ReWear uses opaque revocable tokens."],
            ["NFR", "Non-functional requirement."],
            ["OAuth 2.0 / PKCE", "The delegated-authorisation protocol used for Google sign-in, with Proof "
             "Key for Code Exchange (RFC 7636)."],
            ["ORM", "Object-relational mapper; Prisma in this product."],
            ["SRS", "Software Requirements Specification, this document."],
            ["TBD", "To be determined; see Appendix C."],
            ["WCAG", "Web Content Accessibility Guidelines; level AA is this product's design target."],
        ],
        widths=[3.4, 13.0],
    )

    S.pagebreak()
    S.h1("Appendix B: Analysis Models")

    S.h2("B.1 Entity model")
    S.p(
        "Seventeen entities are persisted. The table names the entities and their role; ownership edges "
        "are all keyed by the owning user, which is what makes BR-01 enforceable in one place."
    )
    S.table(
        ["Entity", "Purpose", "Key relationships"],
        [
            ["User", "Account, profile and preferences", "Owns items, outfits, listings, requests, "
             "transactions, notifications, score snapshots"],
            ["AuthSession", "Opaque session record", "Belongs to one user; revoked on sign-out"],
            ["PasswordResetToken", "Single-use reset token", "Belongs to one user; expiring"],
            ["ClothingItem", "Garment in a wardrobe", "Belongs to a user; has wear events, analyses, "
             "listing"],
            ["WearEvent", "One logged wear", "Belongs to an item and a user"],
            ["ClothingAnalysis", "Structured reading of a garment", "Belongs to an item and a user"],
            ["SavedOutfit", "Named combination of garments", "Belongs to a user; has outfit items"],
            ["OutfitItem", "Join between outfit and item", "Belongs to an outfit and an item"],
            ["OutfitRecommendation", "A generated suggestion and its provenance", "Belongs to a user"],
            ["MarketplaceListing", "Offer of an item", "Belongs to an owner and an item; has requests"],
            ["MarketplaceRequest", "Interest in a listing", "Belongs to a requester and a listing; may "
             "produce a transaction"],
            ["CircularTransaction", "Agreed hand-over", "References an owner, a participant and a listing"],
            ["DonationRecord", "Donation of an item", "Belongs to a user and an item"],
            ["RepairRecord", "Repair of an item", "Belongs to a user and an item"],
            ["SustainabilityActivity", "Ledger entry of a circular action", "Belongs to a user; drives the "
             "score"],
            ["SustainabilityScoreSnapshot", "Dated score with calculation version", "Belongs to a user"],
            ["AppNotification", "In-application notice", "Belongs to a user; may reference a source record"],
            ["UploadAsset", "Registry of a stored image", "Belongs to a user; referenced by items, "
             "listings, avatars and analyses"],
        ],
        widths=[3.6, 6.6, 6.2],
    )

    S.h2("B.2 State models")
    S.p("Two records have lifecycles that the requirements constrain explicitly (FR-MKT-07).")
    S.table(
        ["Record", "States and permitted transitions"],
        [
            ["MarketplaceRequest", "pending \u2192 accepted | declined | cancelled; accepted \u2192 "
             "completed. Terminal: declined, cancelled, completed. Any other transition is refused with "
             "409."],
            ["CircularTransaction", "agreed \u2192 handed over \u2192 completed. Terminal: completed. "
             "Cancellation before hand-over returns both parties to their previous state."],
            ["MarketplaceListing", "draft \u2192 active \u2192 reserved \u2192 completed; active \u2192 "
             "withdrawn. Only active listings are visible to other users (FR-MKT-02)."],
        ],
        widths=[3.6, 12.8],
    )

    S.h2("B.3 Data flow: garment analysis")
    S.p(
        "The alternatives and error paths are shown because they are the parts a reader most often needs "
        "when judging whether the design is complete."
    )
    S.numbers([
        "The client validates type and size, uploads the photograph, and receives a server-issued URL.",
        "The client posts that URL and an optional description to the analysis endpoint.",
        "The API authenticates the caller, applies the AI rate limit and confirms the URL belongs to that "
        "user (FR-ANLZ-11).",
        "The API builds a system prompt and a user prompt, and calls the configured provider in JSON mode "
        "with an image payload and a 45-second bound.",
        "The reply is parsed and validated against the analysis schema. Invalid output produces 502 "
        "AI_INVALID_RESPONSE, not a rendered result.",
        "If no provider is configured, or the provider fails and fallback is enabled, the sample engine "
        "produces a result of the same shape and the response is marked as sample output with the reason.",
        "The client renders the review screen, including confidence, observations, the recommendation, "
        "alternatives and the provenance label.",
        "On confirmation, the analysis is stored against the item and an analysis activity is appended to "
        "the ledger.",
    ])

    S.h2("B.4 Data flow: outfit recommendation")
    S.p(
        "A detailed communication diagram for this chain is held in [R5]. The sequence is summarised here "
        "so the SRS is self-contained."
    )
    S.numbers([
        "The client loads the user's wardrobe and refuses to continue with fewer than two items "
        "(FR-WARD-10).",
        "The user selects items and sets preferences; the client posts the selected item identifiers, the "
        "preferences and a compact wardrobe summary.",
        "The API verifies that every referenced item is owned by the caller and builds a wardrobe-for-prompt "
        "projection containing only the attributes the model needs.",
        "The API calls the configured provider, or the sample engine when no live model is available.",
        "The reply is parsed and validated; any item identifier that is not owned and selected is removed "
        "and reported in rejectedItemIds (FR-OUTF-03).",
        "The client displays valid combinations only, with titles and rationale, and offers to save one.",
    ])

    S.h2("B.5 Authentication and session model")
    S.bullets([
        "Password path: credentials \u2192 verify against the stored hash \u2192 issue an opaque token \u2192 "
        "store its hash with an expiry \u2192 set an httpOnly cookie.",
        "Google path: redirect with state and PKCE \u2192 consent \u2192 callback \u2192 verify state \u2192 "
        "exchange the code \u2192 read the verified profile \u2192 link or create the user \u2192 issue the "
        "same session as the password path.",
        "Every subsequent request: token from cookie or bearer header \u2192 hash \u2192 session lookup \u2192 "
        "expiry and revocation check \u2192 user attached to the request context.",
        "Load-time recovery: when the client holds no local session record, it asks the server who the "
        "caller is, so a valid cookie is never discarded (FR-AUTH-18).",
    ])

    S.pagebreak()
    S.h1("Appendix C: To Be Determined List")
    S.p(
        "Each item is a genuine open question with the effect it has on the requirements above. None "
        "blocks acceptance of version 1.0."
    )
    S.table(
        ["#", "Open question", "Effect if unresolved", "Owner"],
        [
            ["TBD-01", "Which mail transport (provider, sender identity, template format) will deliver "
             "password-reset and notification e-mails?", "Password reset stays in-product; FR-AUTH-10 "
             "remains partially met.", "Product owner"],
            ["TBD-02", "Will an administrative role be introduced for moderation, and with which "
             "privileges?", "No way to remove an abusive listing except by its owner (Section 6.5).",
             "Product owner"],
            ["TBD-03", "Should the activity score be recalibrated to reflect material impact rather than "
             "activity, and with which data?", "Score remains an activity measure; the disclaimer stays "
             "mandatory.", "Domain advisor"],
            ["TBD-04", "What retention period applies to uploads, requests and transactions after an "
             "account is closed?", "Data is kept indefinitely; a deletion flow cannot be specified.",
             "Product owner"],
            ["TBD-05", "Which managed object store should be the default in production (Cloudinary, S3-"
             "compatible, or a volume)?", "Uploads are lost on redeploy on ephemeral hosts.",
             "Operator"],
            ["TBD-06", "Is a second language required for submission, and which one?", "English only; "
             "extraction work deferred (Section 6.3).", "Product owner"],
            ["TBD-07", "Should rate-limit budgets be shared across a deployment using a common store, "
             "allowing more than one API process?", "Deployment constrained to a single process (2.5).",
             "Operator"],
            ["TBD-08", "Will the accessibility target be formally certified against WCAG 2.1 AA, and by "
             "whom?", "AA remains a design target verified manually (Section 5.4).", "Product owner"],
            ["TBD-09", "Should garment analysis accept multiple photographs of one garment?", "Accuracy for "
             "details such as seams and labels stays limited; FR-ANLZ-01 remains single-image.",
             "Product owner"],
            ["TBD-10", "Is a mobile application required, or is the responsive web client sufficient?",
             "Scope stays web-only (Section 1.4).", "Stakeholder"],
        ],
        widths=[1.3, 6.6, 5.6, 2.9],
    )

    heading = S.doc.add_paragraph()
    heading.paragraph_format.space_before = S_PT12
    heading.paragraph_format.space_after = S_PT4
    heading.paragraph_format.keep_with_next = True
    run = heading.add_run("Requirement Count Summary")
    run.bold = True
    run.font.size = S_PT11_SIZE
    S.table(
        ["Class", "Count", "Where specified"],
        [
            ["Functional requirements (FR-)", "109", "Section 4, features 4.1 to 4.10"],
            ["Interface requirements (UI-)", "7", "Section 3.1"],
            ["Performance requirements (NFR-PERF-)", "6", "Section 5.1"],
            ["Safety requirements (NFR-SAFE-)", "7", "Section 5.2"],
            ["Security requirements (NFR-SEC-)", "12", "Section 5.3"],
            ["Quality requirements (NFR-QUA-, NFR-I18N-)", "8", "Sections 5.4 and 6.3"],
            ["Business rules (BR-)", "14", "Section 5.5"],
            ["Open questions (TBD-)", "10", "Appendix C"],
        ],
        widths=[6.4, 2.0, 8.0],
    )
    S.p(
        "Requirements are traced to the delivered system in [R1], which records the automated test "
        "suites: 84 backend integration and unit tests across 12 files and 18 client tests across 3 "
        "files, all passing at the time of this baseline, with type-checking clean in both projects.",
        italic=True, size=9.5,
    )
