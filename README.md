# HyunPang's Blog (Hyun-git.github.io)

Welcome to the repository for my personal IT blog and portfolio.  
You can visit the live blog here: [https://hyun-git.github.io/](https://hyun-git.github.io/)

## About

This repository hosts my personal website built with [Jekyll](https://jekyllrb.com/) and deployed via GitHub Pages. It serves as a space to document my technical learnings, share my thoughts on software engineering, and showcase my projects.

- **Author:** HyunPang
- **Contact:** mabr2845@gmail.com
- **Role:** Backend Engineer

## Repository Structure

- `_posts/` : Contains all my blog posts written in Markdown format.
- `projects/` : Detailed documentation of the projects I've worked on (e.g., Farmeme, Twotoo).
- `assets/` : Static files including images, stylesheets, and architecture diagrams.
- `_config.yml` : The main Jekyll configuration file.
- `index.md`, `about.md`, `resume.md`, `study.md` : Main pages of the blog.

## Theme

This blog is built upon the [no-style-please](https://github.com/riggraz/no-style-please) theme, a fast, minimalist, and nearly no-CSS Jekyll theme, customized to fit my portfolio's requirements.

## GoatCounter Dashboard

The **방문수 통계** control in `/admin/` opens the GoatCounter dashboard in a full-screen dialog. The standalone `/admin/stats.html` page embeds the same dashboard as a fallback. To allow the embed, add `https://hyun-git.github.io` under GoatCounter **Settings → Sites that can embed GoatCounter**. Sign in using GoatCounter's own login inside the frame. The dashboard URL contains no access token, and GoatCounter API credentials are not stored in this static site.

## Local Development

To run this blog locally on your machine, follow these steps:

1. Clone the repository:
   ```bash
   git clone https://github.com/Hyun-git/Hyun-git.github.io.git
   cd Hyun-git.github.io
   ```

2. Install the necessary Ruby gems:
   ```bash
   bundle install
   ```

3. Start the Jekyll local server with draft preview enabled:
   ```bash
   bundle exec jekyll serve --drafts --config _config.yml,_config_dev.yml
   ```

4. Open your browser and navigate to `http://localhost:4000`.
5. To inspect or edit draft files in Jekyll Admin, open `http://localhost:4000/admin/drafts` directly. The Drafts entry may not appear in the default sidebar, but this route lists the drafts loaded by `--drafts`. The local override and `--drafts` option do not publish draft files to GitHub Pages.

## License

This project is open-sourced under the MIT License. Theme credits go to the original author of `no-style-please`.
