# Rising dots into a red footer (Julian picked "A")

- [x] Dotted edge + solid ink footer in `footerStyle.ts`, on for Riso Noir
- [x] Switch and ink colour in Design › Footer & social links; hide the footer colour controls it takes over
- [x] Unit tests, footer control audit, screenshots at 320, 390, 820, 1440 and 1920

## Review
- "Unset" follows the theme (on for Riso Noir only), so other looks draw as before.
- `liveDesign.json` fixture sets the switch off so the control audit still exercises the plain footer's controls;
  the ink-colour control is covered by unit tests only.
