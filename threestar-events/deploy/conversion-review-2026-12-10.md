# Conversion review — 2026-12-10

- Hero explicitly names event decor and keeps the existing visual identity.
- Added service, quote and keepsake guidance directly below the hero.
- Quote copy explains scope and booking terms without inventing prices or changing booking policies.
- Initial enquiry shows name, email, message and existing consent. Date, occasion, phone and venue remain optional inside a disclosure.
- Unselected occasion now stays empty instead of assuming every event is a wedding.
- Public assistant config returns autoOpen:false while keeping manual chat available.

Validation: all three existing workflow/SMTP/auth tests passed; assistant config regression passed. Desktop and 390px mobile browser checks covered hero, enquiry navigation, optional fields and overflow. Tests use isolated runtime data. No real enquiry or notification sent.

Deploy WindowsPhotobooth branch threestar through the existing service workflow. No dependencies changed. Run npm test, restart threestar-events, and verify homepage plus /assistant/config after deployment.
