# Herpidex privacy policy

Last changed January 2, 2027.

The published policy is at https://josereygarrido.netlify.app/privacy/. This copy says the same about the app, and both change together.

Herpidex has no server, no ads and no usage tracking. The developer cannot see your records, and gets them only if you choose to send them.

## On your phone
Your life list, picks, places, editor notes, screenshots, voice recordings and added photos are saved on your phone. They leave it when you export, share or email them, or when you turn on the backup below. Android's own phone backup may also copy app data to your Google account if you have it on in your phone's settings.

Herpidex uses your location when you ask for the species where you are, and the microphone when you record a note. Android asks for your permission first.

From version 1.5.0, photos you add are saved without the camera's hidden data (EXIF). If you tick the box that keeps the location, only the location goes back in. In earlier versions, ticking that box when you email or save your notes sends the camera's original file, with all its hidden data. From version 1.5.0, your notes go to the address in the box, which starts as the developer's. You can change it before sending.

## Backup with Google (optional)
In versions that offer it, if you tap "Sign in with Google", Herpidex saves a copy in a hidden folder of your own Google Drive. The copy holds:
- your life list with exact coordinates, dates, companions and notes
- your picks and the place you are looking at
- your editor notes, with their screenshots and recordings
- photos you added, with their location if you chose to keep it

Herpidex asks Google for one permission, `drive.appdata`, which covers that folder and no other file in your Drive. It shows your email address on the backup screen so you can tell which account is in use, and keeps it on your phone. The data goes between your phone and Google only. It is used for the backup alone, and is never sold, shared or used for advertising.

To delete the copy, tap "Delete backup" on the Life list screen. You can also open Google Drive on the web, then Settings, Manage apps, and delete Herpidex's hidden app data. Signing out leaves both the backup and the records on your phone in place.

Herpidex's use of information received from Google APIs follows the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including its Limited Use requirements.

## Other services the app contacts
- iNaturalist and Amazon S3, for photos and calls
- OpenStreetMap Nominatim, which receives the words you type in an address or landmark search, and the area around the place you are looking at, rounded to whole degrees, to put nearby results first
- Macrostrat, which receives the coordinates of the place you look at, rounded to about 100 meters, to show its geology
- USGS and OpenStreetMap map tiles, when you turn on a basemap, which shows them the area in view

Each of them sees your internet address, as any website does. Links in the app open other websites, which have their own policies. A life list link to Google Maps includes that entry's coordinates.

## Questions
Open an issue at https://github.com/josereygarrido/herpidex/issues. Leave exact locations of animals and anything private out of it, because issues are public.
