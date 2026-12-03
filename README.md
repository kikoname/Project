# The Kartoonista — Portfolio

Static site (HTML + CSS + JS, no build step) for Cloudflare Pages, with a visual editor (Pages CMS) so new work can be added without touching code.

## Add a new project (visual editor)

1. Go to https://app.pagescms.org, sign in with GitHub and open this repository.
2. Open **Projects** → **Add**.
3. Fill in title, date, medium, size, series and status, write a short description, and drag your images into **Images** (the first one is the cover).
4. Click **Save**. The site updates by itself in a minute or two.

- Newest projects show first.
- **Featured** puts the painting in the big slideshow at the top of the home page.
- **Series** is used for the filter buttons on the home page. To add a new series, edit `.pages.yml` and add a line to the list.
- **Hide** removes a project from the site without deleting it.
- **Site settings**: name, headline, about text, portrait, exhibitions, email, social links, and the words in the moving band.

Uploaded photos can be big JPGs or PNGs: a GitHub Action (`.github/workflows/optimize-images.yml`) compresses them to WebP, puts them in one folder per project and makes a thumbnail.

## Contact form

With **Contact form address** empty, the form opens the visitor's email app with their message filled in. To receive messages directly, create a free form at a service such as Formspree and paste its link there.

## Cloudflare Pages

Connect the repository in Cloudflare → Workers & Pages → Create → Pages → Connect to Git.
Framework preset: **None**. Build command: *(empty)*. Output directory: `/`.

## Files

```
index.html, project.html, about.html, contact.html   Pages
assets/                                              Styles, script, fonts (Jost), smooth scrolling (Lenis)
content/projects.json                                Projects (edited by the visual editor)
content/site.json                                    Name, texts, links (edited by the visual editor)
projects/                                            Images
.pages.yml                                           Visual editor configuration
tools/optimize_images.py                             Image compression used by the GitHub Action
```

The images in `projects/` right now are generated placeholders. Replace them with real paintings from the visual editor.

## Preview locally

Run `python3 -m http.server` in this folder and open http://localhost:8000.
