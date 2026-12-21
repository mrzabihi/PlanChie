# PlanChie? Sticker Pack | Tehran, Places and Vibes

## Files

- `webp/` contains transparent WebP stickers at 320 × 320 for cards, detail screens and larger surfaces
- `icons/` contains transparent WebP versions at 96 × 96 for compact chips, lists and mobile rows
- `manifest.json` maps Persian and English search names to stable sticker IDs, categories and both asset paths
- `index.html` is an offline gallery for reviewing and searching the pack after extraction

## Counts

- 280 requested labels in the manifest
- 279 unique sticker assets
- 252 newly generated illustrations
- 27 reused illustrations from the two previous PlanChie? sticker volumes to prevent duplicate artwork
- 1 repeated Tehran Si Tir Street title points to the same asset as Si Tir
- The Iranian city batch is the final generated category

## Web usage

Use the small `icon` path for compact UI and the large `path` for larger display surfaces

```jsx
<img src={`/assets/planchie-stickers/${sticker.icon}`} alt={sticker.fa} width="96" height="96" loading="lazy" />
```

In production, keep text outside the image so it remains searchable and accessible
Use `manifest.json` as the lookup source and do not infer IDs from a title or filename
The files are standalone and do not depend on a local Windows drive path

## Notes

The sticker backgrounds are transparent and each illustration includes a white die-cut edge with a subtle warm outer line
Some locations are interpretive miniature illustrations, not official maps or exact documentary depictions
The images contain no embedded Persian or English labels
