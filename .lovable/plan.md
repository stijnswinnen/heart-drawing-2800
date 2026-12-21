# Restore Flickr photos with Markdown support

## Confirmed findings
- The `locations.image_path` value for Grote Markt already contains Flickr's linked-image Markdown, followed by its photo title and photographer attribution.
- The current `parseFlickrEmbed` helper only recognises HTML embeds. It treats any other text as a plain image URL, so it sends the entire Grote Markt Markdown string to the image element.
- Other locations currently store direct Flickr image URLs. The admin editor still asks for HTML embed code.
- The detail-page image has no error handler and remains transparent until loading succeeds.

## Proposed changes
1. Support Flickr's linked-image Markdown in the shared photo parser. Extract the image URL, alt text and surrounding Flickr photo link, including `flic.kr` links and optional quoted titles. Accept the trailing Flickr attribution text without confusing it with the photo link.
2. Change the admin field to **Flickr Markdown**, with Dutch instructions, a realistic linked-image example and a working preview. Reject malformed new entries with a clear Dutch message; continue allowing an empty field.
3. Keep existing HTML embeds and direct image URLs readable. Do not bulk-convert or overwrite stored location records. Allow unchanged legacy values when saving unrelated location edits.
4. Use the parsed image and Flickr link consistently on the location detail page, its photo credit, the secondary photo display and admin thumbnails. Retain the current layout and the link back to Flickr.
5. Show a restrained Dutch fallback if an image fails rather than leaving an endless loading effect. Keep a valid Flickr photo link available when one was extracted.

## Technical details
- Keep the existing Supabase connection and `locations.image_path` text field; no schema migration or new service is needed.
- Parse only the supported photo formats into structured values and render normal image/link elements. Do not execute pasted HTML scripts or render unrestricted HTML.
- Validate image and link URLs: allow HTTPS image URLs and Flickr photo links on recognised Flickr hosts; reject unsafe protocols and unrelated link destinations.
- Use the existing shared helper for all location-photo consumers; leave drawing storage and other integrations untouched.
- Add focused parser and validation tests using the actual Grote Markt Markdown, legacy HTML and direct URLs, optional titles, trailing attribution, empty input, malformed input and unsafe URLs. Use the project's Vitest setup, adding the minimal setup if needed.

## Verification
- Run the focused tests and check the latest build results.
- Open `/locaties/grote-markt` in the preview and verify the image loads and the credit links to the photo's Flickr page.
- Check another location with a legacy direct URL and verify its photo still loads.
- Exercise the admin field and preview if an authorised admin session is available; otherwise explicitly report this verification limitation.
- Test image-failure behaviour with a browser-only network stub, without adding test records to the live database.

Markdown fixes the confirmed format mismatch, but cannot repair a deleted, private or unavailable Flickr image. If a correctly extracted image still fails, inspect its actual request before attributing that failure to Flickr.
