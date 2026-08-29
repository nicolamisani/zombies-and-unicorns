# Zombies and Unicorns — player app

The student-facing half of an in-class venture capital simulation, for the CEMS Block Seminar
*Innovation for Sustainable Business: Data and Decisions* (Bocconi, 31 Aug – 3 Sep 2026).

Open the page, enter the four-digit code from the instructor's screen, and either name a fund
or join as an analyst.

## What is deliberately not here

**No scenario data.** Not the sixty ventures, not their real names, not the years. The
instructor's laptop holds the whole scenario and publishes one year at a time through
Firebase, so a student's device never holds a year the room has not reached. There is nothing
in this repository to read ahead in.

The host application is not here either, for the same reason.

Built by `build_deploy.py` in the private working directory, which refuses to publish if a
scenario file, a real venture name or a founder's name ever appears in the output.
