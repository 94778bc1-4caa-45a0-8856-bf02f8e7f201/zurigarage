# AdminSettings Translation Notes (1714 lines)

## Sections:
1. BusinessHoursTab - Geschäftszeiten, Tage, Speichern, etc.
2. LunchBreakSection - Mittagspause settings
3. CommunicationSettingsTab - SMS/WhatsApp/Email templates, Twilio config
4. SocialMediaSettingsTab - Facebook/Instagram/TikTok config
5. IframeCodeTab - Website embedding code
6. RelaSettingsTab - Rela partner system config
7. Main component - Tab labels, page title

## Key strings to translate (~200+):
- Tab labels, titles, descriptions
- Form labels, placeholders, help text
- Button labels (Speichern, Testen, etc.)
- Toast messages (success/error)
- Status badges (Verbunden, Nicht verbunden)
- Setup guides and instructions
- Security status items
- Day names (already handled by i18n DAY_NAMES)

## Strategy: 
Given the massive size (32 pages, 19000+ lines), use a batch approach:
1. Create all i18n keys for settings page
2. Apply edits to AdminSettings
3. Move to next pages
