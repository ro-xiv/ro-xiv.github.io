# RoXiv

[RoXiv](https://ro-xiv.github.io/) is an independent archive of mathematical preprints founded by Rowan Elwick. It is unaffiliated with arXiv.

[Submit a PDF](https://ro-xiv.github.io/#/submit) with the consent of all authors. Submissions become public after automated checks. Each page bears the paper ID and version number. Publication does not imply peer review.

## Revisions

Use the [author page](https://ro-xiv.github.io/#/status) with your paper ID and private code, including a code labeled “Withdrawal code” on an older receipt. Upload a revised manuscript without a RoXiv watermark, check the paper details, and add an optional revision note. Each successful update adds a new version under the same ID. Earlier versions remain available to read, cite and download.

The [paper link](https://ro-xiv.github.io/#/abs/2612.0001) opens the latest version. A [version link](https://ro-xiv.github.io/#/abs/2612.0001v1) always opens the specified version.

Keep your receipt private. The code allows updates and, for community submissions, permanent withdrawal of all versions. The [editor dashboard](https://ro-xiv.github.io/#/manage) lets the administrator hide and restore submissions.

## Reading site

GitHub Pages serves the public catalog, version history, watermarked PDFs, fonts, and reader from the same origin. The submission service handles uploads, revisions, withdrawals and editorial decisions. It can serve a new version directly while the next build is pending.

The **Publish RoXiv archive** workflow checks for changes every ten minutes and can also be run manually on main. Scheduling and caching can delay updates. After a withdrawal or editorial removal, Pages stops serving that paper on the next successful deployment. Copies already downloaded may remain. A failed build leaves the last complete site online. If scheduled jobs stop after inactivity, re-enable the workflow and run it from the Actions tab.

To reproduce the site, run `python3 tools/build_archive.py` in a fresh checkout and serve the generated directory with `python3 -m http.server --directory _site`. The builder reads only the public submission endpoints. Keep the generated directory out of Git so that submitted files do not accumulate in the repository history.
