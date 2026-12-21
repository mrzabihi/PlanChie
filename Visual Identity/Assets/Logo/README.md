# PlanChie? Logo System

Brand mark source is the PlanChie location-pin mascot with the P beanie patch. The English wordmark is exactly `PlanChie?`; the Persian lockup is `پلن‌چیه؟`.

## Files

- `png/mascot-master-transparent.png`: high-resolution transparent master
- `png/logo-mark-*.png`: transparent responsive logo marks
- `png/favicon-32.png`, `png/favicon-48.png`, `png/favicon.ico`: browser icons
- `png/pwa-icon-192.png`, `png/pwa-icon-512.png`: install icons on ivory background
- `svg/logo-header-en.svg`, `svg/logo-header-fa.svg`: header lockups
- `svg/logo-header-en-dark-bg.svg`: header lockup for dark surfaces
- `svg/logo-footer-en.svg`, `svg/logo-footer-fa.svg`: centered footer lockups
- `svg/wordmark-en.svg`, `svg/wordmark-en-light.svg`, `svg/wordmark-fa.svg`: standalone wordmarks
- `svg/favicon.svg`: simplified favicon mark for small sizes
- `svg/pwa-icon.svg`: scalable app icon
- `motion/logo-bob.svg`, `motion/logo-bob-transparent.gif`: gentle float motion
- `motion/logo-hover.css`: small hover treatment; respects reduced motion

SVG wordmarks use live text for exact spelling. For site deployment, load Bonyan (or a Persian-compatible font) in the page before rendering the SVG. PNG mascot marks are self-contained and use transparency.

## Usage guidance

- Header: `svg/logo-header-fa.svg` for Persian RTL UI, or `svg/logo-header-en.svg` for English
- Footer: matching `svg/logo-footer-*`
- PWA install: `png/pwa-icon-192.png` and `png/pwa-icon-512.png`
- Browser: `svg/favicon.svg`, with ICO fallback
- Dark surface: `svg/logo-header-en-dark-bg.svg` or `svg/wordmark-en-light.svg`
- App/avatar: square transparent mark at 256px or larger

The mascot is a raster illustration embedded into self-contained SVG wrappers; wordmarks and simplified favicon are vector. For production, check the exact Bonyan font rendering and RTL shaping in the target browser.
