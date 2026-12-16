---
name: blog-writing
description: Write, revise, or review Korean posts for this Jekyll blog using the author's documented voice, project conventions, and evidence. Use for blog articles and drafts, not resumes or formal work documents.
metadata:
  short-description: Draft Korean blog posts in the author's voice
---

# Blog writing

Create a post that sounds like the author and says only what the available evidence supports. Keep the prose natural and personal; do not turn every post into the same polished template.

## Before writing

1. Check `git status --short --branch` and the target file. Preserve existing user changes and never overwrite a draft without reading it first.
2. Read the root `WRITING_STYLE_HARNESS.md` and reread two or three source posts it identifies. The harness is the primary style guide; use the real posts to recalibrate rather than relying on this summary alone. `.agents/skills/old-voice-post/SKILL.md` is a useful short companion.
3. For voice, use the self-written samples through 2026-02-23 that the harness identifies. Do not use 2026-04-or-later posts as voice models; the author excluded those because of substantial AI involvement. Later posts can still show how this blog records evidence and project status. The theme's `2020-07-07-overview-post.md` is placeholder text, not an author sample.
4. Identify the post's mode from the request and source material: concept explanation, project/build record, study log, or personal reflection. Let the subject determine the structure. Ask only if a missing detail would change the claims or the kind of post; otherwise state a careful assumption and continue.

If `old-voice-post` is also loaded, use it only for compatible voice cues. This skill and the current harness control sample selection, draft/publish paths, evidence checks, preview, and humanizer use. In particular, do not follow the older skill's `_posts` default for a draft request.

## Establish the material

- Gather the source that matches the claim: code and docs for implementation, dated notes or screenshots for study progress, Git history for chronology, and official documentation for changing technical behavior. For current facts, browse an authoritative source and link it near the relevant passage.
- Separate what is implemented, locally checked, deployed, planned, and still unknown. A plan is not a completed feature; a local check is not production evidence. Keep exact dates, counts, metrics, quotations, and names tied to their source.
- Do not invent personal reactions, conversations, decisions, outcomes, measurements, or mistakes to make the post feel more human. Do not expose credentials or private customer information. Preserve any anonymization the user requested.
- For the career-transition post series, anonymize internal service, project, and customer names as required by `WRITING_STYLE_HARNESS.md`.
- If evidence conflicts, say what could not be reconciled or omit the claim. Do not make an uncertain statement sound definitive just to improve flow.

## Preserve the author's voice

Use the harness's examples as evidence, not as a rigid template:

- Open with the real question, confusion, or work situation that made the author write the post. Do not add a quote or clickbait hook without a reason.
- Keep titles plain: a concept name, a comparison, or a modest description of what prompted the post. Avoid adding a colon or em-dash subtitle by default.
- Write the post title and section headings as concise topic labels or noun phrases, not full explanatory sentences. Prefer `사용량 대시보드` over `사용량 화면만으로는 원인을 알 수 없었다`. Use a sentence-style heading only when the user asks for it or the author's sample clearly calls for one.
- Use headings only where they help a reader follow this particular topic. Paragraph length, number of headings, and ending can vary. Do not force a five-step incident story, a numbered “lessons learned” ending, or a conclusion section.
- Keep the author's first-person comments, cautious phrasing such as `~것 같다`, and natural variation in sentence endings where they fit. Do not standardize every sentence to `-다` or `-습니다`, and do not add slang, typos, filler, or exaggerated reactions that the author did not use.
- Place useful source links near the relevant section, usually as ordinary Markdown links. Use a small table only when it makes a real comparison easier. Use code fences for code that helps explain the point; use backticks for names and code terms.
- Inspect images supplied with the source material. Include screenshots, charts, or photos when they help explain the post, with specific alt text. If an otherwise useful image exposes a name, path, credential, or other private detail, crop or redact it when practical, or replace it with a factual diagram; do not discard useful visual context without considering a safe version.
- Add a diagram when it clarifies a real flow, comparison, timeline, or evidence boundary. Keep it readable and tied to verified facts; do not add a decorative hero image or diagram just to fill space. A simple `→` in prose is part of the author's historical usage; elaborate diagrams are not the default.
- Avoid repeated `---` dividers, section-by-section quote boxes, bold-label lists, and mechanically balanced bullets.
- Correct factual, logical, spelling, and Markdown errors. Preserve rough but understandable rhythm, short asides, uneven transitions, and an unforced ending. Do not manufacture errors in pursuit of a human voice.

## Use `im-not-ai` as a separate editing pass

The user asked to use [epoko77-ai/im-not-ai](https://github.com/epoko77-ai/im-not-ai), which provides the Codex `humanize-korean` skill. After the draft's facts and structure are settled, invoke the available `$humanize-korean` skill with the genre set to `blog`; do not stop after merely reading its instructions. Follow the installed skill's route, scripts, and gates; do not reproduce its pipeline here.

- Treat this as a conservative Korean-language edit for translationese and mechanical phrasing. Keep the original draft and review the resulting diff.
- Preserve facts, uncertainty, numbers, names, quotations, register, and the voice traits above. Reject edits that make the post more uniform, more formal, or more symmetrical than the source samples.
- Respect the humanizer's change-rate gate: report a 30% or greater change as a warning; do not adopt a result at 50% or greater. Never retry by adding invented personal details or deliberate mistakes.
- If `humanize-korean` is unavailable, do not say it ran; use a light manual pass and report that it was unavailable. If it runs but a gate or check fails, follow that installed skill's retry and stop rules. Never bypass a failed gate with a manual pass. Do not claim a version is current unless you checked it; upstream documentation can change.
- The purpose is clear, faithful writing in the author's voice, not optimizing AI-detector scores.

## Save and preview

- For a requested draft, write the Markdown file under `_drafts/` with a date and concise slug, for example `_drafts/YYYY-MM-DD-topic.md`. Prefer a short English slug in line with the existing filenames unless the user asks otherwise.
- Keep Jekyll front matter minimal and consistent with this blog: `title` and `layout: post`. Do not add `date` unless the user or the current repository convention calls for it. Check `_config.yml` before relying on permalink or rendering details.
- For an explicit publication request, use `_posts/YYYY-MM-DD-topic.md`. A draft request does not authorize publishing, committing, or pushing. Commit or push only when the user asks.
- The user's established draft workflow is to save the file and provide a working local preview. Check whether a Jekyll server is already running, then serve drafts with the repository's available configuration and `--drafts`; verify the actual URL and that the generated page contains the draft. Report if the preview could not be started. Do not claim a visual browser check unless one was performed.
- If the user asks for an outline, feedback, or text in chat only, do not create a file or start a server unless requested.

## Final pass

Before handing over the post, reread it alongside its sources and the selected style samples. Check that:

1. Every claim about work status matches the evidence and every external source link resolves to the cited source.
2. The post has no invented facts, TODO placeholders, broken Markdown, or unverified code presented as executed.
3. The author's hedges, register variation, and natural rhythm remain; no fixed AI-like structure was imposed.
4. Front matter, file location, links, and any requested preview work in this Jekyll repository.
5. The handoff names the saved file, preview status, sources or assumptions that materially affect the post, and whether `humanize-korean` actually ran (including its reported version or route when available).

Do not commit, push, or publish without an explicit request.
