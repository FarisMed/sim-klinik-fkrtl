# FarisMed Ultrasound Report Standard v1.0

DASH-CLN.04C.05D.01C covers the obstetric gallery, saved report preview and browser printing. Human visual approval covers the gallery, preview and PDF design. Live integrated Human UAT for official printing of a finalized report remains pending.

## Report presentation

Use the active clinic master for the legal name, address and available contact details. Use the official logo from the authorized print profile. Preserve its proportions. Omit missing optional details and never substitute sample credentials, a signature or a clinic identity.

Use A4 portrait (210 × 297 mm), with 15 mm margins and a 180 × 267 mm body. Keep the compact letterhead and separator above the centered obstetric USG title. Identify the patient, encounter, examination and practitioner from persisted records. Show approved dating with its reference date when available.

Show comparative fetal biometry once, with parameter and unit columns. Match measurements by fetal ID and use the established fetal display order. Use an em dash for missing values. Preserve recorded findings, measurement methods, formula provenance and the conclusion.

Group saved print selections by general findings and fetal identity. Follow the saved order within each group. Center single images and use two columns for multiple images. Fit each complete image at its original aspect ratio. Keep each caption with its image and each group heading with the first row. Continue onto additional pages as needed.

Include the medical record number, document reference and current/total page numbers in the margins. Preserve the correction reference and actual verifier details. Show DRAF throughout draft previews. The official action requires an authorized, verified, active final or corrected version and an active clinic profile. A correction retains the preceding version and its image links.

## Implementation and evidence

The additive migration `20261226100000_cln_ultrasound_images` extends clinical document metadata with fetal association, image ordering and print selection, plus private transactional storage. The synthetic Integrated UAT database received this migration during environment preparation. This repository checkpoint performs no migration. Local ClamAV is required for uploads.

| Evidence | Result and scope |
| --- | --- |
| Frontend TypeScript | PASS |
| Responsive gallery | Synthetic Chromium checks at 390, 1024 and 1440 px |
| Picker and metadata | PASS for picker continuity, one upload after revalidation, dirty state, caption and print-selection restoration using browser fixtures |
| Fetal identity | PASS for single and twin reports, including reversed measurement input and correct column association |
| Chromium PDF | 1 selected image produced 2 pages, 5 produced 2 pages, 11 produced 3 pages |
| Page inspection | All seven PDF pages rasterized and inspected. A4 portrait, 15 mm margins, embedded master logo, proportional images, attached captions, correct grouping, numbering, document references and DRAF watermark verified |
| Authorization | Synthetic browser controls and server authorization checks passed. The browser harness used simulated API responses. Synthetic draft PDF capture used a test-only print marker |
| Live integrated Human UAT | Upload, thumbnails, five-image grouping, twin counts and draft preview confirmed. Gallery, preview and PDF presentation visually approved. Finalized printing pending |

For human acceptance of printing, use an authorized synthetic final report. Compare its saved selections, captions, fetal grouping, order, verifier and document reference with the A4 print dialog and saved PDF. Check each page for clipping and correct numbering.

Generated PDFs, rasters, screenshots and the local profile export stay outside the checkpoint. The local polish harness depends on that export. Reusable synthetic checks live in `apps/web/test/browser/ultrasound-state.mjs` and `apps/api/test/ultrasound-media.cjs`.
