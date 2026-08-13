// Reusable Google Calendar operations, built on top of the OAuth2 client
// factory in backend/config/googleAuth.js. This service is intentionally
// generic — it knows nothing about Teachers, Courses, or ClassSessions.
// Every function takes a `refreshToken` directly and throws a real error
// on failure; deciding what to do on failure (e.g. falling back to a
// simulated link) is the caller's responsibility, not this service's.
const { google } = require("googleapis");
const { getAuthorizedClient } = require("../config/googleAuth");

function buildCalendarClient(refreshToken) {
  const auth = getAuthorizedClient(refreshToken);
  return google.calendar({ version: "v3", auth });
}

function buildEventRequestBody({ summary, description, startDateTime, endDateTime, timeZone, attendees }) {
  const body = {};

  if (summary !== undefined) body.summary = summary;
  if (description !== undefined) body.description = description;
  if (attendees !== undefined) body.attendees = attendees;

  if (startDateTime !== undefined) {
    body.start = { dateTime: startDateTime, timeZone: timeZone || "Asia/Colombo" };
  }
  if (endDateTime !== undefined) {
    body.end = { dateTime: endDateTime, timeZone: timeZone || "Asia/Colombo" };
  }

  return body;
}

function formatEventResult(eventData) {
  return {
    eventId: eventData.id,
    meetingLink: eventData.hangoutLink || null,
    htmlLink: eventData.htmlLink || null,
    status: eventData.status,
    raw: eventData,
  };
}

// Creates a new Calendar event with Google Meet conferencing attached.
// `startDateTime`/`endDateTime` must be ISO datetime strings, e.g.
// "2026-08-05T15:00:00" (paired with `timeZone`, e.g. "Asia/Colombo").
// Returns { eventId, meetingLink, htmlLink, status, raw }.
async function createCalendarEvent({
  refreshToken,
  summary,
  description,
  startDateTime,
  endDateTime,
  timeZone,
  attendees,
}) {
  try {
    const calendar = buildCalendarClient(refreshToken);

    // Unique per request — required by the Calendar API to safely retry
    // conference creation without generating duplicate Meet rooms.
    const requestId = `meet-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    const response = await calendar.events.insert({
      calendarId: "primary",
      conferenceDataVersion: 1,
      requestBody: {
        ...buildEventRequestBody({ summary, description, startDateTime, endDateTime, timeZone, attendees }),
        conferenceData: {
          createRequest: {
            requestId,
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
      },
    });

    return formatEventResult(response.data);
  } catch (error) {
    console.error("googleCalendarService.createCalendarEvent failed:", error.message);
    throw new Error(`Failed to create calendar event: ${error.message}`);
  }
}

// Updates an existing Calendar event (partial — only the fields passed
// are changed). Deliberately does not touch conferenceData: patching an
// event without it preserves its existing Meet link and event id, so a
// reschedule moves the same meeting rather than creating a new one.
// Returns the same shape as createCalendarEvent.
async function updateCalendarEvent({
  refreshToken,
  eventId,
  summary,
  description,
  startDateTime,
  endDateTime,
  timeZone,
}) {
  if (!eventId) {
    throw new Error("updateCalendarEvent requires an eventId");
  }

  try {
    const calendar = buildCalendarClient(refreshToken);

    const response = await calendar.events.patch({
      calendarId: "primary",
      eventId,
      requestBody: buildEventRequestBody({ summary, description, startDateTime, endDateTime, timeZone }),
    });

    return formatEventResult(response.data);
  } catch (error) {
    console.error("googleCalendarService.updateCalendarEvent failed:", error.message);
    throw new Error(`Failed to update calendar event: ${error.message}`);
  }
}

// Deletes a Calendar event. Google returns 404/410 if the event is
// already gone (e.g. deleted directly in Google Calendar) — that's
// treated as a successful outcome rather than an error, since the end
// state the caller wants (event gone) is already true.
async function deleteCalendarEvent({ refreshToken, eventId }) {
  if (!eventId) {
    throw new Error("deleteCalendarEvent requires an eventId");
  }

  try {
    const calendar = buildCalendarClient(refreshToken);
    await calendar.events.delete({ calendarId: "primary", eventId });
    return { success: true, alreadyDeleted: false };
  } catch (error) {
    if (error.code === 404 || error.code === 410) {
      return { success: true, alreadyDeleted: true };
    }

    console.error("googleCalendarService.deleteCalendarEvent failed:", error.message);
    throw new Error(`Failed to delete calendar event: ${error.message}`);
  }
}

module.exports = {
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
};
