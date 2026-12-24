# What the owner can edit

The brand details and service list are already wired into the site. These are the remaining owner-editable items.

## 1. Business details (`config.json`)

- **Address** – Onireke Adigbe, beside Double Crown Event Center, Abeokuta, Ogun State.
- **Phone** – `0812 853 1743` (`+2348128531743` for links).
- **WhatsApp** – `2348128531743`.
- **Opening hours** – Monday to Saturday, 9:00am–7:00pm; Sunday closed.
- **Directions** – the Google Maps link is in `mapsUrl`.
- **Social links** – add Instagram, TikTok and Facebook URLs in `config.json` when ready.

## 2. Service prices (`services.json`)

Every service has a placeholder starting price and duration. Edit the `price`, `priceNote` and `duration` values in the `services` array. The clear comment at the top of the file marks where to make changes.

## 3. Photos (`public/images/`)

Replace any file with the owner's own work, keeping the same filename, or add new files and update the matching `image` and `alt` fields in `services.json`.

## 4. Staff passcode

Set `ADMIN_PASSCODE` in Settings, Environment variables, before publishing, so the booking desk keeps a passcode only the owner knows.
