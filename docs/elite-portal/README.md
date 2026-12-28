# Elite booking page (/my-elite/<private link>)

Each Elite in-person client gets one private page to book and join all 24 sessions. To cancel or reschedule they email training@calik9.com
(set `CLIENTS_CAN_CHANGE` to true in lib/elite/config.ts to give them buttons instead).
GoHighLevel (GHL) holds everything: bookings are GHL appointments, so there is no database.

## Going live

1. **GHL private integration** with these scopes: View/Edit Contacts, View Calendars, View/Edit Calendar Events, View/Edit Custom Fields.
2. **Vercel environment variables**
   - `ELITE_GHL_TOKEN`: the token from step 1
   - `ELITE_PORTAL_SECRET`: 32+ random characters. Changing it breaks every link already sent.
   - `ELITE_ENROLL_SECRET`: 16+ random characters, shared with the GHL webhook
3. **GHL workflow A** (trigger: Elite in-person purchase): Custom Webhook, POST `https://calik9.com/api/elite/enroll`,
   header `x-elite-secret: <ELITE_ENROLL_SECRET>`, body `{"contact_id": "{{contact.id}}"}`.
4. **GHL workflow B** (trigger: tag `elite-portal` added): send the welcome email and text with the "Elite Portal Link" contact field.
5. **Zoom reminder emails:** link to the "Elite Portal Link" field instead of Zoom, so attendance is counted.
6. Optional workflow on tag `elite-inperson-unlocked`: "Your in-person training is open."

## Rules (lib/elite/config.ts)

- Package: 4 beginner Zooms, 2 private, 6 semi-private, 8 group, 4 intermediate Zooms. The Kickstart Call is extra. Only VIP clients get an onboarding call.
- Private, semi-private and intermediate Zooms open after 4 beginner Zooms are attended.
- Group classes open after all 2 private and 6 semi-private sessions are done (their time has passed, or marked Showed or No-show).
- The Join button opens 15 minutes before class, marks the appointment "Showed" in GHL, then opens the Zoom link stored on the appointment.
- A beginner or intermediate Zoom that ends without Join counts as missed and can be booked again.
- In-person changes need 48 hours notice (company policies). A no-show uses the session up.
- Only bookings after "Elite Portal Enrolled At" count.

## Staff controls in GHL

- Cancel or reschedule: change the appointment in GHL. The client's page updates by itself.
- Attended without using Join: set the appointment to Showed.
- Unlock someone early: add the tag `elite-inperson-unlocked`, or `elite-groups-unlocked` for group classes.
- Switch a link off: remove the tag `elite-portal`.

## Sample pages

/my-elite/demo-new, /my-elite/demo-class (Join button showing) /my-elite/demo-unlocked and /my-elite/demo-groups work locally and on calik9.com.
They never touch GHL. A visitor's changes stay in their own browser for an hour.
